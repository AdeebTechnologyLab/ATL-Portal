require('dotenv').config();
const mongoose = require('mongoose');
const Test = require('./models/Test');

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    const tests = await Test.find().sort('-createdAt').limit(8).lean();
    for (const t of tests) {
        console.log('===', t.title, '| totalMarks:', t.totalMarks, '| questions:', (t.questions || []).length, '| created:', t.createdAt);
        console.log('  correctOptions:', (t.questions || []).map(q => q.correctOption).join(','));
        for (const s of t.submissions || []) {
            // recompute from stored answers
            let score = 0, total = 0;
            for (const a of s.answers || []) {
                const q = (t.questions || []).find(q => String(q._id) === String(a.questionId));
                if (q) { total++; if (q.correctOption === a.selectedOption) score++; }
            }
            console.log('   sub: user=', String(s.user), 'stored=', s.score + '/' + s.totalPossibleScore, 'recomputed=', score + '/' + total, 'answers=', JSON.stringify((s.answers || []).map(a => a.selectedOption)), 'at=', s.submittedAt);
        }
    }
    await mongoose.disconnect();
})().catch(e => { console.error(e); process.exit(1); });
