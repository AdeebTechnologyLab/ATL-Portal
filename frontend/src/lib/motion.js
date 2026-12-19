/**
 * LMS Animation Design System — canonical motion presets.
 *
 * Har page/component in variants ko import kare apna banaya na.
 * Performance: sirf transform + opacity (compositor-friendly).
 * Accessibility: App root par <MotionConfig reducedMotion="user"> sab
 * framer-motion animations ko automatically disable karta hai jab user
 * prefers-reduced-motion set ho.
 */

/** Premium easing — smooth decelerate (Apple-like) */
export const EASE_OUT = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT = [0.65, 0, 0.35, 1];
export const EASE_IN = [0.4, 0, 1, 1];

/** Scroll-reveal viewport: ek baar animate ho, thoda pehle trigger ho */
export const REVEAL_VIEWPORT = { once: true, margin: '-48px' };

/** Route change transition (AnimatedOutlet) */
export const pageVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } },
    exit: { opacity: 0, y: -8, transition: { duration: 0.15, ease: EASE_IN } },
};

/** Generic fade + slide up entrance */
export const fadeUp = (delay = 0, y = 16) => ({
    hidden: { opacity: 0, y },
    visible: { opacity: 1, y: 0, transition: { duration: 0.45, delay, ease: EASE_OUT } },
});

/** Sirf opacity fade (layout kabhi shift na ho) */
export const fadeIn = (delay = 0, duration = 0.4) => ({
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration, delay, ease: 'easeOut' } },
});

/** Subtle scale-in (badges, chips, floating buttons) */
export const scaleIn = (delay = 0) => ({
    hidden: { opacity: 0, scale: 0.9 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.35, delay, ease: EASE_OUT } },
});

/** Left/right slide (drawers, side panels) */
export const slideFrom = (direction = 'left', delay = 0) => {
    const x = direction === 'left' ? -24 : direction === 'right' ? 24 : 0;
    const y = direction === 'top' ? -24 : direction === 'bottom' ? 24 : 0;
    return {
        hidden: { opacity: 0, x, y },
        visible: { opacity: 1, x: 0, y: 0, transition: { duration: 0.35, delay, ease: EASE_OUT } },
    };
};

/** Container — children ko stagger kare (staggerChildren) */
export const staggerContainer = (stagger = 0.07, delay = 0) => ({
    hidden: {},
    visible: {
        transition: { staggerChildren: stagger, delayChildren: delay },
    },
});

/** Container ka child — yehi variants har item par lagta hai */
export const staggerItem = {
    hidden: { opacity: 0, y: 14 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE_OUT } },
};

/** Height expand/collapse (accordions, submenus) — layout animate hota hai */
export const expandVariants = (delay = 0) => ({
    hidden: { height: 0, opacity: 0 },
    visible: {
        height: 'auto',
        opacity: 1,
        transition: { height: { duration: 0.3, ease: EASE_OUT, delay }, opacity: { duration: 0.2, delay } },
    },
    exit: {
        height: 0,
        opacity: 0,
        transition: { height: { duration: 0.25, ease: EASE_IN }, opacity: { duration: 0.15 } },
    },
});

/** Dropdown/popover panel (portal se pehle normal DOM mein) */
export const dropdownVariants = {
    hidden: { opacity: 0, y: -8, scale: 0.97 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: EASE_OUT } },
    exit: { opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.15, ease: EASE_IN } },
};

/** Standard spring (badges, counters, FAB) */
export const SPRING_POP = { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 };

/** Counter animation kitne seconds mein poori ho */
export const COUNTER_DURATION = 1.1;
