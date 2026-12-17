import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Share2, ArrowDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext';
import SocialIcon from '../../components/shared/SocialIcon';
import { PLATFORM_HOVER } from '../../constants/socialLinks';
import { getSocialLinkGroups, refreshSocialLinkGroups } from '../../services/socialLinks';

/** Har row mein kitne social icons (desktop + mobile dono par fit rehta hai) */
const ROW_SIZE = 7;

const LOGO_BY_GROUP = {
    'adeeb-tech-lab': '/logo.png',
    'computer-courses': '/courslogo.png',
};

const DEFAULT_LOGO = '/logo.png';

/* ── Animation timeline (seconds) — group view mein aate hi chalti hai ── */
const T_LINE = 0.5;      // logo se neeche line nikalti hai
const T_SPINE0 = 0.95;   // icons ki horizontal spine draw hoti hai
const ICON_STEP = 0.08;  // ek icon ke baad agla icon

/**
 * Rows ke liye delay schedule banata hai:
 * spine draw → phir icons ek ek kar ke pop hote hain
 */
const buildSchedule = (rowCounts) => {
    const rows = [];
    let cursor = T_SPINE0 + 0.45;
    rowCounts.forEach((count, rowIndex) => {
        const connectorDelay = rowIndex > 0 ? cursor : null;
        const spineDelay = rowIndex === 0 ? T_SPINE0 : cursor + 0.3;
        const iconBase = spineDelay + 0.45;
        rows.push({ connectorDelay, spineDelay, iconBase });
        cursor = iconBase + count * ICON_STEP + 0.1;
    });
    return { rows, end: cursor };
};

const groupVariants = { hidden: {}, visible: {} };

const logoVariants = {
    hidden: { opacity: 0, scale: 0.8 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.5, ease: 'easeOut' } },
};

const fadeDownVariants = (delay) => ({
    hidden: { opacity: 0, y: -8 },
    visible: { opacity: 1, y: 0, transition: { delay, duration: 0.4, ease: 'easeOut' } },
});

/** Line upar se neeche draw ho (logo → spine) — translucency opacity class se */
const growYVariants = (delay) => ({
    hidden: { scaleY: 0 },
    visible: { scaleY: 1, transition: { delay, duration: 0.4, ease: 'easeOut' } },
});

/** Spine line center se dono taraf draw ho */
const growXVariants = (delay) => ({
    hidden: { scaleX: 0 },
    visible: { scaleX: 1, transition: { delay, duration: 0.45, ease: 'easeOut' } },
});

/** Icon line tak pohanch kar pop ho */
const iconVariants = (delay) => ({
    hidden: { opacity: 0, scale: 0.3, y: -14 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { delay, type: 'spring', stiffness: 320, damping: 18 } },
});

const popVariants = (delay) => ({
    hidden: { opacity: 0, scale: 0.2 },
    visible: { opacity: 1, scale: 1, transition: { delay, type: 'spring', stiffness: 300, damping: 15 } },
});

const chunk = (list, size) => {
    const rows = [];
    for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
    return rows;
};

