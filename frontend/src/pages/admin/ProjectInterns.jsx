import { useState, useEffect } from 'react';
import { Users, UserPlus, Plus, Minus, Check, Pencil, Trash2, Loader2, Filter, Hourglass, Clock, CheckCircle2, SquareCheck, Github, Globe, Palette, Smartphone, AppWindow, Monitor, Code, Image, Video, Puzzle, Terminal, Brain, Search, Bug, Layers } from 'lucide-react';
import PageHeader from '../../components/shared/PageHeader';
import Reveal from '../../components/shared/Reveal';
import Modal from '../../components/ui/Modal';
import AssignScreenButton from '../../components/admin/AssignScreenButton';
import { internProjectAPI } from '../../services/api';
import { showToast } from '../../utils/customToast';

const DEFAULT_CATEGORIES = ['Website', 'UI/UX', 'Mobile App', 'WebApp', 'Software', 'Graphic', 'Video', 'Extension', 'Python', 'AI & ML', 'SEO', 'Testing'];

// Icon per category for filter chips
const CATEGORY_ICONS = {
    'Website': Globe,
    'UI/UX': Palette,
    'Mobile App': Smartphone,
    'WebApp': AppWindow,
    'Software': Code,
    'Graphic': Image,
    'Video': Video,
    'Extension': Puzzle,
    'Python': Terminal,
    'AI & ML': Brain,
    'SEO': Search,
    'Testing': Bug
};

