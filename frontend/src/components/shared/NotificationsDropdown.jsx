import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Bell,
    X,
    ClipboardList,
    FileText,
    Award,
    CreditCard,
    Calendar,
    CheckCheck,
    ChevronRight,
    Inbox
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { formatDate } from '../../utils/dateFormatter';

const getNotificationIcon = (notification) => {
    const title = (notification.title || '').toLowerCase();
    const type = notification.type;

    if (type === 'test_assigned' || title.includes('test')) {
        return <ClipboardList className="w-4 h-4 text-rose-500" />;
    }
    if (type === 'assignment_assigned' || title.includes('assignment')) {
        return <FileText className="w-4 h-4 text-blue-500" />;
    }
    if (type === 'graded' || title.includes('graded') || title.includes('marks')) {
        return <Award className="w-4 h-4 text-emerald-500" />;
    }
    if (title.includes('fee') || title.includes('payment')) {
        return <CreditCard className="w-4 h-4 text-primary" />;
    }
    if (title.includes('class') || title.includes('live')) {
        return <Calendar className="w-4 h-4 text-indigo-500" />;
    }
    return <Bell className="w-4 h-4 text-primary" />;
};

const formatNotificationTime = (date) => {
    const now = new Date();
    const notifDate = new Date(date);
    const diffMs = now - notifDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    return formatDate(notifDate);
};

const SectionLabel = ({ label, count, isDark }) => (
    <div className="flex items-center gap-2 px-4 pt-3.5 pb-1">
        <span className={`text-[10px] font-black uppercase tracking-[0.15em] ${isDark ? 'text-white/40' : 'text-gray-400'}`}>
            {label}
        </span>
        <span className={`h-px flex-1 ${isDark ? 'bg-white/10' : 'bg-gray-100'}`} />
        <span className={`text-[10px] font-black tabular-nums ${isDark ? 'text-white/30' : 'text-gray-400'}`}>
            {count}
        </span>
    </div>
);

