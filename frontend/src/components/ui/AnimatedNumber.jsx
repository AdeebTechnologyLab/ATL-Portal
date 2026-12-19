import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { COUNTER_DURATION } from '../../lib/motion';

const toNumber = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
        return Number(value);
    }
    return null;
};

/**
 * Dashboard counter — screen par aate hi 0 se value tak smooth count-up.
 * Sirf rAF + setDisplay (koi layout shift nahi), reduced-motion par
 * foran final value (state ki jagah derived render).
 *
 * Non-numeric value (e.g. "12.5k", "—") as-is render hoti hai.
 *
 * Usage: <AnimatedNumber value={42} suffix="+" className="text-3xl font-black" />
 */
const AnimatedNumber = ({
    value,
    duration = COUNTER_DURATION,
    decimals,
    prefix = '',
    suffix = '',
    className = '',
}) => {
    const numeric = toNumber(value);
    const reduced = useReducedMotion();
    const ref = useRef(null);
    const inView = useInView(ref, { once: true, margin: '-40px' });
    const currentRef = useRef(0);
    const [display, setDisplay] = useState(0);

    const resolvedDecimals =
        decimals ?? (numeric !== null && !Number.isInteger(numeric) ? 2 : 0);

    // Reduced-motion: state ke bajaye directly final value render (no effect).
    const shown = reduced ? (numeric ?? 0) : display;

    useEffect(() => {
        if (numeric === null || reduced || !inView) return undefined;

        let raf;
        const from = currentRef.current;
        const to = numeric;
        const start = performance.now();
        const tick = (now) => {
            const p = Math.min(1, (now - start) / (duration * 1000));
            const eased = 1 - Math.pow(1 - p, 3);
            const next = from + (to - from) * eased;
            currentRef.current = next;
            setDisplay(next);
            if (p < 1) {
                raf = requestAnimationFrame(tick);
            } else {
                currentRef.current = to;
                setDisplay(to);
            }
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [inView, numeric, reduced, duration]);

    if (numeric === null) {
        return (
            <span ref={ref} className={className}>
                {value}
            </span>
        );
    }

    return (
        <span ref={ref} className={className}>
            {prefix}
            {shown.toLocaleString('en-US', {
                minimumFractionDigits: resolvedDecimals,
                maximumFractionDigits: resolvedDecimals,
            })}
            {suffix}
        </span>
    );
};

export default AnimatedNumber;
