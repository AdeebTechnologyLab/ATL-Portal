import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { pageVariants } from '../../lib/motion';

/**
 * Route change par smooth page transition.
 * DashboardLayout ke <Outlet /> ki jagah lagta hai — sidebar/header
 * re-mount nahi hote, sirf page content swap hota hai.
 */
const AnimatedOutlet = () => {
    const location = useLocation();
    const outlet = useOutlet();

    return (
        <AnimatePresence mode="wait" initial={false}>
            <motion.div
                key={location.pathname}
                variants={pageVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="h-full min-w-0"
            >
                {outlet}
            </motion.div>
        </AnimatePresence>
    );
};

export default AnimatedOutlet;
