import { useState } from 'react';
import { Users, UserPlus, Plus, Check } from 'lucide-react';
import PageHeader from '../../components/shared/PageHeader';
import Reveal from '../../components/shared/Reveal';
import Modal from '../../components/ui/Modal';

const CATEGORIES = ['Website', 'UI/UX', 'Mobile App', 'WebApp', 'Software', 'Graphic', 'Video', 'Extension', 'Python', 'AI&ML', 'SEO', 'Testing'];

const ProjectInterns = () => {
    const [open, setOpen] = useState(false);
    const [entries, setEntries] = useState([]);
    const [form, setForm] = useState({ title: '', description: '', categories: [] });

    const toggleCategory = (category) => {
        setForm(prev => ({
            ...prev,
            categories: prev.categories.includes(category)
                ? prev.categories.filter(item => item !== category)
                : [...prev.categories, category]
        }));
    };

    const openNew = () => {
        setForm({ title: '', description: '', categories: [] });
        setOpen(true);
    };

    const save = () => {
        if (!form.title.trim() || !form.categories.length) return;
        setEntries(prev => [{ ...form, id: Date.now() }, ...prev]);
        setOpen(false);
    };

    return (
        <div className="p-4 md:p-6 space-y-6">
            <PageHeader
                title="Interns"
                subtitle="Intern projects, tasks and progress tracking."
                icon={Users}
                actions={
                    <button onClick={openNew} className="px-3 sm:px-4 py-2.5 sm:py-3 bg-primary text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap">
                        <Plus className="w-4 h-4" /> Add Task
                    </button>
                }
            />

            <Reveal delay={0.05}>
                {entries.length ? (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {entries.map(entry => (
                            <div key={entry.id} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                                <h3 className="font-black text-gray-900 dark:text-white">{entry.title}</h3>
                                {entry.description && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{entry.description}</p>}
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    {entry.categories.map(category => (
                                        <span key={category} className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-black text-primary">{category}</span>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                            <UserPlus className="h-7 w-7 text-primary" />
                        </div>
                        <h2 className="mt-4 text-base font-black text-gray-900 dark:text-white">No tasks yet</h2>
                        <p className="mt-1 text-sm font-medium text-gray-400">Click "Add Task" to create the first one.</p>
                    </div>
                )}
            </Reveal>

            <Modal isOpen={open} onClose={() => setOpen(false)} title="Add Task" size="lg" centerOnMobile>
                <div className="space-y-5">
                    <div>
                        <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">Title</label>
                        <input
                            value={form.title}
                            onChange={event => setForm(prev => ({ ...prev, title: event.target.value }))}
                            placeholder="Task title..."
                            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-gray-400">Description</label>
                        <textarea
                            value={form.description}
                            onChange={event => setForm(prev => ({ ...prev, description: event.target.value }))}
                            placeholder="Task description..."
                            rows={3}
                            className="w-full resize-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-gray-400">Categories</label>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {CATEGORIES.map(category => {
                                const checked = form.categories.includes(category);
                                return (
                                    <label
                                        key={category}
                                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-black transition-colors ${checked ? 'border-primary bg-primary/10 text-primary' : 'border-gray-200 bg-white text-gray-600 hover:border-primary/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}
                                    >
                                        <input type="checkbox" checked={checked} onChange={() => toggleCategory(category)} className="sr-only" />
                                        <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${checked ? 'border-primary bg-primary' : 'border-gray-300 dark:border-slate-600'}`}>
                                            {checked && <Check className="h-3 w-3 text-white" strokeWidth={4} />}
                                        </span>
                                        {category}
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-slate-700">
                        <button onClick={() => setOpen(false)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-black text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
                        <button
                            onClick={save}
                            disabled={!form.title.trim() || !form.categories.length}
                            className="rounded-xl bg-primary px-5 py-2.5 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Save
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ProjectInterns;
