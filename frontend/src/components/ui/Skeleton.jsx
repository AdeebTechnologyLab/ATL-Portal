/**
 * Skeleton loaders — shimmer placeholders (index.css `.skeleton` class).
 * Loading states mein layout shift nahi hota, pulse ki jagah smooth shimmer.
 */

const Skeleton = ({ className = '' }) => (
    <div className={`skeleton ${className}`} aria-hidden="true" />
);

export const SkeletonText = ({ width = 'w-3/4', className = '' }) => (
    <div className={`skeleton h-3.5 rounded-md ${width} ${className}`} aria-hidden="true" />
);

export const SkeletonCard = ({ className = '' }) => (
    <div className={`skeleton rounded-2xl ${className}`} aria-hidden="true" />
);

/** Table loading state — DataTable aur custom tables ke liye */
export const SkeletonTable = ({ rows = 5, className = '' }) => (
    <div className={`bg-white dark:bg-[#1a1f2e] rounded-2xl border border-gray-100 dark:border-white/10 overflow-hidden ${className}`}>
        <div className="p-6 sm:p-8 space-y-4">
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                    <div className="skeleton h-10 w-10 rounded-lg shrink-0" />
                    <div className="flex-1 space-y-2">
                        <div className="skeleton h-3.5 rounded-md" style={{ width: `${75 - (i % 3) * 12}%` }} />
                        <div className="skeleton h-3 rounded-md w-1/2" />
                    </div>
                    <div className="skeleton h-7 w-20 rounded-full hidden sm:block" />
                </div>
            ))}
        </div>
    </div>
);

/** Stat grid loading state */
export const SkeletonStats = ({ count = 4, className = '' }) => (
    <div className={`grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 ${className}`}>
        {Array.from({ length: count }).map((_, i) => (
            <div
                key={i}
                className="bg-white dark:bg-[#1a1f2e] rounded-2xl border border-gray-100 dark:border-white/10 p-4 sm:p-5"
            >
                <div className="skeleton h-3 w-20 rounded-md mb-3" />
                <div className="skeleton h-7 w-24 rounded-md mb-2" />
                <div className="skeleton h-3 w-16 rounded-md" />
            </div>
        ))}
    </div>
);

export default Skeleton;
