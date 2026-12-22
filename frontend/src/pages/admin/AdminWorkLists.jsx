import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
    Check, ChevronDown, ChevronRight, Circle, ListChecks, ListPlus, MoreVertical,
    Pencil, Plus, Search, Trash2, X, UserPlus, UserMinus
} from 'lucide-react';
import { adminWorkTaskAPI, userAPI } from '../../services/api';
import { showToast } from '../../utils/customToast';
import Loader from '../../components/ui/Loader';
import ProfileAvatar from '../../components/ui/ProfileAvatar';
import PageHeader from '../../components/shared/PageHeader';
import Reveal from '../../components/shared/Reveal';
import AnimatedNumber from '../../components/ui/AnimatedNumber';


const memberLabel = (person) => {
    if (!person) return 'User';
    if (person.rollNo) return `#${person.rollNo}`;
    if (person.role) return person.role.charAt(0).toUpperCase() + person.role.slice(1);
    return 'User';
};

const POST_CHECK_OPTIONS = [
    { key: 'welcome', short: 'Welcome post', label: 'Welcome post' },
    { key: 'offerLetter', short: 'Offer letter', label: 'Offer letter' },
    { key: 'createCertificate', short: 'Certificate email/Wp', label: 'Create certificate (email/Wp)' },
    { key: 'certificatePost', short: 'Certificate Post', label: 'Certificate Post' },
    { key: 'goodbye', short: 'Goodbye post', label: 'Goodbye post' },
];

const SHOWCASE_GROUPS = ['students', 'interns', 'teachers'];

// Jinke saare checkboxes complete nahi hue (students ke liye offerLetter nahi)
const countIncomplete = (groupKey, items) => {
    const options = groupKey === 'students'
        ? POST_CHECK_OPTIONS.filter(option => option.key !== 'offerLetter')
        : POST_CHECK_OPTIONS;
    return (items || []).filter(person => !options.every(option => person.postChecks?.[option.key])).length;
};

