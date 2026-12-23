import { useState, useEffect, useRef } from 'react';
import { useLoadingGifUrl } from '../../services/loadingGif';
import { motion, AnimatePresence } from 'framer-motion';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
    Clock, CheckCircle, BookOpen, CreditCard, Users, TrendingUp, Bell, Video, ExternalLink, MessageSquare, Timer
} from 'lucide-react';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import GamesCard from '../../components/dashboard/GamesCard';
import QuizBattleCard from '../../components/dashboard/QuizBattleCard';
import LiveClassBanner, { liveClassPrimaryButtonClass, liveClassDisabledButtonClass } from '../../components/dashboard/LiveClassBanner';
import { enrollmentAPI, assignmentAPI, feeAPI, liveClassAPI, chatAPI, settingsAPI, attendanceAPI } from '../../services/api';
import { getCourseIcon } from '../../utils/courseIcons';
import { calculateOutstandingFees, hasOverdueInstallment } from '../../utils/feeHelpers';
import { formatDate } from '../../utils/dateFormatter';
import { useTranslation } from 'react-i18next';
import { requestNotificationPermission, showTaskNotification, showGradingNotification, showAttendanceNotification } from '../../utils/desktopNotifications';
import { getSocketURL } from '../../config/apiBaseUrl';
import AnimatedNumber from '../../components/ui/AnimatedNumber';
import Reveal from '../../components/shared/Reveal';

const SOCKET_URL = getSocketURL();