const SocialMedia = () => {
    const { t } = useTranslation();
    const { isDark } = useTheme();
    const [groups, setGroups] = useState(getSocialLinkGroups);

    useEffect(() => {
        let mounted = true;
        refreshSocialLinkGroups().then((list) => {
            if (mounted) setGroups(list);
        });
        return () => { mounted = false; };
    }, []);

    // Admin LMS Update screen se links save hone par live refresh
    useEffect(() => {
        const onUpdate = () => setGroups(getSocialLinkGroups());
        window.addEventListener('social-links-updated', onUpdate);
        return () => window.removeEventListener('social-links-updated', onUpdate);
    }, []);

    // Purane cache mein duplicate groups aa jayein to screen par sirf ek baar dikhein
    const uniqueGroups = useMemo(() => {
        const seen = new Set();
        return (groups || []).filter((group) => {
            const key = group?.id || group?.title;
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }, [groups]);

    // Hero chips + tree — dono jagah ek hi source se titles/logos
    const groupMeta = useMemo(
        () =>
            uniqueGroups.map((group) => ({
                id: group.id,
                logo: group.logo || LOGO_BY_GROUP[group.id] || DEFAULT_LOGO,
                title:
                    group.id === 'adeeb-tech-lab'
                        ? t('social.adeebTechLab')
                        : group.id === 'computer-courses'
                          ? t('social.theComputerCourses')
                          : group.title,
                badge:
                    group.badge === 'Company'
                        ? t('social.company')
                        : group.badge === 'Academy'
                          ? t('social.academy')
                          : group.badge,
            })),
        [uniqueGroups, t]
    );

    // Hero ke background mein tairte hue social icons (faint)
    const floatIcons = useMemo(() => {
        const spots = [
            { left: '4%', top: '16%', size: 'w-9 h-9' },
            { left: '15%', top: '64%', size: 'w-7 h-7' },
            { left: '31%', top: '10%', size: 'w-8 h-8' },
            { left: '45%', top: '72%', size: 'w-10 h-10' },
            { left: '62%', top: '14%', size: 'w-7 h-7' },
            { left: '75%', top: '60%', size: 'w-9 h-9' },
            { left: '87%', top: '24%', size: 'w-8 h-8' },
            { left: '93%', top: '74%', size: 'w-6 h-6' },
        ];
        const platforms = [
            ...new Set(uniqueGroups.flatMap((g) => (g.links || []).map((l) => l.platform))),
        ];
        if (!platforms.length) return [];
        return spots.map((spot, i) => ({ ...spot, platform: platforms[i % platforms.length] }));
    }, [uniqueGroups]);

    const titleClass = isDark ? 'text-white' : 'text-gray-900';

    return (
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full min-w-0 px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 pb-20 sm:pb-16"
        >
            {/* Hero header — premium gradient card + floating icons + brand chips */}
            <div
                className="relative overflow-hidden rounded-2xl sm:rounded-3xl mb-8 sm:mb-10 text-white"
                style={{
                    background:
                        'linear-gradient(135deg, var(--primary-darkest) 0%, var(--secondary) 45%, var(--primary) 100%)',
                }}
            >
                {/* Background: faint tairte hue social icons */}
                <div className="absolute inset-0" aria-hidden="true">
                    {floatIcons.map((item, i) => (
                        <motion.div
                            key={`${item.platform}-${i}`}
                            className="absolute text-white/10"
                            style={{ left: item.left, top: item.top }}
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: [0, 1], y: [-6, 6, -6] }}
                            transition={{
                                opacity: { duration: 0.8, delay: 0.3 + i * 0.08 },
                                y: {
                                    duration: 5 + (i % 3),
                                    repeat: Infinity,
                                    ease: 'easeInOut',
                                    delay: i * 0.25,
                                },
                            }}
                        >
                            <SocialIcon platform={item.platform} className={item.size} />
                        </motion.div>
                    ))}
                </div>

                {/* Glow blobs */}
                <motion.div
                    className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-white/5 blur-2xl"
                    animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.5, 0.3] }}
                    transition={{ duration: 6, repeat: Infinity }}
                />
                <motion.div
                    className="absolute -bottom-20 -right-12 w-56 h-56 rounded-full bg-white/5 blur-2xl"
                    animate={{ scale: [1.1, 1, 1.1], opacity: [0.25, 0.45, 0.25] }}
                    transition={{ duration: 7, repeat: Infinity }}
                />

                <div className="relative z-10 p-4 sm:p-6 md:p-8">
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center shrink-0">
                            <Share2 className="w-6 h-6 sm:w-7 sm:h-7" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold leading-tight">
                                {t('social.title')}
                            </h1>
                            <p className="text-white/85 text-xs sm:text-sm mt-1 leading-relaxed max-w-xl">
                                {t('social.followUs')}
                            </p>
                        </div>
                    </div>

                    {/* Brand chips — dono brands ek nazar mein */}
                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-4 sm:mt-5">
                        {groupMeta.map((g) => (
                            <div
                                key={g.id}
                                className="flex items-center gap-2 rounded-full bg-white/10 border border-white/20 backdrop-blur pl-1.5 pr-3 py-1.5"
                            >
                                <img
                                    src={g.logo}
                                    alt=""
                                    className="w-6 h-6 rounded-full bg-white object-contain shrink-0"
                                />
                                <span className="text-xs sm:text-sm font-semibold truncate max-w-[40vw] sm:max-w-none">
                                    {g.title}
                                </span>
                                {g.badge && (
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-white/20 rounded-full px-2 py-0.5 shrink-0">
                                        {g.badge}
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Vertical tree: bade logo → animated line → icons ek ek kar ke → academy logo */}
            <div className="flex flex-col items-center">
                {uniqueGroups.map((group, groupIndex) => {
                    const meta = groupMeta[groupIndex];
                    const logo = meta.logo;
                    const rows = chunk(group.links || [], ROW_SIZE);
                    const schedule = buildSchedule(rows.map((row) => row.length));
                    const title = meta.title;
                    const badge = meta.badge;

                    return (
                        <motion.div
                            key={group.id}
                            className="flex flex-col items-center w-full"
                            variants={groupVariants}
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true, amount: 0.2 }}
                        >
                            {/* Bada logo */}
                            <motion.div variants={logoVariants} className="relative">
                                <motion.div
                                    className="absolute inset-2 rounded-full bg-primary blur-2xl"
                                    animate={{ opacity: [0.3, 0.65, 0.3] }}
                                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                                />
                                <div className="relative rounded-3xl bg-white p-2 sm:p-3 ring-4 ring-primary shadow-2xl shadow-black/10">
                                    <img
                                        src={logo}
                                        alt={title}
                                        className="w-24 h-24 sm:w-32 sm:h-32 object-contain"
                                    />
                                </div>
                            </motion.div>

                            {/* Naam + badge (logo ke baad drop-in) */}
                            <motion.h2
                                variants={fadeDownVariants(0.25)}
                                className={`mt-4 text-lg sm:text-xl font-bold text-center ${titleClass}`}
                            >
                                {title}
                            </motion.h2>
                            {badge && (
                                <motion.span
                                    variants={fadeDownVariants(0.4)}
                                    className="mt-2 text-[10px] sm:text-xs font-black uppercase tracking-widest text-white bg-primary rounded-full px-3 py-1 shadow-md"
                                >
                                    {badge}
                                </motion.span>
                            )}

                            {/* Logo se nikalti hui animated line (neeche ki taraf draw) */}
                            <motion.div
                                variants={growYVariants(T_LINE)}
                                style={{ transformOrigin: 'top' }}
                                className="w-px h-6 sm:h-8 bg-primary opacity-60"
                            />

                            {/* Social icons — spine draw hoti hai, phir icons ek ek kar ke */}
                            <div className="flex flex-col items-center">
                                {rows.map((row, rowIndex) => {
                                    const timing = schedule.rows[rowIndex];
                                    return (
                                        <div key={rowIndex} className="flex flex-col items-center">
                                            {timing.connectorDelay !== null && (
                                                <motion.div
                                                    variants={growYVariants(timing.connectorDelay)}
                                                    style={{ transformOrigin: 'top' }}
                                                    className="w-px h-4 bg-primary opacity-50"
                                                />
                                            )}
                                            <motion.div
                                                variants={growXVariants(timing.spineDelay)}
                                                className="relative flex gap-2.5 sm:gap-3"
                                            >
                                                <span className="absolute top-0 left-[18px] right-[18px] sm:left-[22px] sm:right-[22px] h-px bg-primary opacity-45" />
                                                {row.map((link, linkIndex) => {
                                                    const href = link.href || '#';
                                                    const isExternal = href.startsWith('http');
                                                    const hoverClass =
                                                        PLATFORM_HOVER[link.platform] ||
                                                        'hover:bg-[color-mix(in_srgb,var(--primary)_18%,transparent)] hover:text-primary';

                                                    return (
                                                        <motion.div
                                                            key={`${link.platform}-${linkIndex}`}
                                                            variants={iconVariants(
                                                                timing.iconBase + linkIndex * ICON_STEP
                                                            )}
                                                            className="flex flex-col items-center"
                                                        >
                                                            {/* Spine se icon tak vertical stub */}
                                                            <span className="w-px h-5 sm:h-6 bg-primary opacity-50" />
                                                            <a
                                                                href={href}
                                                                {...(isExternal
                                                                    ? { target: '_blank', rel: 'noopener noreferrer' }
                                                                    : {})}
                                                                title={link.label}
                                                                aria-label={`${title} — ${link.label}`}
                                                                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center border shadow-md transition-all duration-200 hover:scale-110 hover:shadow-lg ${hoverClass} ${isDark ? 'bg-white/5 border-white/10 text-white/70' : 'bg-white border-gray-100 text-gray-600'}`}
                                                            >
                                                                <SocialIcon
                                                                    platform={link.platform}
                                                                    className="w-4 h-4 sm:w-5 sm:h-5"
                                                                />
                                                            </a>
                                                        </motion.div>
                                                    );
                                                })}
                                            </motion.div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Agla group (academy) ki taraf line + arrow */}
                            {groupIndex < uniqueGroups.length - 1 && (
                                <div className="flex flex-col items-center py-6 sm:py-8">
                                    <motion.span
                                        variants={growYVariants(schedule.end)}
                                        style={{ transformOrigin: 'top' }}
                                        className="w-px h-8 sm:h-12 bg-primary opacity-60"
                                    />
                                    <motion.span
                                        variants={popVariants(schedule.end + 0.35)}
                                        className="my-1.5 w-9 h-9 rounded-full flex items-center justify-center border border-primary bg-primary text-white shadow-lg"
                                    >
                                        <ArrowDown className="w-4 h-4" />
                                    </motion.span>
                                    <motion.span
                                        variants={growYVariants(schedule.end + 0.55)}
                                        style={{ transformOrigin: 'top' }}
                                        className="w-px h-8 sm:h-12 bg-primary opacity-60"
                                    />
                                </div>
                            )}
                        </motion.div>
                    );
                })}
            </div>
        </motion.div>
    );
};

export default SocialMedia;
