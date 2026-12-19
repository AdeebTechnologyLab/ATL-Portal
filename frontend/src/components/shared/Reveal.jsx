import { motion } from 'framer-motion';
import { fadeUp, REVEAL_VIEWPORT } from '../../lib/motion';

/**
 * Scroll-triggered reveal — section dikhte hi fade + slide up.
 * Ek baar hi animate hota hai (once), transform/opacity sirf.
 *
 * Usage:
 *   <Reveal delay={0.1}> ...section... </Reveal>
 *   <Reveal className="grid ..."> ...cards... </Reveal>
 */
const Reveal = ({ children, delay = 0, y = 16, className = '', ...rest }) => (
    <motion.div
        className={className}
        initial="hidden"
        whileInView="visible"
        viewport={REVEAL_VIEWPORT}
        variants={fadeUp(delay, y)}
        {...rest}
    >
        {children}
    </motion.div>
);

export default Reveal;
