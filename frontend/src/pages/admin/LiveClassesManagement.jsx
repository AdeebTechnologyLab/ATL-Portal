import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import {
    Video,
    ExternalLink,
    Pencil,
    StopCircle,
    Trash2,
    Search,
    RefreshCw,
    Calendar,
    Timer,
    X,
    Radio,
    Users,
    CalendarClock,
    Save
} from 'lucide-react';
import PageHeader from '../../components/shared/PageHeader';
import Loader from '../../components/ui/Loader';
import { liveClassAPI } from '../../services/api';
import { getSocketURL } from '../../config/apiBaseUrl';
import { showToast } from '../../utils/customToast';
import { formatDateTime } from '../../utils/dateFormatter';

const VISIBILITY_LABELS = {
    all: 'All Students & Interns',
    student: 'Students Only',
    intern: 'Interns Only'
};

const getStatus = (lc) => {
    if (!lc.isActive) return 'ended';
    const start = new Date(lc.startTime).getTime();
    if (start > Date.now()) return 'scheduled';
    if (lc.autoEndMinutes && Date.now() >= start + lc.autoEndMinutes * 60 * 1000) return 'ended';
    return 'live';
};

const STATUS_STYLES = {
    live: 'bg-red-100 text-red-700 border-red-200',
    scheduled: 'bg-blue-100 text-blue-700 border-blue-200',
    ended: 'bg-gray-100 text-gray-500 border-gray-200'
};

const FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'live', label: 'Live' },
    { id: 'scheduled', label: 'Scheduled' },
    { id: 'ended', label: 'Ended' }
];

