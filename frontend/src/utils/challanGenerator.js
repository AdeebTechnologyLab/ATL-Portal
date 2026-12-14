import jsPDF from 'jspdf';
import { formatDate } from './dateFormatter';

const LOGO_URL = '/logo.png';
const PARTNER_LOGO_URL = '/courslogo.png';

const ORG_NAME = 'Adeeb Technology Lab';
const ORG_TAGLINE = 'Digital tech expert software house LMS';

const INK = [30, 41, 59];
const SUB = [71, 85, 105];
const MUTED = [100, 116, 139];
const LINE = [226, 232, 240];
const SOFT = [248, 250, 252];
const ACCENT = [37, 99, 235];
const ACCENT_TINT = [239, 246, 255];

const PAGE_W = 297;
const PAGE_H = 210;
const OUTER = 8;
const COPY_W = 137.5;
const COPY_H = 194;
const LEFT_X = OUTER;
const RIGHT_X = PAGE_W - OUTER - COPY_W;
const CUT_X = PAGE_W / 2;
const GAP = 3;

const PAPER = {
    'STUDENT COPY': [255, 255, 255],
    'DEPARTMENT COPY': [255, 251, 245],
};
const STRIP_FILL = {
    'STUDENT COPY': ACCENT,
    'DEPARTMENT COPY': [180, 83, 9],
};

const loadImage = (url) => new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        } catch {
            resolve(null);
        }
    };
    img.onerror = () => resolve(null);
    img.src = url;
});

const isOverdue = (inst) =>
    inst.status !== 'verified' && inst.dueDate && new Date(inst.dueDate) < new Date();

const statusPill = (doc, x, y, label, fg, bg) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    const tw = doc.getTextWidth(label);
    doc.setFillColor(...bg);
    doc.roundedRect(x, y - 3.8, tw + 6, 5.4, 2.7, 2.7, 'F');
    doc.setTextColor(...fg);
    doc.text(label, x + 3, y);
};

const statusStyle = (inst) => {
    if (inst.status === 'verified') return { label: 'PAID', fg: [22, 101, 52], bg: [220, 252, 231] };
    if (inst.status === 'submitted') return { label: 'IN REVIEW', fg: [30, 64, 175], bg: [219, 234, 254] };
    if (inst.status === 'rejected') return { label: 'REJECTED', fg: [185, 28, 28], bg: [254, 226, 226] };
    if (isOverdue(inst)) return { label: 'OVERDUE', fg: [185, 28, 28], bg: [254, 226, 226] };
    return { label: 'PENDING', fg: [187, 79, 0], bg: [255, 237, 213] };
};

const money = (n) => `Rs. ${(n || 0).toLocaleString()}/-`;

const truncateToWidth = (doc, text, maxW) => {
    let value = String(text ?? '-');
    while (doc.getTextWidth(value) > maxW && value.length > 4) {
        value = value.slice(0, -1);
    }
    return value;
};

const labelValue = (doc, x, y, w, label, value) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    doc.text(truncateToWidth(doc, value, w), x, y + 5.2);
};

const drawStar = (doc, cx, cy, r, rot = 0) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
        const ang = ((-90 + rot + i * 36) * Math.PI) / 180;
        const rr = i % 2 === 0 ? r : r * 0.382;
        pts.push([cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)]);
    }
    const rel = [];
    for (let i = 1; i < pts.length; i++) {
        rel.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
    }
    doc.lines(rel, pts[0][0], pts[0][1], [1, 1], 'F', true);
};

const rotatePt = (cx, cy, x, y, deg) => {
    const a = (deg * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    return [
        cx + dx * Math.cos(a) - dy * Math.sin(a),
        cy + dx * Math.sin(a) + dy * Math.cos(a),
    ];
};

const arcText = (doc, text, cx, cy, radius, fontSize, color, rot = 0) => {
    let size = fontSize;
    let chars;
    let widths;
    let span;
    for (;;) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(size);
        chars = String(text).split('');
        widths = chars.map((c) => doc.getTextWidth(c));
        const totalW = widths.reduce((a, b) => a + b, 0);
        span = (totalW / radius) * (180 / Math.PI);
        if (span <= 150 || size <= 3) break;
        size -= 0.5;
    }
    doc.setTextColor(...color);
    let acc = 0;
    const start = -span / 2;
    chars.forEach((ch, i) => {
        const charDeg = (widths[i] / radius) * (180 / Math.PI);
        const midDeg = rot + start + acc + charDeg / 2;
        const rad = (midDeg * Math.PI) / 180;
        doc.text(ch, cx + radius * Math.sin(rad), cy - radius * Math.cos(rad), {
            align: 'center',
            angle: -midDeg,
        });
        acc += charDeg;
    });
};

