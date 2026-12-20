import { useState, useEffect } from 'react';
import { BriefcaseBusiness, ChevronDown, ChevronUp, Users, CheckCircle2, Pencil, X, Trash2, UserRoundPlus, FolderKanban } from 'lucide-react';
import { teacherFinanceAPI } from '../../services/api';
import { taskAPI } from '../../services/api';
import Loader from '../../components/ui/Loader';
import PageHeader from '../../components/shared/PageHeader';
import { showToast } from '../../utils/customToast';

const money = value => `Rs ${Number(value || 0).toLocaleString()}`;
const isDeveloperPaid = developer => Number(developer.totalPayable || 0) > 0 && Number(developer.paidAmount || 0) >= Number(developer.totalPayable || 0);
const parseAmount = value => Number(String(value || '').replace(/,/g, ''));
const parsePercentage = value => Number(String(value || '').replace('%', ''));
const formatAmountInput = value => {
    const digits = String(value || '').replace(/[^\d]/g, '');
    return digits ? Number(digits).toLocaleString() : '';
};
const fieldClass = 'w-full px-3 py-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-600 text-gray-900 dark:text-white outline-none focus:border-primary';
const emptyDeveloper = () => ({ name: '', designation: '', percentage: '', totalPayable: '', paidAmount: '' });
const emptyCompany = () => ({ name: 'Adeeb Tech Hub', designation: 'Salman Adeeb', percentage: '', totalPayable: '', paidAmount: '' });
const emptyPurchase = () => ({ name: '', designation: '', percentage: '', totalPayable: '' });
const purchaseTotalOf = purchases => (purchases || []).reduce((sum, purchase) => sum + parseAmount(purchase.totalPayable), 0);
const freshToday = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const Metric = ({ label, value, tone = 'text-gray-900 dark:text-white' }) => (
    <div className="rounded-xl bg-gray-50 dark:bg-slate-800 p-3">
        <p className="text-[9px] font-black uppercase tracking-wider text-gray-400">{label}</p>
        <p className={`mt-1 text-sm font-black ${tone}`}>{money(value)}</p>
    </div>
);

