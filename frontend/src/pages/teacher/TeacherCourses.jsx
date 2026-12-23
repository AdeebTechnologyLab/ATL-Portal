import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { io } from 'socket.io-client';
import { getSocketURL } from '../../config/apiBaseUrl';

import {
    BookOpen, Users, Calendar, ArrowRight, ChevronLeft,
    FileText, ClipboardList, CheckCircle, Clock, User, Award, X, Search,
    Video, ExternalLink, StopCircle, Timer, MessageSquare, GraduationCap
} from 'lucide-react';
import Badge from '../../components/ui/Badge';
import { courseAPI, liveClassAPI } from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import { getCourseIcon, getCourseStyle } from '../../utils/courseIcons';
import BirthdayWish from '../../components/dashboard/BirthdayWish';
import GamesCard from '../../components/dashboard/GamesCard';
import QuizBattleCard from '../../components/dashboard/QuizBattleCard';
import LiveClassBanner, { liveClassPrimaryButtonClass, liveClassGhostButtonClass } from '../../components/dashboard/LiveClassBanner';
import ProfileCompletionBanner from '../../components/shared/ProfileCompletionBanner';
import PageHeader from '../../components/shared/PageHeader';
import DataLoadError from '../../components/shared/DataLoadError';
import Loader, { ButtonLoader } from '../../components/ui/Loader';
import AnimatedNumber from '../../components/ui/AnimatedNumber';
import Reveal from '../../components/shared/Reveal';
import { useTranslation } from 'react-i18next';



