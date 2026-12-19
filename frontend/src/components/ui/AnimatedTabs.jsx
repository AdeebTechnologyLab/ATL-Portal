import { motion } from 'framer-motion';

/**
 * AnimatedTabs — segmented control with a shared sliding indicator.
 * Active pill ek tab se doosre par spring se slide hoti hai (layoutId).
 * Fully controlled: aap value + onChange dete hain.
 *
 * Usage:
 *   <AnimatedTabs
 *     id="courses"
 *     className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-2xl w-full sm:w-fit"
 *     value={activeTab}
 *     onChange={setActiveTab}
 *     tabs={[
 *       { value: 'all', label: <>All <span className="opacity-75">({n})</span></> },
 *       { value: 'done', label: 'Completed' },
 *     ]}
 *   />
 */
const AnimatedTabs = ({
    tabs,
    value,
    onChange,
    id = 'tab',
    className = '',
    itemClassName = '',
    disabled = false,
}) => (
    <div className={className} role="tablist">
        {tabs.map((tab) => {
            const isActive = value === tab.value;
            return (
                <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    disabled={disabled || tab.disabled}
                    onClick={() => onChange(tab.value)}
                    className={`relative min-w-0 px-1.5 sm:px-6 py-2.5 rounded-lg sm:rounded-xl text-[10px] sm:text-sm font-bold transition-colors flex items-center justify-center whitespace-nowrap disabled:opacity-50 ${
                        isActive
                            ? 'text-white'
                            : 'text-gray-600 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white'
                    } ${itemClassName}`}
                >
                    {isActive && (
                        <motion.span
                            layoutId={`${id}-indicator`}
                            className="absolute inset-0 bg-primary rounded-lg sm:rounded-xl shadow-md border border-primary"
                            transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.7 }}
                        />
                    )}
                    <span className="relative z-10 flex items-center justify-center gap-1">{tab.label}</span>
                </button>
            );
        })}
    </div>
);

export default AnimatedTabs;
