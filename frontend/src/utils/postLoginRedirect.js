import { enrollmentAPI, feeAPI } from '../services/api';
import { calculateOutstandingFees } from './feeHelpers';

// An enrollment counts as "fee cleared" once the first (activation) installment
// is verified by the admin. Until then the student/intern should be pushed to the
// fee payment screen right after login.
const isEnrollmentFeeCleared = (enrollment) => {
    if (!enrollment) return true;
    if (enrollment.status === 'completed') return true;
    if (enrollment.status === 'enrolled') return true;
    if (enrollment.isActive) return true;
    if (enrollment.feeStatus === 'verified') return true;
    return enrollment.installments?.[0]?.status === 'verified';
};

// Resolve where a student/intern should land immediately after login:
//   - fee pending (Rs X bhi ho)          -> fee payment screen (har bar pehle)
//   - no enrollment yet                  -> courses/skills screen
//   - enrolled but fee plan uncleared    -> fee payment screen
//   - otherwise                          -> their usual default page
export const getStudentLandingPath = async (role) => {
    const base = role === 'intern' ? '/intern' : '/student';
    const defaultPath = role === 'intern' ? `${base}/dashboard` : `${base}/profile`;

    try {
        const [enrollmentResult, feeResult] = await Promise.allSettled([
            enrollmentAPI.getMy(),
            feeAPI.getMy()
        ]);

        // 1) Dashboard par "Fee Pending Rs 4,500" aa raha hai to login par
        //    seedha hi fee payment screen khol do.
        if (feeResult.status === 'fulfilled') {
            const { totalAmount } = calculateOutstandingFees(feeResult.value.data?.data || []);
            if (totalAmount > 0) return `${base}/fees`;
        }

        if (enrollmentResult.status === 'fulfilled') {
            const enrollments = enrollmentResult.value.data?.data || [];

            // 2) Abhi koi enrollment hi nahi -> pehle course/skill choose karo
            if (enrollments.length === 0) return `${base}/courses`;

            // 3) Enrollment ka fee plan clear nahi -> fee payment screen
            const hasPendingFee = enrollments.some((enrollment) => !isEnrollmentFeeCleared(enrollment));
            if (hasPendingFee) return `${base}/fees`;
        }

        return defaultPath;
    } catch (error) {
        console.error('Failed to resolve post-login landing page:', error);
        return defaultPath;
    }
};