const AdminWorkLists = () => {
    const { role } = useSelector(state => state.auth);
    const isAdmin = role === 'admin';
    const isTeacher = role === 'teacher';
    const canCreate = isAdmin || isTeacher;

    const [lists, setLists] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [listTitle, setListTitle] = useState('');
    const [creating, setCreating] = useState(false);
    const [renameListId, setRenameListId] = useState('');
    const [renameTitle, setRenameTitle] = useState('');
    const [renaming, setRenaming] = useState(false);
    const [search, setSearch] = useState('');
    const [menuListId, setMenuListId] = useState('');
    const [addingToListId, setAddingToListId] = useState('');
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [expandedTaskId, setExpandedTaskId] = useState('');
    const [editingTaskId, setEditingTaskId] = useState('');
    const [completedOpen, setCompletedOpen] = useState({});
    const [drafts, setDrafts] = useState({});
    const [savingId, setSavingId] = useState('');
    const savingRef = useRef('');

    const [shareListId, setShareListId] = useState('');
    const [shareQuery, setShareQuery] = useState('');
    const [shareResults, setShareResults] = useState([]);
    const [shareSearching, setShareSearching] = useState(false);
    const [shareAdding, setShareAdding] = useState('');
    const shareTimerRef = useRef(null);

    const [removeUserId, setRemoveUserId] = useState('');
    const [removingUserId, setRemovingUserId] = useState('');

    const [showcase, setShowcase] = useState({ students: [], interns: [], teachers: [] });
    const [showcaseLoading, setShowcaseLoading] = useState(false);
    const [showcaseAccess, setShowcaseAccess] = useState(isAdmin);
    const [sharedWith, setSharedWith] = useState([]);
    const [showcaseShareOpen, setShowcaseShareOpen] = useState(false);
    const [scMenuOpen, setScMenuOpen] = useState(false);
    const [scRemoveOpen, setScRemoveOpen] = useState(false);
    const [scShareQuery, setScShareQuery] = useState('');
    const [scShareResults, setScShareResults] = useState([]);
    const [scShareSearching, setScShareSearching] = useState(false);
    const [scShareAdding, setScShareAdding] = useState('');
    const scShareTimerRef = useRef(null);

    const loadLists = async () => {
        try {
            const response = await adminWorkTaskAPI.getAll();
            setLists(response.data.data || []);
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'Lists load nahi ho sake.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadLists();
    }, []);

    useEffect(() => {
        if (!isAdmin && !isTeacher) return;
        let cancelled = false;
        (async () => {
            setShowcaseLoading(true);
            try {
                const response = await userAPI.getShowcaseLists();
                if (!cancelled) {
                    const payload = response.data.data || {};
                    setShowcase({
                        students: payload.students || [],
                        interns: payload.interns || [],
                        teachers: payload.teachers || []
                    });
                    setSharedWith(payload.sharedWith || []);
                    setShowcaseAccess(true);
                }
            } catch (error) {
                if (cancelled) return;
                if (error.response?.status === 403) {
                    setShowcaseAccess(false);
                } else {
                    showToast.error('Error', error.response?.data?.message || 'Lists load nahi ho sake.');
                }
            } finally {
                if (!cancelled) setShowcaseLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [isAdmin, isTeacher]);

    const [savingCheck, setSavingCheck] = useState('');
    const [showcaseCollapsed, setShowcaseCollapsed] = useState({ interns: true, students: true, teachers: true });

    const togglePostCheck = (personId, key) => {
        const person = SHOWCASE_GROUPS
            .flatMap(group => showcase[group] || [])
            .find(item => item._id === personId);
        if (!person) return;
        const listKey = `${personId}-${key}`;
        if (savingCheck === listKey) return;
        const nextValue = !person.postChecks?.[key];

        const applyValue = (value) => setShowcase(current => {
            const next = { ...current };
            SHOWCASE_GROUPS.forEach(group => {
                next[group] = (next[group] || []).map(item => item._id === personId
                    ? { ...item, postChecks: { ...(item.postChecks || {}), [key]: value } }
                    : item);
            });
            return next;
        });

        setSavingCheck(listKey);
        applyValue(nextValue);
        userAPI.updatePostChecks(personId, key, nextValue)
            .catch(error => {
                applyValue(!nextValue);
                showToast.error('Error', error.response?.data?.message || 'Checkbox save nahi ho saka.');
            })
            .finally(() => setSavingCheck(''));
    };

    const savePostNote = (personId, value) => {
        const person = SHOWCASE_GROUPS
            .flatMap(group => showcase[group] || [])
            .find(item => item._id === personId);
        if (!person) return;
        const previous = person.postChecks?.note || '';
        const next = String(value || '').slice(0, 300);
        if (next === previous) return;

        const applyNote = (note) => setShowcase(current => {
            const updated = { ...current };
            SHOWCASE_GROUPS.forEach(group => {
                updated[group] = (updated[group] || []).map(item => item._id === personId
                    ? { ...item, postChecks: { ...(item.postChecks || {}), note } }
                    : item);
            });
            return updated;
        });

        setSavingCheck(`${personId}-note`);
        applyNote(next);
        userAPI.updatePostChecks(personId, 'note', next)
            .catch(error => {
                applyNote(previous);
                showToast.error('Error', error.response?.data?.message || 'Note save nahi ho saka.');
            })
            .finally(() => setSavingCheck(''));
    };

    const openShowcaseShare = () => {
        setShowcaseShareOpen(true);
        setScShareQuery('');
        setScShareResults([]);
    };

    const closeShowcaseShare = () => {
        setShowcaseShareOpen(false);
        setScShareQuery('');
        setScShareResults([]);
    };

    const searchShowcaseShare = (query) => {
        setScShareQuery(query);
        if (scShareTimerRef.current) clearTimeout(scShareTimerRef.current);
        if (!query.trim()) { setScShareResults([]); return; }
        scShareTimerRef.current = setTimeout(async () => {
            setScShareSearching(true);
            try {
                const response = await userAPI.search(query.trim(), 'teacher');
                const sharedIds = new Set(sharedWith.map(member => member._id || member));
                setScShareResults((response.data.data || []).filter(member => !sharedIds.has(member._id)));
            } catch {
                setScShareResults([]);
            } finally {
                setScShareSearching(false);
            }
        }, 300);
    };

    const addShowcaseUser = async (userId) => {
        setScShareAdding(userId);
        try {
            const response = await userAPI.shareShowcase(userId);
            setSharedWith(response.data.data || []);
            setScShareResults(current => current.filter(member => member._id !== userId));
            showToast.success('Success', 'Teacher share ho gaya.');
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'Share nahi ho saka.');
        } finally {
            setScShareAdding('');
        }
    };

    const removeShowcaseUser = async (userId) => {
        try {
            const response = await userAPI.unshareShowcase(userId);
            setSharedWith(response.data.data || []);
            showToast.success('Success', 'User remove ho gaya.');
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'Remove nahi ho saka.');
        }
    };

    const visibleLists = useMemo(() => {
        const query = search.trim().toLowerCase();
        const pendingCount = (list) => (list.items || []).filter(item => item.status !== 'completed').length;
        return lists
            .filter(list => !query
                || list.title?.toLowerCase().includes(query)
                || (list.items || []).some(item => item.title?.toLowerCase().includes(query))
            )
            .sort((a, b) => pendingCount(b) - pendingCount(a));
    }, [lists, search]);

    const replaceList = (updatedList) => {
        setLists(current => current.map(list => list._id === updatedList._id ? updatedList : list));
    };

    const createList = async (event) => {
        event.preventDefault();
        const title = listTitle.trim();
        if (!title) return;
        setCreating(true);
        try {
            const response = await adminWorkTaskAPI.create({ title });
            setLists(current => [response.data.data, ...current]);
            setListTitle('');
            setShowCreateModal(false);
            showToast.success('Success', 'List create ho gayi.');
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'List create nahi ho saki.');
        } finally {
            setCreating(false);
        }
    };

    const openRenameModal = (list) => {
        setRenameListId(list._id);
        setRenameTitle(list.title || '');
        setMenuListId('');
    };

    const closeRenameModal = () => {
        setRenameListId('');
        setRenameTitle('');
    };

    const renameList = async (event) => {
        event.preventDefault();
        const title = renameTitle.trim();
        if (!title) {
            showToast.error('Error', 'List title khali nahi ho sakta.');
            return;
        }
        const list = lists.find(item => item._id === renameListId);
        if (!list || title === list.title) {
            closeRenameModal();
            return;
        }
        setRenaming(true);
        try {
            const response = await adminWorkTaskAPI.update(renameListId, { title });
            replaceList(response.data.data);
            closeRenameModal();
            showToast.success('Success', 'List rename ho gayi.');
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'List rename nahi ho saki.');
        } finally {
            setRenaming(false);
        }
    };

    const deleteList = async (list) => {
        if (!window.confirm(`"${list.title}" aur iske tamam tasks delete karne hain?`)) return;
        try {
            await adminWorkTaskAPI.delete(list._id);
            setLists(current => current.filter(item => item._id !== list._id));
            setMenuListId('');
            showToast.success('Success', 'List delete ho gayi.');
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'List delete nahi ho saki.');
        }
    };

    const openAddTask = (listId) => {
        setAddingToListId(listId);
        setNewTaskTitle('');
        setMenuListId('');
    };

    const createTask = async (event, listId) => {
        event.preventDefault();
        const title = newTaskTitle.trim();
        if (!title) return;
        setSavingId(`new-${listId}`);
        try {
            const response = await adminWorkTaskAPI.createItem(listId, { title });
            replaceList(response.data.data);
            setNewTaskTitle('');
            setAddingToListId('');
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'Task add nahi ho saka.');
        } finally {
            setSavingId('');
        }
    };

    const getDraft = (item) => drafts[item._id] || {
        description: item.description || '',
        status: item.status || 'pending'
    };

    const updateDraft = (item, changes) => {
        setDrafts(current => ({
            ...current,
            [item._id]: { ...getDraft(item), ...changes }
        }));
    };

    const updateTask = async (list, item, changes) => {
        const key = `${list._id}-${item._id}`;
        if (savingRef.current === key) return;
        savingRef.current = key;
        setSavingId(item._id);
        try {
            const response = await adminWorkTaskAPI.updateItem(list._id, item._id, changes);
            replaceList(response.data.data);
            setDrafts(current => {
                const next = { ...current };
                delete next[item._id];
                return next;
            });
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'Task update nahi ho saka.');
        } finally {
            savingRef.current = '';
            setSavingId('');
        }
    };

    const toggleTask = (list, item) => {
        if (editingTaskId === item._id) return;
        updateTask(list, item, {
            status: item.status === 'completed' ? 'pending' : 'completed'
        });
    };

    const startEditTask = (item) => {
        setEditingTaskId(item._id);
        setExpandedTaskId(item._id);
        updateDraft(item, {
            title: item.title || '',
            description: item.description || '',
            status: item.status || 'pending'
        });
    };

    const cancelEditTask = (item) => {
        setEditingTaskId('');
        setDrafts(current => {
            const next = { ...current };
            delete next[item._id];
            return next;
        });
    };

    const saveEditTask = async (list, item) => {
        const draft = getDraft(item);
        const title = (draft.title || '').trim();
        if (!title) {
            showToast.error('Error', 'Task title khali nahi ho sakta.');
            return;
        }
        const changes = {};
        if (title !== item.title) changes.title = title;
        if ((draft.description || '') !== (item.description || '')) changes.description = draft.description || '';
        if (Object.keys(changes).length === 0) {
            cancelEditTask(item);
            return;
        }
        await updateTask(list, item, changes);
        setEditingTaskId('');
    };

    const deleteTask = async (list, item) => {
        if (!window.confirm(`"${item.title}" delete karna hai?`)) return;
        try {
            const response = await adminWorkTaskAPI.deleteItem(list._id, item._id);
            replaceList(response.data.data);
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'Task delete nahi ho saka.');
        }
    };

    const openShareModal = (listId) => {
        setShareListId(listId);
        setShareQuery('');
        setShareResults([]);
        setMenuListId('');
    };

    const searchUsersForShare = useCallback((query) => {
        setShareQuery(query);
        if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
        if (!query.trim()) { setShareResults([]); return; }
        shareTimerRef.current = setTimeout(async () => {
            setShareSearching(true);
            try {
                const response = await userAPI.search(query.trim(), 'teacher');
                setShareResults(response.data.data || []);
            } catch {
                setShareResults([]);
            } finally {
                setShareSearching(false);
            }
        }, 300);
    }, []);

    const addUserToList = async (userId) => {
        if (!shareListId) return;
        setShareAdding(userId);
        try {
            const response = await adminWorkTaskAPI.share(shareListId, userId);
            replaceList(response.data.data);
            showToast.success('Success', 'User add ho gaya.');
            setShareResults(current => current.filter(u => u._id !== userId));
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'User add nahi ho saka.');
        } finally {
            setShareAdding('');
        }
    };

    const closeShareModal = () => {
        setShareListId('');
        setShareQuery('');
        setShareResults([]);
    };

    const openRemoveUserModal = (listId) => {
        setRemoveUserId(listId);
        setMenuListId('');
    };

    const removeUserFromList = async (listId, userId) => {
        setRemovingUserId(userId);
        try {
            const response = await adminWorkTaskAPI.unshare(listId, userId);
            replaceList(response.data.data);
            showToast.success('Success', 'User remove ho gaya.');
        } catch (error) {
            showToast.error('Error', error.response?.data?.message || 'User remove nahi ho saka.');
        } finally {
            setRemovingUserId('');
        }
    };

    const closeRemoveUserModal = () => {
        setRemoveUserId('');
    };

    if (loading) return <Loader message="Loading work lists..." />;

    return (
        <div className="min-h-full min-w-0 w-full">
            <div className="w-full min-w-0">

                <PageHeader
                    title="Work Tasks"
                    subtitle="Your lists, tasks and team progress."
                    icon={ListChecks}
                    className="mb-5"
                    actionsClassName="w-full lg:flex-1 lg:min-w-0"
                    actions={
                        <>
                            <div className="relative w-full sm:flex-1">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                <input
                                    aria-label="Search work lists"
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                    placeholder="Search lists or tasks..."
                                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-9 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-orange-400 focus:bg-white focus:ring-2 focus:ring-orange-500/15 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-orange-500/50 dark:focus:bg-white/10"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        aria-label="Clear search"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 transition-colors hover:bg-gray-200 hover:text-gray-600 dark:hover:bg-white/10 dark:hover:text-white"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>
                            {canCreate && (
                                <button
                                    onClick={() => { setListTitle(''); setShowCreateModal(true); }}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-sm font-black text-white shadow-lg shadow-orange-500/25 transition-all hover:from-orange-600 hover:to-amber-600 hover:shadow-xl hover:shadow-orange-500/30 active:scale-95"
                                >
                                    <ListPlus className="h-4 w-4" strokeWidth={2.5} /> Create List
                                </button>
                            )}
                        </>
                    }
                />

                <div className={`mb-5 grid grid-cols-3 gap-2 sm:gap-3 ${showcaseAccess ? 'lg:grid-cols-6' : ''}`}>
                    {[
                        { label: 'Lists', value: lists.length, color: 'text-blue-600 dark:text-blue-400' },
                        { label: 'Pending', value: lists.reduce((total, list) => total + (list.items || []).filter(item => item.status !== 'completed').length, 0), color: 'text-amber-600 dark:text-amber-400' },
                        { label: 'Completed', value: lists.reduce((total, list) => total + (list.items || []).filter(item => item.status === 'completed').length, 0), color: 'text-emerald-600 dark:text-emerald-400' },
                        ...(showcaseAccess ? [
                            { label: 'Students', value: countIncomplete('students', showcase.students), color: 'text-indigo-600 dark:text-indigo-400' },
                            { label: 'Interns', value: countIncomplete('interns', showcase.interns), color: 'text-purple-600 dark:text-purple-400' },
                            { label: 'Teachers', value: countIncomplete('teachers', showcase.teachers), color: 'text-rose-600 dark:text-rose-400' },
                        ] : []),
                    ].map(stat => (
                        <div key={stat.label} className="rounded-xl border border-gray-200 bg-white px-3 py-3 dark:border-white/10 dark:bg-[#141418] sm:px-4">
                            <p className={`text-xl font-bold tabular-nums sm:text-2xl ${stat.color}`}>{stat.value}</p>
                            <p className="mt-1 text-[11px] sm:text-xs font-medium text-gray-500 dark:text-gray-400">{stat.label}</p>
                        </div>
                    ))}
                </div>

                {showcaseAccess && (
                    <section className="mb-5 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#141418] sm:p-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-base font-bold text-gray-900 dark:text-white">Interns, Students &amp; Teachers</h2>
                                <p className="text-xs text-gray-500 dark:text-gray-400">Sirf active aur fee-verified students/interns aur jin teachers ko subject assign hua hai.</p>
                            </div>
                            <div className="flex items-center gap-2">
                                {showcaseLoading && <span className="text-xs font-semibold text-gray-400">Loading...</span>}
                                {isAdmin && (
                                    <div className="relative">
                                        <button
                                            type="button"
                                            aria-label="Showcase menu"
                                            onClick={() => setScMenuOpen(open => !open)}
                                            className="rounded-full p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"
                                        >
                                            <MoreVertical className="h-5 w-5" />
                                        </button>
                                        {scMenuOpen && (
                                            <div className="absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-gray-900">
                                                <button
                                                    type="button"
                                                    onClick={() => { setScMenuOpen(false); openShowcaseShare(); }}
                                                    className="w-full px-4 py-2.5 text-left text-sm font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                                                >
                                                    Add user
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => { setScMenuOpen(false); setScRemoveOpen(true); }}
                                                    className="w-full px-4 py-2.5 text-left text-sm font-semibold text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-500/10"
                                                >
                                                    Remove user
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                        {sharedWith.length > 0 && (
                            <div className="mb-3 flex flex-wrap gap-1.5">
                                {sharedWith.map(member => {
                                    const memberId = member._id || member;
                                    return (
                                        <span key={memberId} className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                                            <ProfileAvatar src={member.photo} name={member.name || 'User'} size="xs" border="border border-blue-300 dark:border-blue-500/30" />
                                            {member.name || 'User'} · {memberLabel(member)}
                                            {isAdmin && (
                                                <button
                                                    type="button"
                                                    aria-label="Remove user"
                                                    onClick={() => removeShowcaseUser(memberId)}
                                                    className="ml-0.5 rounded-full p-0.5 text-blue-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            )}
                                        </span>
                                    );
                                })}
                            </div>
                        )}
                        <div className="grid grid-cols-1 gap-4">
                            {[
                                { key: 'interns', label: 'Interns', items: showcase.interns },
                                { key: 'students', label: 'Students', items: showcase.students },
                                { key: 'teachers', label: 'Teachers', items: showcase.teachers },
                            ].map(column => {
                                const checkOptions = column.key === 'students'
                                    ? POST_CHECK_OPTIONS.filter(option => option.key !== 'offerLetter')
                                    : POST_CHECK_OPTIONS;
                                const isColumnOpen = !showcaseCollapsed[column.key];
                                const isPersonDone = (person) => checkOptions.every(option => person.postChecks?.[option.key]);
                                const activeRows = column.items.filter(person => !isPersonDone(person));
                                const doneRows = column.items.filter(isPersonDone);
                                const isCompletedOpen = Boolean(completedOpen[`showcase-${column.key}`]);

                                const renderRow = (person) => (
                                    <tr key={person._id} className="hover:bg-gray-50 dark:hover:bg-white/[0.03]">
                                        <td className="px-3 py-2">
                                            <div className="flex min-w-[160px] items-center gap-2.5">
                                                <ProfileAvatar src={person.photo} name={person.name || 'User'} size="xs" border="border border-gray-200 dark:border-white/10" />
                                                <div className="min-w-0">
                                                    <p className="truncate text-xs font-bold text-gray-900 dark:text-white sm:text-sm">{person.name}</p>
                                                    {person.rollNo ? (
                                                        <p className="text-[10px] font-black leading-tight text-primary">#{person.rollNo}</p>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                                            <span className="block break-words" title={person.subject || ''}>{person.subject || '—'}</span>
                                        </td>
                                        {checkOptions.map(option => (
                                            <td key={option.key} className="px-2 py-2 text-center">
                                                <input
                                                    type="checkbox"
                                                    title={option.label}
                                                    checked={Boolean(person.postChecks?.[option.key])}
                                                    onChange={() => togglePostCheck(person._id, option.key)}
                                                    disabled={savingCheck === `${person._id}-${option.key}`}
                                                    className="h-4 w-4 cursor-pointer accent-emerald-500 disabled:opacity-50"
                                                />
                                            </td>
                                        ))}
                                        <td className="px-2 py-2">
                                            <textarea
                                                rows={1}
                                                title="Msg (Enter = nayi line, copy karne par bhi waisa hi rahega)"
                                                maxLength={300}
                                                defaultValue={person.postChecks?.note || ''}
                                                placeholder="Msg... (Enter = nayi line)"
                                                onBlur={event => savePostNote(person._id, event.target.value)}
                                                disabled={savingCheck === `${person._id}-note`}
                                                ref={el => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }}
                                                onChange={event => {
                                                    event.target.style.height = 'auto';
                                                    event.target.style.height = `${event.target.scrollHeight}px`;
                                                }}
                                                className="w-36 max-h-24 resize-none overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs leading-relaxed text-gray-800 outline-none transition-colors focus:border-primary disabled:opacity-60 dark:border-white/10 dark:bg-black/20 dark:text-white"
                                            />
                                        </td>
                                    </tr>
                                );

                                const tableHead = (
                                    <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-[#1b1b20]">
                                        <tr className="text-[10px] font-black uppercase tracking-wide text-gray-400 dark:text-gray-500">
                                            <th className="px-3 py-2.5">Name</th>
                                            <th className="px-3 py-2.5">Subject</th>
                                            {checkOptions.map(option => (
                                                <th key={option.key} title={option.label} className="px-2 py-2.5 text-center">{option.short}</th>
                                            ))}
                                            <th className="px-2 py-2.5">Msg</th>
                                        </tr>
                                    </thead>
                                );

                                const totalCols = 2 + checkOptions.length + 1;

                                return (
                                <div key={column.key} className="min-w-0 rounded-xl border border-gray-100 bg-gray-50/70 p-3 dark:border-white/5 dark:bg-white/[0.03]">
                                    <div className="mb-3 flex items-center justify-between gap-2">
                                        <button
                                            type="button"
                                            aria-expanded={isColumnOpen}
                                            onClick={() => setShowcaseCollapsed(current => ({ ...current, [column.key]: !current[column.key] }))}
                                            className="flex min-w-0 items-center gap-1.5 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-white dark:hover:bg-white/10"
                                        >
                                            {isColumnOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />}
                                            <h3 className="truncate text-sm font-black text-gray-900 dark:text-white">{column.label}</h3>
                                        </button>
                                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-gray-500 shadow-sm dark:bg-white/10 dark:text-gray-300">{activeRows.length}</span>
                                    </div>
                                    {isColumnOpen && (
                                    <>
                                    <div className="max-h-96 overflow-auto rounded-lg border border-gray-100 bg-white dark:border-white/5 dark:bg-[#141418]">
                                        <table className="w-full text-left">
                                            {tableHead}
                                            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                                                {activeRows.length === 0 && (
                                                    <tr>
                                                        <td colSpan={totalCols} className="px-3 py-8 text-center text-xs text-gray-400">
                                                            {doneRows.length === 0 ? 'Koi record nahi' : 'Sab complete ho gaye — neeche Completed section dekhein'}
                                                        </td>
                                                    </tr>
                                                )}
                                                {activeRows.map(renderRow)}
                                            </tbody>
                                        </table>
                                    </div>
                                    {doneRows.length > 0 && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setCompletedOpen(current => ({ ...current, [`showcase-${column.key}`]: !current[`showcase-${column.key}`] }))}
                                                className="mt-2 flex w-full items-center gap-2 border-t border-gray-100 pt-3 text-left text-xs font-bold text-gray-700 dark:border-white/10 dark:text-white/80"
                                            >
                                                {isCompletedOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                                Completed ({doneRows.length})
                                            </button>
                                            {isCompletedOpen && (
                                                <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-gray-100 bg-white opacity-75 dark:border-white/5 dark:bg-[#141418]">
                                                    <table className="w-full text-left">
                                                        {tableHead}
                                                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                                                            {doneRows.map(renderRow)}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </>
                                    )}
                                    </>
                                    )}
                                </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {visibleLists.length === 0 ? (
                    <div className="rounded-3xl border-2 border-dashed border-gray-200 bg-white py-20 text-center dark:border-white/10 dark:bg-white/5">
                        <ListPlus className="mx-auto h-14 w-14 text-gray-300" />
                        <h2 className="mt-4 font-black text-gray-700 dark:text-white">Abhi koi list nahi hai</h2>
                        <p className="mt-1 text-sm text-gray-400">{canCreate ? 'Create List press karke pehli list banayein.' : 'Admin aapke sath koi list share karega.'}</p>
                    </div>
                ) : (
                    <div className="grid w-full min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {visibleLists.map(list => {
                            const activeItems = (list.items || []).filter(item => item.status !== 'completed');
                            const completedItems = (list.items || []).filter(item => item.status === 'completed');
                            const isCompletedOpen = Boolean(completedOpen[list._id]);
                            const canManage = isAdmin || list.isOwner;

                            return (
                                <section key={list._id} className="relative min-w-0 overflow-visible rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#141418] sm:p-5">
                                    <div className="mb-3 flex items-center justify-between gap-3">
                                        <h2 className="min-w-0 break-words text-base font-bold text-gray-900 dark:text-white">{list.title}</h2>
                                        {(canManage || isTeacher) && <div className="relative">
                                            <button onClick={() => setMenuListId(menuListId === list._id ? '' : list._id)} className="rounded-full p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10">
                                                <MoreVertical className="h-5 w-5" />
                                            </button>
                                            {menuListId === list._id && (
                                                <div className="absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-gray-900">
                                                    {canManage && <button onClick={() => openRenameModal(list)} className="w-full px-4 py-2.5 text-left text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:text-white/80 dark:hover:bg-white/5">Rename list</button>}
                                                    <button onClick={() => openShareModal(list._id)} className="w-full px-4 py-2.5 text-left text-sm font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10">Add user</button>
                                                    {canManage && list.sharedWith && list.sharedWith.length > 0 && <button onClick={() => openRemoveUserModal(list._id)} className="w-full px-4 py-2.5 text-left text-sm font-semibold text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-500/10">Remove user</button>}
                                                    {canManage && <button onClick={() => deleteList(list)} className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10">Delete list</button>}
                                                </div>
                                            )}
                                        </div>}
                                    </div>

                                    <div className="mb-4">
                                        <div className="mb-2 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                                            <span>{activeItems.length} pending</span>
                                            <span>{completedItems.length}/{(list.items || []).length} completed</span>
                                        </div>
                                        <div role="progressbar" aria-label={`${list.title} completion`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(completedItems.length / Math.max(1, (list.items || []).length) * 100)} className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                                            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${completedItems.length / Math.max(1, (list.items || []).length) * 100}%` }} />
                                        </div>
                                    </div>
                                    {list.sharedWith && list.sharedWith.length > 0 && (
                                        <div className="mb-4 flex flex-wrap gap-1.5">
                                            {list.sharedWith.map(member => (
                                                <span key={member._id || member} className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                                                    <ProfileAvatar src={member.photo} name={member.name || 'User'} size="xs" border="border border-primary/30" />
                                                    {member.name || 'User'} · {memberLabel(member)}
                                                    {canManage && (
                                                        <button onClick={() => removeUserFromList(list._id, member._id || member)} disabled={removingUserId === (member._id || member)} className="ml-0.5 rounded-full p-0.5 text-primary/60 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50">
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    )}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <button onClick={() => openAddTask(list._id)} className="mb-3 flex w-full min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-blue-200 bg-blue-50/60 px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-400">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-blue-500"><Plus className="h-4 w-4" /></span>
                                        Add a task
                                    </button>

                                    {addingToListId === list._id && (
                                        <form onSubmit={event => createTask(event, list._id)} className="mb-4 rounded-2xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                                            <textarea autoFocus required rows={3} value={newTaskTitle} onChange={event => setNewTaskTitle(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Task title... (Enter = add, Shift+Enter = nayi line)" className="w-full resize-y rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-blue-500 dark:border-white/10 dark:bg-black/30 dark:text-white" />
                                            <div className="mt-2 flex justify-end gap-2">
                                                <button type="button" onClick={() => setAddingToListId('')} className="px-3 py-2 text-xs font-bold text-gray-500">Cancel</button>
                                                <button disabled={savingId === `new-${list._id}`} className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-black text-white disabled:opacity-50">Add task</button>
                                            </div>
                                        </form>
                                    )}

                                    <div className="space-y-2">
                                        {activeItems.length === 0 && addingToListId !== list._id && (
                                            <p className="py-3 text-center text-xs text-gray-400">No active tasks</p>
                                        )}
                                        {activeItems.map(item => {
                                            const draft = getDraft(item);
                                            const expanded = expandedTaskId === item._id;
                                            return (
                                                <div key={item._id} className="rounded-xl hover:bg-gray-50 dark:hover:bg-white/[0.03]">
                                                    <div className="flex items-center gap-2 px-1 py-2">
                                                        <button onClick={() => toggleTask(list, item)} className="mt-0.5 h-5 w-5 shrink-0 text-gray-500 hover:text-blue-600">
                                                            <Circle className="h-5 w-5" />
                                                        </button>
                                                        {editingTaskId === item._id && item.canEdit ? (
                                                            <textarea
                                                                autoFocus
                                                                required
                                                                rows={1}
                                                                ref={el => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }}
                                                                value={draft.title || ''}
                                                                onChange={event => {
                                                                    updateDraft(item, { title: event.target.value });
                                                                    event.target.style.height = 'auto';
                                                                    event.target.style.height = `${event.target.scrollHeight}px`;
                                                                }}
                                                                onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); saveEditTask(list, item); } }}
                                                                placeholder="Task title..."
                                                                className="min-w-0 flex-1 resize-none rounded-lg border border-blue-300 bg-white px-2 py-1.5 text-sm font-medium text-gray-800 outline-none focus:border-blue-500 dark:border-blue-500/30 dark:bg-black/20 dark:text-white"
                                                            />
                                                        ) : (
                                                        <button onClick={() => { if (editingTaskId !== item._id) setExpandedTaskId(expanded ? '' : item._id); }} className="min-w-0 flex-1 text-left">
                                                            <p className="break-words text-sm font-medium text-gray-800 dark:text-white/90">{item.title}</p>
                                                            {item.description && !expanded && <p className="mt-0.5 truncate text-xs text-gray-400">{item.description}</p>}                                            {item.createdBy && (
                                                <div className="mt-1 flex items-center gap-1.5">
                                                    <ProfileAvatar src={item.createdBy.photo} name={item.createdBy.name || 'User'} size="xs" border="border border-gray-200 dark:border-white/10" />
                                                    <span className="truncate text-[10px] font-medium text-gray-500 dark:text-white/40">{item.createdBy.name || 'User'}</span>
                                                    {item.createdByRole === 'admin' && !item.createdBy.rollNo ? (
                                                        <span className="rounded-full bg-primary/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-primary">Admin</span>
                                                    ) : item.createdBy.rollNo ? (
                                                        <span className="text-[10px] text-gray-400">#{item.createdBy.rollNo}</span>
                                                    ) : null}
                                                </div>
                                            )}
                                                        </button>
                                                        )}
                                                        {item.canEdit && editingTaskId !== item._id && (
                                                            <button onClick={() => startEditTask(item)} title="Edit task" className="rounded p-1 text-gray-400 hover:text-blue-600">
                                                                <Pencil className="h-4 w-4" />
                                                            </button>
                                                        )}
                                                        <button onClick={() => { if (editingTaskId !== item._id) setExpandedTaskId(expanded ? '' : item._id); }} className="rounded p-1 text-gray-400">
                                                            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                                        </button>
                                                    </div>
                                                    {expanded && (
                                                        <div className="ml-8 space-y-2 border-l-2 border-gray-100 pb-3 pl-3 dark:border-white/10">
                                                            {item.canEdit ? (
                                                                <div className="space-y-2">
                                                                    {editingTaskId === item._id ? (
                                                                        <>
                                                                            <textarea rows={3} value={draft.description} onChange={event => updateDraft(item, { description: event.target.value })} placeholder="Description / notes..." className="w-full resize-none rounded-lg border border-gray-200 bg-gray-50 p-2.5 text-xs outline-none focus:border-primary dark:border-white/10 dark:bg-black/20 dark:text-white" />
                                                                            <div className="flex justify-end gap-2">
                                                                                <button onClick={() => cancelEditTask(item)} className="rounded-lg px-3 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 dark:text-white/50">Cancel</button>
                                                                                <button onClick={() => saveEditTask(list, item)} disabled={savingId === item._id} className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-black text-white hover:bg-blue-700 disabled:opacity-50">{savingId === item._id ? 'Saving...' : 'Save'}</button>
                                                                            </div>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <textarea rows={3} value={draft.description} onChange={event => updateDraft(item, { description: event.target.value })} placeholder="Description / notes..." className="w-full resize-none rounded-lg border border-gray-200 bg-gray-50 p-2.5 text-xs outline-none focus:border-primary dark:border-white/10 dark:bg-black/20 dark:text-white" />
                                                                            <div className="flex justify-end gap-2">
                                                                                <button onClick={() => startEditTask(item)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-600 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20">
                                                                                    <Pencil className="h-3.5 w-3.5" /> Edit
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => updateTask(list, item, { description: draft.description })}
                                                                                    disabled={savingId === item._id || (draft.description || '') === (item.description || '')}
                                                                                    className="rounded-lg bg-primary px-3 py-2 text-xs font-black text-white disabled:opacity-40"
                                                                                >
                                                                                    {savingId === item._id ? 'Saving...' : 'Save description'}
                                                                                </button>
                                                                                {item.canDelete && <button onClick={() => deleteTask(list, item)} className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><Trash2 className="h-4 w-4" /></button>}
                                                                            </div>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            ) : item.description ? (
                                                                <p className="rounded-lg bg-gray-50 p-2.5 text-xs text-gray-600 dark:bg-black/20 dark:text-white/70">{item.description}</p>
                                                            ) : null}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <button onClick={() => setCompletedOpen(current => ({ ...current, [list._id]: !current[list._id] }))} className="mt-4 flex w-full items-center gap-2 border-t border-gray-100 pt-4 text-left text-sm font-bold text-gray-700 dark:border-white/10 dark:text-white/80">
                                        {isCompletedOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                        Completed ({completedItems.length})
                                    </button>

                                    {isCompletedOpen && (
                                        <div className="mt-2 space-y-1">
                                            {completedItems.length === 0 ? (
                                                <p className="py-2 pl-6 text-xs text-gray-400">No completed tasks</p>
                                            ) : completedItems.map(item => (
                                                <div key={item._id} className="flex items-start gap-3 rounded-lg px-1 py-2 opacity-50">
                                                    <button onClick={() => toggleTask(list, item)} className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                                                        <Check className="h-3.5 w-3.5" strokeWidth={4} />
                                                    </button>
                                                    <p className="min-w-0 flex-1 break-words text-sm text-gray-600 line-through dark:text-white/60">{item.title}</p>
                                                    {item.canDelete && <button onClick={() => deleteTask(list, item)} className="rounded p-1 text-gray-400 hover:text-red-500"><Trash2 className="h-3.5 w-3.5" /></button>}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                )}
            </div>

            {showCreateModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={() => setShowCreateModal(false)}>
                    <form onSubmit={createList} onMouseDown={event => event.stopPropagation()} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">New List</p>
                                <h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">List ka title dein</h2>
                            </div>
                            <button type="button" onClick={() => setShowCreateModal(false)} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
                        </div>
                        <input autoFocus required maxLength={200} value={listTitle} onChange={event => setListTitle(event.target.value)} placeholder="Example: CEO Tasks" className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 dark:border-white/10 dark:bg-black/20 dark:text-white" />
                        {isTeacher && <p className="mt-3 text-xs text-gray-400 dark:text-white/40">Admin automatically is list mein add ho jayega. Baad mein "Add user" se aur teachers ko add kar sakte hain.</p>}
                        <div className="mt-5 flex justify-end gap-3">
                            <button type="button" onClick={() => setShowCreateModal(false)} className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold text-gray-600 dark:border-white/10 dark:text-white/70">Cancel</button>
                            <button disabled={creating} className="rounded-xl bg-primary px-5 py-3 text-sm font-black text-white disabled:opacity-60">{creating ? 'Creating...' : 'Create List'}</button>
                        </div>
                    </form>
                </div>
            )}

            {renameListId && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={closeRenameModal}>
                    <form onSubmit={renameList} onMouseDown={event => event.stopPropagation()} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">Rename List</p>
                                <h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">List ka naya title dein</h2>
                            </div>
                            <button type="button" onClick={closeRenameModal} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
                        </div>
                        <input autoFocus required maxLength={200} value={renameTitle} onChange={event => setRenameTitle(event.target.value)} placeholder="Example: CEO Tasks" className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 font-semibold outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 dark:border-white/10 dark:bg-black/20 dark:text-white" />
                        <div className="mt-5 flex justify-end gap-3">
                            <button type="button" onClick={closeRenameModal} className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold text-gray-600 dark:border-white/10 dark:text-white/70">Cancel</button>
                            <button disabled={renaming} className="rounded-xl bg-primary px-5 py-3 text-sm font-black text-white disabled:opacity-60">{renaming ? 'Saving...' : 'Save'}</button>
                        </div>
                    </form>
                </div>
            )}

            {shareListId && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={closeShareModal}>
                    <div onMouseDown={event => event.stopPropagation()} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-600">Add User</p>
                                <h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">User ko list mein add karein</h2>
                            </div>
                            <button onClick={closeShareModal} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
                        </div>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input autoFocus value={shareQuery} onChange={event => searchUsersForShare(event.target.value)} placeholder="Roll number, name ya email likhein..." className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-black/20 dark:text-white" />
                        </div>
                        <div className="mt-3 max-h-64 overflow-y-auto">
                            {shareSearching && <p className="py-4 text-center text-sm text-gray-400">Searching...</p>}
                            {!shareSearching && shareQuery && shareResults.length === 0 && (
                                <p className="py-4 text-center text-sm text-gray-400">Koi user nahi mila.</p>
                            )}
                            {shareResults.map(user => (
                                <button key={user._id} onClick={() => addUserToList(user._id)} disabled={shareAdding === user._id} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-50">
                                    <ProfileAvatar src={user.photo} name={user.name || 'User'} size="sm" border="border border-primary/30" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{user.name}</p>
                                        <p className="truncate text-xs text-gray-400">{memberLabel(user)} · {user.role}</p>
                                    </div>
                                    {shareAdding === user._id ? (
                                        <span className="text-xs text-blue-600">Adding...</span>
                                    ) : (
                                        <UserPlus className="h-4 w-4 shrink-0 text-gray-400" />
                                    )}
                                </button>
                            ))}
                        </div>
                        <div className="mt-4 flex justify-end">
                            <button onClick={closeShareModal} className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-600 dark:border-white/10 dark:text-white/70">Done</button>
                        </div>
                    </div>
                </div>
            )}

            {removeUserId && (() => {
                const list = lists.find(l => l._id === removeUserId);
                const members = list?.sharedWith || [];
                return (
                    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={closeRemoveUserModal}>
                        <div onMouseDown={event => event.stopPropagation()} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
                            <div className="mb-5 flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">Remove User</p>
                                    <h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">List se user remove karein</h2>
                                </div>
                                <button onClick={closeRemoveUserModal} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
                            </div>
                            <div className="max-h-64 overflow-y-auto">
                                {members.length === 0 ? (
                                    <p className="py-4 text-center text-sm text-gray-400">Koi user share nahi hai.</p>
                                ) : members.map(member => (
                                    <button key={member._id || member} onClick={() => removeUserFromList(removeUserId, member._id || member)} disabled={removingUserId === (member._id || member)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50">
                                        <ProfileAvatar src={member.photo} name={member.name || 'User'} size="sm" border="border border-primary/30" />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{member.name || 'User'}</p>
                                            <p className="truncate text-xs text-gray-400">{memberLabel(member)} · {member.role}</p>
                                        </div>
                                        {removingUserId === (member._id || member) ? (
                                            <span className="text-xs text-red-600">Removing...</span>
                                        ) : (
                                            <UserMinus className="h-4 w-4 shrink-0 text-red-400" />
                                        )}
                                    </button>
                                ))}
                            </div>
                            <div className="mt-4 flex justify-end">
                                <button onClick={closeRemoveUserModal} className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-600 dark:border-white/10 dark:text-white/70">Done</button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {showcaseShareOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={closeShowcaseShare}>
                    <div onMouseDown={event => event.stopPropagation()} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-600">Add User</p>
                                <h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">Teachers ko showcase share karein</h2>
                            </div>
                            <button onClick={closeShowcaseShare} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
                        </div>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input
                                autoFocus
                                value={scShareQuery}
                                onChange={event => searchShowcaseShare(event.target.value)}
                                placeholder="Roll number, name ya email likhein..."
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-black/20 dark:text-white"
                            />
                        </div>
                        <div className="mt-3 max-h-64 overflow-y-auto">
                            {scShareSearching && <p className="py-4 text-center text-sm text-gray-400">Searching...</p>}
                            {!scShareSearching && scShareQuery && scShareResults.length === 0 && (
                                <p className="py-4 text-center text-sm text-gray-400">Koi user nahi mila ya pehle se share hai.</p>
                            )}
                            {scShareResults.map(member => (
                                <button
                                    key={member._id}
                                    onClick={() => addShowcaseUser(member._id)}
                                    disabled={scShareAdding === member._id}
                                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-50"
                                >
                                    <ProfileAvatar src={member.photo} name={member.name || 'User'} size="sm" border="border border-primary/30" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{member.name}</p>
                                        <p className="truncate text-xs text-gray-400">{memberLabel(member)} · {member.role}</p>
                                    </div>
                                    {scShareAdding === member._id ? (
                                        <span className="text-xs text-blue-600">Adding...</span>
                                    ) : (
                                        <UserPlus className="h-4 w-4 shrink-0 text-gray-400" />
                                    )}
                                </button>
                            ))}
                        </div>
                        <div className="mt-4 flex justify-end">
                            <button onClick={closeShowcaseShare} className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-600 dark:border-white/10 dark:text-white/70">Done</button>
                        </div>
                    </div>
                </div>
            )}

            {scRemoveOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={() => setScRemoveOpen(false)}>
                    <div onMouseDown={event => event.stopPropagation()} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">Remove User</p>
                                <h2 className="mt-1 text-xl font-black text-gray-900 dark:text-white">List se user remove karein</h2>
                            </div>
                            <button onClick={() => setScRemoveOpen(false)} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
                        </div>
                        <div className="max-h-64 overflow-y-auto">
                            {sharedWith.length === 0 ? (
                                <p className="py-4 text-center text-sm text-gray-400">Koi user share nahi hai.</p>
                            ) : sharedWith.map(member => {
                                const memberId = member._id || member;
                                return (
                                    <div key={memberId} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-red-50 dark:hover:bg-red-500/10">
                                        <ProfileAvatar src={member.photo} name={member.name || 'User'} size="sm" border="border border-primary/30" />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{member.name || 'User'}</p>
                                            <p className="truncate text-xs text-gray-400">{memberLabel(member)} · {member.role}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeShowcaseUser(memberId)}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-black text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400"
                                        >
                                            <UserMinus className="h-3.5 w-3.5" /> Remove
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="mt-4 flex justify-end">
                            <button onClick={() => setScRemoveOpen(false)} className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-600 dark:border-white/10 dark:text-white/70">Done</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminWorkLists;
