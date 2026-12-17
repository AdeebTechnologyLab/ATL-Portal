import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Trophy, Heart, Share2, Calendar, Link2, Check,
    AlertCircle, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import { successStoryAPI } from '../../services/api';
import { getSocialLinkGroups, refreshSocialLinkGroups } from '../../services/socialLinks';
import { PLATFORM_HOVER } from '../../constants/socialLinks';
import SocialIcon from '../../components/shared/SocialIcon';
import PageHeader from '../../components/shared/PageHeader';
import Loader from '../../components/ui/Loader';
import Modal from '../../components/ui/Modal';
import RichTextContent from '../../components/ui/RichTextContent';

const formatDate = (value) => {
    if (!value) return '';
    try {
        return new Date(value).toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric'
        });
    } catch {
        return '';
    }
};

const buildShareUrl = (storyId) => {
    const { origin, pathname } = window.location;
    return `${origin}${pathname}?story=${encodeURIComponent(storyId)}`;
};

const getShareOptions = (url, title) => [
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
    { id: 'x', label: 'X (Twitter)', href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}` },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}` },
    { id: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}` },
    { id: 'email', label: 'Email', href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}` },
];

const StoryImage = ({ src, alt, className = '', rounded = '', fit = 'object-cover' }) => {
    const [failed, setFailed] = useState(false);

    if (!src || failed) {
        return (
            <div className={`flex items-center justify-center bg-gradient-to-br from-orange-400 via-amber-400 to-rose-400 ${className} ${rounded}`}>
                <Trophy className="w-10 h-10 text-white/80" />
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className={`${fit} ${className} ${rounded}`}
        />
    );
};

// Website, Email and GitHub are intentionally hidden on success story cards
const HIDDEN_SOCIAL_PLATFORMS = new Set(['website', 'email', 'github']);

const SuccessStories = () => {
    const [searchParams] = useSearchParams();
    const [stories, setStories] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [shareStory, setShareStory] = useState(null);
    const [expandedId, setExpandedId] = useState(null);
    const [zoomStory, setZoomStory] = useState(null);
    const [copied, setCopied] = useState(false);
    const [socialGroups, setSocialGroups] = useState(() => getSocialLinkGroups());
    const deepLinkHandled = useRef(false);

    // Latest official Adeeb Technology Lab social links (DB override + fallback constants)
    useEffect(() => {
        let mounted = true;
        refreshSocialLinkGroups().then((groups) => {
            if (mounted && Array.isArray(groups)) setSocialGroups(groups);
        });
        return () => { mounted = false; };
    }, []);

    const companyLinks = useMemo(() => {
        const group = socialGroups.find((g) => g.id === 'adeeb-tech-lab') || socialGroups[0];
        return Array.isArray(group?.links)
            ? group.links.filter((link) => !HIDDEN_SOCIAL_PLATFORMS.has(link.platform))
            : [];
    }, [socialGroups]);

    const fetchStories = useCallback(async () => {
        setIsLoading(true);
        setError('');
        try {
            const res = await successStoryAPI.getPublished();
            setStories(res.data.data || []);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load success stories. Please try again.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStories();
    }, [fetchStories]);

    // Deep link (?story=<id>) so copied share links scroll to the story
    useEffect(() => {
        if (deepLinkHandled.current || !stories.length) return;
        deepLinkHandled.current = true;
        const id = searchParams.get('story');
        if (!id) return;
        const found = stories.find((s) => s._id === id);
        if (found) {
            requestAnimationFrame(() => {
                document.getElementById(`story-${found._id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        }
    }, [stories, searchParams]);

    const applyLike = useCallback((id, liked, likesCount) => {
        setStories((prev) => prev.map((s) => (s._id === id ? { ...s, likedByMe: liked, likesCount } : s)));
    }, []);

    const handleToggleLike = async (story) => {
        const wasLiked = !!story.likedByMe;
        // Optimistic update
        applyLike(story._id, !wasLiked, Math.max(0, story.likesCount + (wasLiked ? -1 : 1)));
        try {
            const res = await successStoryAPI.toggleLike(story._id);
            const { liked, likesCount } = res.data.data || {};
            applyLike(story._id, liked, likesCount);
        } catch (err) {
            applyLike(story._id, wasLiked, story.likesCount);
            toast.error(err.response?.data?.message || 'Could not update like');
        }
    };

    const handleCopyLink = async (story) => {
        const url = buildShareUrl(story._id);
        try {
            await navigator.clipboard.writeText(url);
        } catch {
            const input = document.createElement('input');
            input.value = url;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
        }
        setCopied(true);
        toast.success('Link copied to clipboard');
        setTimeout(() => setCopied(false), 2000);
    };

    const renderSocialRow = (className = '') => (
        <div className={`flex flex-wrap items-center justify-center gap-2 ${className}`}>
            {companyLinks.map((link) => (
                <a
                    key={`${link.platform}-${link.href}`}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link.label}
                    aria-label={link.label}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-600 text-xs font-bold transition-all hover:shadow-md dark:border-white/10 dark:bg-white/5 dark:text-gray-300 ${PLATFORM_HOVER[link.platform] || ''}`}
                >
                    <SocialIcon platform={link.platform} className="w-4 h-4" />
                </a>
            ))}
        </div>
    );

    return (
        <div className="space-y-6">
            <PageHeader
                title="Success Stories"
                subtitle="Real achievements from our students, teachers, interns and job seekers"
                icon={Trophy}
            />

            {/* Content */}
            {isLoading ? (
                <Loader message="Loading success stories..." size="lg" />
            ) : error ? (
                <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-10 text-center">
                    <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
                    <p className="text-gray-600 dark:text-gray-300 font-medium mb-4">{error}</p>
                    <button
                        onClick={fetchStories}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition-all"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Retry
                    </button>
                </div>
            ) : stories.length === 0 ? (
                <div className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800 py-16 px-6 text-center">
                    <Trophy className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h3 className="text-lg font-bold text-gray-600 dark:text-gray-300 mb-1">
                        No success stories yet
                    </h3>
                    <p className="text-sm text-gray-400">
                        Stories will appear here as soon as they are published.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                    <AnimatePresence mode="popLayout">
                        {stories.map((story, index) => (
                            <motion.article
                                key={story._id}
                                id={`story-${story._id}`}
                                layout
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ delay: Math.min(index * 0.05, 0.3) }}
                                className="bg-white dark:bg-gray-900 rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col group"
                            >
                                {/* Featured image — click to view enlarged */}
                                <button
                                    type="button"
                                    onClick={() => setZoomStory(story)}
                                    aria-label={`View ${story.title} image larger`}
                                    className="relative block w-full aspect-video overflow-hidden bg-gray-100 dark:bg-gray-800 cursor-zoom-in"
                                >
                                    <StoryImage
                                        src={story.image}
                                        alt={story.title}
                                        className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                                    />
                                </button>

                                <div className="p-4 sm:p-5 flex flex-col flex-1">
                                    {/* Date */}
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        <Calendar className="w-3.5 h-3.5" />
                                        {formatDate(story.postDate || story.createdAt)}
                                    </div>

                                    {/* Title */}
                                    <h3 className="font-black text-gray-900 dark:text-white leading-snug line-clamp-2 mb-2">
                                        {story.title}
                                    </h3>

                                    {/* Full description — 3 lines clamped; click to open the full text below */}
                                    {(() => {
                                        const isExpanded = expandedId === story._id;
                                        const toggle = () => setExpandedId(isExpanded ? null : story._id);
                                        return (
                                            <div
                                                role="button"
                                                tabIndex={0}
                                                aria-expanded={isExpanded}
                                                title={isExpanded ? 'Click to collapse' : 'Click to read the full description'}
                                                onClick={toggle}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        toggle();
                                                    }
                                                }}
                                                className="flex-1 cursor-pointer select-none"
                                            >
                                                <RichTextContent
                                                    html={story.fullDescription}
                                                    className={`text-sm leading-relaxed ${isExpanded
                                                        ? ''
                                                        : '[display:-webkit-box] [-webkit-line-clamp:3] [-webkit-box-orient:vertical] overflow-hidden'
                                                        }`}
                                                />
                                            </div>
                                        );
                                    })()}

                                    {/* Like / Share / Copy Link — single row */}
                                    <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-50 dark:border-gray-800">
                                        <button
                                            onClick={() => handleToggleLike(story)}
                                            aria-label={story.likedByMe ? 'Unlike this story' : 'Like this story'}
                                            className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border text-xs font-bold transition-all ${story.likedByMe
                                                ? 'border-red-200 bg-red-50 text-red-600 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400'
                                                : 'border-gray-200 text-gray-500 hover:border-red-200 hover:text-red-500 dark:border-gray-700 dark:text-gray-400'
                                                }`}
                                        >
                                            <Heart className={`w-4 h-4 shrink-0 ${story.likedByMe ? 'fill-current' : ''}`} />
                                            <span className="truncate">{story.likesCount || 0}</span>
                                        </button>

                                        <button
                                            onClick={() => setShareStory(story)}
                                            aria-label="Share this story"
                                            className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-500 hover:border-primary hover:text-primary transition-all dark:border-gray-700 dark:text-gray-400"
                                        >
                                            <Share2 className="w-4 h-4 shrink-0" />
                                            <span className="truncate">Share</span>
                                        </button>

                                        <button
                                            onClick={() => handleCopyLink(story)}
                                            aria-label="Copy story link"
                                            className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border text-xs font-bold transition-all ${copied
                                                ? 'border-green-200 bg-green-50 text-green-600 dark:border-green-900/50 dark:bg-green-900/20 dark:text-green-400'
                                                : 'border-gray-200 text-gray-500 hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-400'
                                                }`}
                                        >
                                            {copied ? <Check className="w-4 h-4 shrink-0" /> : <Link2 className="w-4 h-4 shrink-0" />}
                                            <span className="truncate">{copied ? 'Copied' : 'Copy Link'}</span>
                                        </button>
                                    </div>

                                    {/* Official social links — always visible */}
                                    {companyLinks.length > 0 && (
                                        <div className="mt-3 space-y-2">
                                            <p className="text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                                Follow Adeeb Technology Lab
                                            </p>
                                            {renderSocialRow()}
                                        </div>
                                    )}
                                </div>
                            </motion.article>
                        ))}
                    </AnimatePresence>
                </div>
            )}

            {/* Image zoom lightbox — enlarged image only */}
            <Modal
                isOpen={!!zoomStory}
                onClose={() => setZoomStory(null)}
                title=""
                size="xl"
            >
                {zoomStory && (
                    <div className="flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-xl p-2">
                        <StoryImage
                            src={zoomStory.image}
                            alt={zoomStory.title}
                            fit="object-contain"
                            className="max-h-[75vh] w-auto max-w-full rounded-lg"
                        />
                    </div>
                )}
            </Modal>

            {/* Share modal */}
            <Modal
                isOpen={!!shareStory}
                onClose={() => setShareStory(null)}
                title="Share this success story"
                size="md"
            >
                {shareStory && (
                    <div className="space-y-5">
                        <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                            <div className="w-14 h-14 shrink-0 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
                                <StoryImage src={shareStory.image} alt={shareStory.title} className="w-full h-full" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-gray-900 dark:text-white line-clamp-1">{shareStory.title}</p>
                                <p className="text-xs text-gray-400 line-clamp-1">{formatDate(shareStory.postDate || shareStory.createdAt)}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {getShareOptions(buildShareUrl(shareStory._id), shareStory.title).map((option) => (
                                <a
                                    key={option.id}
                                    href={option.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl border border-gray-200 text-sm font-bold text-gray-600 hover:shadow-md transition-all dark:border-white/10 dark:text-gray-300 ${PLATFORM_HOVER[option.id] || ''}`}
                                >
                                    <SocialIcon platform={option.id} className="w-4 h-4" />
                                    {option.label}
                                </a>
                            ))}
                        </div>

                        <button
                            onClick={() => handleCopyLink(shareStory)}
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/10"
                        >
                            {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                            {copied ? 'Link Copied!' : 'Copy Link'}
                        </button>

                        {companyLinks.length > 0 && (
                            <div className="pt-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
                                <p className="text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                    Follow Adeeb Technology Lab
                                </p>
                                {renderSocialRow()}
                            </div>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default SuccessStories;
