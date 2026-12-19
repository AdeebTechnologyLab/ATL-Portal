import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useSelector, useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    Search, Calendar, Briefcase, CheckCircle, Send, Upload, AlertCircle, Trash2, MessageSquare, ChevronLeft, ChevronRight, X, Save
} from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import { taskAPI, googleDriveAPI, authAPI } from '../../services/api';
import { updateUser } from '../../features/auth/authSlice';
import { getCategoryIcon, getCategoryColor } from '../../utils/taskCategoryIcons';
import Loader, { ButtonLoader } from '../../components/ui/Loader';
import PageHeader from '../../components/shared/PageHeader';
import Reveal from '../../components/shared/Reveal';
import BirthdayWish from '../../components/dashboard/BirthdayWish';
import { formatDate } from '../../utils/dateFormatter';

const GoogleDriveIcon = ({ className = '' }) => (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
        <path fill="currentColor" d="M8.1 3h5.2l7.3 12.6H15.4L8.1 3Z" opacity="0.95" />
        <path fill="currentColor" d="M8.1 3 1.4 14.6 4 19.1 10.7 7.5 8.1 3Z" opacity="0.75" />
        <path fill="currentColor" d="M4 19.1h13.5l2.6-4.5H6.6L4 19.1Z" />
    </svg>
);

