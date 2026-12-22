import { useState } from 'react';
import { Users, UserPlus, Plus, Minus, Check, Pencil, Trash2 } from 'lucide-react';
import PageHeader from '../../components/shared/PageHeader';
import Reveal from '../../components/shared/Reveal';
import Modal from '../../components/ui/Modal';

const CATEGORIES = ['Website', 'UI/UX', 'Mobile App', 'WebApp', 'Software', 'Graphic', 'Video', 'Extension', 'Python', 'AI&ML', 'SEO', 'Testing'];

const selectedOf = (counts) => CATEGORIES.filter(category => (counts[category] || 0) > 0);

const ProjectInterns = () => {
    const [open, setOpen] = useState(false);
    const [entries, setEntries] = useState([]);
    const [form, setForm] = useState({ title: '', description: '', counts: {} });
    const [editingId, setEditingId] = useState(null);

    const toggleCategory = (category) => {
        setForm(prev => ({
            ...prev,
            counts: { ...prev.counts, [category]: (prev.counts[category] || 0) > 0 ? 0 : 1 }
        }));
    };

    const setCategoryCount = (category, value) => {
        const count = Math.max(0, Math.min(99, parseInt(value, 10) || 0));
        setForm(prev => ({ ...prev, counts: { ...prev.counts, [category]: count } }));
    };

    const openNew = () => {
        setForm({ title: '', description: '', counts: {} });
        setEditingId(null);
        setOpen(true);
    };

    const openEdit = (entry) => {
        setForm({ title: entry.title, description: entry.description || '', counts: { ...entry.counts } });
        setEditingId(entry.id);
        setOpen(true);
    };

    const removeEntry = (id) => {
        if (!window.confirm('Delete this project?')) return;
        setEntries(prev => prev.filter(entry => entry.id !== id));
    };

    const save = () => {
        const categories = selectedOf(form.counts);
        if (!form.title.trim() || !categories.length) return;
        if (editingId) {
            setEntries(prev => prev.map(entry => entry.id === editingId
                ? { ...entry, title: form.title, description: form.description, counts: { ...form.counts }, categories }
                : entry));
        } else {
            setEntries(prev => [{ id: Date.now(), title: form.title, description: form.description, counts: { ...form.counts }, categories }, ...prev]);
        }
        setOpen(false);
        setEditingId(null);
    };

    const allSelected = CATEGORIES.every(category => (form.counts[category] || 0) > 0);

    const addEntryLink = (entryId, category, type) => {
        const label = type === 'github' ? 'GitHub' : 'Live';
        const url = prompt(`${label} URL for ${category}:`);
        if (!url || !url.trim()) return;
        setEntries(prev => prev.map(entry => entry.id === entryId
            ? { ...entry, links: { ...(entry.links || {}), [category]: { ...((entry.links || {})[category] || {}), [type]: url.trim() } } }
            : entry));
    };

    return (
        <div className="p-4 md:p-6 space-y-6">
            <PageHeader
                title="Project List"
                subtitle="Intern projects, tasks and progress tracking."
                icon={Users}
                actions={
                    <button onClick={openNew} className="px-3 sm:px-4 py-2.5 sm:py-3 bg-primary text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap">
                        <Plus className="w-4 h-4" /> Add Project
                    </button>
                }
            />

            <Reveal delay={0.05}>
                {entries.length ? (
                    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-left text-gray-500 dark:bg-slate-800">
                                    <tr className="text-[10px] font-black uppercase tracking-wider">
                                        <th className="px-4 py-3">#</th>
                                        <th className="px-4 py-3">Title</th>
                                        <th className="px-4 py-3">Description</th>
                                        <th className="px-4 py-3">Categories</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
                                    {entries.map((entry, index) => (
                                        <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/60">
                                            <td className="px-4 py-3 text-xs font-bold text-gray-400">{index + 1}</td>
                                            <td className="whitespace-nowrap px-4 py-3 font-black text-gray-900 dark:text-white">{entry.title}</td>
                                            <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">
                                                <p className="line-clamp-2 max-w-xs break-words sm:max-w-md">{entry.description}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex flex-wrap gap-2">
                                                    {entry.categories.map(category => {
                                                        const githubLink = entry.links?.[category]?.github;
                                                        const liveLink = entry.links?.[category]?.live;
                                                        return (
                                                            <div key={category} className="rounded-xl border border-gray-100 bg-gray-50 p-2 dark:border-slate-700 dark:bg-slate-800/60">
                                                                <p className="text-[9px] font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                                                                    {category}{(entry.counts?.[category] || 0) > 1 ? ` ×${entry.counts[category]}` : ''}
                                                                </p>
                                                                <div className="mt-1.5 flex gap-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => githubLink ? window.open(githubLink, '_blank', 'noopener,noreferrer') : addEntryLink(entry.id, category, 'github')}
                                                                        title={githubLink || 'Add GitHub URL'}
                                                                        className="rounded-md bg-slate-900 px-2 py-1 text-[9px] font-black text-white transition-colors hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600"
                                                                    >
                                                                        Github
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => liveLink ? window.open(liveLink, '_blank', 'noopener,noreferrer') : addEntryLink(entry.id, category, 'live')}
                                                                        title={liveLink || 'Add Live URL'}
                                                                        className="rounded-md bg-emerald-600 px-2 py-1 text-[9px] font-black text-white transition-colors hover:bg-emerald-500"
                                                                    >
                                                                        Live
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-1">
                                                    <button onClick={() => openEdit(entry)} title="Edit" className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-primary dark:hover:bg-slate-800">
                                                        <Pencil className="h-4 w-4" />
                                                    </button>
                                                    <button onClick={() => removeEntry(entry.id)} title="Delete" className="rounded-lg p-2 text-rose-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/30">
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                            <UserPlus className="h-7 w-7 text-primary" />
                        </div>
                        <h2 className="mt-4 text-base font-black text-gray-900 dark:text-white">No tasks yet</h2>
                        <p className="mt-1 text-sm font-medium text-gray-400">Click "Add Project" to create the first one.</p>
                    </div>
                )}
            </Reveal>

            <Modal isOpen={open} onClose={() => { setOpen(false); setEditingId(null); }} title={editingId ? 'Edit Project' : 'Add Project'} size="lg" centerOnMobile>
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
                        <div className="mb-2 flex items-center justify-between">
                            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400">Categories</label>
                            <button
                                type="button"
                                onClick={() => setForm(prev => ({ ...prev, counts: allSelected ? {} : Object.fromEntries(CATEGORIES.map(category => [category, 1])) }))}
                                className="rounded-lg bg-primary/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-primary transition-colors hover:bg-primary/20"
                            >
                                {allSelected ? 'Clear All' : 'Select All'}
                            </button>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {CATEGORIES.map(category => {
                                const count = form.counts[category] || 0;
                                const checked = count > 0;
                                return (
                                    <div key={category} className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors ${checked ? 'border-primary bg-primary/10' : 'border-gray-200 bg-white hover:border-primary/40 dark:border-slate-700 dark:bg-slate-900'}`}>
                                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                                            <input type="checkbox" checked={checked} onChange={() => toggleCategory(category)} className="sr-only" />
                                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${checked ? 'border-primary bg-primary' : 'border-gray-300 dark:border-slate-600'}`}>
                                                {checked && <Check className="h-3 w-3 text-white" strokeWidth={4} />}
                                            </span>
                                            <span className={`truncate text-xs font-black ${checked ? 'text-primary' : 'text-gray-600 dark:text-slate-300'}`}>{category}</span>
                                        </label>
                                        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-gray-200 bg-white dark:border-slate-600 dark:bg-slate-800">
                                            <button type="button" onClick={() => setCategoryCount(category, count - 1)} className="p-1.5 text-gray-500 transition-colors hover:text-primary dark:text-slate-400" title="Decrease">
                                                <Minus className="h-3 w-3" />
                                            </button>
                                            <input
                                                type="number"
                                                min={0}
                                                max={99}
                                                value={count}
                                                onChange={event => setCategoryCount(category, event.target.value)}
                                                className="w-7 bg-transparent text-center text-xs font-black text-gray-900 outline-none [appearance:textfield] dark:text-white [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                            />
                                            <button type="button" onClick={() => setCategoryCount(category, count + 1)} className="p-1.5 text-gray-500 transition-colors hover:text-primary dark:text-slate-400" title="Increase">
                                                <Plus className="h-3 w-3" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-slate-700">
                        <button onClick={() => { setOpen(false); setEditingId(null); }} className="rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-black text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
                        <button
                            onClick={save}
                            disabled={!form.title.trim() || !selectedOf(form.counts).length}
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