const drawPaidStamp = (doc, cx, cy) => {
    const R = 26;
    const rot = 0;
    const red = [190, 30, 40];
    let gstate = null;
    try {
        gstate = new doc.GState({ opacity: 0.65 });
        doc.setGState(gstate);
    } catch {
        /* transparency optional */
    }
    try {
        doc.setDrawColor(...red);
        doc.setLineWidth(1.3);
        doc.ellipse(cx, cy, R, R, 'S');
        doc.setLineWidth(0.6);
        doc.ellipse(cx, cy, R - 2.5, R - 2.5, 'S');

        arcText(doc, ORG_NAME, cx, cy, 18, 9, red, rot);

        const [tgx, tgy] = rotatePt(cx, cy, cx, cy - 8.5, rot);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(5.5);
        doc.setTextColor(...red);
        doc.text(ORG_TAGLINE, tgx, tgy, { align: 'center', angle: -rot });

        const [px, py] = rotatePt(cx, cy, cx, cy + 6, rot);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(42);
        doc.text('PAID', px, py, { align: 'center', angle: -rot });

        doc.setFillColor(...red);
        [-10, 0, 10].forEach((dx) => {
            const [sx, sy] = rotatePt(cx, cy, cx + dx, cy + 15, rot);
            drawStar(doc, sx, sy, 2.8, rot);
        });
    } finally {
        if (gstate) {
            try {
                doc.setGState(new doc.GState({ opacity: 1 }));
            } catch {
                /* ignore */
            }
        }
    }
};

