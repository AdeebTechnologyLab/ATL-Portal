import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
    Search,
    X,
    Loader2,
    BookOpen,
    ArrowRight,
    LayoutDashboard,
    User,
    ClipboardList,
    FileText,
    Zap,
    Calendar,
    BarChart3,
    CreditCard,
    Award,
    MessageSquare,
    Briefcase
} from 'lucide-react';
import { userAPI, courseAPI, taskAPI, assignmentAPI } from '../../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import ProfileAvatar from '../ui/ProfileAvatar';

const TEACHER_STUDENTS_TTL = 30000;
let teacherStudentsCache = { at: 0, data: null };
let teacherStudentsInFlight = null;

const buildTeacherStudents = (courses) => {
    const seen = new Set();
    const students = [];
    courses.forEach(course => {
        (course.enrollments || []).forEach(e => {
            if (!e.isActive || e.status === 'completed' || e.isPaused) return;
            const uid = String(e.user?._id || e.user);
            if (!seen.has(uid) && e.user?.name) {
                seen.add(uid);
                students.push({
                    id: uid,
                    name: e.user?.name || 'Student',
                    rollNo: e.user?.rollNo || '',
                    email: e.user?.email || '',
                    photo: e.user?.photo || '',
                    role: e.user?.role || 'student',
                    courseName: course.title || course.name,
                    courseId: course.id || course._id,
                });
            }
        });
    });
    return students;
};

const getTeacherStudents = () => {
    if (teacherStudentsCache.data && Date.now() - teacherStudentsCache.at < TEACHER_STUDENTS_TTL) {
        return Promise.resolve(teacherStudentsCache.data);
    }
    if (teacherStudentsInFlight) return teacherStudentsInFlight;
    teacherStudentsInFlight = courseAPI.getTeacherDashboard()
        .then(res => {
            const students = buildTeacherStudents(res.data.data || []);
            teacherStudentsCache = { at: Date.now(), data: students };
            return students;
        })
        .catch(() => teacherStudentsCache.data || [])
        .finally(() => { teacherStudentsInFlight = null; });
    return teacherStudentsInFlight;
};

const TASKS_TTL = 30000;
let tasksCache = { at: 0, data: null };
let tasksInFlight = null;

const getAllTasks = () => {
    if (tasksCache.data && Date.now() - tasksCache.at < TASKS_TTL) {
        return Promise.resolve(tasksCache.data);
    }
    if (tasksInFlight) return tasksInFlight;
    tasksInFlight = taskAPI.getAll()
        .then(res => {
            const payload = res.data;
            const list = Array.isArray(payload) ? payload : (Array.isArray(payload?.data) ? payload.data : []);
            tasksCache = { at: Date.now(), data: list };
            return list;
        })
        .catch(() => tasksCache.data || [])
        .finally(() => { tasksInFlight = null; });
    return tasksInFlight;
};

const ASSIGNMENTS_TTL = 30000;
let assignmentsCache = { at: 0, data: null };
let assignmentsInFlight = null;

const getMyAssignments = () => {
    if (assignmentsCache.data && Date.now() - assignmentsCache.at < ASSIGNMENTS_TTL) {
        return Promise.resolve(assignmentsCache.data);
    }
    if (assignmentsInFlight) return assignmentsInFlight;
    assignmentsInFlight = assignmentAPI.getMy()
        .then(res => {
            const list = res.data.assignments || [];
            assignmentsCache = { at: Date.now(), data: list };
            return list;
        })
        .catch(() => assignmentsCache.data || [])
        .finally(() => { assignmentsInFlight = null; });
    return assignmentsInFlight;
};

