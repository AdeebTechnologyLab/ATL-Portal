import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { fadeUp } from '../../lib/motion';
import {
    Mail,
    ArrowLeft,
    CheckCircle,
    AlertCircle,
    Lock,
    KeyRound,
    RefreshCcw,
} from 'lucide-react';
import { authAPI } from '../../services/api';
import WhatsAppWidget from '../../components/shared/WhatsAppWidget';
import { ButtonLoader } from '../../components/ui/Loader';

const RESEND_COOLDOWN = 60;

const ForgotPassword = () => {
    const [step, setStep] = useState('email');
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [devOtp, setDevOtp] = useState('');

    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [resetLoading, setResetLoading] = useState(false);
    const [resetError, setResetError] = useState('');
    const [cooldown, setCooldown] = useState(0);

    useEffect(() => {
        if (cooldown <= 0) return undefined;
        const timer = setInterval(() => {
            setCooldown((c) => (c <= 1 ? 0 : c - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    const describeError = (err, fallback) => {
        const serverMessage = err.response?.data?.message;
        const isNetworkFailure =
            !err.response &&
            (err.code === 'ERR_NETWORK' ||
                err.code === 'ECONNABORTED' ||
                err.message === 'Network Error' ||
                /timeout/i.test(err.message || ''));

        return (
            serverMessage ||
            (isNetworkFailure
                ? 'Request timed out or server is unavailable. Wait 30 seconds and try again. If it persists, contact admin.'
                : err.message) ||
            fallback
        );
    };

    const sendOtp = async (emailToSend) => {
        setLoading(true);
        setError('');

        try {
            const response = await authAPI.forgotPassword({
                email: emailToSend.toLowerCase().trim(),
            });
            const serverOtp = response?.data?.devOtp || '';
            setDevOtp(serverOtp);
            setOtp(serverOtp);
            setNewPassword('');
            setConfirmPassword('');
            setResetError('');
            setStep('otp');
            setCooldown(RESEND_COOLDOWN);
        } catch (err) {
            setError(describeError(err, 'Could not send OTP. Please try again or contact support.'));
        } finally {
            setLoading(false);
        }
    };

    const handleSendOtp = (e) => {
        e.preventDefault();
        sendOtp(email);
    };

    const handleResend = () => {
        if (cooldown > 0 || loading) return;
        sendOtp(email);
    };

    const handleReset = async (e) => {
        e.preventDefault();
        setResetError('');

        if (!/^\d{6}$/.test(otp.trim())) {
            setResetError('Please enter the 6-digit OTP from your email.');
            return;
        }
        if (newPassword.length < 4) {
            setResetError('Password must be at least 4 characters.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setResetError('Passwords do not match.');
            return;
        }

        setResetLoading(true);
        try {
            await authAPI.resetPasswordWithOtp({
                email: email.toLowerCase().trim(),
                otp: otp.trim(),
                password: newPassword,
            });
            setStep('done');
        } catch (err) {
            setResetError(describeError(err, 'Could not reset password. Please try again.'));
        } finally {
            setResetLoading(false);
        }
    };

    const restart = () => {
        setStep('email');
        setOtp('');
        setDevOtp('');
        setNewPassword('');
        setConfirmPassword('');
        setResetError('');
        setError('');
        setCooldown(0);
    };

    const inputBase =
        'w-full bg-white/10 border border-white/20 rounded-lg py-3 px-10 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FF8E01] focus:border-transparent transition';

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#1d2831] to-[#222D38] flex items-center justify-center p-4">
            <motion.div
                initial="hidden"
                animate="visible"
                variants={fadeUp(0, 18)}
                className="w-full max-w-md"
            >
                <div className="bg-[#1d2831]/95 border border-white/10 rounded-2xl p-8 shadow-2xl">
                    <Link to="/login" className="inline-flex items-center text-[#FF8E01] hover:text-[#e67e00] transition mb-6 text-sm font-medium">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Login
                    </Link>

                    <div className="flex flex-col items-center mb-8">
                        <div className="w-20 h-20 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20 overflow-hidden mb-4">
                            <img
                                src="/logo.png"
                                alt="Adeeb Technology Hub Logo"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    e.target.style.display = 'none';
                                    e.target.nextSibling.style.display = 'block';
                                }}
                            />
                            <AlertCircle className="w-10 h-10 text-[#FF8E01] hidden" />
                        </div>
                        <h2 className="text-white text-2xl font-bold tracking-tight">Adeeb Technology Hub</h2>
                    </div>

                    <h1 className="text-3xl font-bold text-white mb-2">
                        {step === 'done' ? 'Password Reset' : step === 'otp' ? 'Enter OTP' : 'Forgot Password'}
                    </h1>
                    <p className="text-white/80 mb-6">
                        {step === 'done' ? (
                            'Your password has been updated successfully.'
                        ) : step === 'otp' ? (
                            <>
                                We sent a 6-digit OTP to <strong className="text-white">{email}</strong>. It is valid
                                for 15 minutes. Check Spam / Promotions too.
                            </>
                        ) : (
                            "Enter your email address. We'll send a 6-digit OTP to reset your password."
                        )}
                    </p>

                    <AnimatePresence mode="wait" initial={false}>
                    {step === 'done' ? (
                        <motion.div
                            key="done"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            className="space-y-4"
                        >
                            <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-lg p-4">
                                <div className="flex items-start gap-3">
                                    <CheckCircle className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
                                    <div>
                                        <h3 className="text-white font-semibold">Password reset successfully</h3>
                                        <p className="text-white/80 text-sm mt-1">
                                            You can now sign in with your new password.
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <Link
                                to="/login"
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[#FF8E01] to-[#e67e00] text-white text-sm font-bold rounded-2xl shadow-lg shadow-orange-500/30 hover:from-[#e67e00] hover:to-[#FF8E01] transition"
                            >
                                Back to Login
                            </Link>
                        </motion.div>
                    ) : step === 'otp' ? (
                        <motion.form
                            key="otp"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            onSubmit={handleReset}
                            className="space-y-4"
                        >
                            {resetError && (
                                <div className="bg-red-500/15 border border-red-500/40 rounded-lg p-3 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                                    <span className="text-red-200 text-sm">{resetError}</span>
                                </div>
                            )}

                            {devOtp && (
                                <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-lg p-3">
                                    <p className="text-emerald-200 text-sm">
                                        Dev OTP: <strong className="tracking-widest">{devOtp}</strong> (email not
                                        configured — auto-filled below)
                                    </p>
                                </div>
                            )}

                            <div>
                                <label className="block text-white text-sm font-medium mb-2">OTP Code</label>
                                <div className="relative">
                                    <KeyRound className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        value={otp}
                                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                        className={`${inputBase} text-center text-xl font-bold tracking-[0.4em]`}
                                        placeholder="000000"
                                        maxLength={6}
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-white text-sm font-medium mb-2">New Password</label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                    <input
                                        type="password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        className={inputBase}
                                        placeholder="Enter new password"
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-white text-sm font-medium mb-2">Confirm Password</label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className={inputBase}
                                        placeholder="Confirm new password"
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={resetLoading}
                                className="w-full bg-gradient-to-r from-[#FF8E01] to-[#e67e00] text-white py-3.5 rounded-2xl font-bold shadow-lg shadow-orange-500/30 hover:from-[#e67e00] hover:to-[#FF8E01] hover:shadow-orange-600/40 active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ButtonLoader isLoading={resetLoading}>
                                    {resetLoading ? 'Resetting...' : 'Reset Password'}
                                </ButtonLoader>
                            </button>

                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={handleResend}
                                    disabled={cooldown > 0 || loading}
                                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 border border-white/20 text-white text-sm font-semibold rounded-lg hover:bg-white/20 transition disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <RefreshCcw className="w-4 h-4" />
                                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                                </button>
                                <button
                                    type="button"
                                    onClick={restart}
                                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 border border-white/20 text-white text-sm font-semibold rounded-lg hover:bg-white/20 transition"
                                >
                                    Use a different email
                                </button>
                            </div>
                        </motion.form>
                    ) : (
                        <motion.form
                            key="email"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            onSubmit={handleSendOtp}
                            className="space-y-4"
                        >
                            {error && (
                                <div className="bg-red-500/15 border border-red-500/40 rounded-lg p-3 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                                    <span className="text-red-200 text-sm">{error}</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-white text-sm font-medium mb-2">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className={inputBase}
                                        placeholder="Enter your email"
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-gradient-to-r from-[#FF8E01] to-[#e67e00] text-white py-3.5 rounded-2xl font-bold shadow-lg shadow-orange-500/30 hover:from-[#e67e00] hover:to-[#FF8E01] hover:shadow-orange-600/40 active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ButtonLoader isLoading={loading}>
                                    {loading ? 'Sending...' : 'Send OTP'}
                                </ButtonLoader>
                            </button>
                        </motion.form>
                    )}
                    </AnimatePresence>

                    <p className="text-white/70 text-center text-sm mt-6">
                        Remember your password?{' '}
                        <Link to="/login" className="text-[#FF8E01] hover:text-[#e67e00] transition font-medium">
                            Sign in
                        </Link>
                    </p>
                </div>
            </motion.div>
            <WhatsAppWidget />
        </div>
    );
};

export default ForgotPassword;