const drawCopy = (doc, left, top, data, copyLabel) => {
    const w = COPY_W;
    const { user, fee, installment, installmentNumber, methods, qrCodes, challanNo, logo, logo2 } = data;

    doc.setFillColor(...PAPER[copyLabel]);
    doc.rect(left, top, w, COPY_H, 'F');
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.4);
    doc.rect(left, top, w, COPY_H, 'S');

    doc.setFillColor(...STRIP_FILL[copyLabel]);
    doc.rect(left, top, w, 5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text(copyLabel, left + w - 3, top + 3.4, { align: 'right' });
    doc.text('FEE CHALLAN', left + 3, top + 3.4);

    let y = top + 5;

    const headerH = 21;
    if (logo) {
        try {
            doc.addImage(logo, 'PNG', left + 4, y + 4.5, 12, 12);
        } catch {
            /* logo optional */
        }
    }
    if (logo2) {
        try {
            doc.addImage(logo2, 'PNG', left + w - 16, y + 4.5, 12, 12);
        } catch {
            /* partner logo optional */
        }
    }
    doc.setTextColor(...INK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(ORG_NAME, left + w / 2, y + 9, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(ORG_TAGLINE, left + w / 2, y + 14, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...ACCENT);
    doc.text('FEE PAYMENT CHALLAN', left + w / 2, y + 19.5, { align: 'center' });

    y += headerH;

    const metaH = 8.5;
    const metaW = w;
    const cellW = metaW / 3;
    const campus = user?.location || fee?.course?.city || fee?.course?.location || 'N/A';
    const campusLabel = String(campus).charAt(0).toUpperCase() + String(campus).slice(1);
    doc.setFillColor(...SOFT);
    doc.rect(left, y, metaW, metaH, 'F');
    doc.setDrawColor(...LINE);
    doc.rect(left, y, metaW, metaH, 'S');
    doc.line(left + cellW, y, left + cellW, y + metaH);
    doc.line(left + cellW * 2, y, left + cellW * 2, y + metaH);
    const metaCell = (i, label, value, color) => {
        const cx0 = left + cellW * i;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(...MUTED);
        doc.text(label, cx0 + 3, y + 3);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...color);
        doc.text(truncateToWidth(doc, value, cellW - 6), cx0 + 3, y + 7);
    };
    metaCell(0, 'CHALLAN NO.', challanNo, INK);
    metaCell(1, 'ISSUE DATE', formatDate(new Date()), INK);
    metaCell(2, 'CAMPUS', campusLabel, ACCENT);

    y += metaH + GAP;

    const rowH = 10;
    const gridH = rowH * 3;
    const splitX = left + w * 0.58;
    doc.setFillColor(255, 255, 255);
    doc.rect(left, y, w, gridH, 'F');
    doc.setDrawColor(...LINE);
    doc.rect(left, y, w, gridH, 'S');
    doc.line(left, y + rowH, left + w, y + rowH);
    doc.line(left, y + rowH * 2, left + w, y + rowH * 2);
    doc.line(splitX, y, splitX, y + gridH);

    labelValue(doc, left + 3, y + 4, splitX - left - 6, 'Student Name', user?.name);
    labelValue(doc, splitX + 3, y + 4, left + w - splitX - 6, 'Roll No.', user?.rollNo);
    labelValue(doc, left + 3, y + rowH + 4, splitX - left - 6, 'Course', fee?.course?.title);
    labelValue(doc, splitX + 3, y + rowH + 4, left + w - splitX - 6, 'Total Fee', money(fee?.totalFee ?? fee?.course?.fee));
    labelValue(doc, left + 3, y + rowH * 2 + 4, splitX - left - 6, 'Phone', user?.phone);
    labelValue(doc, splitX + 3, y + rowH * 2 + 4, left + w - splitX - 6, 'Email', user?.email);

    y += gridH + GAP;

    const headH = 7;
    const dataH = 8.5;
    const tableH = headH + dataH;
    const colX = [
        left,
        left + w * 0.40,
        left + w * 0.62,
        left + w * 0.80,
        left + w,
    ];
    doc.setFillColor(...SOFT);
    doc.rect(left, y, w, headH, 'F');
    doc.setDrawColor(...LINE);
    doc.rect(left, y, w, tableH, 'S');
    doc.line(left, y + headH, left + w, y + headH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...MUTED);
    doc.text('PARTICULARS', colX[0] + 3, y + 4.5);
    doc.text('AMOUNT', colX[1] + 3, y + 4.5);
    doc.text('DUE DATE', colX[2] + 3, y + 4.5);
    doc.text('STATUS', colX[3] + 3, y + 4.5);

    for (let i = 1; i <= 4; i++) {
        doc.setDrawColor(...LINE);
        doc.line(colX[i], y, colX[i], y + tableH);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(`Month ${installmentNumber} Fee`, colX[0] + 3, y + headH + 5.5);
    doc.text(money(installment?.amount), colX[1] + 3, y + headH + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SUB);
    doc.text(installment?.dueDate ? formatDate(installment.dueDate) : 'N/A', colX[2] + 3, y + headH + 5.5);
    const pill = statusStyle(installment);
    statusPill(doc, colX[3] + 3, y + headH + 5.3, pill.label, pill.fg, pill.bg);

    y += tableH + GAP;

    const overdue = isOverdue(installment);
    const amtH = 13;
    doc.setFillColor(...ACCENT_TINT);
    doc.roundedRect(left, y, w, amtH, 2, 2, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(...MUTED);
    doc.text('AMOUNT PAYABLE', left + 4, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SUB);
    const note = installment?.status === 'verified'
        ? 'Payment received - retain this copy for your records'
        : overdue
            ? `Pay Late Fee before ${installment?.dueDate ? formatDate(installment.dueDate) : 'the due date'}`
            : installment?.dueDate
                ? `Pay on or before ${formatDate(installment.dueDate)}`
                : 'Contact administration for payment details';
    doc.text(truncateToWidth(doc, note, w - 58), left + 4, y + 10.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...ACCENT);
    doc.text(money(installment?.amount), left + w - 5, y + 9.5, { align: 'right' });

    y += amtH + GAP;

    const titleH = 6;
    const twoCol = methods.length <= 2;
    const payRowH = twoCol ? 0 : Math.max(5.5, Math.min(10.5, 33 / methods.length));
    const payH = twoCol ? 34 : titleH + methods.length * payRowH + 1;
    doc.setFillColor(...SOFT);
    doc.roundedRect(left, y, w, payH, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...ACCENT);
    doc.text('PAYMENT METHODS', left + 4, y + 4.4);

    if (methods.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...SUB);
        doc.text('Contact administration for payment details.', left + 4, y + 12);
    } else if (twoCol) {
        const colW = w / methods.length;
        methods.forEach((m, i) => {
            const colXm = left + colW * i;
            if (i > 0) {
                doc.setDrawColor(...LINE);
                doc.line(colXm, y + 7, colXm, y + payH - 2);
            }

            const qr = qrCodes?.[i];
            const qrX = colXm + 4;
            const qrY = y + 8.5;
            const qrSize = 14;
            if (qr) {
                try {
                    doc.addImage(qr, 'PNG', qrX, qrY, qrSize, qrSize);
                } catch {
                    /* qr optional */
                }
            } else {
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(6);
                doc.setTextColor(...MUTED);
                doc.text('Scan QR', qrX + qrSize / 2, qrY + qrSize / 2 + 1, { align: 'center' });
            }
            doc.setDrawColor(...LINE);
            doc.setLineWidth(0.3);
            doc.rect(qrX, qrY, qrSize, qrSize, 'S');
            doc.setLineWidth(0.25);

            const tx = qrX + qrSize + 4;
            const tw = colW - (tx - colXm) - 4;
            const detailLines = [
                ['BANK', m.bankName, 7.5],
                ['ACCOUNT TITLE', m.accountName, 7.5],
                ['ACCOUNT NO.', m.accountNumber, 8.5],
            ];
            let ly = y + 11;
            detailLines.forEach(([lb, value, size]) => {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(5);
                doc.setTextColor(...MUTED);
                doc.text(lb, tx, ly);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(size);
                doc.setTextColor(...INK);
                doc.text(truncateToWidth(doc, value, tw), tx, ly + 4);
                ly += 8.5;
            });
        });
    } else {
        const right = left + w - 4;
        methods.forEach((m, i) => {
            const rowY = y + titleH + payRowH * i;
            if (i > 0) {
                doc.setDrawColor(...LINE);
                doc.line(left + 2, rowY, left + w - 2, rowY);
            }

            const qr = qrCodes?.[i];
            const qrSize = Math.min(9, payRowH - 1.4);
            const qrX = left + 4;
            const qrY = rowY + (payRowH - qrSize) / 2;
            if (qr) {
                try {
                    doc.addImage(qr, 'PNG', qrX, qrY, qrSize, qrSize);
                } catch {
                    /* qr optional */
                }
            } else {
                doc.setFont('helvetica', 'italic');
                doc.setFontSize(4.5);
                doc.setTextColor(...MUTED);
                doc.text('QR', qrX + qrSize / 2, qrY + qrSize / 2 + 1, { align: 'center' });
            }
            doc.setDrawColor(...LINE);
            doc.setLineWidth(0.3);
            doc.rect(qrX, qrY, qrSize, qrSize, 'S');
            doc.setLineWidth(0.25);

            const tx = qrX + qrSize + 3;
            const line1Y = rowY + payRowH * 0.42;
            const line2Y = rowY + payRowH * 0.82;

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(4.5);
            const acLw = doc.getTextWidth('A/C: ');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7);
            const acVal = truncateToWidth(doc, m.accountNumber, right - tx - acLw - 8);
            const acVw = doc.getTextWidth(acVal);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(4.5);
            doc.setTextColor(...MUTED);
            doc.text('A/C:', right - acVw - acLw - 2, line1Y);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7);
            doc.setTextColor(...INK);
            doc.text(acVal, right, line1Y, { align: 'right' });

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(4.5);
            doc.setTextColor(...MUTED);
            doc.text('BANK:', tx, line1Y);
            const bankLw = doc.getTextWidth('BANK:') + 1.5;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7);
            doc.setTextColor(...INK);
            doc.text(
                truncateToWidth(doc, m.bankName, right - acVw - acLw - 5 - tx - bankLw),
                tx + bankLw,
                line1Y
            );

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(4.5);
            doc.setTextColor(...MUTED);
            doc.text('TITLE:', tx, line2Y);
            const tLw = doc.getTextWidth('TITLE:') + 1.5;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7);
            doc.setTextColor(...INK);
            doc.text(truncateToWidth(doc, m.accountName, right - tx - tLw), tx + tLw, line2Y);
        });
    }

    y += payH + GAP;

    const instH = 16;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...LINE);
    doc.roundedRect(left, y, w, instH, 2, 2, 'FD');
    doc.line(left + w / 2, y, left + w / 2, y + instH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...MUTED);
    doc.text('INSTRUCTIONS', left + 4, y + 4.4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...SUB);
    doc.text('1. Pay before the due date to avoid late fee.', left + 4, y + 8);
    doc.text('2. Upload the payment proof from Fee Payment screen.', left + 4, y + 11.5);
    doc.text('3. This challan is non-transferable.', left + 4, y + 15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...MUTED);
    doc.text('RECEIVED BY', left + w / 2 + 4, y + 4.4);

    y += instH + GAP;

    const sigH = 14;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...LINE);
    doc.roundedRect(left, y, w, sigH, 2, 2, 'FD');
    doc.line(left + w / 2, y, left + w / 2, y + sigH);

    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.4);
    doc.line(left + 6, y + 10, left + w / 2 - 6, y + 10);
    doc.line(left + w / 2 + 6, y + 10, left + w - 6, y + 10);
    doc.setLineWidth(0.25);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...SUB);
    doc.text('Student Signature', left + w / 4, y + 13, { align: 'center' });
    doc.text('Department Signature', left + w * 0.75, y + 13, { align: 'center' });

    const disclaimerY = y + sigH + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...MUTED);
    doc.text(
        'Computer generated challan - valid without signature',
        left + w / 2,
        disclaimerY,
        { align: 'center' }
    );

    const footerY = top + COPY_H - 3.5;
    const dividerY = top + COPY_H - 6.5;
    if (disclaimerY + 2 < dividerY - 1) {
        doc.setDrawColor(...LINE);
        doc.line(left + 4, dividerY, left + w - 4, dividerY);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    const site = 'www.AeebTchHub.online';
    const phone = '03092333121';
    const email = 'info.AdeebTechHub@gmail.com';
    const sep = '  |  ';
    const siteW = doc.getTextWidth(site);
    doc.setFont('helvetica', 'normal');
    const sepW = doc.getTextWidth(sep);
    const phoneW = doc.getTextWidth(phone);
    const emailW = doc.getTextWidth(email);
    let fx = left + (w - (siteW + sepW + phoneW + sepW + emailW)) / 2;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...ACCENT);
    doc.text(site, fx, footerY);
    fx += siteW;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(sep, fx, footerY);
    fx += sepW;
    doc.setTextColor(...ACCENT);
    doc.text(phone, fx, footerY);
    doc.link(fx, footerY - 2.6, phoneW, 3.6, { url: 'https://wa.me/92309233121' });
    fx += phoneW;
    doc.setTextColor(...MUTED);
    doc.text(sep + email, fx, footerY);

    if (installment?.status === 'verified') {
        drawPaidStamp(doc, left + w / 2, top + COPY_H * 0.47);
    }
};

