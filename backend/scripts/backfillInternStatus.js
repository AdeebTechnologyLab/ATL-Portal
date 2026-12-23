// One-time: purane assignments ka title match karke InternProject status set karo
// Assign → working | Submit ho chuka → pending | Graded → completed
const mongoose = require('mongoose');
require('dotenv').config();
const Assignment = require('../models/Assignment');
const InternProject = require('../models/InternProject');

const normalize = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

(async () => {
    try {
        const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
        console.log('Connected');

        const projects = await InternProject.find({});
        const assignments = await Assignment.find({});

        // title -> [{project, linkKey}]
        const byTitle = new Map();
        for (const p of projects) {
            for (const [key, info] of Object.entries(p.details || {})) {
                const k = normalize(info?.title);
                if (k) {
                    if (!byTitle.has(k)) byTitle.set(k, []);
                    byTitle.get(k).push({ project: p, linkKey: key, detail: info });
                }
            }
        }

        let updated = 0;
        for (const a of assignments) {
            const matches = byTitle.get(normalize(a.title)) || [];
            if (!matches.length) continue;

            // assignment ki stage decide karo
            let target = 'processing'; // assign to ho chuka hai
            const graded = a.submissions?.find(s => s.status === 'graded' || s.marks != null);
            const submitted = a.submissions?.find(s => s.status === 'submitted' || s.status === 'graded' || s.status === 'rejected' || s.fileUrl || s.notes);
            if (graded) target = 'completed';
            else if (submitted) target = 'pending';

            for (const m of matches) {
                const current = m.detail.status || 'waiting';
                if (current === target) continue;
                // completed ko kabhi downgrade mat karo
                if (current === 'completed') continue;
                m.project.details[m.linkKey] = { ...m.detail, status: target };
                m.project.markModified('details'); // Mixed type — warna save kuch karta nahi
                await m.project.save();
                updated++;
                console.log(`"${a.title}": ${current} -> ${target} (${m.linkKey})`);
            }
        }
        console.log(`Done. Updated ${updated} detail(s).`);
        await mongoose.disconnect();
    } catch (err) {
        console.error('Backfill error:', err.message);
        process.exit(1);
    }
})();
