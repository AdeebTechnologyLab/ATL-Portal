import { useState, useEffect, Fragment } from 'react';
import { useLoadingGifUrl } from '../../services/loadingGif';
import { motion } from 'framer-motion';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
    Briefcase, Clock, FileText, CheckCircle, XCircle, AlertCircle, ChevronRight, Upload, MessageSquare, Save
} from 'lucide-react';
import { taskAPI, authAPI } from '../../services/api';
import { updateUser } from '../../features/auth/authSlice';
import { formatDate } from '../../utils/dateFormatter';
import { getSocketURL } from '../../config/apiBaseUrl';
import ProfileCompletionBanner from '../../components/shared/ProfileCompletionBanner';
import Modal from '../../components/ui/Modal';
import { ButtonLoader } from '../../components/ui/Loader';
import AnimatedNumber from '../../components/ui/AnimatedNumber';

const JobDashboard = () => {
    const loadingGifUrl = useLoadingGifUrl();
    const { user } = useSelector((state) => state.auth);
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [isLoading, setIsLoading] = useState(true);
    const [tasks, setTasks] = useState([]);
    const [assignedTasks, setAssignedTasks] = useState([]);
    const [action, setAction] = useState(null); // { type: 'apply'|'submit'|'feedback'|'info', task, infoTitle, infoText }
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [savingAccount, setSavingAccount] = useState(false);
    const [accountSaved, setAccountSaved] = useState(false);
    const [actionError, setActionError] = useState('');
    const [applyMessage, setApplyMessage] = useState('');
    const [submission, setSubmission] = useState({ notes: '', projectLink: '', bankName: '', accountName: '', accountNumber: '', requestedAmount: '' });
    const [submissionFile, setSubmissionFile] = useState(null);
    const [feedbackData, setFeedbackData] = useState({ rating: 5, text: '' });

    const SOCKET_URL = getSocketURL();
    useEffect(() => {
        fetchDashboardData();
        const socket = io(SOCKET_URL, { query: { userId: user?.id || user?._id } });
        socket.on('new_browser_notification', () => fetchDashboardData());
        socket.on('task_assigned', () => fetchDashboardData());
        return () => socket.disconnect();
    }, [user]);

    const fetchDashboardData = async () => {
        setIsLoading(true);
        try {
            const [tasksRes, myTasksRes] = await Promise.allSettled([
                taskAPI.getAll(),
                taskAPI.getMy()
            ]);
            const extract = (res) => {
                if (!res || res.status !== 'fulfilled' || !res.value) return [];
                const payload = res.value.data;
                if (Array.isArray(payload)) return payload;
                if (Array.isArray(payload?.data)) return payload.data;
                if (Array.isArray(payload?.tasks)) return payload.tasks;
                return [];
            };
            setTasks(extract(tasksRes));
            setAssignedTasks(extract(myTasksRes));
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const scrollToMyJob = () => {
        const el = document.getElementById('my-job-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const isAssignedToTask = (task) => {
        if (!task?.assignedTo) return false;
        if (Array.isArray(task.assignedTo)) {
            return task.assignedTo.some(u => String(u?._id || u) === userId);
        }
        return String(task.assignedTo?._id || task.assignedTo) === userId;
    };

    const userId = String(user?.id || user?._id);

    const getMyApplication = task => (task.applicants || [])
        .filter(a => String(a.user?._id || a.user) === userId)
        .sort((a, b) => (b.cycle || 1) - (a.cycle || 1))[0];

    const getMySubmission = (task, cycle) => (task.submissions || [])
        .filter(s => String(s.user?._id || s.user) === userId && (s.cycle || 1) === cycle)
        .sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0))[0];

    const getMyPayment = (task, cycle) => [...(task.paymentHistory || [])]
        .reverse()
        .find(p => String(p.user?._id || p.user) === userId && (p.cycle || 1) === cycle);

    const getMyFeedback = (task, cycle) => (task.feedback || [])
        .filter(f => String(f.user?._id || f.user) === userId && (f.cycle || 1) === cycle)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0];

    const taskActivityDate = task => new Date(
        getMyPayment(task, getMyApplication(task)?.cycle || 1)?.paidAt ||
        task.assignedAt || getMyApplication(task)?.appliedAt || task.createdAt || 0
    ).getTime();

    const myTasks = Array.isArray(assignedTasks) ? assignedTasks : [];

    const overviewStats = (() => {
        const applied = myTasks.filter(t => !!getMyApplication(t)).length;
        const assigned = myTasks.filter(t => isAssignedToTask(t)).length;
        const earned = myTasks.reduce((sum, t) => {
            const cycle = getMyApplication(t)?.cycle || 1;
            const payment = getMyPayment(t, cycle);
            return sum + (Number(payment?.amount) || 0);
        }, 0);
        return { applied, assigned, earned };
    })();

    const inProgressTasks = myTasks.filter(task => {
        const cycle = getMyApplication(task)?.cycle || 1;
        const paid = !!getMyPayment(task, cycle);
        const feedbackDone = !!getMyFeedback(task, cycle);
        return !(paid && feedbackDone);
    });
    const buildJobSteps = (task) => {
        const app = getMyApplication(task);
        const cycle = app?.cycle || 1;
        const submission = getMySubmission(task, cycle);
        const payment = getMyPayment(task, cycle);
        const feedback = getMyFeedback(task, cycle);
        const requested = !!submission && Number(String(submission.requestedAmount || 0).toString().replace(/,/g, '')) > 0;

        const cycleStart = new Date(app?.appliedAt || 0);
        const inCurrentCycle = (date) => !date || new Date(date) >= cycleStart;

        const stepsDef = [
            { id: 1, title: 'Job Apply', done: !!app, date: app?.appliedAt, action: 'apply' },
            { id: 2, title: 'Job Assign', done: isAssignedToTask(task), date: task.assignedAt, action: 'info-assign' },
            { id: 3, title: 'Project Submit', done: !!submission && inCurrentCycle(submission.submittedAt), date: submission?.submittedAt, action: 'submit' },
            { id: 4, title: 'Payment Request', done: requested && inCurrentCycle(submission.submittedAt), date: submission?.submittedAt, action: 'submit' },
            { id: 5, title: 'Payment Received', done: !!payment && inCurrentCycle(payment.paidAt), date: payment?.paidAt, action: 'info-payment' },
            { id: 6, title: 'Feedback and Complete', done: !!feedback && inCurrentCycle(feedback.createdAt), date: feedback?.createdAt, action: 'feedback' },
        ];

        let currentTaken = false;
        return stepsDef.map(step => {
            let status;
            if (step.done) status = 'completed';
            else if (!currentTaken) { status = 'current'; currentTaken = true; }
            else status = 'pending';
            return {
                id: step.id,
                title: step.title,
                status,
                action: step.action,
                date: step.done ? formatDate(step.date) : 'Pending'
            };
        });
    };

    const jobCards = [...(inProgressTasks.length ? inProgressTasks : myTasks)]
        .sort((a, b) => taskActivityDate(b) - taskActivityDate(a))
        .map(task => ({ task, steps: buildJobSteps(task) }));

    const getStatusIcon = (status) => {
        switch (status) {
            case 'completed':
                return <CheckCircle className="w-6 h-6 text-green-500" />;
            case 'current':
                return <Clock className="w-6 h-6 text-blue-500 animate-pulse" />;
            case 'pending':
                return <AlertCircle className="w-6 h-6 text-gray-300" />;
            default:
                return <XCircle className="w-6 h-6 text-red-500" />;
        }
    };

    const openStepAction = (task, step) => {
        if (step.status === 'completed' || !step.action) return;
        setActionError('');
        if (step.action === 'apply') {
            setApplyMessage('');
            setAction({ type: 'apply', task });
        } else if (step.action === 'submit') {
            setSubmission({
                notes: '',
                projectLink: '',
                bankName: user?.bankName || '',
                accountName: user?.accountName || '',
                accountNumber: user?.accountNumber || '',
                requestedAmount: ''
            });
            setSubmissionFile(null);
            setAccountSaved(false);
            setAction({ type: 'submit', task });
        } else if (step.action === 'feedback') {
            setFeedbackData({ rating: 5, text: '' });
            setAction({ type: 'feedback', task });
        } else if (step.action === 'info-assign') {
            setAction({
                type: 'info', task,
                infoTitle: 'Job Assign',
                infoText: 'Aapki application review ho rahi hai. Admin aapko job assign karega — tab tak yahan par iska status update hota rahega.'
            });
        } else if (step.action === 'info-payment') {
            setAction({
                type: 'info', task,
                infoTitle: 'Payment Received',
                infoText: 'Payment admin ke complete karne ke baad yahan show hoga. Payment milte hi yeh step green ho jayega.'
            });
        }
    };

    const handleApply = async () => {
        if (!action?.task) return;
        setIsSubmitting(true);
        setActionError('');
        try {
            await taskAPI.apply(action.task._id, applyMessage.trim());
            setAction(null);
            await fetchDashboardData();
        } catch (err) {
            setActionError(err.response?.data?.message || 'Failed to apply. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmitWork = async () => {
        if (!action?.task) return;
        if (!submission.bankName.trim() || !submission.accountName.trim() || !submission.accountNumber.trim()) {
            setActionError('Please fill Bank Name, Account Name and Account Number, then tap Save.');
            return;
        }
        setIsSubmitting(true);
        setActionError('');
        try {
            const formData = new FormData();
            formData.append('notes', submission.notes);
            formData.append('projectLink', submission.projectLink.trim());
            if (submissionFile) formData.append('file', submissionFile);
            const accountDetails = [
                submission.bankName.trim() && `Bank: ${submission.bankName.trim()}`,
                submission.accountName.trim() && `Account Name: ${submission.accountName.trim()}`,
                submission.accountNumber.trim() && `Account Number: ${submission.accountNumber.trim()}`
            ].filter(Boolean).join(' | ');
            formData.append('accountDetails', accountDetails);
            formData.append('requestedAmount', submission.requestedAmount.replace(/,/g, ''));
            await taskAPI.submit(action.task._id, formData);
            setAction(null);
            await fetchDashboardData();
        } catch (err) {
            setActionError(err.response?.data?.message || 'Failed to submit. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSaveAccount = async () => {
        setSavingAccount(true);
        setActionError('');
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
            setActionError(err.response?.data?.message || 'Account details could not be saved. Please try again.');
        } finally {
            setSavingAccount(false);
        }
    };

    const handleFeedback = async () => {
        if (!feedbackData.text.trim() || !action?.task) return;
        setIsSubmitting(true);
        setActionError('');
        try {
            await taskAPI.addFeedback(action.task._id, feedbackData);
            setAction(null);
            await fetchDashboardData();
        } catch (err) {
            setActionError(err.response?.data?.message || 'Failed to submit feedback.');
        } finally {
            setIsSubmitting(false);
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
        <div className="space-y-4 sm:space-y-6">
            {/* Welcome Header */}
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-gradient-to-r from-primary to-primary-dark rounded-2xl p-4 sm:p-8 text-white relative overflow-hidden"
            >
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-xl sm:text-3xl font-bold mb-1 sm:mb-2 break-words">
                            Welcome, {user?.name || 'Applicant'}! 👋
                        </h1>
                        <p className="text-white/80 text-xs sm:text-lg">
                            Browse available tasks and track your work!
                        </p>
                    </div>
                    <button
                        onClick={() => navigate('/job/tasks', { state: { tab: 'available' } })}
                        className="flex-none inline-flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-white text-primary text-xs sm:text-sm font-black rounded-xl shadow-lg hover:bg-gray-100 active:scale-95 transition-all"
                    >
                        <Briefcase className="w-4 h-4" />
                        Find Job
                    </button>
                </div>
            </motion.div>

            <ProfileCompletionBanner />

            {/* Stats Overview */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-6 shadow-sm border border-gray-100 dark:border-slate-700"
            >
                <h2 className="text-base sm:text-xl font-semibold text-gray-900 dark:text-white mb-3 sm:mb-6 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-primary" />
                    Task Overview
                </h2>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
                    <button
                        type="button"
                        onClick={() => navigate('/job/tasks')}
                        className="group p-3 sm:p-4 bg-purple-50 dark:bg-purple-950/20 rounded-xl border border-purple-100 dark:border-purple-900 text-left w-full transition-all hover:shadow-md hover:ring-2 hover:ring-purple-300 dark:hover:ring-purple-700 cursor-pointer"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <p className="text-[10px] sm:text-sm text-gray-500 dark:text-slate-400 mb-1">Available Tasks</p>
                            <ChevronRight className="w-3.5 h-3.5 flex-none text-purple-400 opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-purple-900 dark:text-purple-300"><AnimatedNumber value={tasks.length} /></p>
                        <p className="text-[10px] font-black text-purple-600 dark:text-purple-400 mt-0.5 uppercase tracking-wider opacity-0 transition-opacity group-hover:opacity-100">Browse now</p>
                    </button>
                    <button
                        type="button"
                        onClick={scrollToMyJob}
                        className="group p-3 sm:p-4 bg-blue-50 dark:bg-blue-950/20 rounded-xl border border-blue-100 dark:border-blue-900 text-left w-full transition-all hover:shadow-md hover:ring-2 hover:ring-blue-300 dark:hover:ring-blue-700 cursor-pointer"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <p className="text-[10px] sm:text-sm text-gray-500 dark:text-slate-400 mb-1">Applied Jobs</p>
                            <ChevronRight className="w-3.5 h-3.5 flex-none text-blue-400 opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-blue-900 dark:text-blue-300"><AnimatedNumber value={overviewStats.applied} /></p>
                        <p className="text-[10px] font-black text-blue-600 dark:text-blue-400 mt-0.5 uppercase tracking-wider opacity-0 transition-opacity group-hover:opacity-100">View applications</p>
                    </button>
                    <button
                        type="button"
                        onClick={scrollToMyJob}
                        className="group p-3 sm:p-4 bg-green-50 dark:bg-emerald-950/20 rounded-xl border border-green-100 dark:border-emerald-900 text-left w-full transition-all hover:shadow-md hover:ring-2 hover:ring-green-300 dark:hover:ring-emerald-700 cursor-pointer"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <p className="text-[10px] sm:text-sm text-gray-500 dark:text-slate-400 mb-1">Assigned Job</p>
                            <ChevronRight className="w-3.5 h-3.5 flex-none text-green-400 opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-green-900 dark:text-emerald-300"><AnimatedNumber value={overviewStats.assigned} /></p>
                        <p className="text-[10px] font-black text-green-600 dark:text-emerald-400 mt-0.5 uppercase tracking-wider opacity-0 transition-opacity group-hover:opacity-100">View job</p>
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/job/payments')}
                        className="group p-3 sm:p-4 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-100 dark:border-emerald-900 text-left w-full transition-all hover:shadow-md hover:ring-2 hover:ring-emerald-300 dark:hover:ring-emerald-700 cursor-pointer"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <p className="text-[10px] sm:text-sm text-gray-500 dark:text-slate-400 mb-1">Total Earned</p>
                            <ChevronRight className="w-3.5 h-3.5 flex-none text-emerald-400 opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                        <p className="text-xl sm:text-2xl font-bold text-emerald-900 dark:text-emerald-300 break-words">Rs <AnimatedNumber value={overviewStats.earned} /></p>
                        <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 mt-0.5 uppercase tracking-wider opacity-0 transition-opacity group-hover:opacity-100">View payments</p>
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/job/payments')}
                        className={`group p-3 sm:p-4 rounded-xl border text-left w-full transition-all hover:shadow-md cursor-pointer ${
                            user?.bankName
                                ? 'bg-sky-50 dark:bg-sky-950/20 border-sky-100 dark:border-sky-900 hover:ring-2 hover:ring-sky-300 dark:hover:ring-sky-700'
                                : 'bg-amber-50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900 hover:ring-2 hover:ring-amber-300 dark:hover:ring-amber-700'
                        }`}
                    >
                        <div className="flex items-center justify-between gap-1">
                            <p className="text-[10px] sm:text-sm text-gray-500 dark:text-slate-400 mb-1">Payment Method</p>
                            <ChevronRight className={`w-3.5 h-3.5 flex-none opacity-0 transition-opacity group-hover:opacity-100 ${user?.bankName ? 'text-sky-400' : 'text-amber-400'}`} />
                        </div>
                        <p className={`text-base sm:text-xl font-bold break-words ${user?.bankName ? 'text-sky-900 dark:text-sky-300' : 'text-amber-900 dark:text-amber-300'}`}>
                            {user?.bankName ? 'Added ✓' : 'Not Added'}
                        </p>
                        <p className={`text-[10px] font-black mt-0.5 uppercase tracking-wider opacity-0 transition-opacity group-hover:opacity-100 ${user?.bankName ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            {user?.bankName ? 'Tap to update' : 'Tap to add'}
                        </p>
                    </button>
                </div>
            </motion.div>

            {/* Progress Steps */}
            <motion.div
                id="my-job-section"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-6 shadow-sm border border-gray-100 dark:border-slate-700 scroll-mt-24"
            >
                <h2 className="text-base sm:text-xl font-semibold text-gray-900 dark:text-white mb-1 sm:mb-2 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-primary" />
                    My Job
                </h2>

                {jobCards.length === 0 ? (
                    <div className="text-center py-6 sm:py-8">
                        <FileText className="w-10 h-10 text-gray-300 dark:text-slate-600 mx-auto mb-3" />
                        <p className="text-sm sm:text-base font-medium text-gray-500 dark:text-slate-400">No job yet</p>
                        <p className="text-xs sm:text-sm text-gray-400 dark:text-slate-500 mt-1">Browse tasks and apply — your job progress will show up here.</p>
                        <button
                            onClick={() => navigate('/job/tasks')}
                            className="mt-4 px-5 py-2.5 bg-primary text-white text-sm font-semibold rounded-xl hover:bg-primary-dark transition-colors"
                        >
                            Browse Tasks
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col gap-4 md:flex-row md:overflow-x-auto md:snap-x md:no-scrollbar md:pb-2">
                        {jobCards.map(({ task, steps }) => (
                            <div
                                key={task._id}
                                className="w-full flex-none md:snap-start md:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.67rem)] xl:w-[calc(25%-0.75rem)] border border-gray-100 dark:border-slate-700 rounded-2xl p-3 sm:p-4 bg-gray-50/60 dark:bg-slate-800/40 text-left"
                            >
                                <div className="mb-3 pb-3 border-b border-gray-100 dark:border-slate-700">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-slate-500 mb-1">Project</p>
                                    <p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white break-words">{task.title}</p>
                                </div>
                                <div className="space-y-1 sm:space-y-3">
                                    {steps.map((step, index) => {
                                        const clickable = step.status !== 'completed' && !!step.action;
                                        return (
                                            <Fragment key={step.id}>
                                                {step.title === 'Project Submit' && isAssignedToTask(task) && (
                                                    <div
                                                        onClick={() => navigate('/job/job-chat', { state: { taskId: task._id } })}
                                                        className="flex items-start gap-2.5 sm:gap-3 cursor-pointer group/step -mx-1.5 px-1.5 py-1 rounded-xl hover:bg-primary/5 transition-colors"
                                                    >
                                                        <div className="flex flex-col items-center">
                                                            <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                                                            <div className="w-0.5 h-7 sm:h-10 bg-gray-200 dark:bg-slate-700" />
                                                        </div>
                                                        <div className="flex-1 pb-2 sm:pb-3 min-w-0">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <h3 className="font-medium text-gray-900 dark:text-white text-xs sm:text-sm">Project Discussion</h3>
                                                                <ChevronRight className="w-3.5 h-3.5 text-primary shrink-0 opacity-70 group-hover/step:opacity-100 group-hover/step:translate-x-0.5 transition-all" />
                                                            </div>
                                                            <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400">Click to open chat</p>
                                                        </div>
                                                    </div>
                                                )}
                                                <div
                                                    onClick={() => openStepAction(task, step)}
                                                    className={`flex items-start gap-2.5 sm:gap-3 ${clickable ? 'cursor-pointer group/step -mx-1.5 px-1.5 py-1 rounded-xl hover:bg-primary/5 transition-colors' : ''}`}
                                                >
                                                <div className="flex flex-col items-center">
                                                    {getStatusIcon(step.status)}
                                                    {index < steps.length - 1 && (
                                                        <div className={`w-0.5 h-7 sm:h-10 ${step.status === 'completed' ? 'bg-green-300' : 'bg-gray-200 dark:bg-slate-700'
                                                            }`} />
                                                    )}
                                                </div>
                                                <div className={`flex-1 pb-2 sm:pb-3 min-w-0 ${step.status === 'current' ? 'bg-blue-50 dark:bg-blue-950/20 -mx-1.5 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl' : ''}`}>
                                                    <div className="flex items-center justify-between gap-2">
                                                        <h3 className={`font-medium ${step.status === 'pending' ? 'text-gray-400' : 'text-gray-900'
                                                            } dark:text-white text-xs sm:text-sm break-words`}>
                                                            {step.title}
                                                        </h3>
                                                        {clickable && (
                                                            <ChevronRight className="w-3.5 h-3.5 text-primary shrink-0 opacity-70 group-hover/step:opacity-100 group-hover/step:translate-x-0.5 transition-all" />
                                                        )}
                                                    </div>
                                                    <p className={`text-xs sm:text-sm ${step.status === 'pending' ? 'text-gray-300' : 'text-gray-500'
                                                        }`}>
                                                        {step.date}
                                                    </p>
                                                </div>
                                                </div>
                                            </Fragment>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </motion.div>

            {/* Info Box */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-slate-800 dark:to-slate-900 rounded-2xl p-3.5 sm:p-6 border border-gray-200 dark:border-slate-700 shadow-sm dark:shadow-black/20"
            >
                <div className="flex items-start gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 dark:bg-primary/20 rounded-xl flex items-center justify-center flex-shrink-0">
                        <AlertCircle className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Need Help?</h3>
                        <p className="text-gray-600 dark:text-slate-300 text-sm leading-relaxed">
                            If you have any questions about available tasks or payments,
                            please contact our support team at{' '}
                            <a
                                href="https://mail.google.com/mail/?view=cm&fs=1&to=info.AdeebtechLab%40gmail.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-gray-900 dark:text-primary hover:text-primary underline underline-offset-2 transition-colors"
                            >
                                info.AdeebtechLab@gmail.com
                            </a>{' '}
                            or WhatsApp{' '}
                            <a
                                href="https://wa.me/923092333121?text=Ye%20message%20Adeeb%20Tech%20Lab%20Job%20Portal%20se%20aaya%20hai."
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-gray-900 dark:text-primary hover:text-primary underline underline-offset-2 transition-colors"
                            >
                                +923092333121
                            </a>.
                        </p>
                    </div>
                </div>
            </motion.div>

            {/* Step Action Modals */}
            <Modal isOpen={!!action && action.type === 'apply'} onClose={() => setAction(null)} title="Apply for Job" size="md" centerOnMobile>
                {action?.task && (
                    <div className="space-y-4">
                        <div className="p-4 bg-primary/5 rounded-xl">
                            <h3 className="font-semibold text-gray-900 dark:text-white">{action.task.title}</h3>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Why should we hire you?</label>
                            <textarea
                                value={applyMessage}
                                onChange={(e) => setApplyMessage(e.target.value)}
                                placeholder="Write your application message..."
                                rows={4}
                                className="w-full px-4 py-3 border border-gray-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary outline-none"
                            />
                        </div>
                        {actionError && <p className="text-sm text-red-500">{actionError}</p>}
                        <div className="flex gap-3 pt-2">
                            <button onClick={() => setAction(null)} className="flex-1 py-3 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-xl font-medium">Cancel</button>
                            <button
                                onClick={handleApply}
                                disabled={isSubmitting}
                                className="flex-1 py-3 bg-primary hover:bg-primary-dark text-white rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                <ButtonLoader isLoading={isSubmitting}>Submit Application</ButtonLoader>
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal isOpen={!!action && action.type === 'submit'} onClose={() => setAction(null)} title="Submit Your Work" size="md" centerOnMobile>
                {action?.task && (
                    <div className="space-y-5">
                        <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-gradient-to-r from-primary/10 to-primary/5 p-4">
                            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-primary text-white shadow-md shadow-primary/25">
                                <FileText className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                                <h3 className="font-bold text-gray-900 dark:text-white break-words">{action.task.title}</h3>
                                <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                                    Deadline: {action.task.isLifetime ? 'Lifetime' : (action.task.deadline ? formatDate(action.task.deadline) : 'N/A')}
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
                                <div>
                                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Project Link</label>
                                    <input
                                        type="url"
                                        value={submission.projectLink}
                                        onChange={(e) => setSubmission({ ...submission, projectLink: e.target.value })}
                                        placeholder="https://..."
                                        className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-primary focus:ring-4 focus:ring-primary/10 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">File (optional)</label>
                                    <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 px-4 py-4 text-sm text-gray-600 transition-all hover:border-primary hover:bg-primary/5 hover:text-primary dark:border-slate-600 dark:text-slate-300 dark:hover:border-primary dark:hover:bg-primary/10">
                                        <Upload className="w-4 h-4" />
                                        {submissionFile ? submissionFile.name : 'Choose file'}
                                        <input type="file" className="hidden" onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)} />
                                    </label>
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
                                        <input value={submission.bankName} onChange={(e) => setSubmission({ ...submission, bankName: e.target.value })} placeholder="Bank" className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500" />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Account Name *</label>
                                        <input value={submission.accountName} onChange={(e) => setSubmission({ ...submission, accountName: e.target.value })} placeholder="Account title" className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500" />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Account Number *</label>
                                        <input value={submission.accountNumber} onChange={(e) => setSubmission({ ...submission, accountNumber: e.target.value })} placeholder="IBAN / Account #" className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500" />
                                    </div>
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">Requested Amount (Rs)</label>
                                    <input
                                        inputMode="numeric"
                                        value={submission.requestedAmount}
                                        onChange={(e) => {
                                            const digits = e.target.value.replace(/[^\d]/g, '');
                                            setSubmission({ ...submission, requestedAmount: digits ? Number(digits).toLocaleString('en-US') : '' });
                                        }}
                                        placeholder="0"
                                        className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-emerald-900 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {actionError && (
                            <p className="flex items-center gap-1.5 text-sm font-medium text-red-500">
                                <AlertCircle className="h-4 w-4 flex-none" />
                                {actionError}
                            </p>
                        )}

                        <div className="flex gap-3 border-t border-gray-100 pt-4 dark:border-slate-700">
                            <button onClick={() => setAction(null)} className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-bold text-gray-600 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
                            <button
                                onClick={handleSubmitWork}
                                disabled={isSubmitting}
                                className="flex-1 rounded-xl bg-gradient-to-r from-primary to-indigo-600 py-3 text-sm font-bold text-white shadow-lg shadow-primary/25 transition-all hover:shadow-xl disabled:opacity-50"
                            >
                                <ButtonLoader isLoading={isSubmitting}>Submit Work</ButtonLoader>
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal isOpen={!!action && action.type === 'feedback'} onClose={() => setAction(null)} title="Share Your Experience" size="md" centerOnMobile>
                {action?.task && (
                    <div className="space-y-4">
                        <div className="p-4 bg-indigo-50 dark:bg-indigo-950/20 rounded-xl">
                            <h3 className="font-semibold text-indigo-900 dark:text-indigo-300">{action.task.title}</h3>
                            <p className="text-sm text-indigo-600 dark:text-indigo-400 mt-1">Submit feedback for this completed task</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2 text-center">Your Rating</label>
                            <div className="flex justify-center gap-2 text-3xl">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        onClick={() => setFeedbackData({ ...feedbackData, rating: star })}
                                        className={`transition-colors ${feedbackData.rating >= star ? 'text-amber-500' : 'text-gray-300 dark:text-slate-600'}`}
                                    >
                                        ★
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">Write your feedback *</label>
                            <textarea
                                value={feedbackData.text}
                                onChange={(e) => setFeedbackData({ ...feedbackData, text: e.target.value })}
                                placeholder="How was your experience working on this task?"
                                rows={4}
                                className="w-full px-4 py-3 border border-gray-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary outline-none"
                            />
                        </div>
                        {actionError && <p className="text-sm text-red-500">{actionError}</p>}
                        <div className="flex gap-3 pt-2">
                            <button onClick={() => setAction(null)} className="flex-1 py-3 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-xl font-medium">Cancel</button>
                            <button
                                onClick={handleFeedback}
                                disabled={!feedbackData.text.trim() || isSubmitting}
                                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                <ButtonLoader isLoading={isSubmitting}>Submit Feedback</ButtonLoader>
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal isOpen={!!action && action.type === 'info'} onClose={() => setAction(null)} title={action?.infoTitle || 'Status'} size="sm" centerOnMobile>
                <div className="space-y-4">
                    <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-xl">
                        <h3 className="font-semibold text-blue-900 dark:text-blue-300">{action?.task?.title}</h3>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-slate-300 leading-relaxed">{action?.infoText}</p>
                    <button onClick={() => setAction(null)} className="w-full py-3 bg-primary hover:bg-primary-dark text-white rounded-xl font-medium">Got it</button>
                </div>
            </Modal>
        </div>
    );
};

export default JobDashboard;