const buildMenuItems = (role, t) => {
    const isIntern = role === 'intern';
    const items = [
        { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, path: `/${role}/dashboard`, keywords: 'dashboard home main' },
        { id: 'profile', label: t('nav.myProfile'), icon: User, path: `/${role}/profile`, keywords: 'profile account' },
        { id: 'courses', label: isIntern ? t('nav.mySkills') : t('nav.myCourses'), icon: BookOpen, path: `/${role}/courses`, keywords: 'courses skills learning' },
        { id: 'notebook', label: 'Notebook', icon: ClipboardList, path: `/${role}/notebook`, keywords: 'notebook class logs notes' },
        { id: 'assignments', label: isIntern ? t('nav.dailyTask') : t('nav.assignments'), icon: FileText, path: `/${role}/assignments`, keywords: 'assignments tasks project projects' },
        { id: 'tests', label: t('nav.myTests'), icon: Zap, path: `/${role}/tests`, keywords: 'tests quiz' },
        { id: 'attendance', label: t('nav.myAttendance'), icon: Calendar, path: `/${role}/attendance`, keywords: 'attendance' },
        { id: 'marks', label: t('nav.marksSheet'), icon: BarChart3, path: `/${role}/marks`, keywords: 'marks grades result' },
        { id: 'fees', label: t('nav.feePayment'), icon: CreditCard, path: `/${role}/fees`, keywords: 'fees payment' },
        { id: 'certificates', label: t('nav.certificates'), icon: Award, path: `/${role}/courses`, state: { tab: 'completed' }, keywords: 'certificates' },
        { id: 'discussion-room', label: 'Discussion Room', icon: MessageSquare, path: `/${role}/discussion-room`, keywords: 'discussion room chat' },
        { id: 'chat', label: 'Teacher Chat', icon: MessageSquare, path: `/${role}/chat`, keywords: 'teacher chat message' },
    ];
    return items.map(item => ({ ...item, type: 'menu' }));
};

