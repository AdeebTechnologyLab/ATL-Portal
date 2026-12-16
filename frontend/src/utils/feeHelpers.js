/** Installment is outstanding until admin verifies payment */
export const isOutstandingInstallment = (status) => status !== 'verified';

export const calculateOutstandingFees = (fees = []) => {
    let totalAmount = 0;
    let count = 0;
    let overdueInstallment = null;

    fees.forEach((fee) => {
        (fee.installments || []).forEach((inst) => {
            if (isOutstandingInstallment(inst.status)) {
                totalAmount += inst.amount || 0;
                count += 1;
                if (!overdueInstallment || new Date(inst.dueDate) < new Date(overdueInstallment.dueDate)) {
                    overdueInstallment = {
                        amount: inst.amount,
                        dueDate: inst.dueDate,
                        installmentNumber: inst.installmentNumber || count,
                        courseTitle: fee.course?.title || fee.course?.name || '',
                    };
                }
            }
        });
    });

    return { totalAmount, count, overdueInstallment };
};

// Mirrors backend isInstallmentOverdue (routes/fees.js):
// due date guzar chuka hai (aaj se pehle) aur installment abhi verified/paid nahi.
export const hasOverdueInstallment = (fees = []) => {
    const todayKey = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Karachi',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());

    return fees.some((fee) => (fee.installments || []).some((inst) => {
        if (inst.status === 'verified' || inst.status === 'paid') return false;
        const date = new Date(inst.dueDate);
        if (Number.isNaN(date.getTime())) return false;
        const dueDateKey = [
            date.getUTCFullYear(),
            String(date.getUTCMonth() + 1).padStart(2, '0'),
            String(date.getUTCDate()).padStart(2, '0')
        ].join('-');
        return dueDateKey < todayKey;
    }));
};