const BrowseTasks = () => {
    const { user } = useSelector((state) => state.auth);
    const dispatch = useDispatch();
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('available');
    const [selectedTask, setSelectedTask] = useState(null);
    const [applyModalOpen, setApplyModalOpen] = useState(false);
    const [submitModalOpen, setSubmitModalOpen] = useState(false);
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [applicationMessage, setApplicationMessage] = useState('');
    const [submission, setSubmission] = useState({ notes: '', projectLink: '', bankName: '', accountName: '', accountNumber: '', requestedAmount: '' });
    const [driveStatus, setDriveStatus] = useState({ configured: false, connected: false, googleEmail: '' });
    const [driveFile, setDriveFile] = useState(null);
    const [driveUploadItems, setDriveUploadItems] = useState([]);
    const [isDriveUploading, setIsDriveUploading] = useState(false);
    const [driveError, setDriveError] = useState('');
    const [tasks, setTasks] = useState([]);
    const [myTasks, setMyTasks] = useState([]);
    const [isFetching, setIsFetching] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [savingAccount, setSavingAccount] = useState(false);
    const [accountSaved, setAccountSaved] = useState(false);
    const [accountError, setAccountError] = useState('');
    const [error, setError] = useState('');
    const [completedShowcase, setCompletedShowcase] = useState([]);
    const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
    const [feedbackData, setFeedbackData] = useState({ rating: 5, text: '' });
    const [galleryOpen, setGalleryOpen] = useState(false);
    const [galleryImages, setGalleryImages] = useState([]);
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [expandedFeedback, setExpandedFeedback] = useState({});
    const [cancellingTaskId, setCancellingTaskId] = useState(null);

    const location = useLocation();
    const navigate = useNavigate();
    
    useEffect(() => {
        if (location.state?.tab) {
            setActiveTab(['showcase', 'expired'].includes(location.state.tab) ? 'available' : location.state.tab);
        }
        if (location.state?.searchQuery) {
            setSearchQuery(location.state.searchQuery);
        }
    }, [location.state]);

    const openGallery = (task) => {
        const imgs = task.images && task.images.length > 0 ? task.images : (task.image ? [task.image] : []);
        if (imgs.length > 0) {
            setGalleryImages(imgs);
            setCurrentImageIndex(0);
            setGalleryOpen(true);
        }
    };

    const nextImage = (e) => {
        e?.stopPropagation();
        setCurrentImageIndex((prev) => (prev + 1) % galleryImages.length);
    };

    const prevImage = (e) => {
        e?.stopPropagation();
        setCurrentImageIndex((prev) => (prev === 0 ? galleryImages.length - 1 : prev - 1));
    };

    // Google Drive connection status
    useEffect(() => {
        googleDriveAPI.getStatus()
            .then(response => setDriveStatus(response.data))
            .catch(() => setDriveStatus({ configured: false, connected: false, googleEmail: '' }));
    }, []);

    // Fetch tasks on component mount
    useEffect(() => {
        fetchTasks();
        const refreshTasksSilently = () => fetchTasks(true);
        const refreshTimer = window.setInterval(refreshTasksSilently, 30000);
        window.addEventListener('job-applications-updated', refreshTasksSilently);
        return () => {
            window.clearInterval(refreshTimer);
            window.removeEventListener('job-applications-updated', refreshTasksSilently);
        };
    }, []);

    const fetchTasks = async (silent = false) => {
        if (!silent) setIsFetching(true);
        setError('');
        try {
            const [allTasksRes, myTasksRes, showcaseRes] = await Promise.allSettled([
                taskAPI.getAll({}), // Fetch all statuses
                taskAPI.getMy(),
                taskAPI.getCompletedShowcase()
            ]);
            const extract = (res) => {
                if (!res || res.status !== 'fulfilled' || !res.value) return [];
                const payload = res.value.data;
                if (Array.isArray(payload)) return payload;
                if (Array.isArray(payload?.data)) return payload.data;
                if (Array.isArray(payload?.tasks)) return payload.tasks;
                return [];
            };
            setTasks(extract(allTasksRes));
            setMyTasks(extract(myTasksRes));
            setCompletedShowcase(extract(showcaseRes));
            if (allTasksRes.status === 'rejected') {
                console.error('Error fetching all tasks:', allTasksRes.reason);
                const msg = allTasksRes.reason?.response?.data?.message || allTasksRes.reason?.message || 'Failed to load tasks. Please try again.';
                setError(msg);
            } else if (tasks.length === 0) {
                // keep silent; data may genuinely be empty
            }
        } catch (err) {
            console.error('Error fetching tasks:', err);
            setError('Failed to load tasks. Please try again.');
        } finally {
            if (!silent) setIsFetching(false);
        }
    };

    // Check if user has applied to a task
    const getCurrentApplication = (task) => {
        const userId = String(user?.id || user?._id);
        return (task.applicants || [])
            .filter(application => String(application.user?._id || application.user) === userId)
            .sort((a, b) => (b.cycle || 1) - (a.cycle || 1))[0];
    };

    const hasApplied = (task) => {
        const application = getCurrentApplication(task);
        if (!application) return false;
        if (application.status) return application.status !== 'completed';
        const hasHistoricalFeedback = task.feedback?.some(feedback => String(feedback.user?._id || feedback.user) === String(user?.id || user?._id));
        return isAssignedToMe(task) || !hasHistoricalFeedback;
    };

    const hasCurrentFeedback = (task) => {
        const cycle = getCurrentApplication(task)?.cycle || 1;
        return task.feedback?.some(feedback => String(feedback.user?._id || feedback.user) === String(user?.id || user?._id) && (feedback.cycle || 1) === cycle);
    };

    const getCurrentPayment = (task) => {
        const userId = String(user?.id || user?._id);
        const cycle = getCurrentApplication(task)?.cycle || 1;
        return [...(task.paymentHistory || [])].reverse().find(payment =>
            String(payment.user?._id || payment.user) === userId && (payment.cycle || 1) === cycle
        );
    };

    // Check if task is assigned to current user
    const isAssignedToMe = (task) => {
        if (!task.assignedTo) return false;
        if (Array.isArray(task.assignedTo)) {
            return task.assignedTo.some(u => {
                const uId = u._id || u; // Handle populated object or ID string
                return String(uId) === String(user?.id) || String(uId) === String(user?._id);
            });
        }
        const tId = task.assignedTo._id || task.assignedTo;
        return String(tId) === String(user?.id) || String(tId) === String(user?._id);
    };

    // Check if I have submitted
    const hasSubmitted = (task) => {
        if (!task.submissions || !Array.isArray(task.submissions)) return false;
        const cycle = getCurrentApplication(task)?.cycle || 1;
        return task.submissions.some(s => (String(s.user?._id || s.user) === String(user?.id || user?._id)) && (s.cycle || 1) === cycle);
    };

    // Check if task deadline has passed
    const isExpired = (task) => {
        if (task.manualStatus === 'expired') return true;
        if (task.manualStatus === 'active') return false;
        if (task.isLifetime) return false;
        if (!task.deadline) return false;
        // Expired if not assigned to ANYONE and status is open
        return new Date(task.deadline) < new Date() && (!task.assignedTo || task.assignedTo.length === 0) && task.status === 'open';
    };

    // Get available tasks (open, assigned, or submitted - basically any not completed)
    const availableTasks = tasks.filter(t =>
        t.status !== 'completed' &&
        t.manualStatus !== 'completed' &&
        !isExpired(t) &&
        !hasApplied(t)
    );

    // Get tasks I've applied to (from my tasks)
    const appliedTasks = myTasks.filter(t => hasApplied(t) && !isAssignedToMe(t));

    // Get tasks assigned to me (in progress - not yet submitted, pending payment, or awaiting feedback)
    const assignedTasks = myTasks.filter(t =>
        isAssignedToMe(t) &&
        (t.status === 'assigned' ||
            (t.status === 'submitted' && !t.paymentSent) ||
            (t.status === 'completed' && t.paymentSent && !hasCurrentFeedback(t)))
    );

    // Get completed tasks (only show tasks where payment has been received)
    const completedTasks = myTasks.filter(t =>
        (t.paymentHistory || []).some(p => String(p.user?._id || p.user) === String(user?.id || user?._id))
    );

    // Get expired tasks (deadline passed without assignment)
    const expiredTasks = tasks.filter(t => t.status === 'open' && isExpired(t));

    const showcaseTasks = completedShowcase.filter(task => task.feedback?.length > 0);

    const getCurrentTasks = () => {
        switch (activeTab) {
            case 'applied': return appliedTasks;
            case 'assigned': return assignedTasks;
            case 'completed': return completedTasks;
            default: {
                // Sab posts ek list mein (dedupe by _id): available -> expired -> applied -> assigned -> completed -> baqi -> showcase
                const seen = new Set();
                const merged = [];
                [availableTasks, expiredTasks, appliedTasks, assignedTasks, completedTasks, tasks, showcaseTasks].forEach(list =>
                    list.forEach(t => {
                        const id = String(t?._id || '');
                        if (!id || seen.has(id)) return;
                        seen.add(id);
                        merged.push(t);
                    })
                );
                return merged;
            }
        }
    };

    const filteredTasks = getCurrentTasks().filter(t =>
        t.title?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Render category icon component
    const renderCategoryIcon = (category, size = 'w-6 h-6') => {
        const IconComponent = getCategoryIcon(category);
        return <IconComponent className={`${size} ${getCategoryColor(category)}`} />;
    };

    // Budget: numbers → "Rs 4,500", ranges → "Rs 10,000-50,000", text → shown as-is
    const formatBudget = (budget) => {
        if (budget == null || String(budget).trim() === '') return '';
        const text = String(budget).trim();
        const numeric = Number(text);
        if (!isNaN(numeric)) return `Rs ${numeric.toLocaleString()}`;
        return /\d/.test(text) ? `Rs ${text}` : text;
    };

    const handleApply = async () => {
        if (!selectedTask) return;
        setIsSubmitting(true);
        setError('');
        try {
            await taskAPI.apply(selectedTask._id, applicationMessage);
            setApplyModalOpen(false);
            setApplicationMessage('');
            setSelectedTask(null);
            await fetchTasks(true);
            setActiveTab('applied');
            window.dispatchEvent(new CustomEvent('job-applications-updated'));
        } catch (err) {
            console.error('Error applying:', err);
            setError(err.response?.data?.message || 'Failed to apply. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleConnectGoogleDrive = async () => {
        try {
            setDriveError('');
            const response = await googleDriveAPI.getAuthUrl();
            window.location.assign(response.data.url);
        } catch (error) {
            setDriveError(error.response?.data?.message || 'Google Drive connection is not configured yet.');
        }
    };

    const handleDriveUpload = async (event) => {
        const files = Array.from(event.target.files || []);
        event.target.value = '';
        if (!files.length || !selectedTask) return;

        setIsDriveUploading(true);
        setDriveError('');
        try {
            const formData = new FormData();
            files.forEach(file => formData.append('files', file));
            formData.append('uploadId', `job-${Date.now()}`);
            const response = await googleDriveAPI.upload(formData);
            const uploaded = response.data.file;
            setDriveFile(uploaded);
            setDriveUploadItems((uploaded.files || []).map(file => ({
                clientId: `drive-${file.id}`,
                name: file.name,
                size: Number(file.size || 0),
                status: 'uploaded',
                uploadedFile: file
            })));
        } catch (error) {
            const responseCode = error.response?.data?.code;
            if (responseCode === 'GOOGLE_DRIVE_REAUTH_REQUIRED') {
                setDriveStatus(previous => ({ ...previous, connected: false, googleEmail: '' }));
                setDriveError('Drive permission was not allowed. Click Connect Google Drive again, then tick the Drive file access checkbox and continue.');
            } else {
                setDriveError(error.response?.data?.message || 'Files could not be uploaded to Drive.');
            }
        } finally {
            setIsDriveUploading(false);
        }
    };

    const handleRemoveDriveItem = async (item) => {
        if (!item.uploadedFile?.id) return;
        try {
            await googleDriveAPI.deleteFile(item.uploadedFile.id);
            setDriveUploadItems(previous => previous.filter(entry => entry.clientId !== item.clientId));
            setDriveFile(null);
        } catch (error) {
            setDriveError(error.response?.data?.message || 'Could not delete the file.');
        }
    };

    const handleSaveAccount = async () => {
        setSavingAccount(true);
        setAccountError('');
        try {
            const response = await authAPI.updateProfile({
                bankName: submission.bankName.trim(),
                accountName: submission.accountName.trim(),
                accountNumber: submission.accountNumber.trim()
            });
            if (response.data.user) dispatch(updateUser(response.data.user));
            setAccountSaved(true);
            setTimeout(() => setAccountSaved(false), 2500);
        } catch (err) {
            setAccountError(err.response?.data?.message || 'Account details could not be saved. Please try again.');
        } finally {
            setSavingAccount(false);
        }
    };

    const handleSubmitWork = async () => {
        if (!selectedTask) return;
        if (!submission.bankName.trim() || !submission.accountName.trim() || !submission.accountNumber.trim()) {
            setAccountError('Please fill Bank Name, Account Name and Account Number, then tap Save.');
            return;
        }
        setIsSubmitting(true);
        setError('');
        try {
            const formData = new FormData();
            formData.append('notes', submission.notes);
            // Google Drive upload hone par folder link Project Link ke sath save hota hai
            const driveLink = driveFile?.webViewLink || '';
            const manualLink = submission.projectLink.trim();
            formData.append('projectLink', [manualLink, driveLink].filter(Boolean).join(' | '));
            if (driveFile) {
                formData.append('googleDriveFileId', driveFile.id || '');
                formData.append('googleDriveFileName', driveFile.name || 'Google Drive Files');
            }
            const accountDetails = [
                submission.bankName.trim() && `Bank: ${submission.bankName.trim()}`,
                submission.accountName.trim() && `Account Name: ${submission.accountName.trim()}`,
                submission.accountNumber.trim() && `Account Number: ${submission.accountNumber.trim()}`
            ].filter(Boolean).join(' | ');
            formData.append('accountDetails', accountDetails);
            formData.append('requestedAmount', submission.requestedAmount.replace(/,/g, ''));
            await taskAPI.submit(selectedTask._id, formData);
            setSubmitModalOpen(false);
            setSubmission({ notes: '', projectLink: '', bankName: '', accountName: '', accountNumber: '', requestedAmount: '' });
            setDriveFile(null);
            setDriveUploadItems([]);
            setDriveError('');
            setSelectedTask(null);
            fetchTasks();
        } catch (err) {
            console.error('Error submitting:', err);
            setError(err.response?.data?.message || 'Failed to submit. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleFeedbackSubmit = async () => {
        if (!feedbackData.text.trim() || !selectedTask) return;
        setIsSubmitting(true);
        setError('');
        try {
            await taskAPI.addFeedback(selectedTask._id, feedbackData);
            setFeedbackModalOpen(false);
            setFeedbackData({ rating: 5, text: '' });
            setSelectedTask(null);
            fetchTasks();
            alert('Feedback submitted successfully!');
        } catch (err) {
            console.error('Error submitting feedback:', err);
            setError(err.response?.data?.message || 'Failed to submit feedback. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCancelApplication = async (task) => {
        if (!window.confirm('Cancel your application for this job? You can apply again later.')) return;
        setCancellingTaskId(task._id);
        try {
            await taskAPI.cancel(task._id);
            await fetchTasks();
            alert('Application cancelled successfully.');
        } catch (err) {
            console.error('Error cancelling application:', err);
            alert(err.response?.data?.message || 'Failed to cancel application');
        } finally {
            setCancellingTaskId(null);
        }
    };

    if (isFetching) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader message="Loading Paid Tasks..." size="lg" />
            </div>
        );
    }

    return (
        <div className="space-y-4 sm:space-y-6">
            <BirthdayWish />
            {/* Header */}
            <PageHeader
                title="Job Posting"
                subtitle="Browse, apply, and complete job postings"
                icon={Briefcase}
            />

            {/* Error */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-red-500" />
                    <span className="text-red-600">{error}</span>
                </div>
            )}

            {/* Search */}
            <Reveal delay={0.05}>
            <div className="bg-transparent sm:bg-white dark:bg-transparent sm:dark:bg-slate-900 rounded-xl sm:rounded-2xl p-0 sm:p-4 border-0 sm:border border-gray-100 dark:border-slate-700">
                <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 border border-gray-200 dark:border-slate-700 shadow-sm">
                    <Search className="w-5 h-5 text-gray-400 mr-3" />
                    <input
                        type="text"
                        placeholder="Search tasks..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="!bg-transparent !border-0 !shadow-none !ring-0 outline-none w-full text-gray-700 dark:text-white text-sm p-0 focus:!ring-0 focus:!border-0"
                    />
                </div>
            </div>
            </Reveal>

            {/* Tasks Grid */}
            <Reveal delay={0.05}>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-6">
                {filteredTasks.map((task, index) => {
                    const assigned = isAssignedToMe(task);
                    const submitted = hasSubmitted(task);
                    const isPaid = task.paymentSent && task.status === 'completed';
                    const currentPayment = getCurrentPayment(task);
                    const expired = isExpired(task);
                    const hasUserFeedback = hasCurrentFeedback(task);

                    return (
                        <motion.div
                            key={task._id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className={`card-hover bg-white dark:bg-slate-900 rounded-xl sm:rounded-2xl p-3.5 sm:p-6 border border-gray-100 dark:border-slate-700 shadow-sm hover:shadow-lg transition-all ${submitted && !isPaid ? 'opacity-75' : ''}`}
                        >
                            {(task.images && task.images.length > 0 || task.image) && (
                                <div 
                                    className="mb-3 sm:mb-4 aspect-video rounded-xl overflow-hidden bg-gray-100 flex items-center justify-center cursor-pointer relative group"
                                    onClick={() => openGallery(task)}
                                >
                                    <img src={task.images && task.images.length > 0 ? task.images[0] : task.image} alt={task.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                         <span className="opacity-0 group-hover:opacity-100 bg-white text-gray-900 px-3 py-1.5 rounded-lg text-sm font-medium shadow-lg transition-opacity duration-300">
                                            View Pictures
                                         </span>
                                    </div>
                                    {((task.images && task.images.length > 1)) && (
                                        <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-md max-w-max">
                                            {task.images.length} images
                                        </div>
                                    )}
                                </div>
                            )}

                            {(task.category || task.createdAt) && (
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mb-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                    {task.category && (
                                        <span className="inline-flex items-center gap-1">
                                            {renderCategoryIcon(task.category, 'w-3.5 h-3.5')}
                                            {task.category}
                                        </span>
                                    )}
                                    {task.createdAt && (
                                        <span>Posted {formatDate(task.createdAt)}</span>
                                    )}
                                </div>
                            )}

                            <div className="flex items-start justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-3">
                                <h3 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white leading-snug break-words">{task.title}</h3>
                                <div className="flex items-center gap-2 shrink-0">
                                    {expired && <Badge variant="error">Deadline Over</Badge>}
                                    {hasApplied(task) && !assigned && <Badge variant="warning">Applied</Badge>}
                                    {assigned && !submitted && <Badge variant="info">Assigned</Badge>}
                                    {submitted && !isPaid && <Badge variant="warning">Pending Payment</Badge>}
                                    {isPaid && !hasUserFeedback && <Badge variant="warning">Awaiting Feedback</Badge>}
                                    {isPaid && hasUserFeedback && <Badge variant="success"><CheckCircle className="w-3 h-3 mr-1" />Completed</Badge>}
                                </div>
                            </div>

                            <div className="mb-3 sm:mb-4">
                                <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 line-clamp-2">{task.description}</p>
                                {task.description?.length > 100 && (
                                    <button 
                                        onClick={() => { setSelectedTask(task); setViewModalOpen(true); }}
                                        className="text-xs text-primary hover:text-purple-700 font-medium mt-1"
                                    >
                                        Read more
                                    </button>
                                )}
                            </div>


                            {(task.skills || '').split(',').some(s => s.trim()) && (
                                <div className="flex flex-nowrap sm:flex-wrap gap-1.5 sm:gap-1 mb-3 sm:mb-4 overflow-x-auto no-scrollbar pb-0.5">
                                    {(task.skills || '').split(',').filter(s => s.trim()).map((skill, i) => (
                                        <span key={i} className="flex-none px-2 py-1 bg-purple-50 dark:bg-slate-800 text-primary dark:text-orange-300 text-[10px] sm:text-xs rounded-md border border-transparent dark:border-slate-700 whitespace-nowrap">
                                            {skill.trim()}
                                        </span>
                                    ))}
                                </div>
                            )}

                            <div className="flex items-center justify-between gap-3 text-xs sm:text-sm mb-3 sm:mb-4">
                                <span className="flex items-center gap-1 text-gray-500 dark:text-slate-400">
                                    <Calendar className="w-4 h-4" />
                                    {task.isLifetime ? 'Lifetime' : (task.deadline && formatDate(task.deadline))}
                                </span>
                                <span className="font-bold text-primary">
                                    {formatBudget(task.budget)}
                                </span>
                            </div>

                            {/* Actions */}
                            <div className="pt-3 sm:pt-4 border-t border-gray-100 dark:border-slate-700 space-y-2.5">
                                {expired && (
                                    <div className="w-full py-2.5 bg-gray-100 text-gray-400 rounded-xl font-medium text-center flex items-center justify-center gap-2 cursor-not-allowed">
                                        <AlertCircle className="w-4 h-4" />
                                        Deadline Over
                                    </div>
                                )}
                                {!expired && !hasApplied(task) && !assigned && activeTab === 'available' && task.status !== 'completed' && task.manualStatus !== 'completed' && (
                                    <button
                                        onClick={() => { setSelectedTask(task); setApplyModalOpen(true); }}
                                        className="w-full min-h-11 py-2.5 bg-primary hover:bg-orange-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm"
                                    >
                                        <Send className="w-4 h-4" />
                                        Apply Now
                                    </button>
                                )}
                                {hasApplied(task) && !assigned && (
                                    <div className="flex items-stretch gap-2">
                                        <div className="flex-1 min-w-0 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-[11px] font-black uppercase tracking-widest shadow-sm">
                                            <span className="relative flex h-2 w-2 shrink-0">
                                                <span className="absolute inline-flex h-full w-full rounded-full bg-amber-500 animate-status-ping opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500 animate-pulse"></span>
                                            </span>
                                            <span className="truncate">Application under review</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleCancelApplication(task)}
                                            disabled={cancellingTaskId === task._id}
                                            className="shrink-0 px-3 sm:px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white hover:border-red-600 text-[11px] font-black uppercase tracking-widest shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-60 disabled:pointer-events-none"
                                            title="Cancel your application"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                            {cancellingTaskId === task._id ? 'Cancelling' : 'Cancel'}
                                        </button>
                                    </div>
                                )}
                                {assigned && !submitted && (
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => {
                                                setSelectedTask(task);
                                                setSubmission(prev => ({
                                                    ...prev,
                                                    bankName: user?.bankName || prev.bankName,
                                                    accountName: user?.accountName || prev.accountName,
                                                    accountNumber: user?.accountNumber || prev.accountNumber
                                                }));
                                                setAccountSaved(false);
                                                setAccountError('');
                                                setSubmitModalOpen(true);
                                            }}
                                            className="flex-[1.35] min-w-0 px-3 py-2.5 bg-primary hover:bg-primary text-white rounded-xl font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
                                        >
                                            <Upload className="w-4 h-4" />
                                            Submit Project
                                        </button>
                                        <button
                                            onClick={() => navigate('/job/job-chat', { state: { taskId: task._id } })}
                                            className="flex-1 min-w-0 px-2 py-2.5 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
                                        >
                                            <MessageSquare className="w-4 h-4" />
                                            Job Chat
                                        </button>
                                    </div>
                                )}
                                {submitted && !isPaid && (
                                    <div className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-[11px] font-black uppercase tracking-widest shadow-sm">
                                        <Clock className="w-3.5 h-3.5" />
                                        Awaiting verification &amp; payment
                                    </div>
                                )}
                                {(isPaid || currentPayment) && !hasUserFeedback && (
                                    <div className="flex flex-col gap-2.5">
                                        <div className="text-center text-xs text-amber-600 mb-1">
                                            Action Required: Please leave feedback to complete this task.
                                        </div>
                                        <button
                                            onClick={() => { setSelectedTask(task); setFeedbackModalOpen(true); }}
                                            className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 animate-pulse"
                                        >
                                            <span>★</span> Leave Feedback
                                        </button>
                                    </div>
                                )}
                            </div>

                            {task.feedback && task.feedback.length > 0 && (
                                <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-100 dark:border-slate-700 space-y-3 bg-indigo-50/50 dark:bg-gray-900 p-4 rounded-xl border border-indigo-100 dark:border-gray-700">
                                    <p className="text-xs font-bold text-indigo-700 dark:text-primary uppercase tracking-widest">Jobber Feedback</p>
                                    {task.feedback.map((f, i) => (
                                        <div key={i} className="border-t border-indigo-100 dark:border-gray-700 pt-2 first:border-0 first:pt-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center overflow-hidden border border-indigo-200 shadow-sm">
                                                    {f.user?.photo ? (
                                                        <img src={f.user.photo} alt={f.user.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span className="text-xs font-bold text-indigo-600 dark:text-primary">{(f.user?.name || 'A').charAt(0)}</span>
                                                    )}
                                                </div>
                                                <div>
                                                    <span className="block text-sm font-semibold text-indigo-900 dark:text-white">{f.user?.name || 'Anonymous'}</span>
                                                        <div className="flex text-amber-500 text-xs mt-0.5" aria-label={`${f.rating || 0} out of 5 stars`}>
                                                            {[...Array(5)].map((_, starIndex) => (
                                                                <span key={starIndex}>{starIndex < (f.rating || 0) ? '★' : '☆'}</span>
                                                            ))}
                                                        </div>
                                                </div>
                                            </div>
                                            {(() => {
                                                const fbKey = `${task._id}-${i}`;
                                                const isExpanded = expandedFeedback[fbKey];
                                                const isLong = (f.text || '').length > 120;
                                                return (
                                                    <div className="flex items-start gap-1.5">
                                                        <p className={`flex-1 text-sm text-indigo-800 dark:text-gray-300 italic ${!isExpanded && isLong ? 'line-clamp-1' : ''}`}>
                                                            "{f.text}"
                                                        </p>
                                                        {isLong && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setExpandedFeedback(prev => ({ ...prev, [fbKey]: !prev[fbKey] }))}
                                                                className="shrink-0 text-sm font-bold text-primary hover:underline"
                                                            >
                                                                {isExpanded ? 'Read less' : 'Read more'}
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    );
                })}
            </div>
            </Reveal>

            {filteredTasks.length === 0 && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 sm:p-12 border border-gray-100 dark:border-slate-700 text-center">
                    <Briefcase className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 dark:text-slate-600 mx-auto mb-3 sm:mb-4" />
                    <p className="text-sm sm:text-base text-gray-500 dark:text-slate-400">No tasks found</p>
                </div>
            )}

            {/* Leave Feedback Modal */}
            <Modal isOpen={feedbackModalOpen} onClose={() => setFeedbackModalOpen(false)} title="Share Your Experience" size="md" centerOnMobile>
                {selectedTask && (
                    <div className="space-y-4">
                        <div className="p-4 bg-indigo-50 rounded-xl">
                            <h3 className="font-semibold text-indigo-900">{selectedTask.title}</h3>
                            <p className="text-sm text-indigo-600 mt-1">Submit feedback for this completed task</p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2 text-center">Your Rating</label>
                            <div className="flex justify-center gap-2 text-3xl">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        onClick={() => setFeedbackData({ ...feedbackData, rating: star })}
                                        className={`transition-colors ${feedbackData.rating >= star ? 'text-amber-500' : 'text-gray-300'}`}
                                    >
                                        ★
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Write your feedback *</label>
                            <textarea
                                value={feedbackData.text}
                                onChange={(e) => setFeedbackData({ ...feedbackData, text: e.target.value })}
                                placeholder="How was your experience working on this task?"
                                rows={4}
                                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary outline-none"
                            />
                        </div>

                        <div className="flex gap-3 pt-4 border-t">
                            <button onClick={() => setFeedbackModalOpen(false)} className="flex-1 py-3 text-gray-600 hover:bg-gray-100 rounded-xl font-medium">
                                Cancel
                            </button>
                            <button
                                onClick={handleFeedbackSubmit}
                                disabled={!feedbackData.text.trim() || isSubmitting}
                                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                <ButtonLoader isLoading={isSubmitting}>
                                    Submit Feedback
                                </ButtonLoader>
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Apply Modal */}
            <Modal isOpen={applyModalOpen} onClose={() => setApplyModalOpen(false)} title={selectedTask?.type === 'product' ? "Buy Item" : "Apply for Task"} size="md" centerOnMobile>
                {selectedTask && (
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-50 rounded-xl">
                            <h3 className="font-semibold text-gray-900">{selectedTask.title}</h3>
                            <p className={`text-sm font-medium mt-1 ${selectedTask.type === 'product' ? 'text-primary' : 'text-primary'}`}>
                                {selectedTask.type === 'product' ? 'Price: ' : 'Budget: '} Rs {isNaN(Number(selectedTask.budget)) ? selectedTask.budget : Number(selectedTask.budget).toLocaleString()}
                            </p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                {selectedTask.type === 'product' ? 'At what price do you want to buy?' : 'Why should we hire you?'}
                            </label>
                            <textarea
                                value={applicationMessage}
                                onChange={(e) => setApplicationMessage(e.target.value)}
                                placeholder={selectedTask.type === 'product' ? "Enter your proposed buying price..." : "Describe your experience and why you're the best fit..."}
                                rows={4}
                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                            />
                        </div>
                        <div className="flex gap-3 pt-4 border-t">
                            <button onClick={() => setApplyModalOpen(false)} className="flex-1 py-3 text-gray-600 hover:bg-gray-100 rounded-xl font-medium">
                                Cancel
                            </button>
                            <button
                                onClick={handleApply}
                                disabled={isSubmitting}
                                className={`flex-1 py-3 text-white rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-70 ${selectedTask.type === 'product' ? 'bg-primary hover:bg-primary' : 'bg-primary hover:bg-purple-700'}`}
                            >
                                <ButtonLoader isLoading={isSubmitting}>
                                    {selectedTask.type === 'product' ? 'Submit Offer' : 'Submit Application'}
                                </ButtonLoader>
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Submit Work Modal */}
            <Modal isOpen={submitModalOpen} onClose={() => setSubmitModalOpen(false)} title="Submit Your Work" size="md" centerOnMobile>
                {selectedTask && (
                    <div className="space-y-5">
                        <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-gradient-to-r from-primary/10 to-primary/5 p-4 dark:border-primary/30">
                            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-primary text-white shadow-md shadow-primary/25">
                                <Send className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                                <h3 className="font-bold text-gray-900 dark:text-white break-words">{selectedTask.title}</h3>
                                <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                                    Deadline: {selectedTask.isLifetime ? 'Lifetime' : (selectedTask.deadline ? formatDate(selectedTask.deadline) : 'N/A')}
                                </p>
                            </div>
                        </div>

                        <div>
                            <div className="mb-3 flex items-center gap-2">
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-black text-white">1</span>
                                <h4 className="text-[11px] font-black uppercase tracking-widest text-gray-500 dark:text-slate-400">Your Work</h4>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Work Description / Notes</label>
                                    <textarea
                                        value={submission.notes}
                                        onChange={(e) => setSubmission({ ...submission, notes: e.target.value })}
                                        placeholder="Describe what you've completed..."
                                        rows={3}
                                        className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-primary focus:ring-4 focus:ring-primary/10 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>
                        {/* Google Drive Upload Panel */}
                        <div className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 to-white p-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-11 h-11 rounded-xl bg-primary text-white flex items-center justify-center shadow-md shadow-primary/25 shrink-0">
                                        <GoogleDriveIcon className="w-6 h-6" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <p className="text-sm font-bold text-gray-900">Google Drive Upload</p>
                                            {driveStatus.connected && <span className="text-[8px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Connected</span>}
                                        </div>
                                        <p className="text-[11px] text-gray-500 truncate">
                                            {driveStatus.connected
                                                ? (driveStatus.googleEmail || 'Your Google account')
                                                : 'Files yahan se upload karo — folder link apne aap Project Link mein add hoga.'}
                                        </p>
                                    </div>
                                </div>
                                {driveStatus.connected ? (
                                    <label className={`min-h-11 px-4 py-2.5 rounded-xl bg-primary hover:bg-orange-600 text-white text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all ${isDriveUploading ? 'opacity-60 pointer-events-none' : ''}`}>
                                        <Upload className="w-4 h-4" />
                                        {isDriveUploading ? 'Uploading...' : 'Choose Files'}
                                        <input
                                            type="file"
                                            multiple
                                            className="hidden"
                                            onChange={handleDriveUpload}
                                            disabled={isDriveUploading}
                                        />
                                    </label>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleConnectGoogleDrive}
                                        disabled={!driveStatus.configured}
                                        className="min-h-11 px-4 py-2.5 rounded-xl bg-primary hover:bg-orange-600 text-white text-[10px] font-black uppercase tracking-wider shadow-md disabled:opacity-50"
                                    >
                                        {driveError ? 'Reconnect & Allow Access' : 'Connect Google Drive'}
                                    </button>
                                )}
                            </div>
                            {driveError && <p className="mt-2 text-[11px] font-semibold text-red-500">{driveError}</p>}
                            {driveFile?.webViewLink && (
                                <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-white border border-emerald-200 p-2.5">
                                    <p className="text-xs font-bold text-emerald-700">
                                        {driveFile.files?.length ?? 0} file{((driveFile.files?.length ?? 0) === 1) ? '' : 's'} uploaded to Drive
                                    </p>
                                    <a href={driveFile.webViewLink} target="_blank" rel="noopener noreferrer" className="text-[10px] font-black uppercase text-primary hover:underline">Open Folder</a>
                                </div>
                            )}
                            {driveUploadItems.length > 0 && (
                                <div className="mt-2 space-y-1.5">
                                    {driveUploadItems.map(item => (
                                        <div key={item.clientId} className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-2.5 py-1.5">
                                            <span className="text-[11px] text-gray-600 truncate">{item.name}</span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {item.status === 'uploaded' && <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />}
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveDriveItem(item)}
                                                    disabled={isDriveUploading}
                                                    className="text-gray-400 hover:text-red-500 disabled:opacity-40"
                                                    title="Remove file"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Project Link (e.g., GitHub, Drive)</label>
                                    <input
                                        type="url"
                                        value={submission.projectLink}
                                        onChange={(e) => setSubmission({ ...submission, projectLink: e.target.value })}
                                        placeholder="https://github.com/your-repo"
                                        className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-primary focus:ring-4 focus:ring-primary/10 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="h-px flex-1 bg-gray-100 dark:bg-slate-700" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-gray-300 dark:text-slate-600">Payment</span>
                            <div className="h-px flex-1 bg-gray-100 dark:bg-slate-700" />
                        </div>

                        <div>
                            <div className="mb-1 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">2</span>
                                    <h4 className="text-[11px] font-black uppercase tracking-widest text-gray-500 dark:text-slate-400">Payment Account Details</h4>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSaveAccount}
                                    disabled={savingAccount}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                                >
                                    <ButtonLoader isLoading={savingAccount}>
                                        {accountSaved ? (
                                            <>
                                                <CheckCircle className="h-3.5 w-3.5" /> Saved
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-3.5 w-3.5" /> Save
                                            </>
                                        )}
                                    </ButtonLoader>
                                </button>
                            </div>
                            <p className="mb-3 ml-7 text-[11px] text-gray-400 dark:text-slate-500">Payments screen se auto-filled — yahan se save karke aage submit kar do</p>
                            <div className="space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Bank Name *</label>
                                        <input
                                            type="text"
                                            value={submission.bankName}
                                            onChange={(e) => setSubmission({ ...submission, bankName: e.target.value })}
                                            placeholder="e.g. HBL"
                                            className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Account Name *</label>
                                        <input
                                            type="text"
                                            value={submission.accountName}
                                            onChange={(e) => setSubmission({ ...submission, accountName: e.target.value })}
                                            placeholder="Account title"
                                            className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Account Number *</label>
                                        <input
                                            type="text"
                                            value={submission.accountNumber}
                                            onChange={(e) => setSubmission({ ...submission, accountNumber: e.target.value })}
                                            placeholder="IBAN / Account #"
                                            className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Requested Amount (Rs)</label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        value={submission.requestedAmount}
                                        onChange={(e) => {
                                            const digits = e.target.value.replace(/\D/g, '');
                                            setSubmission({ ...submission, requestedAmount: digits ? Number(digits).toLocaleString('en-US') : '' });
                                        }}
                                        placeholder="0"
                                        className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>
                            </div>
                        </div>
                        {accountError && (
                            <p className="flex items-center gap-1.5 text-sm font-medium text-red-500">
                                <AlertCircle className="h-4 w-4 flex-none" />
                                {accountError}
                            </p>
                        )}
                        <div className="flex gap-3 border-t border-gray-100 pt-4 dark:border-slate-700">
                            <button onClick={() => setSubmitModalOpen(false)} className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-bold text-gray-600 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800">
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmitWork}
                                disabled={isSubmitting}
                                className="flex-1 rounded-xl bg-gradient-to-r from-primary to-indigo-600 py-3 text-sm font-bold text-white shadow-lg shadow-primary/25 transition-all hover:shadow-xl disabled:opacity-50"
                            >
                                <ButtonLoader isLoading={isSubmitting}>
                                    Submit Work
                                </ButtonLoader>
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* View Description Modal */}
            <Modal isOpen={viewModalOpen} onClose={() => setViewModalOpen(false)} title="Task Details" size="md" centerOnMobile>
                {selectedTask && (
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-50 rounded-xl">
                            <h3 className="font-semibold text-gray-900">{selectedTask.title}</h3>
                            <p className="text-sm text-primary font-medium mt-1">
                                Budget: Rs {isNaN(Number(selectedTask.budget)) ? selectedTask.budget : Number(selectedTask.budget).toLocaleString()}
                            </p>
                        </div>
                        <div className="p-4 bg-white border border-gray-100 rounded-xl whitespace-pre-wrap text-sm text-gray-700 max-h-96 overflow-y-auto">
                            {selectedTask.description}
                        </div>
                        <div className="pt-4 border-t">
                            <button onClick={() => setViewModalOpen(false)} className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-medium transition-colors">
                                Close
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Image Gallery Fullscreen View */}
            {galleryOpen && galleryImages.length > 0 && (
                <div className="fixed inset-0 z-[1200] bg-black flex items-center justify-center flex-col">
                    <div className="absolute top-4 right-4 flex items-center gap-4">
                        <span className="text-white/70 text-sm">{currentImageIndex + 1} / {galleryImages.length}</span>
                        <button 
                            onClick={() => setGalleryOpen(false)} 
                            className="bg-white/10 hover:bg-white/20 text-white p-2 rounded-full transition-all"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    <div className="relative w-full max-w-5xl px-4 md:px-12 flex items-center justify-center">
                        {galleryImages.length > 1 && (
                            <button 
                                onClick={prevImage}
                                className="absolute left-2 md:left-4 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full transition-all z-10"
                            >
                                <ChevronLeft className="w-6 h-6" />
                            </button>
                        )}
                        
                        <img 
                            src={galleryImages[currentImageIndex]} 
                            alt={`Gallery image ${currentImageIndex + 1}`} 
                            className="max-h-[85vh] w-auto max-w-full object-contain rounded-lg"
                        />

                        {galleryImages.length > 1 && (
                            <button 
                                onClick={nextImage}
                                className="absolute right-2 md:right-4 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full transition-all z-10"
                            >
                                <ChevronRight className="w-6 h-6" />
                            </button>
                        )}
                    </div>
                    
                    {/* Thumbnails */}
                    {galleryImages.length > 1 && (
                        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2 px-4 overflow-x-auto pb-2">
                            {galleryImages.map((img, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setCurrentImageIndex(idx)}
                                    className={`w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden border-2 transition-all ${currentImageIndex === idx ? 'border-primary scale-105 opacity-100' : 'border-transparent opacity-50 hover:opacity-100'}`}
                                >
                                    <img src={img} alt={`Thumbnail ${idx}`} className="w-full h-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default BrowseTasks;
