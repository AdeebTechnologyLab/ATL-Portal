import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Search, X, Loader2, BookOpen, ArrowRight } from 'lucide-react';
import { userAPI, courseAPI } from '../../services/api';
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

const HeaderSearchBar = ({ className = '' }) => {
    const { t } = useTranslation();
    const { isDark } = useTheme();
    const { role } = useSelector((state) => state.auth);
    const navigate = useNavigate();
    const location = useLocation();

    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [open, setOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    const timerRef = useRef(null);
    const containerRef = useRef(null);
    const requestIdRef = useRef(0);

    useEffect(() => {
        setOpen(false);
        setQuery('');
        setResults([]);
    }, [location.pathname]);

    useEffect(() => {
        const onClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
    }, []);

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
        } else {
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
        }
    };

    const handleSelect = (u) => {
        setOpen(false);
        setQuery('');
        setResults([]);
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
        <div ref={containerRef} className={`relative hidden sm:block min-w-0 lg:flex-1 ${className}`}>
            <div className={`flex items-center gap-2 rounded-full border transition-all duration-200 px-3 sm:px-4 py-2 sm:py-2.5 w-36 sm:w-44 lg:w-full ${isDark ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'} focus-within:border-primary focus-within:shadow-md focus-within:shadow-primary/10 ${isDark ? 'focus-within:bg-white/10' : 'focus-within:bg-white'}`}>
                <Search className="w-4 h-4 shrink-0 text-gray-400" />
                <input
                    type="text"
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    onFocus={() => { if (query.trim()) setOpen(true); }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && results[0]) { e.preventDefault(); handleSelect(results[0]); }
                        if (e.key === 'Escape') setOpen(false);
                    }}
                    placeholder={role === 'teacher' ? t('layout.searchStudents') : t('layout.searchUsers')}
                    className={`min-w-0 flex-1 bg-transparent border-none outline-none text-xs sm:text-sm ${isDark ? 'text-white placeholder:text-white/40' : 'text-gray-700 placeholder:text-gray-400'}`}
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
            </div>

            {open && (
                <div
                    className={`absolute top-full right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-2xl shadow-2xl border overflow-hidden z-[100] animate-[fadeIn_0.15s_ease-out] ${isDark ? 'bg-[var(--bg-sidebar)] border-white/10' : 'bg-white border-gray-100'}`}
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
                                        : t('layout.noUsersFound')}
                                </p>
                            </div>
                        )}
                        {results.map((u, idx) => (
                            <button
                                key={u.id || u._id || idx}
                                type="button"
                                onClick={() => handleSelect(u)}
                                className={`w-full flex items-center gap-3 p-3 text-left transition-colors group ${idx < results.length - 1 ? `border-b ${isDark ? 'border-white/5' : 'border-gray-50'}` : ''} ${isDark ? 'hover:bg-white/5' : 'hover:bg-gray-50'}`}
                            >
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
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default HeaderSearchBar;