const NotificationsDropdown = ({
    onClose,
    notifications,
    pendingTasks,
    unreadCount = 0,
    onMarkAllRead,
    onNotificationClick,
    className = 'right-0 mt-2 w-80 z-[60]'
}) => {
    const { isDark } = useTheme();
    const navigate = useNavigate();
    const [showAll, setShowAll] = useState(false);

    const unread = notifications.filter((n) => !n.isRead).length;
    const hasUnread = unread > 0 || unreadCount > 0;
    const total = notifications.length + pendingTasks.length;

    useEffect(() => {
        if (!showAll) return;
        const onKey = (e) => {
            if (e.key === 'Escape') setShowAll(false);
        };
        document.addEventListener('keydown', onKey);
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prevOverflow;
        };
    }, [showAll]);

    const handleTaskClick = (task) => {
        navigate(task.path, {
            state: { tab: 'assignments', assignmentId: task.assignmentId, courseId: task.courseId }
        });
        onClose();
    };

    const handleNotifClick = (notification) => {
        onNotificationClick(notification);
        setShowAll(false);
    };

    const renderTask = (task) => (
        <button
            key={task._id}
            type="button"
            onClick={() => handleTaskClick(task)}
            className={`w-full text-left px-4 py-3 flex items-start gap-3 border-b transition-colors group ${isDark
                ? 'border-white/5 hover:bg-white/[0.06]'
                : 'border-gray-50 hover:bg-gray-50'
            }`}
        >
            <span className={`mt-0.5 p-2 rounded-lg shrink-0 ${isDark ? 'bg-primary/15 text-primary' : 'bg-primary/10 text-primary'}`}>
                <ClipboardList className="w-4 h-4" />
            </span>
            <span className="flex-1 min-w-0">
                <span className={`block text-sm font-bold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    {task.title}
                </span>
                <span className={`block text-[11px] mt-0.5 truncate ${isDark ? 'text-white/50' : 'text-gray-500'}`}>
                    {task.message}
                </span>
                <span className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-black uppercase tracking-wider text-primary bg-primary/10 px-1.5 py-0.5 rounded-md">
                    <Calendar className="w-3 h-3" />
                    {new Date(task.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </span>
            </span>
            <ChevronRight className={`w-4 h-4 mt-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? 'text-white/40' : 'text-gray-400'}`} />
        </button>
    );

    const renderNotification = (notification) => (
        <button
            key={notification._id}
            type="button"
            onClick={() => handleNotifClick(notification)}
            className={`w-full text-left px-4 py-3 flex items-start gap-3 border-b transition-colors group ${isDark ? 'border-white/5' : 'border-gray-50'} ${!notification.isRead
                ? (isDark ? 'bg-primary/[0.08] hover:bg-primary/15' : 'bg-primary/[0.04] hover:bg-primary/[0.08]')
                : (isDark ? 'hover:bg-white/5' : 'hover:bg-gray-50')
            }`}
        >
            <span className={`mt-0.5 p-2 rounded-lg shrink-0 ${isDark ? 'bg-white/10' : 'bg-gray-100'}`}>
                {getNotificationIcon(notification)}
            </span>
            <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2">
                    <span className={`text-sm truncate ${!notification.isRead ? 'font-bold' : 'font-medium'} ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        {notification.title}
                    </span>
                    {!notification.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                </span>
                <span className={`block text-xs mt-0.5 line-clamp-2 ${isDark ? 'text-white/50' : 'text-gray-500'}`}>
                    {notification.message}
                </span>
                <span className={`block text-[10px] mt-1 font-semibold ${isDark ? 'text-white/30' : 'text-gray-400'}`}>
                    {formatNotificationTime(notification.createdAt)}
                </span>
            </span>
            <ChevronRight className={`w-4 h-4 mt-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? 'text-white/40' : 'text-gray-400'}`} />
        </button>
    );

    const renderList = () => {
        if (total === 0) {
            return (
                <div className="px-6 py-10 text-center">
                    <span className={`inline-flex p-4 rounded-2xl mb-3 ${isDark ? 'bg-white/5' : 'bg-gray-100'}`}>
                        <Inbox className={`w-8 h-8 ${isDark ? 'text-white/30' : 'text-gray-400'}`} />
                    </span>
                    <p className={`text-sm font-bold ${isDark ? 'text-white/70' : 'text-gray-700'}`}>You're all caught up</p>
                    <p className={`text-xs mt-1 ${isDark ? 'text-white/40' : 'text-gray-400'}`}>New alerts and tasks will appear here.</p>
                </div>
            );
        }
        return (
            <>
                {pendingTasks.length > 0 && (
                    <>
                        <SectionLabel label="To do" count={pendingTasks.length} isDark={isDark} />
                        {pendingTasks.map(renderTask)}
                    </>
                )}
                {notifications.length > 0 && (
                    <>
                        <SectionLabel label="Earlier" count={notifications.length} isDark={isDark} />
                        {notifications.map(renderNotification)}
                    </>
                )}
            </>
        );
    };

    const markAllBtn = hasUnread && (
        <button
            type="button"
            onClick={onMarkAllRead}
            className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-lg transition-all ${isDark
                ? 'text-primary hover:text-white hover:bg-white/10'
                : 'text-primary hover:text-white hover:bg-primary'
            }`}
        >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
        </button>
    );

    return (
        <>
            <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className={`absolute rounded-2xl shadow-2xl border overflow-hidden transition-colors duration-200 ${isDark ? 'bg-[var(--bg-sidebar)] border-white/10' : 'bg-white border-gray-100'} ${className}`}
            >
                {/* Header */}
                <div className={`p-4 border-b flex items-center justify-between gap-2 ${isDark ? 'border-white/10' : 'border-gray-100'}`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                            <img
                                src="/logo.png"
                                alt="Logo"
                                className="w-5 h-5 object-contain"
                                onError={(e) => { e.target.style.display = 'none'; }}
                            />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <h3 className={`text-sm font-black tracking-tight truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    Notifications
                                </h3>
                                {unread > 0 && (
                                    <span className="text-[9px] font-black bg-primary text-white px-1.5 py-0.5 rounded-full tabular-nums leading-none">
                                        {unread}
                                    </span>
                                )}
                            </div>
                            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-primary">Adeeb Tech Hub</p>
                        </div>
                    </div>
                    {markAllBtn}
                </div>

                {/* List */}
                <div className="max-h-[22rem] overflow-y-auto">
                    {renderList()}
                </div>

                {/* Footer */}
                <div className={`p-2.5 border-t ${isDark ? 'border-white/10 bg-white/[0.03]' : 'border-gray-100 bg-gray-50'}`}>
                    <button
                        type="button"
                        onClick={() => setShowAll(true)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${isDark
                            ? 'text-primary hover:bg-white/10 hover:text-white'
                            : 'text-primary hover:bg-primary hover:text-white'
                        }`}
                    >
                        View all notifications
                        <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                </div>
            </motion.div>

            {/* View All — full screen modal (portal escapes header stacking context) */}
            {showAll && createPortal(
                <div
                    className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
                    onClick={() => setShowAll(false)}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden border ${isDark ? 'bg-[var(--bg-sidebar)] border-white/10' : 'bg-white border-gray-100'}`}
                    >
                        {/* Modal Header */}
                        <div className={`p-4 sm:p-5 border-b flex items-center justify-between gap-3 ${isDark ? 'border-white/10' : 'border-gray-100'}`}>
                            <div className="flex items-center gap-3 min-w-0">
                                <span className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 shrink-0">
                                    <Bell className="w-5 h-5 text-primary" />
                                </span>
                                <div className="min-w-0">
                                    <h2 className={`text-base sm:text-lg font-black tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        All Notifications
                                    </h2>
                                    <p className={`text-[11px] font-semibold ${isDark ? 'text-white/50' : 'text-gray-500'}`}>
                                        {unread > 0 ? `${unread} unread` : 'All read'} · {notifications.length} total
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {markAllBtn}
                                <button
                                    type="button"
                                    onClick={() => setShowAll(false)}
                                    aria-label="Close"
                                    className={`p-2 rounded-xl transition-all ${isDark ? 'text-white/50 hover:text-white hover:bg-white/10' : 'text-gray-400 hover:text-gray-900 hover:bg-gray-100'}`}
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto">
                            {total === 0 ? (
                                <div className="px-6 py-14 text-center">
                                    <span className={`inline-flex p-4 rounded-2xl mb-3 ${isDark ? 'bg-white/5' : 'bg-gray-100'}`}>
                                        <Inbox className={`w-8 h-8 ${isDark ? 'text-white/30' : 'text-gray-400'}`} />
                                    </span>
                                    <p className={`text-sm font-bold ${isDark ? 'text-white/70' : 'text-gray-700'}`}>You're all caught up</p>
                                    <p className={`text-xs mt-1 ${isDark ? 'text-white/40' : 'text-gray-400'}`}>New alerts and tasks will appear here.</p>
                                </div>
                            ) : (
                                <>
                                    {pendingTasks.length > 0 && (
                                        <>
                                            <SectionLabel label="To do" count={pendingTasks.length} isDark={isDark} />
                                            {pendingTasks.map(renderTask)}
                                        </>
                                    )}
                                    {notifications.length > 0 && (
                                        <>
                                            <SectionLabel label="Earlier" count={notifications.length} isDark={isDark} />
                                            {notifications.map(renderNotification)}
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                    </motion.div>
                </div>,
                document.body
            )}
        </>
    );
};

export default NotificationsDropdown;