// Status flow: waiting (not started) -> processing -> pending -> completed
const STATUS_META = {
    waiting: { label: 'Waiting', Icon: Hourglass, chip: 'bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-slate-300', active: 'border-gray-400 bg-gray-100 text-gray-600 dark:border-gray-500 dark:bg-gray-500/15 dark:text-gray-300', spin: false },
    processing: { label: 'Working', Icon: Loader2, chip: 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300', active: 'border-blue-500 bg-blue-100 text-blue-600 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-300', spin: true },
    pending: { label: 'Verify', Icon: Clock, chip: 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300', active: 'border-amber-500 bg-amber-100 text-amber-600 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-300', spin: true },
    completed: { label: 'Completed', Icon: SquareCheck, chip: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300', active: 'border-emerald-500 bg-emerald-100 text-emerald-600 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300', spin: false }
};
const STATUS_ORDER = ['waiting', 'processing', 'pending', 'completed'];
const STATUS_INACTIVE = 'border-gray-200 bg-white text-gray-500 hover:border-gray-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400';

const selectedOf = (counts, categories) => categories.filter(category => (counts[category] || 0) > 0);

const ProjectInterns = () => {
    const [open, setOpen] = useState(false);
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ title: '', description: '', counts: {} });
    const [editingId, setEditingId] = useState(null);
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [detail, setDetail] = useState(null); // { entryId, linkKey, label, title, description }
    const [detailSaving, setDetailSaving] = useState(false);
    const [customCategories, setCustomCategories] = useState([]); // user-added categories
    const [newCategory, setNewCategory] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    // Default + custom + jo categories pehle se kisi project mein save ho chuki hain
    const availableCategories = (() => {
        const set = new Set(DEFAULT_CATEGORIES);
        customCategories.forEach(category => set.add(category));
        entries.forEach(entry => (entry.categories || []).forEach(category => set.add(category)));
        return [...set];
    })();

    const editingEntry = editingId ? entries.find(entry => entry._id === editingId) : null;

    const getGithubLinkCount = (category) => {
        if (!editingEntry) return 0;
        return Object.entries(editingEntry.links || {}).filter(([key, value]) => (
            (key === category || key.startsWith(`${category}#`))
            && typeof value?.github === 'string'
            && value.github.trim()
        )).length;
    };

    const getFilledTitleCount = (category) => {
        if (!editingEntry) return 0;
        return Object.entries(editingEntry.details || {}).filter(([key, value]) => (
            (key === category || key.startsWith(`${category}#`))
            && typeof value?.title === 'string'
            && value.title.trim()
        )).length;
    };

    const getCategoryMinimum = (category) => Math.max(
        getGithubLinkCount(category),
        getFilledTitleCount(category)
    );


    const loadEntries = async (silent = false) => {
        try {
            const res = await internProjectAPI.getAll();
            setEntries(res.data.data || []);
        } catch (err) {
            console.error('Error loading projects:', err);
            if (!silent) showToast.error('Error', err.response?.data?.message || 'Failed to load projects');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadEntries(); }, []);

    // Auto-refresh: teacher assign / intern submit / grade kare to status live dikhe
    useEffect(() => {
        const interval = setInterval(() => loadEntries(true), 8000);
        const onFocus = () => loadEntries(true);
        window.addEventListener('focus', onFocus);
        return () => { clearInterval(interval); window.removeEventListener('focus', onFocus); };
    }, []);

    const toggleCategory = (category) => {
        const minimum = getCategoryMinimum(category);
        if (minimum > 0 && (form.counts[category] || 0) > 0) {
            showToast.error('Filled slots protected', `${category} category mein ${minimum} filled slot${minimum > 1 ? 's hain' : ' hai'}. Empty/extra slots remove kar sakte hain.`);
            return;
        }
        setForm(prev => ({
            ...prev,
            counts: { ...prev.counts, [category]: (prev.counts[category] || 0) > 0 ? 0 : 1 }
        }));
    };

    const setCategoryCount = (category, value) => {
        const minimum = getCategoryMinimum(category);
        const requestedCount = Math.max(0, Math.min(99, parseInt(value, 10) || 0));
        const count = Math.max(requestedCount, minimum);
        if (requestedCount < minimum) {
            showToast.error('Filled slots protected', `${category} category mein ${minimum} filled slot${minimum > 1 ? 's hain' : ' hai'}, is se kam count allowed nahi.`);
        }
        setForm(prev => ({ ...prev, counts: { ...prev.counts, [category]: count } }));
    };

    const openNew = () => {
        setForm({ title: '', description: '', counts: {} });
        setEditingId(null);
        setNewCategory('');
        setOpen(true);
    };

    // Naya custom category add karo
    const addCategory = () => {
        const name = newCategory.trim();
        if (!name) return;
        if (availableCategories.some(category => category.toLowerCase() === name.toLowerCase())) {
            showToast.error('Exists', 'Yeh category pehle se maujood hai');
            return;
        }
        setCustomCategories(prev => [...prev, name]);
        setForm(prev => ({ ...prev, counts: { ...prev.counts, [name]: 1 } }));
        setNewCategory('');
        showToast.success('Added', `"${name}" category added`);
    };

    const openEdit = (entry) => {
        setForm({ title: entry.title, description: entry.description || '', counts: { ...(entry.counts || {}) } });
        setEditingId(entry._id);
        setOpen(true);
    };

    const confirmRemoveEntry = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await internProjectAPI.delete(deleteTarget._id);
            showToast.success('Success', 'Group deleted');
            setDeleteTarget(null);
            loadEntries();
        } catch (err) {
            showToast.error('Error', err.response?.data?.message || 'Failed to delete group');
        } finally {
            setDeleting(false);
        }
    };

    const save = async () => {
        const categories = selectedOf(form.counts, availableCategories);
        if (!form.title.trim() || !categories.length) return;
        if (duplicateGroupTitle) {
            showToast.error('Duplicate group', `"${form.title.trim()}" naam ka group pehle se bana hua hai`);
            return;
        }
        setSaving(true);
        try {
            const payload = {
                title: form.title.trim(),
                description: form.description,
                counts: { ...form.counts },
                categories
            };
            if (editingId) {
                await internProjectAPI.update(editingId, payload);
                showToast.success('Success', 'Group updated');
            } else {
                await internProjectAPI.create(payload);
                showToast.success('Success', 'Group saved permanently');
            }
            setOpen(false);
            setEditingId(null);
            loadEntries();
        } catch (err) {
            showToast.error('Error', err.response?.data?.message || 'Failed to save project');
        } finally {
            setSaving(false);
        }
    };

    const allSelected = availableCategories.every(category => (form.counts[category] || 0) > 0);
    const normalizedGroupTitle = form.title.trim().toLowerCase();
    const duplicateGroupTitle = normalizedGroupTitle
        ? entries.find(entry =>
            entry._id !== editingId
            && (entry.title || '').trim().toLowerCase() === normalizedGroupTitle
        )
        : null;

    // Table filter: category aur search dono apply karke matching projects show karo
    const normalizedSearch = searchQuery.trim().toLowerCase();
    const filteredEntries = entries.filter(entry => {
        const matchesCategory = categoryFilter === 'all'
            || (entry.categories || []).includes(categoryFilter);
        const matchesSearch = !normalizedSearch
            || (entry.title || '').toLowerCase().includes(normalizedSearch)
            || (entry.description || '').toLowerCase().includes(normalizedSearch);
        return matchesCategory && matchesSearch;
    });

    // Open dialog to add/edit this category's own title + description
    const openDetail = (entry, linkKey, label) => {
        const saved = entry.details?.[linkKey] || {};
        const savedLinks = entry.links?.[linkKey] || {};
        setDetail({
            entryId: entry._id,
            linkKey,
            label,
            title: saved.title || '',
            description: saved.description || '',
            status: saved.status || 'waiting',
            github: savedLinks.github || '',
            live: savedLinks.live || ''
        });
    };

    const saveDetail = async () => {
        if (!detail) return;
        setDetailSaving(true);
        try {
            const entry = entries.find(item => item._id === detail.entryId);
            const nextDetails = {
                ...(entry?.details || {}),
                [detail.linkKey]: { title: detail.title.trim(), description: detail.description, status: detail.status || 'waiting' }
            };
            const nextLinks = {
                ...(entry?.links || {}),
                [detail.linkKey]: {
                    github: detail.github.trim(),
                    live: detail.live.trim()
                }
            };
            await internProjectAPI.update(detail.entryId, { details: nextDetails, links: nextLinks });
            showToast.success('Success', 'Details saved');
            setDetail(null);
            loadEntries();
        } catch (err) {
            showToast.error('Error', err.response?.data?.message || 'Failed to save details');
        } finally {
            setDetailSaving(false);
        }
    };

    return (
        <div className="p-4 md:p-6 space-y-6">
            <PageHeader
                title="Project List"
                subtitle="Intern projects, tasks and progress tracking."
                icon={Users}
                actions={
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <AssignScreenButton screenId="intern_project_list" />
                        <button onClick={openNew} className="px-3 sm:px-4 py-2.5 sm:py-3 bg-primary text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap">
                            <Plus className="w-4 h-4" /> Add Group
                        </button>
                    </div>
                }
            />

            <Reveal delay={0.05}>
                {loading ? (
                    <div className="flex items-center justify-center gap-2 rounded-2xl border border-gray-100 bg-white p-12 text-sm font-bold text-gray-400 dark:border-slate-700 dark:bg-slate-900">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading projects...
                    </div>
                ) : entries.length ? (
                    <div className="space-y-4">
                        {/* Category filter chips/tabs — sab ek hi row mein */}
                        <div className="rounded-2xl border border-gray-100 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                            <div className="mb-3 flex items-center gap-2">
                                <div className="relative w-full flex-1">
                                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="search"
                                        value={searchQuery}
                                        onChange={(event) => setSearchQuery(event.target.value)}
                                        placeholder="Search group name..."
                                        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-9 text-xs font-bold text-gray-700 outline-none transition-colors placeholder:text-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/10 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[10px] font-black text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-slate-700"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-2 overflow-x-auto pb-1">
                                <button
                                    type="button"
                                    onClick={() => setCategoryFilter('all')}
                                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-black uppercase tracking-wider transition-colors ${
                                        categoryFilter === 'all'
                                            ? 'bg-primary text-white shadow-sm'
                                            : 'border border-gray-200 bg-gray-50 text-gray-600 hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
                                    }`}
                                >
                                    <Layers className="h-3.5 w-3.5" />
                                    All Categories ({entries.length})
                                </button>
                                {availableCategories.map(category => {
                                    const count = entries.filter(entry => (entry.categories || []).includes(category)).length;
                                    if (!count) return null;
                                    const active = categoryFilter === category;
                                    const CategoryIcon = CATEGORY_ICONS[category] || Layers;
                                    return (
                                        <button
                                            key={category}
                                            type="button"
                                            onClick={() => setCategoryFilter(active ? 'all' : category)}
                                            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-black uppercase tracking-wider transition-colors ${
                                                active
                                                    ? 'bg-primary text-white shadow-sm'
                                                    : 'border border-gray-200 bg-gray-50 text-gray-600 hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
                                            }`}
                                        >
                                            <CategoryIcon className="h-3.5 w-3.5" />
                                            {category} ({count})
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {filteredEntries.length ? (
                    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-left text-gray-500 dark:bg-slate-800">
                                    <tr className="text-[10px] font-black uppercase tracking-wider">
                                        <th className="w-14 px-4 py-3">#</th>
                                        <th className="w-32 px-4 py-3">Group</th>
                                        <th className="px-4 py-3">Categories</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="[&>tr+tr]:border-t-2 [&>tr+tr]:border-primary/15 dark:[&>tr+tr]:border-primary/25">
                                    {filteredEntries.map((entry, index) => (
                                        <tr key={entry._id} className="hover:bg-gray-50 dark:hover:bg-slate-800/60">
                                            <td className="px-4 py-3 text-xs font-bold text-gray-400">{index + 1}</td>
                                            <td className="w-32 max-w-32 px-4 py-3 align-top">
                                                <p className="break-words text-sm font-black leading-5 text-gray-900 [overflow-wrap:anywhere] dark:text-white">
                                                    {entry.title}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex flex-wrap gap-2">
                                                    {entry.categories.flatMap(category => {
                                                        // Filter select hone par sirf usi category ka box dikhaye
                                                        if (categoryFilter !== 'all' && categoryFilter !== category) return [];
                                                        const count = Math.max(1, entry.counts?.[category] || 1);
                                                        return Array.from({ length: count }, (_, instance) => {
                                                            const linkKey = instance === 0 ? category : `${category}#${instance}`;
                                                            const githubLink = entry.links?.[linkKey]?.github;
                                                            const liveLink = entry.links?.[linkKey]?.live;
                                                            const label = count > 1 ? `${category} ${instance + 1}` : category;
                                                            const info = entry.details?.[linkKey] || {};
                                                            const status = STATUS_META[info.status] ? info.status : 'waiting';
                                                            const meta = STATUS_META[status];
                                                            const StatusIcon = meta.Icon;
                                                            return (
                                                                <div
                                                                    key={linkKey}
                                                                    onClick={() => openDetail(entry, linkKey, label)}
                                                                    title="Click to add/edit title & description"
                                                                    className="w-40 cursor-pointer rounded-xl border border-gray-100 bg-gray-50 p-2 transition-colors hover:border-primary/50 hover:bg-primary/5 dark:border-slate-700 dark:bg-slate-800/60"
                                                                >
                                                                    <div className="flex items-center justify-between gap-1">
                                                                        <p className="truncate text-[9px] font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                                                                            {label}
                                                                        </p>
                                                                        <span
                                                                            title={meta.label}
                                                                            className={`flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase ${meta.chip}`}
                                                                        >
                                                                            <StatusIcon className={`h-2.5 w-2.5 ${meta.spin ? 'animate-spin' : ''}`} />
                                                                            {meta.label}
                                                                        </span>
                                                                    </div>
                                                                    {info.title && (
                                                                        <p className="mt-1 truncate text-[10px] font-black text-gray-800 dark:text-white">{info.title}</p>
                                                                    )}
                                                                    {/* Link sirf tabhi dikhao jab uska URL add ho chuka ho */}
                                                                    {(githubLink || liveLink) && (
                                                                        <div className="mt-1.5 flex gap-1">
                                                                            {githubLink && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={event => { event.stopPropagation(); window.open(githubLink, '_blank', 'noopener,noreferrer'); }}
                                                                                    title={githubLink}
                                                                                    className="rounded-md bg-slate-900 px-2 py-1 text-[9px] font-black text-white transition-colors hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600"
                                                                                >
                                                                                    Github
                                                                                </button>
                                                                            )}
                                                                            {liveLink && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={event => { event.stopPropagation(); window.open(liveLink, '_blank', 'noopener,noreferrer'); }}
                                                                                    title={liveLink}
                                                                                    className="rounded-md bg-emerald-600 px-2 py-1 text-[9px] font-black text-white transition-colors hover:bg-emerald-500"
                                                                                >
                                                                                    Live
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        });
                                                    })}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-1">
                                                    <button onClick={() => openEdit(entry)} title="Edit" className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-primary dark:hover:bg-slate-800">
                                                        <Pencil className="h-4 w-4" />
                                                    </button>
                                                    <button onClick={() => setDeleteTarget(entry)} title="Delete" className="rounded-lg p-2 text-rose-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/30">
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                                    <Filter className="h-7 w-7 text-primary" />
                                </div>
                                <h2 className="mt-4 text-base font-black text-gray-900 dark:text-white">
                                    {normalizedSearch ? `No results for "${searchQuery.trim()}"` : `No groups in "${categoryFilter}"`}
                                </h2>
                                <p className="mt-1 text-sm font-medium text-gray-400">
                                    Try another title or clear the search and category filter.
                                </p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                            <UserPlus className="h-7 w-7 text-primary" />
                        </div>
                        <h2 className="mt-4 text-base font-black text-gray-900 dark:text-white">No groups yet</h2>
                        <p className="mt-1 text-sm font-medium text-gray-400">Click "Add Group" to create the first one.</p>
                    </div>
                )}
            </Reveal>

            <Modal isOpen={open} onClose={() => { setOpen(false); setEditingId(null); }} title={editingId ? 'Edit Group' : 'Add Group'} size="lg" centerOnMobile>
                <div className="space-y-5">
                    <div>
                        <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">Group</label>
                        <input
                            value={form.title}
                            onChange={event => setForm(prev => ({ ...prev, title: event.target.value }))}
                            placeholder="Group name..."
                            className={`w-full rounded-xl border bg-white px-4 py-3 text-sm font-bold outline-none focus:border-primary dark:bg-slate-900 dark:text-white ${duplicateGroupTitle
                                ? 'border-rose-400 text-rose-700 dark:border-rose-500'
                                : 'border-gray-200 dark:border-slate-700'
                            }`}
                        />
                        {duplicateGroupTitle && (
                            <p className="mt-2 text-xs font-bold text-rose-500">
                                "{form.title.trim()}" naam ka group pehle se bana hua hai.
                            </p>
                        )}
                    </div>

                    <div>
                        <div className="mb-2 flex items-center justify-between">
                            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400">Categories</label>
                            <button
                                type="button"
                                onClick={() => {
                                    if (allSelected) {
                                        setForm(prev => {
                                            const counts = {};
                                            availableCategories.forEach(category => {
                                                const minimum = getCategoryMinimum(category);
                                                if (minimum > 0) counts[category] = minimum;
                                            });
                                            return { ...prev, counts };
                                        });
                                    } else {
                                        setForm(prev => ({
                                            ...prev,
                                            counts: Object.fromEntries(availableCategories.map(category => [
                                                category,
                                                Math.max(1, getCategoryMinimum(category))
                                            ]))
                                        }));
                                    }
                                }}
                                className="rounded-lg bg-primary/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-primary transition-colors hover:bg-primary/20"
                            >
                                {allSelected ? 'Clear All' : 'Select All'}
                            </button>
                        </div>

                        {/* Naya category add karo */}
                        <div className="mb-2 flex gap-2">
                            <input
                                value={newCategory}
                                onChange={event => setNewCategory(event.target.value)}
                                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addCategory(); } }}
                                placeholder="New category name..."
                                className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                            <button
                                type="button"
                                onClick={addCategory}
                                disabled={!newCategory.trim()}
                                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Plus className="h-3.5 w-3.5" /> Add Category
                            </button>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {availableCategories.map(category => {
                                const count = form.counts[category] || 0;
                                const checked = count > 0;
                                const minimum = getCategoryMinimum(category);
                                const protectedCategory = minimum > 0;
                                return (
                                    <div key={category} className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors ${protectedCategory ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/20' : checked ? 'border-primary bg-primary/10' : 'border-gray-200 bg-white hover:border-primary/40 dark:border-slate-700 dark:bg-slate-900'}`}>
                                        <label className={`flex min-w-0 flex-1 items-center gap-2.5 ${protectedCategory ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                                            <input type="checkbox" checked={checked} disabled={protectedCategory} onChange={() => toggleCategory(category)} className="sr-only" />
                                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${checked ? 'border-primary bg-primary' : 'border-gray-300 dark:border-slate-600'}`}>
                                                {checked && <Check className="h-3 w-3 text-white" strokeWidth={4} />}
                                            </span>
                                            <span className={`truncate text-xs font-black ${checked ? 'text-primary' : 'text-gray-600 dark:text-slate-300'}`}>{category}</span>
                                        </label>
                                        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-gray-200 bg-white dark:border-slate-600 dark:bg-slate-800">
                                            <button type="button" onClick={() => setCategoryCount(category, count - 1)} disabled={count <= minimum} className="p-1.5 text-gray-500 transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400" title={protectedCategory ? `Minimum ${minimum} filled slot(s)` : 'Decrease'}>
                                                <Minus className="h-3 w-3" />
                                            </button>
                                            <input
                                                type="number"
                                                min={0}
                                                max={99}
                                                value={count}
                                                onChange={event => setCategoryCount(category, event.target.value)}
                                                className="w-7 bg-transparent text-center text-xs font-black text-gray-900 outline-none [appearance:textfield] dark:text-white [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                            />
                                            <button type="button" onClick={() => setCategoryCount(category, count + 1)} className="p-1.5 text-gray-500 transition-colors hover:text-primary dark:text-slate-400" title="Increase">
                                                <Plus className="h-3 w-3" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-slate-700">
                        <button onClick={() => { setOpen(false); setEditingId(null); }} className="rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-black text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
                        <button
                            onClick={save}
                            disabled={saving || !form.title.trim() || !!duplicateGroupTitle || !selectedOf(form.counts, availableCategories).length}
                            className="rounded-xl bg-primary px-5 py-2.5 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {saving ? 'Saving...' : 'Save'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Category title + description dialog */}
            <Modal
                isOpen={!!detail}
                onClose={() => setDetail(null)}
                title={detail ? `${detail.label} — Details` : 'Details'}
                size="md"
                centerOnMobile
            >
                {detail && (
                    <div className="space-y-5">
                        <div>
                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">Title</label>
                            <input
                                value={detail.title}
                                onChange={event => setDetail(prev => ({ ...prev, title: event.target.value }))}
                                placeholder={`Title for ${detail.label}...`}
                                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">Status</label>
                            <div className="grid grid-cols-2 gap-2">
                                {STATUS_ORDER.map(statusKey => {
                                    const meta = STATUS_META[statusKey];
                                    const StatusIcon = meta.Icon;
                                    const active = (detail.status || 'waiting') === statusKey;
                                    return (
                                        <button
                                            key={statusKey}
                                            type="button"
                                            onClick={() => setDetail(prev => ({ ...prev, status: statusKey }))}
                                            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-[10px] font-black uppercase transition-colors ${
                                                active ? meta.active : STATUS_INACTIVE
                                            }`}
                                        >
                                            <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${meta.chip}`}>
                                                <StatusIcon className={`h-3.5 w-3.5 ${meta.spin ? 'animate-spin' : ''}`} />
                                            </span>
                                            {meta.label}
                                        </button>
                                    );
                                })}
                            </div>
                            <p className="mt-1.5 text-[9px] font-medium text-gray-400">Waiting → Working → Verify → Completed</p>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">Description</label>
                            <textarea
                                value={detail.description}
                                onChange={event => setDetail(prev => ({ ...prev, description: event.target.value }))}
                                placeholder={`Description for ${detail.label}...`}
                                rows={4}
                                className="w-full resize-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">GitHub Link</label>
                                <div className="relative">
                                    <Github className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="url"
                                        value={detail.github}
                                        onChange={event => setDetail(prev => ({ ...prev, github: event.target.value }))}
                                        placeholder="https://github.com/..."
                                        className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-9 pr-4 text-sm font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">Live Link</label>
                                <div className="relative">
                                    <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="url"
                                        value={detail.live}
                                        onChange={event => setDetail(prev => ({ ...prev, live: event.target.value }))}
                                        placeholder="https://example.com"
                                        className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-9 pr-4 text-sm font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-slate-700">
                            <button onClick={() => setDetail(null)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-black text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
                            <button
                                onClick={saveDetail}
                                disabled={detailSaving}
                                className="rounded-xl bg-primary px-5 py-2.5 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {detailSaving ? 'Saving...' : 'Save'}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
            <Modal
                isOpen={!!deleteTarget}
                onClose={() => !deleting && setDeleteTarget(null)}
                title="Delete Group?"
                size="sm"
                centerOnMobile
            >
                <div className="space-y-5">
                    <div className="flex items-start gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 dark:border-rose-900/40 dark:bg-rose-950/20">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-300">
                            <Trash2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-black text-gray-900 dark:text-white">
                                "{deleteTarget?.title}" delete karein?
                            </p>
                            <p className="mt-1 text-xs font-medium leading-5 text-gray-500 dark:text-slate-400">
                                Is action ko undo nahi kiya ja sakta.
                            </p>
                        </div>
                    </div>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setDeleteTarget(null)}
                            disabled={deleting}
                            className="rounded-xl border border-gray-200 px-5 py-2.5 text-xs font-black text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                            No
                        </button>
                        <button
                            type="button"
                            onClick={confirmRemoveEntry}
                            disabled={deleting}
                            className="flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-black text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            {deleting ? 'Deleting...' : 'Yes'}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ProjectInterns;