const TeacherCourses = ({ isDashboard = false, initialSearchMode = 'courses' }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState(null);
    const loadingCourses = useRef(false);
    const coursesLoaded = useRef(false);
    const [myCourses, setMyCourses] = useState([]);
    const [filteredCourses, setFilteredCourses] = useState([]); // Filtered list
    // const [courseStudents, setCourseStudents] = useState([]); // Unused now
    const [summaryStats, setSummaryStats] = useState({
        totalCourses: 0,
        activeStudents: 0,
        activeInterns: 0,
        pendingAssignments: 0,
        todayPresent: 0,
        todayAbsent: 0
    });

    // Filter States
    const [searchMode, setSearchMode] = useState(initialSearchMode); // courses | students
    const [searchQuery, setSearchQuery] = useState('');
    const [studentSearchQuery, setStudentSearchQuery] = useState('');
    const [selectedCourseFilter, setSelectedCourseFilter] = useState('');
    const [selectedAudience, setSelectedAudience] = useState([]); // 'students', 'interns'
    const [allStudents, setAllStudents] = useState([]); 
    const [filteredStudents, setFilteredStudents] = useState([]);
    const [selectedCities, setSelectedCities] = useState([]);
    const [selectedTypes, setSelectedTypes] = useState([]);

    // Live Class States
    const [showLiveClassModal, setShowLiveClassModal] = useState(false);
    const [liveClassModalType, setLiveClassModalType] = useState('google'); // 'google' | 'adeeb'
    const [liveClassForm, setLiveClassForm] = useState({
        title: '',
        link: 'https://meet.google.com/ayf-xaxd-ixz',
        description: '',
        visibility: 'all',
        autoEndMinutes: '',
        startAt: ''
    });
    const [activeLiveClasses, setActiveLiveClasses] = useState([]);
    const [isCreatingLiveClass, setIsCreatingLiveClass] = useState(false);

    const socketRef = useRef(null);
    const SOCKET_URL = getSocketURL();

    useEffect(() => {
        fetchMyCourses();
        fetchActiveLiveClasses();
        window.addEventListener('online', fetchMyCourses);

        // Setup real-time updates
        socketRef.current = io(SOCKET_URL, { withCredentials: true });

        const myId = user?.id || user?._id;
        if (myId) {
            socketRef.current.emit('join_chat', String(myId));
        }

        socketRef.current.on('new_submission', (data) => {
            console.log('📥 New submission received:', data);
            fetchMyCourses();
        });

        socketRef.current.on('new_global_message', (data) => {
            console.log('💬 New message received:', data);
            fetchMyCourses();
        });

        socketRef.current.on('live_class_started', () => fetchActiveLiveClasses());
        socketRef.current.on('live_class_ended', () => fetchActiveLiveClasses());

        return () => {
            window.removeEventListener('online', fetchMyCourses);
            if (socketRef.current) socketRef.current.disconnect();
        };
    }, []);

    // Start countdown ticks for active live classes that have a timer
    useEffect(() => {
        const tick = () => {
            setActiveLiveClasses(prev => {
                const now = Date.now();
                const expired = [];
                const updated = prev.map(lc => {
                    if (!lc.autoEndMinutes) return lc;
                    const expiresAt = new Date(lc.startTime).getTime() + lc.autoEndMinutes * 60 * 1000;
                    const secondsLeft = Math.max(0, Math.round((expiresAt - now) / 1000));
                    if (secondsLeft === 0) expired.push(lc._id);
                    return { ...lc, _secondsLeft: secondsLeft };
                });
                if (expired.length > 0) {
                    liveClassAPI.cleanupExpired().catch(() => {});
                    return updated.filter(lc => !expired.includes(lc._id));
                }
                return updated;
            });
        };

        const interval = setInterval(tick, 1000);
        tick(); 
        return () => clearInterval(interval);
    }, []);

    const fetchActiveLiveClasses = async () => {
        try {
            const res = await liveClassAPI.getAll();
            setActiveLiveClasses((res.data.data || []).filter(lc => lc.isActive));
        } catch (error) {
            console.error('Error fetching live classes:', error);
        }
    };

    const handleCreateLiveClass = async (e) => {
        e.preventDefault();
        if (!liveClassForm.title) return;
        if (liveClassModalType === 'google' && !liveClassForm.link) return;

        setIsCreatingLiveClass(true);
        try {
            const finalLink = liveClassModalType === 'adeeb'
                ? `/live-meet/${Math.random().toString(36).substring(2, 10).toUpperCase()}`
                : liveClassForm.link;

            await liveClassAPI.create({
                ...liveClassForm,
                link: finalLink,
                autoEndMinutes: liveClassForm.autoEndMinutes ? parseInt(liveClassForm.autoEndMinutes) : null,
                startAt: liveClassForm.startAt ? new Date(liveClassForm.startAt).toISOString() : null
            });
            setShowLiveClassModal(false);
            setLiveClassForm({ title: '', link: 'https://meet.google.com/ayf-xaxd-ixz', description: '', visibility: 'all', autoEndMinutes: '', startAt: '' });
            fetchActiveLiveClasses();
        } catch (error) {
            console.error('Error creating live class:', error);
            alert('Failed to create live class');
        } finally {
            setIsCreatingLiveClass(false);
        }
    };

    const handleEndLiveClass = async (id) => {
        if (!window.confirm('Are you sure you want to end this live class?')) return;
        try {
            await liveClassAPI.end(id);
            fetchActiveLiveClasses();
        } catch (error) {
            console.error('Error ending live class:', error);
        }
    };

    // Build all-students list when courses are loaded
    useEffect(() => {
        if (myCourses.length === 0) return;
        const seen = new Set();
        const students = [];
        myCourses.forEach(course => {
            (course.enrollments || []).forEach(e => {
                if (!e.isActive || e.status === 'completed' || e.isPaused) return;
                const uid = String(e.user?._id || e.user);
                if (!seen.has(uid) && e.user?.name) {
                    seen.add(uid);
                    students.push({
                        id: uid,
                        _id: uid,
                        name: e.user?.name || 'Student',
                        rollNo: e.user?.rollNo || '',
                        email: e.user?.email || '',
                        photo: e.user?.photo || '',
                        role: e.user?.role || 'student',
                        courseName: course.title || course.name,
                        course: course,
                    });
                }
            });
        });
        setAllStudents(students);
    }, [myCourses]);

    // Filter students when query or course filter changes
    useEffect(() => {
        let result = allStudents;
        if (selectedAudience.length > 0) {
            result = result.filter(s => {
                const role = (s.role || '').toLowerCase();
                if (selectedAudience.includes('students') && role === 'student') return true;
                if (selectedAudience.includes('interns') && role === 'intern') return true;
                return false;
            });
        }
        if (selectedCourseFilter) {
            result = result.filter(s => String(s.course?._id || s.course?.id) === String(selectedCourseFilter));
        }
        if (studentSearchQuery.trim()) {
            const q = studentSearchQuery.toLowerCase();
            result = result.filter(s =>
                s.name.toLowerCase().includes(q) ||
                (s.rollNo && s.rollNo.toLowerCase().includes(q)) ||
                (s.email && s.email.toLowerCase().includes(q))
            );
        }
        setFilteredStudents(result);
    }, [studentSearchQuery, allStudents, selectedCourseFilter, selectedAudience]);

    // Effect to apply filters whenever courses or filter states change
    useEffect(() => {
        let result = myCourses;

        // 1. Search Filter (Title or Name)
        if (searchQuery) {
            const lowerQuery = searchQuery.toLowerCase();
            result = result.filter(course =>
                (course.title || course.name || '').toLowerCase().includes(lowerQuery)
            );
        }

        // 2. City Filter
        if (selectedCities.length > 0) {
            result = result.filter(course =>
                selectedCities.includes(course.city || course.location)
            );
        }

        // 3. Type Filter
        if (selectedTypes.length > 0) {
            result = result.filter(course =>
                selectedTypes.includes(course.targetAudience)
            );
        }

        setFilteredCourses(result);
    }, [myCourses, searchQuery, selectedCities, selectedTypes]);

    const fetchMyCourses = async () => {
        if (loadingCourses.current) return;
        loadingCourses.current = true;
        if (!coursesLoaded.current) setIsLoading(true);
        setLoadError(null);
        try {
            // Use optimized single-query endpoint
            const res = await courseAPI.getTeacherDashboard();
            const coursesWithData = res.data.data || [];

            console.log('[TeacherDashboard] Loaded', coursesWithData.length, 'courses via optimized API');

            // setMyCourses(coursesWithData); // REMOVED redundant call

            // Calculate overall summary
            const uniqueStudentIds = new Set();
            
            // If in Dashboard mode, filter to only show courses with pending tasks (grading or unread messages)
            const displayCourses = isDashboard 
                ? coursesWithData.filter(c => (c.pendingAssignments || 0) > 0 || (c.unreadMessages || 0) > 0)
                : coursesWithData;

            // Stats should always reflect ALL courses for accuracy
            coursesWithData.forEach(c => {
                (c.enrollments || []).forEach(e => {
                    const uid = e.user?._id || e.student?._id || e.user || e.student;
                    if (uid) uniqueStudentIds.add(String(uid));
                });
            });

            const totalActiveStudents = coursesWithData
                .filter(c => c.targetAudience === 'students')
                .reduce((acc, c) => acc + (c.activeStudents || 0), 0);
            
            const totalActiveInterns = coursesWithData
                .filter(c => c.targetAudience === 'interns')
                .reduce((acc, c) => acc + (c.activeStudents || 0), 0);

            const totalPending = coursesWithData.reduce((acc, c) => acc + (c.pendingAssignments || 0), 0);
            const totalUnreadMessages = coursesWithData.reduce((acc, c) => acc + (c.unreadMessages || 0), 0);
            const pendingReviews = coursesWithData.reduce((acc, c) => acc + (c.pendingAssignments || 0), 0);
            const todayPresent = coursesWithData.reduce((acc, c) => acc + (c.presentCount || 0), 0);
            const todayAbsent = coursesWithData.reduce((acc, c) => acc + (c.absentCount || 0), 0);

            setSummaryStats({
                totalCourses: coursesWithData.length,
                activeStudents: totalActiveStudents,
                activeInterns: totalActiveInterns,
                pendingAssignments: totalPending + totalUnreadMessages,
                pendingReviews,
                todayPresent,
                todayAbsent,
            });

            // Set the final list of courses
            setMyCourses(displayCourses);
            coursesLoaded.current = true;
        } catch (error) {
            setLoadError(error);
            console.error('Error fetching courses:', error);
        } finally {
            loadingCourses.current = false;
            setIsLoading(false);
        }
    };

    const handleSelectCourse = (course) => {
        // Navigate to the Attendance/Course Detail page
        let targetTab = undefined;
        if (isDashboard) {
            if (course.unreadMessages > 0) {
                targetTab = 'chat';
            } else if (course.pendingAssignments > 0) {
                targetTab = 'assignments';
            }
        }
        navigate(`/teacher/course/${course.id || course._id}`, { state: { tab: targetTab } });
    };

    const handleSelectStudentWork = (student) => {
        const course = student.course;
        navigate(`/teacher/course/${course.id || course._id}`, {
            state: {
                tab: 'assignments',
                studentId: student.id || student._id
            }
        });
    };

    if (isLoading) {
        return (
            <Loader message="Loading Dashboard..." />
        );
    }

    if (loadError && !coursesLoaded.current) return <DataLoadError error={loadError} onRetry={fetchMyCourses} />;

    return (
        <>
            <div className="space-y-6">
                {loadError && <DataLoadError error={loadError} onRetry={fetchMyCourses} />}
                <PageHeader
                    title={
                        isDashboard
                            ? t('teacherDashboard.pendingTasksDashboard')
                            : searchMode === 'students'
                                ? 'Students'
                                : t('teacherDashboard.courses')
                    }
                    subtitle={
                        isDashboard
                            ? t('teacherDashboard.showingCoursesGrading')
                            : searchMode === 'students'
                                ? 'Active students from your assigned courses'
                                : 'Overview of all your assigned courses'
                    }
                    icon={BookOpen}
                    actions={
                        myCourses.length > 0 ? (
                            <div className="flex items-center gap-2 flex-wrap">
                                <button
                                    onClick={() => {
                                        setLiveClassForm({ title: '', link: 'https://meet.google.com/ayf-xaxd-ixz', description: '', visibility: 'all', autoEndMinutes: '' });
                                        setLiveClassModalType('google');
                                        setShowLiveClassModal(true);
                                    }}
                                    className="px-4 sm:px-5 py-2 sm:py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium transition-all duration-300 flex items-center gap-2 shadow-lg shadow-red-200 text-sm"
                                >
                                    <Video className="w-4 h-4 sm:w-5 sm:h-5" />
                                    <span className="hidden sm:inline">{t('teacherDashboard.googleMeetLink')}</span>
                                    <span className="sm:hidden">Meet</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setLiveClassForm({ title: '', link: 'https://meet.google.com/ayf-xaxd-ixz', description: '', visibility: 'all', autoEndMinutes: '' });
                                        setLiveClassModalType('adeeb');
                                        setShowLiveClassModal(true);
                                    }}
                                    className="px-4 sm:px-5 py-2 sm:py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl font-medium transition-all duration-300 flex items-center gap-2 shadow-lg shadow-primary/20 text-sm"
                                >
                                    <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                                    <span className="hidden sm:inline">{t('teacherDashboard.startAdeebMeet')}</span>
                                    <span className="sm:hidden">Adeeb</span>
                                </button>
                            </div>
                        ) : null
                    }
                />

                {/* Active Live Classes Banner */}
                {activeLiveClasses.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: -20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        className="relative overflow-hidden space-y-3"
                    >
                        {activeLiveClasses.map((liveClass) => (
                            <LiveClassBanner key={liveClass._id} liveClass={liveClass}>
                                {liveClass.link?.includes('/live-meet/') ? (
                                    <button
                                        onClick={() => window.open(`/live-meet/${liveClass.link.split('/').pop()}`, '_blank')}
                                        className={liveClassPrimaryButtonClass}
                                    >
                                        <Video className="h-4 w-4 transition-transform group-hover/btn:scale-110" />
                                        Join Meeting
                                    </button>
                                ) : (
                                    <a
                                        href={liveClass.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={liveClassPrimaryButtonClass}
                                    >
                                        <ExternalLink className="h-4 w-4 transition-transform group-hover/btn:rotate-12" />
                                        Join Meeting
                                    </a>
                                )}
                                {String(liveClass.createdBy?._id || liveClass.createdBy) === String(user?.id || user?._id) && (
                                    <button
                                        onClick={() => handleEndLiveClass(liveClass._id)}
                                        className={liveClassGhostButtonClass}
                                    >
                                        <StopCircle className="h-4 w-4" />
                                        End
                                    </button>
                                )}
                            </LiveClassBanner>
                        ))}
                    </motion.div>
                )}

                {/* Summary Stats */}
                {isDashboard && (
                    <Reveal delay={0.05}>
                        <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3 sm:gap-4">
                            <StatCard
                                title={t('teacherDashboard.activeCourses')}
                                value={<AnimatedNumber value={summaryStats.totalCourses} />}
                                icon={BookOpen}
                                iconBg="bg-blue-50"
                                iconColor="text-blue-600"
                                onClick={() => navigate('/teacher/courses')}
                            />
                            <StatCard
                                title={t('teacherDashboard.activeStudents')}
                                value={<AnimatedNumber value={summaryStats.activeStudents} />}
                                icon={Users}
                                iconBg="bg-blue-50"
                                iconColor="text-blue-600"
                                onClick={() => navigate('/teacher/quick-attendance', { state: { initialCategory: 'students' } })}
                            />
                            <StatCard
                                title={t('teacherDashboard.activeInterns')}
                                value={<AnimatedNumber value={summaryStats.activeInterns} />}
                                icon={GraduationCap}
                                iconBg="bg-purple-50"
                                iconColor="text-purple-600"
                                onClick={() => navigate('/teacher/quick-attendance', { state: { initialCategory: 'interns' } })}
                            />
                            <StatCard
                                title={t('teacherDashboard.pendingReviews')}
                                value={<AnimatedNumber value={summaryStats.pendingReviews} />}
                                icon={FileText}
                                iconBg="bg-amber-50"
                                iconColor="text-amber-600"
                                onClick={() => navigate('/teacher/attendance')}
                            />
                            <StatCard
                                title={t('teacherDashboard.todaysPresent')}
                                value={<AnimatedNumber value={summaryStats.todayPresent} />}
                                icon={User}
                                iconBg="bg-primary/5"
                                iconColor="text-primary"
                                onClick={() => navigate('/teacher/quick-attendance', { state: { initialFilter: 'present' } })}
                            />
                            <StatCard
                                title={t('teacherDashboard.todaysAbsent')}
                                value={<AnimatedNumber value={summaryStats.todayAbsent} />}
                                icon={X}
                                iconBg="bg-red-50"
                                iconColor="text-red-600"
                                onClick={() => navigate('/teacher/quick-attendance', { state: { initialFilter: 'absent' } })}
                            />
                        </div>
                    </Reveal>
                )}



                {isDashboard && (
                    <Reveal delay={0.05}>
                        <div className="space-y-3 sm:space-y-4">
                            {/* Left: Profile + Birthday + Games stacked */}
                            <div className="flex flex-col gap-3 sm:gap-4 min-w-0">
                                <ProfileCompletionBanner />
                                <BirthdayWish />
                                <QuizBattleCard />
                                <GamesCard />
                            </div>

                            {/* Compact discussion shortcut */}
                            <div className="group relative flex items-center gap-3 sm:gap-4 overflow-hidden rounded-2xl border border-indigo-100 dark:border-indigo-400/20 bg-gradient-to-r from-indigo-50/80 via-white to-white dark:from-indigo-500/10 dark:via-[#141418] dark:to-[#141418] px-4 py-3 sm:px-5 shadow-sm transition-shadow hover:shadow-md">
                                <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-indigo-500" />
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/20">
                                    <MessageSquare className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold tracking-tight text-gray-900 dark:text-white">Discussion Room</p>
                                    <p className="mt-0.5 text-[11px] sm:text-xs leading-relaxed text-gray-500 dark:text-gray-400">Ask, share &amp; connect</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => navigate('/teacher/discussion-room')}
                                    aria-label="Open Discussion Room"
                                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-indigo-100 dark:border-indigo-400/20 bg-white dark:bg-indigo-500/10 px-3 sm:px-4 text-xs font-bold text-indigo-600 dark:text-indigo-300 transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                                >
                                    Open <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
                                </button>
                            </div>
                        </div>
                    </Reveal>
                )}
                {/* Filters and Search */}
                <Reveal delay={0.05}>
                {searchMode === 'courses' ? (
                    <div className="bg-white rounded-3xl p-4 sm:p-6 border border-gray-100 shadow-sm space-y-4">
                        {/* Search Bar */}
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search courses..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-12 pr-4 py-3.5 !bg-gray-50/50 dark:!bg-white/5 border border-transparent focus:border-primary focus:!bg-white dark:focus:!bg-white/10 rounded-2xl transition-all outline-none text-sm font-medium dark:text-white"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* City Filters */}
                            <div className="space-y-2">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Location</p>
                                <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-2xl">
                                    {['Bahawalpur', 'Islamabad'].map((city) => (
                                        <button
                                            key={city}
                                            onClick={() => {
                                                setSelectedCities(prev =>
                                                    prev.includes(city)
                                                        ? prev.filter(c => c !== city)
                                                        : [...prev, city]
                                                );
                                            }}
                                            className={`flex-1 px-3 py-2.5 rounded-xl font-bold text-xs transition-all ${selectedCities.includes(city)
                                                ? 'bg-white text-primary shadow-md border border-primary/10'
                                                : 'text-gray-500 hover:text-gray-700 hover:bg-white/50'
                                                }`}
                                        >
                                            {city}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Type Filters */}
                            <div className="space-y-2">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Category</p>
                                <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-2xl">
                                    {[
                                        { id: 'students', label: 'Student' },
                                        { id: 'interns', label: 'Intern' }
                                    ].map((type) => (
                                        <button
                                            key={type.id}
                                            onClick={() => {
                                                setSelectedTypes(prev =>
                                                    prev.includes(type.id)
                                                        ? prev.filter(t => t !== type.id)
                                                        : [...prev, type.id]
                                                );
                                            }}
                                            className={`flex-1 px-3 py-2.5 rounded-xl font-bold text-xs transition-all ${selectedTypes.includes(type.id)
                                                ? 'bg-white text-primary shadow-md border border-primary/10'
                                                : 'text-gray-500 hover:text-gray-700 hover:bg-white/50'
                                                }`}
                                        >
                                            {type.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* Student Search Panel */
                    <div className="bg-white rounded-3xl p-4 sm:p-6 border border-gray-100 shadow-sm">
                        <div className="relative flex items-center bg-gray-50/50 dark:!bg-white/5 rounded-2xl px-4 py-3.5 border border-transparent focus-within:border-primary focus-within:bg-white dark:focus-within:bg-white/10 transition-all">
                            <Search className="w-5 h-5 text-gray-400 mr-3" />
                            <input
                                type="text"
                                placeholder="Search student by name, roll no, or email..."
                                value={studentSearchQuery}
                                onChange={(e) => setStudentSearchQuery(e.target.value)}
                                className="bg-transparent border-none outline-none focus:outline-none focus:shadow-none w-full text-gray-700 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 font-medium"
                                autoFocus
                            />
                            {studentSearchQuery && (
                                <button
                                    onClick={() => { setStudentSearchQuery(''); setFilteredStudents([]); }}
                                    className="ml-2 text-gray-400 hover:text-gray-600 font-bold text-xs"
                                >✕</button>
                            )}
                        </div>
                        <div className="mt-3">
                            <select
                                value={selectedCourseFilter}
                                onChange={(e) => setSelectedCourseFilter(e.target.value)}
                                className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white text-sm rounded-2xl px-4 py-3 outline-none font-medium"
                            >
                                <option value="">All Courses</option>
                                {myCourses.map(c => (
                                    <option key={c._id} value={c._id}>{c.title || c.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="mt-3 flex gap-2">
                            <button
                                onClick={() => setSelectedAudience(prev => prev.includes('students') ? prev.filter(v => v !== 'students') : [...prev, 'students'])}
                                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold transition-all ${selectedAudience.includes('students') ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                            >
                                Students
                            </button>
                            <button
                                onClick={() => setSelectedAudience(prev => prev.includes('interns') ? prev.filter(v => v !== 'interns') : [...prev, 'interns'])}
                                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold transition-all ${selectedAudience.includes('interns') ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                            >
                                Interns
                            </button>
                        </div>
                    </div>
                )}
                </Reveal>

                {/* Course List / Student Search Results */}
                <Reveal delay={0.05}>
                {searchMode === 'students' ? (
                    <div className="space-y-3">
                        <p className="text-xs text-gray-400 font-bold uppercase tracking-widest px-1">
                            {studentSearchQuery.trim()
                                ? `${filteredStudents.length} result${filteredStudents.length !== 1 ? 's' : ''} found`
                                : `${filteredStudents.length} active student${filteredStudents.length !== 1 ? 's' : ''}`}
                        </p>
                        
                        {filteredStudents.length === 0 ? (
                            <div className="bg-white rounded-3xl p-12 border border-gray-100 text-center shadow-sm">
                                <Search className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                                <p className="text-gray-500 font-medium">
                                    {studentSearchQuery.trim()
                                        ? `No students found matching "${studentSearchQuery}"`
                                        : 'No active students found'}
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-3">
                                {filteredStudents.map((student, idx) => (
                                    <motion.div
                                        key={student.id}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.05 }}
                                        onClick={() => handleSelectStudentWork(student)}
                                        className="bg-white rounded-3xl p-5 border border-gray-100 hover:shadow-lg hover:border-primary transition-all cursor-pointer group flex items-center gap-4 shadow-sm"
                                    >
                                        <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 border-2 border-gray-100">
                                            {student.photo ? (
                                                <img src={student.photo} alt={student.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center text-white font-black text-lg">
                                                    {(student.name || 'S').charAt(0).toUpperCase()}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <p className="font-bold text-gray-900 group-hover:text-primary transition-colors">{student.name}</p>
                                                {student.rollNo && (
                                                    <span className="text-[10px] font-black text-red-500 bg-red-50 px-2 py-0.5 rounded-lg border border-red-100">
                                                        {student.rollNo}
                                                    </span>
                                                )}
                                                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${student.role === 'intern' 
                                                    ? 'bg-purple-100 text-purple-700' 
                                                    : 'bg-blue-100 text-blue-700'
                                                }`}>
                                                    {student.role || 'Student'}
                                                </span>
                                            </div>
                                            {student.email && (
                                                <p className="text-xs text-gray-400 font-medium mt-0.5">{student.email}</p>
                                            )}
                                            <p className="text-xs text-primary font-bold mt-1 flex items-center gap-1">
                                                <BookOpen className="w-3 h-3" />
                                                {student.courseName}
                                            </p>
                                        </div>
                                        <div className="flex items-center text-primary font-bold text-sm">
                                            <span className="text-xs">{student.role === 'intern' ? 'OPEN PROJECT' : 'OPEN ASSIGNMENT'}</span>
                                            <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : filteredCourses.length === 0 ? (
                    <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center">
                        <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500">No courses match your filters</p>
                        {(searchQuery || selectedCities.length > 0 || selectedTypes.length > 0) && (
                            <button
                                onClick={() => { setSearchQuery(''); setSelectedCities([]); setSelectedTypes([]); }}
                                className="mt-2 text-primary hover:text-primary font-medium text-sm"
                            >
                                Clear all filters
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-3 pr-3">
                        {filteredCourses.map((course, index) => {
                            const CourseIcon = getCourseIcon(course.category, course.title || course.name);
                            const courseStyle = getCourseStyle(course.category, course.title || course.name);

                            return (
                                <motion.div
                                    key={course.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.1 }}
                                    onClick={() => handleSelectCourse(course)}
                                    className="card-hover bg-white rounded-3xl p-6 border border-primary/20 cursor-pointer hover:shadow-xl hover:border-primary/50 transition-all group relative"
                                >
                                    {/* Combined Pending Badge */}
                                    {(course.pendingAssignments > 0 || course.unreadMessages > 0) && (
                                        <div className="absolute -top-2 -right-2 flex flex-col gap-1 items-end z-20">
                                            {course.pendingAssignments > 0 && (
                                                <div className="w-7 h-7 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center shadow-lg border-2 border-white">
                                                    {course.pendingAssignments > 99 ? '99+' : course.pendingAssignments}
                                                </div>
                                            )}
                                            {course.unreadMessages > 0 && (
                                                <div className="w-7 h-7 bg-blue-500 text-white text-xs font-bold rounded-full flex items-center justify-center shadow-lg border-2 border-white">
                                                    <MessageSquare className="w-3 h-3" />
                                                </div>
                                            )}
                                        </div>
                                    )}


                                    <div className="relative z-10">
                                        <div className="flex items-start justify-between mb-6">
                                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center bg-gradient-to-br ${courseStyle.gradient} shadow-lg shadow-primary/10`}>
                                                <CourseIcon className="w-7 h-7 text-white" />
                                            </div>
                                            <div className="flex flex-col items-end gap-2">
                                                {/* Status badge removed */}
                                                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${course.targetAudience === 'interns'
                                                    ? 'bg-purple-100 text-purple-700'
                                                    : 'bg-blue-100 text-blue-700'
                                                }`}>
                                                    {course.targetAudience === 'interns' ? 'Internship' : 'Student'}
                                                </span>
                                            </div>
                                        </div>

                                        <h3 className="text-xl font-black text-gray-900 mb-2 uppercase tracking-tight group-hover:text-primary transition-colors line-clamp-1">{course.title || course.name}</h3>

                                        <div className="grid grid-cols-2 gap-4 mb-6">
                                            <div className="space-y-3">
                                                <div className="flex items-center gap-2 text-sm text-gray-500 font-bold">
                                                    <Users className="w-4 h-4 text-gray-400" />
                                                    <span><AnimatedNumber value={course.internCount} /> Total</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-sm text-primary font-bold">
                                                    <CheckCircle className="w-4 h-4" />
                                                    <span><AnimatedNumber value={course.activeStudents} /> Active</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-sm text-amber-600 font-bold">
                                                    <FileText className="w-4 h-4" />
                                                    <span><AnimatedNumber value={course.pendingAssignments} /> Pending Tasks</span>
                                                </div>
                                                {course.unreadMessages > 0 && (
                                                    <div className="flex items-center gap-2 text-sm text-blue-600 font-bold">
                                                        <MessageSquare className="w-4 h-4" />
                                                        <span><AnimatedNumber value={course.unreadMessages} /> New Messages</span>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="bg-gray-50 rounded-2xl p-3 border border-gray-100">
                                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 border-b border-gray-200 pb-1">Today's Attendance</p>
                                                <div className="flex items-center justify-between">
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-bold text-gray-500">Present</span>
                                                        <span className="text-sm font-black text-present-fixed"><AnimatedNumber value={course.presentCount || 0} /></span>
                                                    </div>
                                                    <div className="w-px h-6 bg-gray-100"></div>
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-bold text-gray-500">Absent</span>
                                                        <span className="text-sm font-black text-absent-fixed"><AnimatedNumber value={course.absentCount || 0} /></span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                                            <div className="flex items-center gap-2 text-xs text-gray-400 font-medium">
                                                <Calendar className="w-3.5 h-3.5" />
                                                {course.city || course.location}
                                            </div>
                                            <div className="flex items-center text-primary font-black text-xs uppercase tracking-widest group-hover:translate-x-1 transition-transform">
                                                <span>Manage Portal</span>
                                                <ArrowRight className="w-4 h-4 ml-2" />
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
                </Reveal>
            </div>

            {/* Live Class Modal */}
            {
                showLiveClassModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
                        >
                            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100 shrink-0">
                                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    {liveClassModalType === 'google' ? <Video className="w-6 h-6 text-red-500" /> : <Users className="w-6 h-6 text-primary" />}
                                    {liveClassModalType === 'google' ? 'Google Meet Link' : 'Start Adeeb Meet'}
                                </h3>
                                <button
                                    onClick={() => setShowLiveClassModal(false)}
                                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={handleCreateLiveClass} className="flex flex-col flex-1 overflow-hidden">
                            <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Class Title *
                                    </label>
                                    <input
                                        type="text"
                                        value={liveClassForm.title}
                                        onChange={(e) => setLiveClassForm({ ...liveClassForm, title: e.target.value })}
                                        placeholder="e.g., Web Development Live Session"
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                                        required
                                    />
                                </div>

                                {liveClassModalType === 'google' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Google Meet Link *
                                        </label>
                                        <input
                                            type="url"
                                            value={liveClassForm.link}
                                            onChange={(e) => setLiveClassForm({ ...liveClassForm, link: e.target.value })}
                                            placeholder="e.g., https://meet.google.com/abc-defg-hij"
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                                            required
                                        />
                                    </div>
                                )}



                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Description (Optional)
                                    </label>
                                    <textarea
                                        value={liveClassForm.description}
                                        onChange={(e) => setLiveClassForm({ ...liveClassForm, description: e.target.value })}
                                        placeholder="Brief description about the class..."
                                        rows={2}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                                    />
                                </div>

                                {/* Scheduled Start Time */}
                                <div className="bg-primary/5 border border-primary/10 rounded-xl p-4">
                                    <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
                                        <Calendar className="w-4 h-4 text-primary" />
                                        Meeting Start Time (Optional)
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={liveClassForm.startAt}
                                        onChange={(e) => setLiveClassForm({ ...liveClassForm, startAt: e.target.value })}
                                        min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent bg-white"
                                    />
                                    <p className="text-xs text-gray-400 mt-1.5">
                                        {liveClassForm.startAt
                                            ? `Meeting will automatically go live at ${new Date(liveClassForm.startAt).toLocaleString()}`
                                            : 'Leave empty to start the meeting right now (future time select karo to meeting usi waqt live hogi)'}
                                    </p>
                                </div>

                                {/* Auto-end timer */}
                                <div className="bg-primary/5 border border-primary/10 rounded-xl p-4">
                                    <label className="flex items-center gap-2 text-sm font-semibold text-orange-700 mb-3">
                                        <Timer className="w-4 h-4" />
                                        Auto-End Timer (Optional)
                                    </label>
                                    <div className="flex gap-2 flex-wrap mb-2">
                                        {[30, 60, 90, 120].map(min => (
                                            <button
                                                key={min}
                                                type="button"
                                                onClick={() => setLiveClassForm(f => ({ ...f, autoEndMinutes: f.autoEndMinutes === String(min) ? '' : String(min) }))}
                                                className={`px-3 py-2 rounded-xl text-sm font-semibold transition-all border ${
                                                    liveClassForm.autoEndMinutes === String(min)
                                                        ? 'bg-primary text-white border-primary shadow-sm'
                                                        : 'bg-white text-gray-700 border-gray-200 hover:border-orange-300'
                                                }`}
                                            >
                                                {min} min
                                            </button>
                                        ))}
                                        <input
                                            type="number"
                                            min="1"
                                            max="480"
                                            value={liveClassForm.autoEndMinutes}
                                            onChange={(e) => setLiveClassForm({ ...liveClassForm, autoEndMinutes: e.target.value })}
                                            placeholder="Custom mins"
                                            className="flex-1 min-w-[90px] px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-400 focus:border-transparent text-sm bg-white"
                                        />
                                    </div>
                                    {liveClassForm.autoEndMinutes ? (
                                        <p className="text-xs text-primary flex items-center gap-1">
                                            <Timer className="w-3 h-3" />
                                            Class will auto-remove after <strong>{liveClassForm.autoEndMinutes} minute{liveClassForm.autoEndMinutes !== '1' ? 's' : ''}</strong>
                                        </p>
                                    ) : (
                                        <p className="text-xs text-gray-400">Leave empty to end the class manually</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Show to *
                                    </label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { value: 'all', label: 'All' },
                                            { value: 'student', label: 'Students' },
                                            { value: 'intern', label: 'Interns' }
                                        ].map((opt) => (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => setLiveClassForm({ ...liveClassForm, visibility: opt.value })}
                                                className={`px-4 py-3 rounded-xl font-medium transition-all ${liveClassForm.visibility === opt.value
                                                    ? 'bg-primary text-white'
                                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                                }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setShowLiveClassModal(false)}
                                        className="flex-1 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isCreatingLiveClass}
                                        className="flex-1 px-4 py-3 bg-red-500 text-white rounded-xl font-medium hover:bg-red-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isCreatingLiveClass ? (
                                            <ButtonLoader />
                                        ) : liveClassModalType === 'google' ? (
                                            <Video className="w-5 h-5" />
                                        ) : (
                                            <Users className="w-5 h-5" />
                                        )}
                                        {isCreatingLiveClass 
                                            ? 'Starting...' 
                                            : liveClassModalType === 'google' 
                                                ? 'Google Meet Link' 
                                                : 'Start Adeeb Meet'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )
            }
        </>
    );
};

export default TeacherCourses;



