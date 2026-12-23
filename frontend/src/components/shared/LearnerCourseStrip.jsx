import { useState, useEffect, useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';
import { BookOpen, MapPin, GraduationCap } from 'lucide-react';
import { enrollmentAPI } from '../../services/api';

// ── Module-level cache ───────────────────────────────────────────────
// Ek hi session mein ek baar fetch hota hai — har page mount par nahi.
// Pehli baar cached value turant dikhti hai, saath mein background refresh
// chalta rehta hai taake data fresh bhi rahe.
let cachedCourse = null;   // { title, city, bookLink } | null
let version = 0;           // har update par badalta hai → re-render trigger
let inFlight = null;       // chal rahi request (dedupe)
const listeners = new Set();

const notify = () => listeners.forEach(listener => listener());

const fetchCourse = () => {
    if (inFlight) return inFlight;
    inFlight = enrollmentAPI.getMy()
        .then(res => {
            const enrollments = res.data.data || [];
            const active = enrollments.find(e => e.status !== 'completed' && !e.isPaused && e.isActive !== false)
                || enrollments.find(e => e.status !== 'completed')
                || enrollments[0];
            cachedCourse = active?.course
                ? {
                    title: active.course.title || '',
                    city: active.course.city || active.course.location || '',
                    bookLink: active.course.bookLink || '',
                }
                : null;
            version += 1;
            notify();
        })
        .catch(() => {
            // Fetch fail ho to purani value rehne do (page crash mat ho)
            version += 1;
            notify();
        })
        .finally(() => { inFlight = null; });
    return inFlight;
};

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

// Sabse pehle wala mount isko call kare — baaki se subscribe karte hain
const boot = () => {
    if (!inFlight) fetchCourse();
};

// ── Hook: cached course data (turant + background refresh) ───────────
const useActiveCourse = () => {
    const { role } = useSelector((state) => state.auth);
    const isLearner = role === 'student' || role === 'intern';

    // Re-render ke liye external store subscribe (version par based)
    useSyncExternalStore(subscribe, () => version);

    useEffect(() => {
        if (!isLearner) return;
        boot();
        // Har mount par ek halki background refresh (deduped)
        fetchCourse();
    }, [isLearner]);

    return { role, isLearner, course: isLearner ? cachedCourse : null };
};

// Description line: course name • role • location (title ke neeche)
export const LearnerCourseStrip = () => {
    const { role, isLearner, course } = useActiveCourse();

    if (!isLearner || !course) return null;

    const isIntern = role === 'intern';

    return (
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-500 dark:text-gray-400 sm:text-[13px]">
            <span className="truncate font-bold text-gray-700 dark:text-gray-200" title={course.title}>
                {course.title}
            </span>
            <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${isIntern
                ? 'bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300'
                : 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                }`}>
                <GraduationCap className="h-2.5 w-2.5" />
                {isIntern ? 'Internship' : 'Student'}
            </span>
            {course.city && (
                <span className="flex shrink-0 items-center gap-1">
                    <MapPin className="h-3 w-3 text-primary" />
                    {course.city}
                </span>
            )}
        </div>
    );
};

// Read Book — card ke right end par, bada size (sirf learners ko)
export const LearnerBookButton = () => {
    const { isLearner, course } = useActiveCourse();

    if (!isLearner || !course?.bookLink) return null;

    return (
        <button
            type="button"
            onClick={() => window.open(course.bookLink, '_blank')}
            className="group inline-flex shrink-0 items-center gap-2.5 rounded-xl bg-primary px-5 py-3 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:-translate-y-0.5 active:translate-y-0 sm:px-6 sm:text-sm"
            title="Open Course Book"
        >
            <BookOpen className="h-4 w-4 transition-transform group-hover:-rotate-12 sm:h-5 sm:w-5" />
            Read Book
        </button>
    );
};

export default LearnerCourseStrip;
