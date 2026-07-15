import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderKanban, Calendar, MoreVertical, Trash2, Pencil } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PRIORITIES, PROJECT_STATUSES, type Project, type Profile } from '../lib/types';
import { isOverdue, formatDate, cn } from '../lib/utils';
import Modal from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import Avatar from '../components/ui/Avatar';
import { CardSkeleton } from '../components/ui/Skeleton';
import toast from 'react-hot-toast';

export default function ProjectsPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectMembers, setProjectMembers] = useState<Record<string, Profile[]>>({});
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', description: '', deadline: '', priority: 'medium' as string, status: 'active' as string });

  useEffect(() => {
    loadProjects();
  }, []);

  async function loadProjects() {
    setLoading(true);
    const { data } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
    const projectList = (data as Project[]) || [];
    setProjects(projectList);

    if (projectList.length > 0) {
      const { data: pmData } = await supabase
        .from('project_members')
        .select('project_id, profiles!inner(*)')
        .in('project_id', projectList.map((p) => p.id));
      const map: Record<string, Profile[]> = {};
      (pmData as { project_id: string; profiles: Profile }[] | null)?.forEach((pm) => {
        if (!map[pm.project_id]) map[pm.project_id] = [];
        map[pm.project_id].push(pm.profiles);
      });
      setProjectMembers(map);
    }
    setLoading(false);
  }

  function openCreate() {
    setEditing(null);
    setForm({ name: '', description: '', deadline: '', priority: 'medium', status: 'active' });
    setShowModal(true);
  }

  function openEdit(project: Project) {
    setEditing(project);
    setForm({
      name: project.name,
      description: project.description,
      deadline: project.deadline || '',
      priority: project.priority,
      status: project.status,
    });
    setShowModal(true);
    setMenuOpen(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (editing) {
      const { error } = await supabase
        .from('projects')
        .update({
          name: form.name,
          description: form.description,
          deadline: form.deadline || null,
          priority: form.priority,
          status: form.status,
        })
        .eq('id', editing.id);
      if (error) { toast.error(error.message); return; }
      toast.success('Project updated');
    } else {
      const { error } = await supabase
        .from('projects')
        .insert({
          name: form.name,
          description: form.description,
          deadline: form.deadline || null,
          priority: form.priority,
          status: form.status,
          created_by: profile.id,
        })
        .select()
        .single();
      if (error) { toast.error(error.message); return; }
      toast.success('Project created');
    }
    setShowModal(false);
    loadProjects();
  }

  async function handleDelete(project: Project) {
    if (!confirm(`Delete "${project.name}"? This will remove all tasks in this project.`)) return;
    const { error } = await supabase.from('projects').delete().eq('id', project.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Project deleted');
    setMenuOpen(null);
    loadProjects();
  }

  const canManage = (p: Project) => profile?.id === p.created_by || profile?.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Manage your project portfolio</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> New Project
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => {
            const statusInfo = PROJECT_STATUSES.find((s) => s.value === project.status);
            const priorityInfo = PRIORITIES.find((p) => p.value === project.priority);
            const pmList = projectMembers[project.id] || [];
            return (
              <div key={project.id} className="card p-5 group hover:shadow-glass transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center h-11 w-11 rounded-xl bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                      <FolderKanban className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold leading-tight">{project.name}</h3>
                      <Badge color={statusInfo?.color} className="mt-1">{statusInfo?.label}</Badge>
                    </div>
                  </div>
                  {canManage(project) && (
                    <div className="relative">
                      <button onClick={() => setMenuOpen(menuOpen === project.id ? null : project.id)} className="btn-ghost p-1.5">
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {menuOpen === project.id && (
                        <div className="absolute right-0 top-full mt-1 z-10 w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg py-1 animate-scale-in">
                          <button onClick={() => openEdit(project)} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700">
                            <Pencil className="h-4 w-4" /> Edit
                          </button>
                          <button onClick={() => handleDelete(project)} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                            <Trash2 className="h-4 w-4" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-4 min-h-[40px]">
                  {project.description || 'No description'}
                </p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      <span className={cn(isOverdue(project.deadline) && 'text-rose-500 font-medium')}>
                        {formatDate(project.deadline)}
                      </span>
                    </span>
                    <Badge color={priorityInfo?.color}>{priorityInfo?.label}</Badge>
                  </div>
                  <div className="flex -space-x-2">
                    {pmList.slice(0, 3).map((m) => (
                      <Avatar key={m.id} name={m.name} url={m.avatar_url} size="xs" />
                    ))}
                    {pmList.length === 0 && <span className="text-xs text-slate-400">No members</span>}
                  </div>
                </div>
                <button
                  onClick={() => navigate(`/app/board?project=${project.id}`)}
                  className="btn-secondary w-full mt-4 text-sm"
                >
                  View Board
                </button>
              </div>
            );
          })}
          {projects.length === 0 && (
            <div className="col-span-full card p-12 text-center">
              <FolderKanban className="h-12 w-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No projects yet. Create one to get started.</p>
            </div>
          )}
        </div>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Project' : 'New Project'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" placeholder="Project name" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input min-h-[80px]" placeholder="Brief description" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1.5">Deadline</label>
              <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input">
                {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
              {PROJECT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">{editing ? 'Save' : 'Create'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