const drawCutLine = (doc) => {
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.4);
    doc.setLineDashPattern([2, 2], 0);
    doc.line(CUT_X, OUTER, CUT_X, OUTER + COPY_H);
    doc.setLineDashPattern([], 0);
    doc.setLineWidth(0.25);
    doc.setFillColor(255, 255, 255);
    const label = '- - - CUT HERE - - -';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    const tw = doc.getTextWidth(label) + 4;
    doc.rect(CUT_X - tw / 2, OUTER - 5, tw, 6, 'F');
    doc.setTextColor(...MUTED);
    doc.text(label, CUT_X, OUTER - 1, { align: 'center' });
};

const FALLBACK_METHOD = {
    bankName: 'EASYPAISA',
    accountName: 'Salman Yasin',
    accountNumber: '03092333121',
    imageLink: 'https://res.cloudinary.com/adeeb-tech-lab/image/upload/v1776804616/easypaisa_yr7gux.png',
};

export const buildFeeChallan = async ({ user, fee, installment, installmentNumber, paymentMethods = [] }) => {
    const methods = paymentMethods && paymentMethods.length > 0 ? paymentMethods : [FALLBACK_METHOD];

    const [logo, logo2, ...qrCodes] = await Promise.all([
        loadImage(LOGO_URL),
        loadImage(PARTNER_LOGO_URL),
        ...methods.map((m) => loadImage(m.imageLink)),
    ]);

    const challanNo = `ATL-${new Date().getFullYear()}-${String(fee?._id || '').slice(-4).toUpperCase()}-${installmentNumber}`;

    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    const data = { user, fee, installment, installmentNumber, methods, qrCodes, challanNo, logo, logo2 };

    drawCopy(doc, LEFT_X, OUTER, data, 'STUDENT COPY');
    drawCopy(doc, RIGHT_X, OUTER, data, 'DEPARTMENT COPY');
    drawCutLine(doc);

    doc.setTextColor(...MUTED);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.text(
        `Generated on ${formatDate(new Date())} at ${new Date().toLocaleTimeString()}`,
        PAGE_W / 2,
        PAGE_H - 4,
        { align: 'center' }
    );

    const safeName = String(user?.name || 'Student').replace(/[^\w]+/g, '_').slice(0, 30);
    const filename = `Challan_${safeName}_Month${installmentNumber}.pdf`;
    return { doc, filename };
};

export const challanToBase64 = (doc) => doc.output('datauristring').split(',').pop();

export const generateFeeChallan = async (args) => {
    const { doc, filename } = await buildFeeChallan(args);
    doc.save(filename);
};