const InternDashboard = () => {
    const loadingGifUrl = useLoadingGifUrl();
    const { t } = useTranslation();
    const { user, role } = useSelector((state) => state.auth);
    const navigate = useNavigate();
    const [isLoading, setIsLoading] = useState(true);
    const [enrollments, setEnrollments] = useState([]);
    const [pendingAssignments, setPendingAssignments] = useState([]);
    const [stats, setStats] = useState([]);
    const [activeLiveClasses, setActiveLiveClasses] = useState([]);
    const [hasOverdueFee, setHasOverdueFee] = useState(false);
    const [timeTableClasses, setTimeTableClasses] = useState([]);
    const [holidayDays, setHolidayDays] = useState([]);
    const [showTimeTable, setShowTimeTable] = useState(false);
    const socketRef = useRef(null);

    useEffect(() => {
        fetchDashboardData();
        fetchActiveLiveClasses();
        fetchTimeTable();

        // Request notification permission on dashboard load
        requestNotificationPermission();

        // Socket connection for live class updates
        socketRef.current = io(SOCKET_URL, { withCredentials: true });
        
        const myId = user?.id || user?._id;
        if (myId) {
            socketRef.current.emit('join_chat', myId);
        }

        socketRef.current.on('live_class_started', () => {
            fetchActiveLiveClasses();
        });

        socketRef.current.on('live_class_ended', () => {
            fetchActiveLiveClasses();
        });

        // Listen for new task assignments
        socketRef.current.on('new_assignment', (data) => {
            console.log('🆕 New task received:', data);
            showTaskNotification(
                data.assignmentTitle || data.title || 'New task assigned',
                () => navigate('/tasks')
            );
            fetchDashboardData();
        });

        // Listen for task grading/feedback
        socketRef.current.on('new_browser_notification', (data) => {
            console.log('🔔 New notification received:', data);
            if (data.type === 'task_graded' || data.type === 'task_feedback') {
                showGradingNotification(
                    'task',
                    data.itemName || data.title || 'Task',
                    data.marks,
                    () => navigate(data.url || '/tasks')
                );
            }
            fetchDashboardData();
        });

        socketRef.current.on('attendance_updated', (data) => {
            console.log('✅ Attendance updated:', data);
            // Show notification when attendance is marked
            if (data.courseName && data.status) {
                showAttendanceNotification(
                    data.courseName,
                    data.status.toUpperCase(),
                    () => navigate('/attendance')
                );
            }
            fetchDashboardData();
        });

        // Scheduled meetings ke liye: start time aane par bhi update mile
        const livePoll = setInterval(fetchActiveLiveClasses, 60000);

        return () => {
            clearInterval(livePoll);
            if (socketRef.current) {
                socketRef.current.disconnect();
            }
        };
    }, []);

    // Auto-End countdown: har second update hota hai, expire pe class UI se hat jati hai
    useEffect(() => {
        const tick = () => {
            setActiveLiveClasses(prev => {
                const now = Date.now();
                const expired = [];
                const updated = prev.map(lc => {
                    if (!lc.autoEndMinutes) return lc;
                    const expiresAt = new Date(lc.startTime).getTime() + lc.autoEndMinutes * 60 * 1000;
                    const secondsLeft = Math.max(0, Math.round((expiresAt - now) / 1000));                    if (secondsLeft === 0) expired.push(lc._id);
                    return { ...lc, _secondsLeft: secondsLeft };
                });
                if (expired.length > 0) {
                    liveClassAPI.cleanupExpired().catch(() => { });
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
            const res = await liveClassAPI.getActive();
            setActiveLiveClasses(res.data.data || []);
        } catch (error) {
            console.error('Error fetching live classes:', error);
        }
    };

    const fetchTimeTable = async () => {
        try {
            const res = await settingsAPI.getAll();
            const allSettings = res.data.data || {};
            const key = role === 'intern' ? 'intern_class_slots' : 'student_class_slots';
            const slots = allSettings[key];
            if (Array.isArray(slots) && slots.length > 0) {
                setTimeTableClasses(slots);
            }

            const holidayRes = await attendanceAPI.getInternHolidays();
            setHolidayDays(holidayRes.data.holidayDays || []);
        } catch (error) {
            console.error('Error fetching time table:', error);
        }
    };

    const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    const fetchDashboardData = async () => {
        setIsLoading(true);
        try {
            // Fetch Enrollments
            const response = await enrollmentAPI.getMy();
            const data = response.data.data || [];

            // Fetch chat unread counts
            let chatData = [];
            try {
                const chatRes = await chatAPI.getStudentCourses();
                chatData = chatRes.data.data || [];
            } catch (e) {
                console.error('Chat unread fetch failed', e);
            }

            const courses = data.map(e => {
                const courseId = e.course?._id || e._id;
                const unread = chatData.find(c => String(c._id) === String(courseId))?.totalUnread || 0;
                
                return {
                    ...e,
                    id: courseId,
                    title: e.course?.title || 'Unknown Program',
                    isActive: e.isActive,
                    unreadMessages: unread,
                    isCompleted: e.status === 'completed',
                    isFirstMonthVerified: e.installments?.[0]?.status === 'verified',
                    durationMonths: e.course?.durationMonths
                };
            });
            setEnrollments(courses);

            // Fetch fees (pending until paid and admin-verified)
            let totalPendingAmount = 0;
            try {
                const feeRes = await feeAPI.getMy();
                const fees = feeRes.data.data || [];
                const { totalAmount } = calculateOutstandingFees(fees);
                totalPendingAmount = totalAmount;
                // Sirf tab block jab due date guzar chuke (fee reminder ke time nahi)
                setHasOverdueFee(hasOverdueInstallment(fees));
            } catch (e) {
                // Ignore if no fee API access
            }

            // Fetch Assignments
            let activeAssignments = [];
            try {
                const assignRes = await assignmentAPI.getMy();
                const allAssignments = assignRes.data.assignments || [];
                activeAssignments = allAssignments.filter(a => {
                    const courseId = a.course?._id || a.course;
                    const courseEnroll = courses.find(c => c.id === courseId);
                    const isFirstMonthVerified = courseEnroll?.isFirstMonthVerified;

                    const mySub = a.submissions?.find(s => (s.user?._id || s.user) === (user?._id || user?.id));
                    const isSubmitted = !!mySub;
                    const isRejected = mySub?.status === 'rejected';

                    if (!isFirstMonthVerified) return false;

                    return (!isSubmitted) || isRejected;
                });
            } catch (e) {
                console.error('Error fetching assignments:', e);
            }
            setPendingAssignments(activeAssignments);

            // Build Stats
            setStats([
                {
                    title: t('dashboard.enrolledPrograms'),
                    value: courses.filter(c => c.isActive && !c.isCompleted).length.toString(),
                    icon: BookOpen,
                    iconBg: 'bg-primary/10',
                    iconColor: 'text-primary',
                    onClick: () => navigate(`/${role}/courses`, { state: { activeTab: 'enrolled' } }),
                },
                {
                    title: t('dashboard.pendingTasksUpper'),
                    value: activeAssignments.length.toString(),
                    icon: Clock,
                    iconBg: 'bg-amber-100',
                    iconColor: 'text-amber-600',
                    onClick: () => navigate(`/${role}/assignments`)
                },
                {
                    title: t('dashboard.certificates'),
                    value: courses.filter(c => c.isCompleted).length.toString(),
                    icon: CheckCircle,
                    iconBg: 'bg-primary/10',
                    iconColor: 'text-primary',
                    onClick: () => navigate(`/${role}/courses`, { state: { activeTab: 'completed' } }),
                },
                {
                    title: t('dashboard.totalPending'),
                    value: totalPendingAmount > 0 ? `Rs ${totalPendingAmount.toLocaleString()}` : t('dashboard.allClear'),
                    valueClassName: totalPendingAmount > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400',
                    icon: CreditCard,
                    iconBg: totalPendingAmount > 0 ? 'bg-red-100 dark:bg-red-900/20' : 'bg-green-100 dark:bg-green-900/20',
                    iconColor: totalPendingAmount > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400',
                    onClick: () => navigate(`/${role}/fees`)
                },
            ]);

        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-64 gap-3">
                <img src={loadingGifUrl} alt="Loading" className="w-32 h-32 sm:w-40 sm:h-40 object-contain" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Quiz Battle + Games */}
            <QuizBattleCard />

            <GamesCard />

            {/* Live Class Banner - Big and Prominent */}
            <AnimatePresence>
                {activeLiveClasses.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: -20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -20, scale: 0.95 }}
                        className="relative overflow-hidden"
                    >
                        {activeLiveClasses.map((liveClass) => (
                            <LiveClassBanner key={liveClass._id} liveClass={liveClass}>
                                {new Date(liveClass.startTime).getTime() <= Date.now() && (liveClass.link?.includes('/live-meet/') ? (
                                    enrollments.length > 0 && !hasOverdueFee ? (
                                        <button
                                            onClick={() => window.open(`/live-meet/${liveClass.link.split('/').pop()}`, '_blank')}
                                            className={liveClassPrimaryButtonClass}
                                        >
                                            <Video className="h-4 w-4 transition-transform group-hover/btn:scale-110" />
                                            Join Meeting
                                        </button>
                                    ) : (
                                        <span className={liveClassDisabledButtonClass}>
                                            <Video className="h-4 w-4" />
                                            {hasOverdueFee ? 'Pay Fee to Join' : 'Enroll to Join'}
                                        </span>
                                    )
                                ) : (
                                    enrollments.length > 0 && !hasOverdueFee ? (
                                        <a
                                            href={liveClass.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={liveClassPrimaryButtonClass}
                                        >
                                            <ExternalLink className="h-4 w-4 transition-transform group-hover/btn:rotate-12" />
                                            Join Meeting
                                        </a>
                                    ) : (
                                        <span className={liveClassDisabledButtonClass}>
                                            <ExternalLink className="h-4 w-4" />
                                            {hasOverdueFee ? 'Pay Fee to Join' : 'Enroll to Join'}
                                        </span>
                                    )
                                ))}
                            </LiveClassBanner>
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* High Priority Highlight */}
            {pendingAssignments.length > 0 && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-primary/5 border-2 border-primary/20 rounded-2xl p-4 flex items-center justify-between"
                >
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center text-white shadow-lg shadow-orange-200">
                            <Bell className="w-6 h-6 animate-bounce" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight">{t('dashboard.assignmentDueSoon')}</h3>
                            <p className="text-xs text-gray-600 font-medium lowercase">{t('dashboard.pendingTaskDetails', { count: pendingAssignments.length })}</p>
                        </div>
                    </div>
                    <button
                        onClick={() => navigate(`/${role}/assignments`)}
                        className="px-4 py-2 bg-primary text-white text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-[#e67e00] transition-colors shadow-sm"
                    >
                        {t('dashboard.reviewNow')}
                    </button>
                </motion.div>
            )}

            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-gradient-to-r from-[var(--bg-sidebar)] to-[var(--bg-sidebar-light)] rounded-2xl p-8 text-white shadow-xl"
            >
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-black mb-1 uppercase italic tracking-tighter">
                            {t('dashboard.welcomeBack', { name: user?.name?.split(' ')[0] || 'Intern' })}
                        </h1>
                        <p className="text-white/60 text-sm font-bold uppercase tracking-widest">
                            {t('dashboard.activePrograms', { count: enrollments.filter(e => e.isActive).length })} • {t('dashboard.pendingTasksUpper', { count: pendingAssignments.length })}
                        </p>
                    </div>
                </div>
            </motion.div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((stat, index) => (
                    <motion.div
                        key={stat.title}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                    >
                        <StatCard {...stat} value={<AnimatedNumber value={stat.value} />} />
                    </motion.div>
                ))}
            </div>

            {/* Main Content Grid */}
            <Reveal delay={0.05}>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Pending Tasks */}
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="lg:col-span-1 space-y-4"
                >
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold text-gray-900 uppercase italic">{t('dashboard.activeAssignments')}</h2>
                        <Badge variant="warning">{pendingAssignments.length}</Badge>
                    </div>
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-4 max-h-[500px] overflow-y-auto">
                        {pendingAssignments.length === 0 ? (
                            <div className="text-center py-12 opacity-50">
                                <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-2" />
                                <p className="text-xs font-black uppercase">{t('dashboard.assignmentsClear')}</p>
                            </div>
                        ) : (
                            pendingAssignments.map((assignment) => (
                                <div key={assignment._id} className="p-5 bg-gray-50 rounded-2xl border border-gray-100 group hover:border-primary/30 hover:bg-white hover:shadow-xl transition-all">
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-primary/5 rounded-xl flex items-center justify-center border border-primary/10 group-hover:bg-primary transition-colors">
                                                <Clock className="w-5 h-5 text-primary group-hover:text-white" />
                                            </div>
                                            <div>
                                                <h4 className="font-black text-gray-900 text-sm group-hover:text-primary transition-colors uppercase italic truncate max-w-[150px]">{assignment.title}</h4>
                                                <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mt-0.5">
                                                    {t('dashboard.deadline', { date: formatDate(assignment.dueDate) })}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => navigate(`/${role}/assignments`)}
                                        className="w-full py-2.5 bg-[var(--bg-sidebar)] hover:bg-[var(--bg-sidebar-light)] text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg active:scale-95"
                                    >
                                        {t('dashboard.goToSubmission')}
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </motion.div>

                {/* Enrolled Programs */}
                <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                    className="lg:col-span-2 space-y-4"
                >
                    <h2 className="text-xl font-bold text-gray-900 uppercase italic">{t('dashboard.registeredPrograms')}</h2>
                    <div className="space-y-4">
                        {enrollments.map((enrollment) => (
                            <div
                                key={enrollment._id}
                                onClick={() => navigate(`/${role}/assignments`, { state: { courseId: enrollment.id, tab: enrollment.unreadMessages > 0 ? 'chat' : 'assignments' } })}
                                className="flex items-center justify-between p-6 bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-all group relative cursor-pointer"
                            >
                                {enrollment.unreadMessages > 0 && (
                                    <div className="absolute -top-2 -right-2 w-7 h-7 bg-blue-500 text-white rounded-full flex items-center justify-center shadow-lg border-2 border-white animate-bounce z-20">
                                        <MessageSquare className="w-3 h-3" />
                                    </div>
                                )}
                                <div className="flex items-center gap-5">
                                    <div className="w-12 h-12 bg-primary/5 rounded-2xl flex items-center justify-center border border-primary/10 group-hover:bg-primary transition-colors">
                                        {(() => {
                                            const Icon = getCourseIcon(enrollment.course?.category, enrollment.course?.title);
                                            return <Icon className="w-6 h-6 text-primary group-hover:text-white transition-colors" />;
                                        })()}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 uppercase tracking-tight group-hover:text-primary transition-colors">{enrollment.course?.title || 'Program'}</h3>
                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1 italic">
                                            {enrollment.course?.durationMonths
                                                ? (enrollment.course.durationMonths === 1 ? t('dashboard.months', { count: 1 }) : t('dashboard.monthsPlural', { count: enrollment.course.durationMonths }))
                                                : t('dashboard.ongoing')}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    {enrollment.installments?.[0]?.status !== 'verified' ? (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); navigate(`/${role}/fees`); }}
                                            className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-all active:scale-95"
                                        >
                                            {t('dashboard.payFee')}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); navigate(`/${role}/assignments`, { state: { courseId: enrollment.id } }); }}
                                            className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-primary bg-primary/5 rounded-xl hover:bg-primary/10 transition-all active:scale-95"
                                        >
                                            {t('dashboard.portal')}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.div>
            </div>
            </Reveal>
        </div>
    );
};

export default InternDashboard;



