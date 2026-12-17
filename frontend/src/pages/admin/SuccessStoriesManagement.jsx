import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Trophy, Plus, Calendar, Trash2, Edit2, Heart, Image as ImageIcon,
    Save, X, Eye, EyeOff, LayoutGrid, AlertCircle, RefreshCw, CheckCircle2, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import Loader, { ButtonLoader } from '../../components/ui/Loader';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/shared/PageHeader';
import RichTextEditor from '../../components/ui/RichTextEditor';
import RichTextContent from '../../components/ui/RichTextContent';
import { successStoryAPI } from '../../services/api';
import SuccessStories from '../shared/SuccessStories';

const EMPTY_FORM = {
    title: '',
    shortDescription: '',
    fullDescription: '',
    isPublished: true,
};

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

const SuccessStoriesManagement = () => {
    const [view, setView] = useState('manage');
    const [stories, setStories] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [modal, setModal] = useState({ open: false, mode: 'create', data: null });

    const [formData, setFormData] = useState(EMPTY_FORM);
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [originalImage, setOriginalImage] = useState('');
    const [imageRemoved, setImageRemoved] = useState(false);

    const fetchStories = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await successStoryAPI.getAdmin();
            setStories(res.data.data || []);
        } catch (error) {
            console.error('Error fetching success stories:', error);
            toast.error('Failed to load success stories');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStories();
    }, [fetchStories]);

    const resetForm = () => {
        setFormData(EMPTY_FORM);
        setImageFile(null);
        setImagePreview(null);
        setOriginalImage('');
        setImageRemoved(false);
    };

    const handleOpenModal = (mode, data = null) => {
        setModal({ open: true, mode, data });
        if (mode === 'edit' && data) {
            setFormData({
                title: data.title || '',
                shortDescription: data.shortDescription || '',
                fullDescription: data.fullDescription || '',
                isPublished: data.isPublished !== false,
            });
            setImageFile(null);
            setImagePreview(data.image || null);
            setOriginalImage(data.image || '');
            setImageRemoved(false);
        } else {
            resetForm();
        }
    };

    const handleCloseModal = () => {
        setModal({ open: false, mode: 'create', data: null });
        resetForm();
    };

    const handleImageChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith('image/')) {
                toast.error('Please select a valid image file');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                toast.error('Image must be smaller than 5 MB');
                return;
            }
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
            setImageRemoved(false);
        }
        e.target.value = '';
    };

    const handleRemoveImage = () => {
        if (imageFile && imagePreview) URL.revokeObjectURL(imagePreview);
        setImageFile(null);
        setImagePreview(null);
        setImageRemoved(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.title.trim()) return toast.error('Title is required');
        if (!formData.shortDescription.trim()) return toast.error('Short description is required');
        if (!formData.fullDescription.trim()) return toast.error('Full description is required');
        if (!imageFile && modal.mode === 'create') return toast.error('Featured image is required');
        if (!imageFile && modal.mode === 'edit' && imageRemoved && !originalImage) {
            return toast.error('Featured image is required');
        }

        setIsSaving(true);
        try {
            const submitData = new FormData();
            submitData.append('title', formData.title.trim());
            submitData.append('shortDescription', formData.shortDescription.trim());
            submitData.append('fullDescription', formData.fullDescription);
            submitData.append('isPublished', String(formData.isPublished));

            if (imageFile) {
                submitData.append('image', imageFile);
            } else if (modal.mode === 'edit') {
                submitData.append('existingImage', imageRemoved ? '' : (originalImage || ''));
            }

            if (modal.mode === 'edit') {
                await successStoryAPI.update(modal.data._id, submitData);
                toast.success('Success story updated');
            } else {
                await successStoryAPI.create(submitData);
                toast.success('Success story created');
            }

            handleCloseModal();
            fetchStories();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to save success story');
        } finally {
            setIsSaving(false);
        }
    };

    const handleTogglePublish = async (story) => {
        try {
            const res = await successStoryAPI.setPublished(story._id, !story.isPublished);
            const updated = res.data.data;
            setStories((prev) => prev.map((s) => (s._id === story._id ? { ...s, isPublished: updated.isPublished } : s)));
            toast.success(updated.isPublished ? 'Story published' : 'Story unpublished');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update publish status');
        }
    };

    const handleDelete = async (story) => {
        if (!window.confirm(`Delete "${story.title}"? This cannot be undone.`)) return;
        try {
            await successStoryAPI.delete(story._id);
            setStories((prev) => prev.filter((s) => s._id !== story._id));
            toast.success('Success story deleted');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete success story');
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Success Stories"
                subtitle="Create and manage success stories shown across all portals"
                icon={Trophy}
                actions={
                    <>
                        <button
                            onClick={() => setView(view === 'manage' ? 'preview' : 'manage')}
                            className="px-5 py-2.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 rounded-xl font-bold hover:bg-gray-50 dark:hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                        >
                            {view === 'manage' ? <Eye className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
                            {view === 'manage' ? 'Portal Preview' : 'Back to Manage'}
                        </button>
                        <button
                            onClick={() => handleOpenModal('create')}
                            className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/10 flex items-center justify-center gap-2"
                        >
                            <Plus className="w-5 h-5" />
                            Create Story
                        </button>
                    </>
                }
            />

            {view === 'preview' ? (
                <SuccessStories />
            ) : (
                <>
                    {isLoading ? (
                        <Loader message="Loading success stories..." />
                    ) : stories.length === 0 ? (
                        <div className="py-20 text-center bg-white dark:bg-gray-900 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-800">
                            <Trophy className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                            <p className="text-gray-500 font-medium mb-1">No success stories found</p>
                            <p className="text-sm text-gray-400">Create your first story to get started</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                            <AnimatePresence mode="popLayout">
                                {stories.map((story) => {
                                    return (
                                        <motion.div
                                            key={story._id}
                                            layout
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            className={`bg-white dark:bg-gray-900 rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-all flex flex-col ${story.isPublished ? '' : 'opacity-70'}`}
                                        >
                                            {/* Thumbnail */}
                                            <div className="relative h-40 bg-gray-100 dark:bg-gray-800 overflow-hidden">
                                                {story.image ? (
                                                    <img
                                                        src={story.image}
                                                        alt={story.title}
                                                        className="w-full h-full object-cover"
                                                        loading="lazy"
                                                        onError={(e) => { e.target.style.display = 'none'; }}
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center">
                                                        <ImageIcon className="w-10 h-10 text-gray-300" />
                                                    </div>
                                                )}
                                                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                                                    <Badge variant={story.isPublished ? 'success' : 'warning'} size="sm">
                                                        {story.isPublished ? 'Published' : 'Draft'}
                                                    </Badge>
                                                </div>
                                            </div>

                                            <div className="p-5 flex flex-col flex-1">
                                                <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <Calendar className="w-3.5 h-3.5" />
                                                        {formatDate(story.postDate || story.createdAt)}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 text-red-400">
                                                        <Heart className="w-3.5 h-3.5 fill-current" />
                                                        {story.likesCount || 0} {story.likesCount === 1 ? 'like' : 'likes'}
                                                    </span>
                                                </div>

                                                <h3 className="font-black text-gray-900 dark:text-white leading-snug line-clamp-2 mb-2">
                                                    {story.title}
                                                </h3>
                                                <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 flex-1">
                                                    {story.shortDescription}
                                                </p>

                                                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-50 dark:border-gray-800">
                                                    <button
                                                        onClick={() => handleOpenModal('edit', story)}
                                                        className="flex-1 py-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleTogglePublish(story)}
                                                        title={story.isPublished ? 'Unpublish' : 'Publish'}
                                                        className={`py-2 px-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${story.isPublished
                                                            ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20'
                                                            : 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20'
                                                            }`}
                                                    >
                                                        {story.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                        {story.isPublished ? 'Unpublish' : 'Publish'}
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(story)}
                                                        className="py-2 px-3 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg text-sm font-bold transition-all flex items-center justify-center"
                                                        title="Delete"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </AnimatePresence>
                        </div>
                    )}
                </>
            )}

            {/* Create / Edit modal */}
            <Modal
                isOpen={modal.open}
                onClose={handleCloseModal}
                title={modal.mode === 'create' ? 'Create Success Story' : 'Edit Success Story'}
                size="xl"
            >
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5 ml-1">
                            Title *
                        </label>
                        <input
                            type="text"
                            required
                            maxLength={200}
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            className="w-full p-3 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-bold dark:text-white"
                            placeholder="e.g. From Classroom to Full-Stack Developer"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5 ml-1">
                            Short Description * <span className="text-gray-300 font-normal">(shown on the card, 2–3 lines)</span>
                        </label>
                        <textarea
                            required
                            rows={3}
                            maxLength={500}
                            value={formData.shortDescription}
                            onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                            className="w-full p-3 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none text-sm dark:text-white resize-none"
                            placeholder="A quick 2–3 line summary of this success story..."
                        />
                        <p className="text-[10px] text-gray-400 mt-1 text-right">{formData.shortDescription.length}/500</p>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5 ml-1">
                            Full Description *
                        </label>
                        <RichTextEditor
                            value={formData.fullDescription}
                            onChange={(html) => setFormData({ ...formData, fullDescription: html })}
                            placeholder="Write the complete success story — headings, lists, links..."
                            minHeight="220px"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5 ml-1">
                            Featured Image *
                        </label>
                        <div className="flex flex-wrap items-center gap-4">
                            {imagePreview && (
                                <div className="relative">
                                    <img
                                        src={imagePreview}
                                        alt="Preview"
                                        className="w-32 h-20 rounded-xl object-cover border border-gray-200 dark:border-white/10"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleRemoveImage}
                                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                                        title="Remove image"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                </div>
                            )}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleImageChange}
                                className="w-full sm:w-auto text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-primary/5 file:text-primary hover:file:bg-primary/10 transition-colors"
                            />
                        </div>
                        <p className="text-[10px] text-gray-400 mt-1.5 flex items-center gap-1.5">
                            <ImageIcon className="w-3 h-3" />
                            Uploaded to Google Drive (Adeeb LMS / success-stories folder). JPG, PNG or WebP up to 5 MB.
                        </p>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-100 dark:border-white/10">
                        <div className="space-y-0.5">
                            <p className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
                                {formData.isPublished ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <AlertCircle className="w-4 h-4 text-amber-500" />}
                                Published
                            </p>
                            <p className="text-[11px] text-gray-500">
                                {formData.isPublished ? 'Visible on all portals immediately' : 'Hidden from all portals (draft)'}
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={formData.isPublished}
                                onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-500"></div>
                        </label>
                    </div>

                    {modal.mode === 'edit' && (
                        <div className="p-4 bg-blue-50/50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30">
                            <p className="text-xs font-bold text-blue-700 dark:text-blue-300 mb-2 flex items-center gap-2">
                                <FileText className="w-3.5 h-3.5" /> Current description preview
                            </p>
                            <div className="text-sm text-blue-900/70 dark:text-blue-200/70 line-clamp-3">
                                <RichTextContent html={formData.fullDescription} />
                            </div>
                        </div>
                    )}

                    <div className="flex gap-4 pt-2">
                        <button
                            type="button"
                            onClick={handleCloseModal}
                            className="flex-1 py-3 text-gray-500 font-bold hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-all flex items-center justify-center gap-2"
                        >
                            <X className="w-5 h-5" />
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex-1 py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl transition-all shadow-lg shadow-primary/10 flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <ButtonLoader isLoading={isSaving} icon={<Save className="w-5 h-5" />}>
                                {modal.mode === 'create' ? 'Create Story' : 'Save Changes'}
                            </ButtonLoader>
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default SuccessStoriesManagement;