const TeacherProjects = () => {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedProjects, setExpandedProjects] = useState([]);
    const [editingProject, setEditingProject] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [jobWorkers, setJobWorkers] = useState([]);
    const [loadingWorkers, setLoadingWorkers] = useState(false);

    const loadProjects = async () => {
        try {
            setError(null);
            const res = await teacherFinanceAPI.getAssignedProjects();
            setProjects(res.data.data || []);
        } catch (err) {
            console.error('Failed to load projects:', err);
            setError(err.response?.data?.message || 'Failed to load projects');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadProjects(); }, []);
    useEffect(() => {
        (async () => {
            setLoadingWorkers(true);
            try {
                const res = await taskAPI.getAssignedWorkers();
                setJobWorkers(res.data.data || []);
            } catch (e) {
                console.error('Failed to load job workers:', e);
            } finally {
                setLoadingWorkers(false);
            }
        })();
    }, []);

    const toggleExpand = projectId => {
        setExpandedProjects(prev => prev.includes(projectId) ? prev.filter(id => id !== projectId) : [...prev, projectId]);
    };

    const openEdit = project => {
        setEditingProject(project);
        const developers = (project.developers || []).length ? project.developers.map(d => ({
            name: d.name || '',
            designation: d.designation || '',
            percentage: `${d.percentage || 0}%`,
            totalPayable: formatAmountInput(d.totalPayable),
            paidAmount: formatAmountInput(d.paidAmount)
        })) : [emptyDeveloper()];
        const teamTotal = developers.reduce((sum, d) => sum + parseAmount(d.totalPayable), 0);
        const purchaseTotal = purchaseTotalOf(project.purchases || (Number(project.purchaseCost || 0) > 0 ? [{ totalPayable: project.purchaseCost }] : []));
        const remaining = Math.max(0, parseAmount(project.clientTotal) - purchaseTotal - teamTotal);
        setEditForm({
            name: project.name || '',
            clientName: project.clientName || '',
            clientPhone: project.clientPhone || '',
            clientTotal: formatAmountInput(project.clientTotal),
            purchases: (project.purchases || []).length ? project.purchases.map(p => ({
                name: p.name || '',
                designation: p.designation || '',
                percentage: `${p.percentage || 0}%`,
                totalPayable: formatAmountInput(p.totalPayable)
            })) : (Number(project.purchaseCost || 0) > 0 ? [{ name: '', designation: '', percentage: '', totalPayable: formatAmountInput(project.purchaseCost) }] : [emptyPurchase()]),
            clientReceived: formatAmountInput(project.clientReceived),
            developers,
            companies: (project.companies || []).length ? project.companies.map(c => ({
                name: c.name || '',
                designation: c.designation || '',
                percentage: `${c.percentage || 0}%`,
                totalPayable: formatAmountInput(c.totalPayable),
                paidAmount: formatAmountInput(c.paidAmount)
            })) : [{ ...emptyCompany(), totalPayable: remaining ? formatAmountInput(remaining) : '' }],
            status: project.status || 'processing',
            startDate: new Date(project.startDate).toISOString().slice(0, 10),
            completionDate: project.completionDate ? new Date(project.completionDate).toISOString().slice(0, 10) : '',
            description: project.description || ''
        });
    };

    const updateEditField = (key, value) => setEditForm(prev => ({ ...prev, [key]: value }));

    const updateDeveloper = (index, key, value) => setEditForm(prev => ({
        ...prev,
        developers: prev.developers.map((d, i) => i === index ? { ...d, [key]: value } : d)
    }));

    const updatePurchase = (index, key, value) => setEditForm(prev => ({
        ...prev,
        purchases: (prev.purchases || []).map((p, i) => i === index ? { ...p, [key]: value } : p)
    }));

    const shareBase = prev => Math.max(0, parseAmount(prev.clientTotal) - purchaseTotalOf(prev.purchases));

    const updateDeveloperShare = (index, key, value) => setEditForm(prev => {
        const base = shareBase(prev);
        const developers = prev.developers.map((d, i) => {
            if (i !== index) return d;
            if (key === 'percentage') {
                const pct = value.replace(/[^\d.]/g, '');
                const totalPayable = base && pct !== '' ? formatAmountInput(Math.round(base * Number(pct) / 100)) : '';
                return { ...d, percentage: pct === '' ? '' : `${pct}%`, totalPayable };
            }
            const totalPayable = formatAmountInput(value);
            const amount = parseAmount(totalPayable);
            const percentage = base ? `${Number((amount / base * 100).toFixed(2))}%` : '';
            return { ...d, totalPayable, percentage };
        });
        return { ...prev, developers };
    });

    const updateCompany = (index, key, value) => setEditForm(prev => ({
        ...prev,
        companies: prev.companies.map((c, i) => i === index ? { ...c, [key]: value } : c)
    }));

    const updateCompanyShare = (index, key, value) => setEditForm(prev => {
        const base = shareBase(prev);
        const companies = prev.companies.map((c, i) => {
            if (i !== index) return c;
            if (key === 'percentage') {
                const pct = value.replace(/[^\d.]/g, '');
                const totalPayable = base && pct !== '' ? formatAmountInput(Math.round(base * Number(pct) / 100)) : '';
                return { ...c, percentage: pct === '' ? '' : `${pct}%`, totalPayable };
            }
            const totalPayable = formatAmountInput(value);
            const amount = parseAmount(totalPayable);
            const percentage = base ? `${Number((amount / base * 100).toFixed(2))}%` : '';
            return { ...c, totalPayable, percentage };
        });
        return { ...prev, companies };
    });

    const recalcSharesByPercentage = prev => {
        const base = shareBase(prev);
        const developers = prev.developers.map(d => d.percentage === '' ? d : {
            ...d,
            totalPayable: base ? formatAmountInput(Math.round(base * parsePercentage(d.percentage) / 100)) : ''
        });
        const companies = prev.companies.map(c => c.percentage === '' ? c : {
            ...c,
            totalPayable: base ? formatAmountInput(Math.round(base * parsePercentage(c.percentage) / 100)) : ''
        });
        return { ...prev, developers, companies };
    };

    const updateProjectTotal = value => setEditForm(prev => {
        const clientTotal = formatAmountInput(value);
        const amount = parseAmount(clientTotal);
        const purchases = (prev.purchases || []).map(p => p.percentage === '' ? p : {
            ...p,
            totalPayable: amount ? formatAmountInput(Math.round(amount * parsePercentage(p.percentage) / 100)) : ''
        });
        return recalcSharesByPercentage({ ...prev, clientTotal, purchases });
    });

    const updatePurchaseShare = (index, key, value) => setEditForm(prev => {
        const clientTotal = parseAmount(prev.clientTotal);
        const purchases = (prev.purchases || []).map((p, i) => {
            if (i !== index) return p;
            if (key === 'percentage') {
                const pct = value.replace(/[^\d.]/g, '');
                const totalPayable = clientTotal && pct !== '' ? formatAmountInput(Math.round(clientTotal * Number(pct) / 100)) : '';
                return { ...p, percentage: pct === '' ? '' : `${pct}%`, totalPayable };
            }
            const totalPayable = formatAmountInput(value);
            const amount = parseAmount(totalPayable);
            const percentage = clientTotal ? `${Number((amount / clientTotal * 100).toFixed(2))}%` : '';
            return { ...p, totalPayable, percentage };
        });
        return recalcSharesByPercentage({ ...prev, purchases });
    });

    const projectRemainingValue = parseAmount(editForm.clientTotal) - purchaseTotalOf(editForm.purchases) - (editForm.developers || []).reduce((sum, d) => sum + parseAmount(d.totalPayable), 0) - (editForm.companies || []).reduce((sum, c) => sum + parseAmount(c.totalPayable), 0);

    const saveEdit = async () => {
        setSaving(true);
        try {
            await teacherFinanceAPI.updateProject(editingProject._id, {
                name: editForm.name,
                clientName: editForm.clientName,
                clientPhone: editForm.clientPhone,
                clientTotal: parseAmount(editForm.clientTotal),
                purchases: (editForm.purchases || []).filter(p => p.name.trim() || parseAmount(p.totalPayable)).map(p => ({
                    name: p.name.trim(),
                    designation: p.designation.trim(),
                    percentage: parsePercentage(p.percentage),
                    totalPayable: parseAmount(p.totalPayable)
                })),
                purchaseCost: purchaseTotalOf(editForm.purchases),
                clientReceived: parseAmount(editForm.clientReceived),
                developers: editForm.developers.filter(d => d.name.trim()).map(d => ({
                    name: d.name.trim(),
                    designation: d.designation.trim(),
                    percentage: parsePercentage(d.percentage),
                    totalPayable: parseAmount(d.totalPayable),
                    paidAmount: parseAmount(d.paidAmount)
                })),
                companies: editForm.companies.filter(c => c.name.trim()).map(c => ({
                    name: c.name.trim(),
                    designation: c.designation.trim(),
                    percentage: parsePercentage(c.percentage),
                    totalPayable: parseAmount(c.totalPayable),
                    paidAmount: parseAmount(c.paidAmount)
                })),
                status: editForm.status,
                startDate: editForm.startDate,
                completionDate: editForm.completionDate || null,
                description: editForm.description
            });
            showToast.success('Project updated successfully');
            setEditingProject(null);
            await loadProjects();
        } catch (error) {
            showToast.error(error.response?.data?.message || 'Failed to update project');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Loader message="Loading your projects..." />;

    const activeProjects = projects.filter(p => p.status !== 'completed');
    const completedProjects = projects.filter(p => p.status === 'completed');

    return (
        <div className="p-4 md:p-6 space-y-6">
            <PageHeader
                title="My Projects"
                subtitle="Projects assigned to you. You can edit all project details."
                icon={FolderKanban}
            />

            {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
                    <p className="text-red-600 font-bold text-sm">{error}</p>
                    <button onClick={loadProjects} className="mt-2 text-xs font-black text-primary">Retry</button>
                </div>
            )}

            {activeProjects.length > 0 && <section className="space-y-3">
                <h2 className="text-lg font-black text-gray-900 dark:text-white">Active Projects</h2>
                <div className="grid lg:grid-cols-2 gap-4">
                    {activeProjects.map(project => {
                        const metrics = project.metrics || {};
                        const clientProgress = project.clientTotal ? Math.min(100, Math.round(project.clientReceived / project.clientTotal * 100)) : 0;
                        const developerProgress = metrics.developerTotal ? Math.min(100, Math.round(metrics.developerPaid / metrics.developerTotal * 100)) : 100;
                        const expanded = expandedProjects.includes(project._id);
                        return (
                            <article key={project._id} className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-700 rounded-2xl p-5 shadow-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap gap-2 mb-2">
                                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase ${project.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>{project.status === 'completed' ? 'Completed' : 'Processing'}</span>
                                        </div>
                                        <h3 className="text-lg font-black text-gray-900 dark:text-white">{project.name}</h3>
                                        <p className="text-xs text-gray-400 mt-1">Client: <span className="font-bold text-gray-600 dark:text-slate-300">{project.clientName}</span></p>
                                    </div>
                                    <button onClick={() => openEdit(project)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-primary" title="Edit Project">
                                        <Pencil className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                                    <Metric label="Total Cost" value={project.clientTotal} />
                                    <Metric label="Team Cost" value={metrics.developerTotal} />
                                    <Metric label="Company Profit" value={metrics.companyTotal} tone="text-emerald-600" />
                                    <Metric label="Current Cash" value={metrics.currentCash} tone={metrics.currentCash >= 0 ? 'text-blue-600' : 'text-rose-600'} />
                                </div>
                                <div className="mt-4 space-y-3">
                                    <div>
                                        <div className="flex justify-between text-[10px] font-bold mb-1">
                                            <span className="text-gray-500">Client received {money(project.clientReceived)}</span>
                                            <span className="text-red-600">Client pending {money(metrics.clientDue)}</span>
                                        </div>
                                        <div className="h-2 rounded-full bg-gray-100 dark:bg-slate-800 overflow-hidden">
                                            <div className="h-full bg-emerald-500 rounded-full transition-all duration-700 ease-out" style={{ width: `${clientProgress}%` }} />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-[10px] font-bold mb-1">
                                            <span className="text-gray-500">Team paid {money(metrics.developerPaid)}</span>
                                            <span className="text-red-600">Team pending {money(metrics.developerDue)}</span>
                                        </div>
                                        <div className="h-2 rounded-full bg-gray-100 dark:bg-slate-800 overflow-hidden">
                                            <div className="h-full bg-violet-500 rounded-full transition-all duration-700 ease-out" style={{ width: `${developerProgress}%` }} />
                                        </div>
                                    </div>
                                </div>
                                <button onClick={() => toggleExpand(project._id)} className="mt-4 w-full flex items-center justify-between text-xs font-black text-gray-500 hover:text-primary">
                                    <span className="flex items-center gap-2"><Users className="w-4 h-4" /> {project.developers?.length || 0} Team Member(s) • {project.companies?.length || 0} Company(s)</span>
                                    {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                </button>
                                {expanded && <div className="mt-3 space-y-3">
                                    {(project.developers || []).length > 0 && <div className="space-y-2">
                                        <p className="text-[10px] font-black uppercase text-gray-400">Team Members</p>
                                        {project.developers.map(developer => (
                                            <div key={developer._id || developer.name} className="flex items-center justify-between rounded-xl bg-gray-50 dark:bg-slate-800 p-3">
                                                <div>
                                                    <p className="text-sm font-bold dark:text-white">{developer.name}</p>
                                                    {developer.designation && <p className="text-[10px] font-bold text-primary">{developer.designation}</p>}
                                                    <p className="text-[10px] text-gray-400">Payable {money(developer.totalPayable)}{developer.percentage ? ` • ${developer.percentage}%` : ''}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className={`text-xs font-black ${Number(developer.paidAmount || 0) > 0 ? 'text-emerald-600' : 'text-amber-600'}`}>{Number(developer.paidAmount || 0) > 0 ? `Paid ${money(developer.paidAmount)}` : 'Unpaid'}{isDeveloperPaid(developer) && <CheckCircle2 className="ml-1 inline-block h-3.5 w-3.5 shrink-0 align-[-2px] text-emerald-600" />}</p>
                                                    <p className="text-[10px] text-amber-600">Due {money(Math.max(0, developer.totalPayable - developer.paidAmount))}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>}
                                    {(project.companies || []).length > 0 && <div className="space-y-2">
                                        <p className="text-[10px] font-black uppercase text-gray-400">Companies</p>
                                        {project.companies.map(company => (
                                            <div key={company._id || company.name} className="rounded-xl bg-orange-50 dark:!bg-slate-800 border border-orange-100 dark:!border-emerald-500/40 p-3 shadow-sm">
                                                <p className="text-sm font-extrabold text-gray-900 dark:!text-emerald-200">{company.name}</p>
                                                {company.designation && <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-orange-600 dark:!text-amber-300">{company.designation}</p>}
                                                <p className="mt-1 text-[11px] font-bold text-gray-700 dark:!text-slate-100"><span className="text-emerald-700 dark:!text-emerald-300">Profit</span> {money(company.totalPayable)}{company.percentage ? <span className="text-gray-500 dark:!text-slate-300"> {`• ${company.percentage}%`}</span> : ''}</p>
                                            </div>
                                        ))}
                                    </div>}
                                </div>}
                            </article>
                        );
                    })}
                </div>
            </section>}

            {completedProjects.length > 0 && <section className="space-y-3">
                <h2 className="text-lg font-black text-gray-900 dark:text-white">Completed Projects</h2>
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {completedProjects.map(project => (
                        <article key={project._id} className="bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/40 rounded-2xl p-5 shadow-sm">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <span className="inline-flex px-2.5 py-1 rounded-full text-[9px] font-black uppercase bg-emerald-100 text-emerald-700">Completed</span>
                                    <h3 className="mt-2 font-black text-gray-900 dark:text-white">{project.name}</h3>
                                </div>
                                <button onClick={() => openEdit(project)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-primary" title="Edit Project">
                                    <Pencil className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="grid grid-cols-3 gap-2 mt-4">
                                <Metric label="Total Cost" value={project.clientTotal} />
                                <Metric label="Team Cost" value={project.metrics?.developerTotal} />
                                <Metric label="Company Profit" value={project.metrics?.companyTotal} tone="text-emerald-600" />
                            </div>
                        </article>
                    ))}
                </div>
            </section>}

            {!projects.length && (
                <div className="rounded-2xl border border-dashed border-gray-200 dark:border-slate-700 p-10 text-center">
                    <BriefcaseBusiness className="w-8 h-8 mx-auto text-gray-300 mb-2" />
                    <p className="text-sm font-bold text-gray-400">No projects assigned to you yet.</p>
                </div>
            )}

            {/* Edit Modal - Full like Admin */}
            {editingProject && (
                <div className="fixed inset-0 z-[110] bg-black/60 flex items-center justify-center p-4">
                    <form onSubmit={e => { e.preventDefault(); saveEdit(); }} className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 shadow-2xl">
                        <div className="flex justify-between">
                            <div>
                                <h2 className="text-lg font-black dark:text-white">Edit Project</h2>
                                <p className="text-xs text-gray-400">Track project value, team cost and your expected profit.</p>
                            </div>
                            <button type="button" onClick={() => setEditingProject(null)}><X className="w-5 h-5 dark:text-white" /></button>
                        </div>

                        {/* Project Info */}
                        <div className="grid md:grid-cols-2 gap-3">
                            <input placeholder="Project name" value={editForm.name} onChange={e => updateEditField('name', e.target.value)} className={fieldClass} />
                            <input placeholder="Client name" value={editForm.clientName} onChange={e => updateEditField('clientName', e.target.value)} className={fieldClass} />
                            <input inputMode="tel" placeholder="Client phone number" value={editForm.clientPhone} onChange={e => updateEditField('clientPhone', e.target.value)} className={fieldClass} />
                            <input inputMode="numeric" placeholder="Client total amount" value={editForm.clientTotal} onChange={e => updateProjectTotal(e.target.value)} className={fieldClass} />
                            <div>
                                <label className="text-[10px] font-black uppercase text-gray-400 mb-1 block">Start Date</label>
                                <input type="date" value={editForm.startDate} onChange={e => updateEditField('startDate', e.target.value)} className={fieldClass} />
                            </div>
                        </div>

                        {/* Purchase Cost */}
                        <div className="rounded-2xl border border-orange-200 dark:border-orange-800 p-4">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <h3 className="font-black dark:text-white">Purchase Cost</h3>
                                    <p className="text-[10px] text-gray-400">Jo cheezein purchase ki hain; percentage ya Rs amount enter karein.</p>
                                </div>
                                <button type="button" onClick={() => setEditForm(prev => ({ ...prev, purchases: [...(prev.purchases || []), emptyPurchase()] }))} className="px-3 py-2 rounded-xl bg-orange-500/10 text-orange-600 text-xs font-black flex items-center gap-2">
                                    <UserRoundPlus className="w-4 h-4" /> Add Purchase
                                </button>
                            </div>
                            <div className="space-y-2">
                                {(editForm.purchases || []).map((purchase, index) => (
                                    <div key={index} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_.7fr_1fr_auto] gap-2">
                                        <input placeholder="Name" value={purchase.name} onChange={e => updatePurchase(index, 'name', e.target.value)} className={fieldClass} />
                                        <input placeholder="Designation" value={purchase.designation} onChange={e => updatePurchase(index, 'designation', e.target.value)} className={fieldClass} />
                                        <input inputMode="decimal" placeholder="Percentage %" value={purchase.percentage} onChange={e => updatePurchaseShare(index, 'percentage', e.target.value)} className={fieldClass} />
                                        <input inputMode="numeric" placeholder="Total payable (Rs)" value={purchase.totalPayable} onChange={e => updatePurchaseShare(index, 'totalPayable', e.target.value)} className={fieldClass} />
                                        <button type="button" disabled={(editForm.purchases || []).length <= 1} onClick={() => setEditForm(prev => ({ ...prev, purchases: (prev.purchases || []).filter((_, pi) => pi !== index) }))} className="p-3 text-rose-500 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Team Members */}
                        <div className="rounded-2xl border border-gray-100 dark:border-slate-700 p-4">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <h3 className="font-black dark:text-white">Team Members</h3>
                                    <p className="text-[10px] text-gray-400">Enter percentage or Rs amount; the other value calculates automatically.</p>
                                </div>
                                <button type="button" onClick={() => setEditForm(prev => ({ ...prev, developers: [...prev.developers, emptyDeveloper()] }))} className="px-3 py-2 rounded-xl bg-primary/10 text-primary text-xs font-black flex items-center gap-2">
                                    <UserRoundPlus className="w-4 h-4" /> Add Team Member
                                </button>
                            </div>
                            {loadingWorkers ? (
                                <p className="text-xs text-gray-400 mb-2">Loading assigned job workers...</p>
                            ) : jobWorkers.length > 0 && (
                                <div className="mb-3">
                                    <p className="text-[10px] font-black uppercase text-gray-400 mb-2">Assigned Job Workers (click to add)</p>
                                    <div className="flex flex-wrap gap-2">
                                        {jobWorkers.map(worker => (
                                            <button
                                                key={worker._id}
                                                type="button"
                                                onClick={() => {
                                                    setEditForm(prev => {
                                                        const exists = (prev.developers || []).some(d => d.name === worker.name);
                                                        if (exists) return prev;
                                                        return {
                                                            ...prev,
                                                            developers: [...(prev.developers || []), {
                                                                name: worker.name || '',
                                                                designation: (worker.jobs || []).join(', ') || 'Job Worker',
                                                                percentage: '',
                                                                totalPayable: '',
                                                                paidAmount: ''
                                                            }]
                                                        };
                                                    });
                                                }}
                                                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-600 hover:border-primary text-left"
                                            >
                                                {worker.photo ? (
                                                    <img src={worker.photo} alt={worker.name} className="w-8 h-8 rounded-full object-cover" />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black">{(worker.name || '?').charAt(0)}</div>
                                                )}
                                                <div>
                                                    <p className="text-xs font-bold dark:text-white">{worker.name}</p>
                                                    <p className="text-[10px] text-gray-400 truncate max-w-[140px]">{(worker.jobs || []).join(', ') || 'Job Worker'}</p>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div className="space-y-2">
                                {editForm.developers?.map((developer, index) => (
                                    <div key={index} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_.7fr_1fr_auto] gap-2">
                                        <input placeholder="Name" value={developer.name} onChange={e => updateDeveloper(index, 'name', e.target.value)} className={fieldClass} />
                                        <input placeholder="Designation" value={developer.designation} onChange={e => updateDeveloper(index, 'designation', e.target.value)} className={fieldClass} />
                                        <input inputMode="decimal" placeholder="Percentage %" value={developer.percentage} onChange={e => updateDeveloperShare(index, 'percentage', e.target.value)} className={fieldClass} />
                                        <input inputMode="numeric" placeholder="Total payable (Rs)" value={developer.totalPayable} onChange={e => updateDeveloperShare(index, 'totalPayable', e.target.value)} className={fieldClass} />
                                        <button type="button" disabled={editForm.developers.length === 1} onClick={() => setEditForm(prev => ({ ...prev, developers: prev.developers.filter((_, i) => i !== index) }))} className="p-3 text-rose-500 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Companies */}
                        <div className="rounded-2xl border border-gray-100 dark:border-slate-700 p-4">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <h3 className="font-black dark:text-white">Companies</h3>
                                    <p className="text-[10px] text-gray-400">Add companies with the same percentage or Rs calculation.</p>
                                </div>
                                <button type="button" onClick={() => setEditForm(prev => {
                                    const clientTotal = parseAmount(prev.clientTotal);
                                    const purchaseTotal = purchaseTotalOf(prev.purchases);
                                    const teamTotal = (prev.developers || []).reduce((sum, d) => sum + parseAmount(d.totalPayable), 0);
                                    const compTotal = (prev.companies || []).reduce((sum, c) => sum + parseAmount(c.totalPayable), 0);
                                    const remaining = Math.max(0, clientTotal - purchaseTotal - teamTotal - compTotal);
                                    return { ...prev, companies: [...prev.companies, { ...emptyCompany(), totalPayable: remaining ? formatAmountInput(remaining) : '' }] };
                                })} className="px-3 py-2 rounded-xl bg-primary/10 text-primary text-xs font-black flex items-center gap-2">
                                    <UserRoundPlus className="w-4 h-4" /> Add Company
                                </button>
                            </div>
                            <div className="space-y-2">
                                {editForm.companies?.map((company, index) => (
                                    <div key={index} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_.7fr_1fr_auto] gap-2">
                                        <input placeholder="Company name" value={company.name} onChange={e => updateCompany(index, 'name', e.target.value)} className={fieldClass} />
                                        <input placeholder="Designation / Service" value={company.designation} onChange={e => updateCompany(index, 'designation', e.target.value)} className={fieldClass} />
                                        <input inputMode="decimal" placeholder="Percentage %" value={company.percentage} onChange={e => updateCompanyShare(index, 'percentage', e.target.value)} className={fieldClass} />
                                        <input inputMode="numeric" placeholder="Total payable (Rs)" value={company.totalPayable} onChange={e => updateCompanyShare(index, 'totalPayable', e.target.value)} className={fieldClass} />
                                        <button type="button" disabled={editForm.companies.length === 1} onClick={() => setEditForm(prev => ({ ...prev, companies: prev.companies.filter((_, i) => i !== index) }))} className="p-3 text-rose-500 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Remaining Amount */}
                        <div className={`rounded-2xl border p-4 flex items-center justify-between ${projectRemainingValue < 0 ? 'bg-rose-50 border-rose-200 dark:bg-rose-950/20' : 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20'}`}>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-gray-500">Remaining Amount</p>
                                <p className="text-xs text-gray-400 mt-1">Client Total - Purchase Cost - Team Payable - Company Payable</p>
                            </div>
                            <p className={`text-xl font-black ${projectRemainingValue < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{money(projectRemainingValue)}</p>
                        </div>

                        {/* Description */}
                        <textarea rows="3" placeholder="Project notes / scope" value={editForm.description} onChange={e => updateEditField('description', e.target.value)} className={fieldClass} />

                        {/* Actions */}
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setEditingProject(null)} className="flex-1 px-4 py-3 rounded-xl bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 font-bold text-sm">Cancel</button>
                            <button type="submit" disabled={saving} className="flex-1 px-4 py-3 rounded-xl bg-primary text-white font-bold text-sm disabled:opacity-50">{saving ? 'Saving...' : 'Save Changes'}</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default TeacherProjects;
