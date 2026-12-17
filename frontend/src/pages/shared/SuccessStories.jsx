import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Trophy, Heart, Share2, Calendar, Link2, Check,
    AlertCircle, RefreshCw, ChevronRight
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

const StoryImage = ({ src, alt, className = '', rounded = '' }) => {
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
            className={`object-cover ${className} ${rounded}`}
        />
    );
};

const SuccessStories = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [stories, setStories] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [detail, setDetail] = useState(null);
    const [shareStory, setShareStory] = useState(null);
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
        return Array.isArray(group?.links) ? group.links : [];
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

    // Deep link (?story=<id>) so copied share links open the full story
    useEffect(() => {
        if (deepLinkHandled.current || !stories.length) return;
        deepLinkHandled.current = true;
        const id = searchParams.get('story');
        if (!id) return;
        const found = stories.find((s) => s._id === id);
        if (found) setDetail(found);
    }, [stories, searchParams]);

    const closeDetail = () => {
        setDetail(null);
        if (searchParams.get('story')) {
            setSearchParams({}, { replace: true });
        }
    };

    const applyLike = useCallback((id, liked, likesCount) => {
        setStories((prev) => prev.map((s) => (s._id === id ? { ...s, likedByMe: liked, likesCount } : s)));
        setDetail((prev) => (prev && prev._id === id ? { ...prev, likedByMe: liked, likesCount } : prev));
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
                    <span className="hidden sm:inline">{link.label}</span>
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
                                layout
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ delay: Math.min(index * 0.05, 0.3) }}
                                className="bg-white dark:bg-gray-900 rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col group"
                            >
                                {/* Featured image */}
                                <div className="relative aspect-video overflow-hidden bg-gray-100 dark:bg-gray-800">
                                    <StoryImage
                                        src={story.image}
                                        alt={story.title}
                                        className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                                    />
                                </div>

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

                                    {/* Short description */}
                                    <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2 flex-1">
                                        {story.shortDescription}
                                    </p>

                                    {/* Actions */}
                                    <div className="flex items-center justify-between gap-2 mt-4 pt-4 border-t border-gray-50 dark:border-gray-800">
                                        <button
                                            onClick={() => handleToggleLike(story)}
                                            aria-label={story.likedByMe ? 'Unlike this story' : 'Like this story'}
                                            className={`inline-flex items-center gap-1.5 text-sm font-bold transition-all ${story.likedByMe
                                                ? 'text-red-500'
                                                : 'text-gray-400 hover:text-red-500'
                                                }`}
                                        >
                                            <Heart className={`w-4 h-4 ${story.likedByMe ? 'fill-current' : ''}`} />
                                            {story.likesCount || 0}
                                        </button>

                                        <button
                                            onClick={() => setShareStory(story)}
                                            aria-label="Share this story"
                                            className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-400 hover:text-primary transition-all"
                                        >
                                            <Share2 className="w-4 h-4" />
                                        </button>

                                        <button
                                            onClick={() => setDetail(story)}
                                            className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider text-primary hover:text-primary-dark transition-all"
                                        >
                                            Read More
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </motion.article>
                        ))}
                    </AnimatePresence>
                </div>
            )}

            {/* Detail modal */}
            <Modal
                isOpen={!!detail}
                onClose={closeDetail}
                title={detail?.title || ''}
                size="xl"
            >
                {detail && (
                    <div className="space-y-5">
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800">
                            <StoryImage src={detail.image} alt={detail.title} className="w-full h-full" />
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-400">
                                <Calendar className="w-3.5 h-3.5" />
                                {formatDate(detail.postDate || detail.createdAt)}
                            </span>
                        </div>

                        <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white leading-tight">
                            {detail.title}
                        </h2>

                        <div className="rich-text-content text-gray-600 dark:text-gray-300">
                            <RichTextContent html={detail.fullDescription} />
                        </div>

                        {/* Like + Share */}
                        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
                            <button
                                onClick={() => handleToggleLike(detail)}
                                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-all ${detail.likedByMe
                                    ? 'border-red-200 bg-red-50 text-red-600 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400'
                                    : 'border-gray-200 text-gray-500 hover:border-red-200 hover:text-red-500 dark:border-gray-700 dark:text-gray-400'
                                    }`}
                            >
                                <Heart className={`w-4 h-4 ${detail.likedByMe ? 'fill-current' : ''}`} />
                                {detail.likedByMe ? 'Liked' : 'Like'}
                                <span className="px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-black/30 text-xs">
                                    {detail.likesCount || 0}
                                </span>
                            </button>

                            <button
                                onClick={() => setShareStory(detail)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border border-gray-200 text-gray-500 hover:border-primary hover:text-primary transition-all dark:border-gray-700 dark:text-gray-400"
                            >
                                <Share2 className="w-4 h-4" />
                                Share
                            </button>

                            <button
                                onClick={() => handleCopyLink(detail)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border border-gray-200 text-gray-500 hover:border-primary hover:text-primary transition-all dark:border-gray-700 dark:text-gray-400"
                            >
                                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Link2 className="w-4 h-4" />}
                                {copied ? 'Copied' : 'Copy Link'}
                            </button>
                        </div>

                        {/* Official social media links */}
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