const HeaderSearchBar = ({ className = '', onMobileOpenChange }) => {
    const { t } = useTranslation();
    const { isDark } = useTheme();
    const { role } = useSelector((state) => state.auth);
    const navigate = useNavigate();
    const location = useLocation();

    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [open, setOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const timerRef = useRef(null);
    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const requestIdRef = useRef(0);

    const updateMobileOpen = (value) => {
        setMobileOpen(value);
        onMobileOpenChange?.(value);
    };

    useEffect(() => {
        setOpen(false);
        setQuery('');
        setResults([]);
        updateMobileOpen(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    useEffect(() => {
        const onClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false);
                updateMobileOpen(false);
            }
        };
        document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const openMobileSearch = () => {
        updateMobileOpen(true);
        setTimeout(() => inputRef.current?.focus(), 60);
    };

    const closeMobileSearch = () => {
        updateMobileOpen(false);
        setOpen(false);
        setQuery('');
        setResults([]);
    };

    useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

    const handleQueryChange = (value) => {
        const requestId = ++requestIdRef.current;
        setQuery(value);
        if (timerRef.current) clearTimeout(timerRef.current);
        if (!value.trim()) {
            setResults([]);
            setSearching(false);
            setOpen(false);
            return;
        }
        setOpen(true);
        setSearching(true);

        if (role === 'student' || role === 'intern') {
            const q = value.trim().toLowerCase();
            const menuResults = buildMenuItems(role, t).filter(m =>
                m.label.toLowerCase().includes(q) ||
                (m.keywords && m.keywords.toLowerCase().includes(q))
            );
            setResults(menuResults);
            getMyAssignments().then(list => {
                if (requestId !== requestIdRef.current) return;
                const assignmentResults = list
                    .filter(a => (a.title || '').toLowerCase().includes(q))
                    .slice(0, 8)
                    .map(a => ({
                        type: 'assignment',
                        id: a._id || a.id,
                        title: a.title,
                        courseId: a.course?._id || a.course || '',
                        courseName: a.course?.title || '',
                        status: a.submissions?.[0]?.status || 'pending',
                    }));
                setResults([...menuResults, ...assignmentResults]);
                setSearching(false);
            });
            return;
        }

        if (role === 'teacher') {
            const q = value.trim().toLowerCase();
            getTeacherStudents().then(list => {
                if (requestId !== requestIdRef.current) return;
                setResults(list.filter(s =>
                    s.name.toLowerCase().includes(q) ||
                    (s.rollNo && s.rollNo.toLowerCase().includes(q)) ||
                    (s.email && s.email.toLowerCase().includes(q))
                ));
                setSearching(false);
            });
            return;
        }

        if (role === 'job') {
            const q = value.trim().toLowerCase();
            getAllTasks().then(list => {
                if (requestId !== requestIdRef.current) return;
                setResults(list.filter(task =>
                    (task.title || '').toLowerCase().includes(q) ||
                    (task.skills || '').toLowerCase().includes(q) ||
                    (task.category || '').toLowerCase().includes(q)
                ).slice(0, 20).map(task => ({ ...task, type: 'job' })));
                setSearching(false);
            });
            return;
        }

        timerRef.current = setTimeout(async () => {
            try {
                const res = await userAPI.search(value.trim());
                if (requestId !== requestIdRef.current) return;
                setResults((res.data.data || []).filter(u => u.role !== 'admin'));
            } catch {
                if (requestId === requestIdRef.current) setResults([]);
            } finally {
                if (requestId === requestIdRef.current) setSearching(false);
            }
        }, 300);
    };

    const handleSelect = (u) => {
        setOpen(false);
        setQuery('');
        setResults([]);
        updateMobileOpen(false);
        if (u.type === 'menu') {
            navigate(u.path, { state: u.state });
            return;
        }
        if (u.type === 'assignment') {
            navigate(`/${role}/assignments`, {
                state: { tab: 'assignments', courseId: u.courseId, assignmentId: u.id }
            });
            return;
        }
        if (u.type === 'job') {
            navigate('/job/tasks', { state: { tab: 'available', searchQuery: u.title } });
            return;
        }
        if (role === 'teacher') {
            if (u.courseId) {
                navigate(`/teacher/course/${u.courseId}`, {
                    state: { tab: 'assignments', studentId: u.id }
                });
            } else {
                navigate('/teacher/student-search');
            }
            return;
        }
        const adminPages = { student: '/admin/students', intern: '/admin/interns', teacher: '/admin/teachers', job: '/admin/jobs' };
        const page = adminPages[u.role];
        if (page) navigate(page, { state: { editUserId: u._id } });
    };

    const roleBadgeClass = u => {
        if (u.role === 'intern') return 'bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300';
        if (u.role === 'student') return 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300';
        return 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-white/60';
    };

    return (
        <div
            ref={containerRef}
            className={`relative min-w-0 ${mobileOpen
                ? 'flex-1 w-full z-[200]'
                : 'lg:flex-1'} ${className}`}
        >
            {/* Phone / Tablet: search icon instead of the bar */}
            {!mobileOpen && (
                <button
                    type="button"
                    onClick={openMobileSearch}
                    className={`lg:hidden rounded-xl transition-all duration-200 bg-[var(--bg-sidebar-dark)] hover:bg-[var(--bg-sidebar)] text-white shadow-sm p-2 sm:p-2.5 active:scale-95`}
                    title={t('layout.search')}
                    aria-label={t('layout.search')}
                >
                    <Search className="w-5 h-5" />
                </button>
            )}

            <div className={`${mobileOpen ? 'block' : 'hidden lg:block'}`}>
                <div className={`flex items-center gap-2 rounded-xl border transition-all duration-200 px-3 sm:px-4 py-2 sm:py-2.5 w-full ${isDark ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'} focus-within:border-primary focus-within:shadow-md focus-within:shadow-primary/10 ${isDark ? 'focus-within:bg-white/10' : 'focus-within:bg-white'}`}>
                    <Search className="w-4 h-4 shrink-0 text-primary" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => handleQueryChange(e.target.value)}
                        onFocus={() => { if (query.trim()) setOpen(true); }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && results[0]) { e.preventDefault(); handleSelect(results[0]); }
                            if (e.key === 'Escape') { setOpen(false); if (mobileOpen) closeMobileSearch(); }
                        }}
                        placeholder={
                            role === 'teacher' ? t('layout.searchStudents')
                                : (role === 'student' || role === 'intern') ? t('layout.searchMenu')
                                    : role === 'job' ? t('layout.searchJobs')
                                        : t('layout.searchUsers')
                        }
                        className={`min-w-0 flex-1 bg-transparent border-none outline-none focus:outline-none focus-visible:outline-none focus:shadow-none focus-visible:shadow-none ring-0 focus:ring-0 focus-visible:ring-0 text-xs sm:text-sm ${isDark ? 'text-white placeholder:text-white/40' : 'text-gray-700 placeholder:text-gray-400'}`}
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => handleQueryChange('')}
                            className="shrink-0"
                            title={t('layout.clearSearch')}
                        >
                            <X className="w-3.5 h-3.5 text-gray-400 hover:text-gray-600" />
                        </button>
                    )}
                    {mobileOpen && (
                        <button
                            type="button"
                            onClick={closeMobileSearch}
                            className="shrink-0 pl-1"
                            title={t('layout.clearSearch')}
                            aria-label={t('layout.clearSearch')}
                        >
                            <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                        </button>
                    )}
                </div>

                <AnimatePresence>
                {open && (
                <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.15 } }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className={`absolute top-full right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] shadow-2xl border overflow-hidden z-[100] ${isDark ? 'bg-[var(--bg-sidebar)] border-white/10' : 'bg-white border-gray-100'}`}
                >
                    <div className={`px-3 py-2.5 border-b flex items-center justify-between ${isDark ? 'border-white/10' : 'border-gray-100'}`}>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${isDark ? 'text-white/40' : 'text-gray-400'}`}>
                            {role === 'teacher' ? t('nav.students') : t('layout.search')}
                        </span>
                        {searching && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />}
                    </div>

                    <div className="max-h-80 overflow-y-auto no-scrollbar">
                        {!searching && results.length === 0 && (
                            <div className="p-6 text-center">
                                <Search className="w-8 h-8 mx-auto mb-2 opacity-20" />
                                <p className={`text-xs font-medium ${isDark ? 'text-white/50' : 'text-gray-500'}`}>
                                    {role === 'teacher'
                                        ? t('layout.noStudentsFound', { query: query.trim() })
                                        : (role === 'student' || role === 'intern')
                                            ? t('layout.noMenuItemsFound', { query: query.trim() })
                                            : role === 'job'
                                                ? t('layout.noJobsFound', { query: query.trim() })
                                                : t('layout.noUsersFound')}
                                </p>
                            </div>
                        )}
                        {results.map((u, idx) => (
                            <button
                                key={u.id || u._id || u.path || idx}
                                type="button"
                                onClick={() => handleSelect(u)}
                                className={`w-full flex items-center gap-3 p-3 text-left transition-colors group ${idx < results.length - 1 ? `border-b ${isDark ? 'border-white/5' : 'border-gray-50'}` : ''} ${isDark ? 'hover:bg-white/5' : 'hover:bg-gray-50'}`}
                            >
                                {u.type === 'menu' && (
                                    <>
                                        <span className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-white/10' : 'bg-primary/10'}`}>
                                            <u.icon className="w-5 h-5 text-primary" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{u.label}</p>
                                        </div>
                                        <ArrowRight className="w-4 h-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
                                    </>
                                )}
                                {u.type === 'assignment' && (
                                    <>
                                        <span className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-white/10' : 'bg-primary/10'}`}>
                                            <FileText className="w-5 h-5 text-primary" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{u.title}</p>
                                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                                                {u.courseName && (
                                                    <p className={`text-[11px] truncate ${isDark ? 'text-white/50' : 'text-gray-500'}`}>{u.courseName}</p>
                                                )}
                                                <span className={`shrink-0 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${u.status === 'graded'
                                                    ? 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300'
                                                    : u.status === 'submitted'
                                                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                                                        : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                                                    }`}>
                                                    {u.status}
                                                </span>
                                            </div>
                                        </div>
                                        <ArrowRight className="w-4 h-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
                                    </>
                                )}
                                {u.type === 'job' && (
                                    <>
                                        <span className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-white/10' : 'bg-primary/10'}`}>
                                            <Briefcase className="w-5 h-5 text-primary" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{u.title}</p>
                                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                                                {u.skills && (
                                                    <p className={`text-[11px] truncate ${isDark ? 'text-white/50' : 'text-gray-500'}`}>{u.skills}</p>
                                                )}
                                                {u.budget && (
                                                    <span className="shrink-0 text-[10px] font-black text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                                                        {u.budget}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <ArrowRight className="w-4 h-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
                                    </>
                                )}
                                {!u.type && (
                                    <>
                                        <ProfileAvatar
                                            src={u.photo}
                                            name={u.name}
                                            size="md"
                                            shape="rounded-xl"
                                            border={isDark ? 'border border-white/10' : 'border-2 border-gray-100'}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <p className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{u.name}</p>
                                                {u.rollNo && (
                                                    <span className="shrink-0 text-[10px] font-black text-red-500 bg-red-50 px-1.5 py-0.5 rounded border border-red-100 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-400">
                                                        {u.rollNo}
                                                    </span>
                                                )}
                                                <span className={`shrink-0 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${roleBadgeClass(u)}`}>
                                                    {t(`roles.${u.role}`)}
                                                </span>
                                            </div>
                                            {u.email && (
                                                <p className={`text-[11px] truncate mt-0.5 ${isDark ? 'text-white/50' : 'text-gray-500'}`}>{u.email}</p>
                                            )}
                                            {u.courseName && (
                                                <p className="text-[11px] text-primary font-bold mt-1 flex items-center gap-1">
                                                    <BookOpen className="w-3 h-3 shrink-0" />
                                                    <span className="truncate">{u.courseName}</span>
                                                </p>
                                            )}
                                        </div>
                                        <ArrowRight className="w-4 h-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
                                    </>
                                )}
                            </button>
                        ))}
                    </div>
                </motion.div>
                )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default HeaderSearchBar;