const LiveClassesManagement = () => {
    const [classes, setClasses] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState(null);
    const [editForm, setEditForm] = useState({ title: '', link: '', description: '', visibility: 'all' });
    const [isSaving, setIsSaving] = useState(false);
    const [, setTick] = useState(0);
    const socketRef = useRef(null);

    const fetchClasses = useCallback(async () => {
        try {
            const res = await liveClassAPI.getAll();
            setClasses(res.data.data || []);
        } catch (error) {
            console.error('Error fetching live classes:', error);
            showToast.error('Failed to load meetings');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchClasses();

        socketRef.current = io(getSocketURL(), { withCredentials: true });
        socketRef.current.on('live_class_started', fetchClasses);
        socketRef.current.on('live_class_ended', fetchClasses);

        return () => {
            if (socketRef.current) socketRef.current.disconnect();
        };
    }, [fetchClasses]);

    // Countdown / status ticker
    useEffect(() => {
        const interval = setInterval(() => setTick(t => t + 1), 1000);
        return () => clearInterval(interval);
    }, []);

    const handleOpen = (lc) => {
        if (lc.link?.includes('/live-meet/')) {
            window.open(`/live-meet/${lc.link.split('/').pop()}`, '_blank');
        } else if (lc.link) {
            window.open(lc.link, '_blank');
        }
    };

    const handleStop = async (lc) => {
        if (!window.confirm(`Stop "${lc.title}"? Students will lose access immediately.`)) return;
        try {
            await liveClassAPI.end(lc._id);
            showToast.success('Meeting stopped');
            fetchClasses();
        } catch (error) {
            console.error('Error ending live class:', error);
            showToast.error('Failed to stop meeting');
        }
    };

    const handleDelete = async (lc) => {
        if (!window.confirm(`Delete "${lc.title}" permanently?`)) return;
        try {
            await liveClassAPI.delete(lc._id);
            showToast.success('Meeting deleted');
            fetchClasses();
        } catch (error) {
            console.error('Error deleting live class:', error);
            showToast.error('Failed to delete meeting');
        }
    };

    const openEdit = (lc) => {
        setEditing(lc);
        setEditForm({
            title: lc.title || '',
            link: lc.link || '',
            description: lc.description || '',
            visibility: lc.visibility || 'all'
        });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!editForm.title.trim() || !editForm.link.trim()) {
            showToast.error('Title and link are required');
            return;
        }
        setIsSaving(true);
        try {
            await liveClassAPI.update(editing._id, editForm);
            showToast.success('Meeting updated');
            setEditing(null);
            fetchClasses();
        } catch (error) {
            console.error('Error updating live class:', error);
            showToast.error('Failed to update meeting');
        } finally {
            setIsSaving(false);
        }
    };

    const visibleClasses = classes.filter((lc) => {
        const status = getStatus(lc);
        if (filter !== 'all' && status !== filter) return false;
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
            (lc.title || '').toLowerCase().includes(q) ||
            (lc.createdBy?.name || '').toLowerCase().includes(q) ||
            (lc.description || '').toLowerCase().includes(q)
        );
    });

    const counts = {
        all: classes.length,
        live: classes.filter(c => getStatus(c) === 'live').length,
        scheduled: classes.filter(c => getStatus(c) === 'scheduled').length,
        ended: classes.filter(c => getStatus(c) === 'ended').length
    };

    if (isLoading) return <Loader />;

    return (
        <div className="space-y-5">
            <PageHeader
                title="Live Meetings"
                subtitle="All teacher-started meetings — edit, stop or join from here"
                icon={Video}
                actions={
                    <button
                        onClick={fetchClasses}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Refresh
                    </button>
                }
            >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                        {FILTERS.map((f) => (
                            <button
                                key={f.id}
                                onClick={() => setFilter(f.id)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${filter === f.id
                                    ? 'bg-primary text-white border-primary'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                    }`}
                            >
                                {f.label}
                                <span className="ml-1.5 opacity-70">{counts[f.id]}</span>
                            </button>
                        ))}
                    </div>
                    <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search title or teacher..."
                            className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>
                </div>
            </PageHeader>

            {visibleClasses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
                    <Video className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <p className="font-semibold text-gray-700">No meetings found</p>
                    <p className="text-sm text-gray-500 mt-1">
                        Meetings started by teachers will appear here in real time.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {visibleClasses.map((lc, index) => {
                        const status = getStatus(lc);
                        const start = new Date(lc.startTime).getTime();
                        const secondsLeft = lc.autoEndMinutes && status === 'live'
                            ? Math.max(0, Math.round((start + lc.autoEndMinutes * 60 * 1000 - Date.now()) / 1000))
                            : null;
                        const isAdeebMeet = lc.link?.includes('/live-meet/');

                        return (
                            <motion.div
                                key={lc._id}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: Math.min(index * 0.03, 0.3) }}
                                className={`bg-white rounded-2xl border p-4 sm:p-5 ${status === 'live'
                                    ? 'border-red-200 bg-red-50/40'
                                    : 'border-gray-100'
                                    }`}
                            >
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${status === 'live'
                                            ? 'bg-red-100'
                                            : status === 'scheduled'
                                                ? 'bg-blue-100'
                                                : 'bg-gray-100'
                                            }`}>
                                            {status === 'live' ? (
                                                <Radio className="w-5 h-5 text-red-600 animate-pulse" />
                                            ) : status === 'scheduled' ? (
                                                <CalendarClock className="w-5 h-5 text-blue-600" />
                                            ) : (
                                                <Video className="w-5 h-5 text-gray-400" />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="font-bold text-gray-900 truncate">{lc.title}</h3>
                                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wide ${STATUS_STYLES[status]}`}>
                                                    {status === 'live' ? 'Live Now' : status === 'scheduled' ? 'Scheduled' : 'Ended'}
                                                </span>
                                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                                                    {isAdeebMeet ? 'Adeeb Meet' : 'External Link'}
                                                </span>
                                            </div>
                                            <p className="text-sm text-gray-500 mt-1 flex items-center gap-3 flex-wrap">
                                                <span className="inline-flex items-center gap-1">
                                                    <Users className="w-3.5 h-3.5" />
                                                    {lc.createdBy?.name || 'Teacher'}
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    {formatDateTime(lc.startTime)}
                                                </span>
                                                <span>{VISIBILITY_LABELS[lc.visibility] || lc.visibility}</span>
                                                {lc.course?.title && <span>Course: {lc.course.title}</span>}
                                            </p>
                                            {lc.description && (
                                                <p className="text-xs text-gray-400 mt-1 line-clamp-1">{lc.description}</p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                                        {secondsLeft !== null && (
                                            <span className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg ${secondsLeft <= 60
                                                ? 'bg-orange-100 text-orange-700 animate-pulse'
                                                : 'bg-red-100 text-red-600'
                                                }`}>
                                                <Timer className="w-3.5 h-3.5" />
                                                {`${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`}
                                            </span>
                                        )}

                                        {status !== 'ended' && (
                                            <button
                                                onClick={() => handleOpen(lc)}
                                                className="px-3.5 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-1.5 text-sm font-semibold"
                                            >
                                                {isAdeebMeet ? <Video className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
                                                Join
                                            </button>
                                        )}

                                        <button
                                            onClick={() => openEdit(lc)}
                                            className="px-3.5 py-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors flex items-center gap-1.5 text-sm font-semibold"
                                        >
                                            <Pencil className="w-4 h-4" />
                                            Edit
                                        </button>

                                        {status !== 'ended' && (
                                            <button
                                                onClick={() => handleStop(lc)}
                                                className="px-3.5 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center gap-1.5 text-sm font-semibold"
                                            >
                                                <StopCircle className="w-4 h-4" />
                                                Stop
                                            </button>
                                        )}

                                        <button
                                            onClick={() => handleDelete(lc)}
                                            className="px-2.5 py-2 bg-gray-50 text-gray-500 border border-gray-200 rounded-lg hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                                            title="Delete meeting"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            )}

            {/* Edit Modal */}
            <AnimatePresence>
                {editing && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setEditing(null)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100 shrink-0">
                                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    <Pencil className="w-5 h-5 text-primary" />
                                    Edit Meeting
                                </h3>
                                <button
                                    onClick={() => setEditing(null)}
                                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
                                <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Class Title *
                                        </label>
                                        <input
                                            type="text"
                                            value={editForm.title}
                                            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                            placeholder="e.g., Web Development Live Session"
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Meeting Link *
                                        </label>
                                        <input
                                            type="text"
                                            value={editForm.link}
                                            onChange={(e) => setEditForm({ ...editForm, link: e.target.value })}
                                            placeholder="https://meet.google.com/... or /live-meet/ROOM"
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Description
                                        </label>
                                        <textarea
                                            value={editForm.description}
                                            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                            placeholder="Optional description..."
                                            rows={3}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Visible To
                                        </label>
                                        <select
                                            value={editForm.visibility}
                                            onChange={(e) => setEditForm({ ...editForm, visibility: e.target.value })}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent bg-white"
                                        >
                                            <option value="all">All Students & Interns</option>
                                            <option value="student">Students Only</option>
                                            <option value="intern">Interns Only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="px-6 py-4 border-t border-gray-100 flex gap-3 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setEditing(null)}
                                        className="flex-1 px-4 py-3 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSaving}
                                        className="flex-1 px-4 py-3 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                                    >
                                        {isSaving ? 'Saving...' : (<><Save className="w-4 h-4" /> Save Changes</>)}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default LiveClassesManagement;
