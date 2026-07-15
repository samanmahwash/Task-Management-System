import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import { Plus, X, Loader2, Search, MessageSquare, Calendar as CalIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import {
  TASK_STATUSES,
  PRIORITIES,
  type Task,
  type Project,
  type Profile,
  type Comment,
  type TaskStatus,
} from '../lib/types';
import { isOverdue, formatRelative, cn } from '../lib/utils';
import Modal from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import Avatar from '../components/ui/Avatar';
import toast from 'react-hot-toast';

export default function BoardPage() {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  const projectFilter = searchParams.get('project') || 'all';
  const query = searchParams.get('q') || '';
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterMember, setFilterMember] = useState('all');
  const [localSearch, setLocalSearch] = useState(query);

  const [form, setForm] = useState({
    title: '',
    description: '',
    project_id: '',
    assigned_to: '',
    priority: 'medium',
    status: 'backlog' as TaskStatus,
    deadline: '',
    labels: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    const [tRes, pRes, mRes] = await Promise.all([
      supabase.from('tasks').select('*, projects(*)').order('created_at', { ascending: false }),
      supabase.from('projects').select('*').order('name'),
      supabase.from('profiles').select('*').order('name'),
    ]);
    setTasks((tRes.data as Task[]) || []);
    setProjects((pRes.data as Project[]) || []);
    setMembers((mRes.data as Profile[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setLocalSearch(query); }, [query]);

  const filtered = tasks.filter((t) => {
    if (projectFilter !== 'all' && t.project_id !== projectFilter) return false;
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (filterMember !== 'all' && t.assigned_to !== filterMember) return false;
    if (localSearch && !t.title.toLowerCase().includes(localSearch.toLowerCase()) && !t.description.toLowerCase().includes(localSearch.toLowerCase())) return false;
    return true;
  });

  async function onDragEnd(result: DropResult) {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStatus = destination.droppableId as TaskStatus;
    const task = tasks.find((t) => t.id === draggableId);
    if (!task || task.status === newStatus) return;

    // Optimistic update
    setTasks((prev) => prev.map((t) => (t.id === draggableId ? { ...t, status: newStatus } : t)));

    const { error } = await supabase
      .from('tasks')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', draggableId);
    if (error) {
      toast.error('Failed to update task');
      setTasks((prev) => prev.map((t) => (t.id === draggableId ? { ...t, status: task.status } : t)));
    } else {
      // Create notification if assigned to someone else
      if (task.assigned_to && task.assigned_to !== profile?.id && newStatus === 'completed') {
        await supabase.from('notifications').insert({
          user_id: task.assigned_to,
          type: 'completed',
          title: `Task completed: ${task.title}`,
          message: `${profile?.name} marked "${task.title}" as completed`,
          task_id: task.id,
          project_id: task.project_id,
        });
      }
    }
  }

  function openCreate(status: TaskStatus = 'backlog') {
    setEditingTask(null);
    setForm({
      title: '', description: '', project_id: projectFilter !== 'all' ? projectFilter : (projects[0]?.id || ''),
      assigned_to: '', priority: 'medium', status, deadline: '', labels: '',
    });
    setShowTaskModal(true);
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description,
      project_id: task.project_id,
      assigned_to: task.assigned_to || '',
      priority: task.priority,
      status: task.status,
      deadline: task.deadline || '',
      labels: task.labels.join(', '),
    });
    setShowTaskModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const labels = form.labels.split(',').map((l) => l.trim()).filter(Boolean);
    const payload = {
      title: form.title,
      description: form.description,
      project_id: form.project_id,
      assigned_to: form.assigned_to || null,
      priority: form.priority,
      status: form.status,
      deadline: form.deadline || null,
      labels,
    };
    if (editingTask) {
      const { error } = await supabase.from('tasks').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editingTask.id);
      if (error) { toast.error(error.message); return; }
      toast.success('Task updated');
      // Notify if newly assigned
      if (form.assigned_to && form.assigned_to !== editingTask.assigned_to && form.assigned_to !== profile.id) {
        await supabase.from('notifications').insert({
          user_id: form.assigned_to, type: 'assigned',
          title: `Assigned to you: ${form.title}`,
          message: `${profile.name} assigned "${form.title}" to you`,
          task_id: editingTask.id, project_id: form.project_id,
        });
      }
    } else {
      const { data, error } = await supabase.from('tasks').insert({ ...payload, created_by: profile.id }).select().single();
      if (error) { toast.error(error.message); return; }
      toast.success('Task created');
      if (form.assigned_to && form.assigned_to !== profile.id) {
        await supabase.from('notifications').insert({
          user_id: form.assigned_to, type: 'assigned',
          title: `Assigned to you: ${form.title}`,
          message: `${profile.name} assigned "${form.title}" to you`,
          task_id: data.id, project_id: form.project_id,
        });
      }
    }
    setShowTaskModal(false);
    load();
  }

  async function handleDelete() {
    if (!editingTask) return;
    if (!confirm('Delete this task?')) return;
    const { error } = await supabase.from('tasks').delete().eq('id', editingTask.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Task deleted');
    setShowTaskModal(false);
    load();
  }

  async function handleDuplicate() {
    if (!editingTask || !profile) return;
    const { error } = await supabase.from('tasks').insert({
      title: `${editingTask.title} (Copy)`,
      description: editingTask.description,
      project_id: editingTask.project_id,
      priority: editingTask.priority,
      status: 'backlog',
      deadline: editingTask.deadline,
      labels: editingTask.labels,
      created_by: profile.id,
    });
    if (error) { toast.error(error.message); return; }
    toast.success('Task duplicated');
    setShowTaskModal(false);
    load();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Kanban Board</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Drag tasks between columns to update status</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search..."
              className="input pl-9 py-2 text-sm w-40"
            />
          </div>
          <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} className="input py-2 text-sm w-auto">
            <option value="all">All Priorities</option>
            {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
          <select value={filterMember} onChange={(e) => setFilterMember(e.target.value)} className="input py-2 text-sm w-auto">
            <option value="all">All Members</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <button onClick={() => openCreate()} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Task
          </button>
        </div>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4 min-h-[calc(100vh-220px)]">
          {TASK_STATUSES.map((column) => {
            const colTasks = filtered.filter((t) => t.status === column.value);
            return (
              <div key={column.value} className="flex-shrink-0 w-72">
                <div className="card p-3 h-full flex flex-col">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <div className="flex items-center gap-2">
                      <span className={cn('h-2.5 w-2.5 rounded-full', statusDot(column.color))} />
                      <h3 className="font-semibold text-sm">{column.label}</h3>
                      <span className="text-xs text-slate-400">{colTasks.length}</span>
                    </div>
                    <button onClick={() => openCreate(column.value)} className="btn-ghost p-1">
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <Droppable droppableId={column.value}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn(
                          'flex-1 space-y-2 min-h-[100px] rounded-xl p-1 transition-colors',
                          snapshot.isDraggingOver && 'bg-brand-50 dark:bg-brand-500/5'
                        )}
                      >
                        {colTasks.map((task, index) => (
                          <Draggable key={task.id} draggableId={task.id} index={index}>
                            {(prov, snap) => (
                              <div
                                ref={prov.innerRef}
                                {...prov.draggableProps}
                                {...prov.dragHandleProps}
                                onClick={() => setDetailTask(task)}
                                className={cn(
                                  'bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 cursor-pointer hover:shadow-soft transition-shadow',
                                  snap.isDragging && 'shadow-glass ring-2 ring-brand-500/30'
                                )}
                              >
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <p className="text-sm font-medium leading-snug">{task.title}</p>
                                  <Badge color={PRIORITIES.find((p) => p.value === task.priority)?.color}>
                                    {PRIORITIES.find((p) => p.value === task.priority)?.label}
                                  </Badge>
                                </div>
                                {task.description && (
                                  <p className="text-xs text-slate-500 line-clamp-2 mb-2">{task.description}</p>
                                )}
                                {task.labels.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mb-2">
                                    {task.labels.map((label) => (
                                      <span key={label} className="badge bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                        {label}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-xs text-slate-400">
                                    {task.deadline && (
                                      <span className={cn('flex items-center gap-1', isOverdue(task.deadline) && 'text-rose-500')}>
                                        <CalIcon className="h-3 w-3" />{formatRelative(task.deadline)}
                                      </span>
                                    )}
                                  </div>
                                  {task.assigned_to && (
                                    <Avatar name={members.find((m) => m.id === task.assigned_to)?.name || '?'} url={members.find((m) => m.id === task.assigned_to)?.avatar_url} size="xs" />
                                  )}
                                </div>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                        {colTasks.length === 0 && (
                          <div className="text-center text-xs text-slate-400 py-6">Drop tasks here</div>
                        )}
                      </div>
                    )}
                  </Droppable>
                </div>
              </div>
            );
          })}
        </div>
      </DragDropContext>

      {/* Task create/edit modal */}
      <Modal open={showTaskModal} onClose={() => setShowTaskModal(false)} title={editingTask ? 'Edit Task' : 'New Task'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" placeholder="Task title" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input min-h-[80px]" placeholder="Add details..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1.5">Project</label>
              <select required value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} className="input">
                <option value="">Select project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Assign To</label>
              <select value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })} className="input">
                <option value="">Unassigned</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1.5">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input">
                {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })} className="input">
                {TASK_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Deadline</label>
              <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Labels (comma separated)</label>
            <input value={form.labels} onChange={(e) => setForm({ ...form, labels: e.target.value })} className="input" placeholder="frontend, urgent, bug" />
          </div>
          <div className="flex gap-3 pt-2">
            {editingTask && (
              <>
                <button type="button" onClick={handleDuplicate} className="btn-secondary">Duplicate</button>
                <button type="button" onClick={handleDelete} className="btn-danger">Delete</button>
              </>
            )}
            <button type="button" onClick={() => setShowTaskModal(false)} className="btn-secondary ml-auto">Cancel</button>
            <button type="submit" className="btn-primary">{editingTask ? 'Save' : 'Create'}</button>
          </div>
        </form>
      </Modal>

      {/* Task detail drawer */}
      {detailTask && (
        <TaskDetail
          task={detailTask}
          members={members}
          onClose={() => setDetailTask(null)}
          onEdit={() => { setDetailTask(null); openEdit(detailTask); }}
        />
      )}
    </div>
  );
}

function TaskDetail({ task, members, onClose, onEdit }: { task: Task; members: Profile[]; onClose: () => void; onEdit: () => void }) {
  const { profile } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(true);

  useEffect(() => {
    supabase
      .from('comments')
      .select('*, profiles(*)')
      .eq('task_id', task.id)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        setComments((data as Comment[]) || []);
        setLoadingComments(false);
      });
  }, [task.id]);

  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim() || !profile) return;
    const { data, error } = await supabase
      .from('comments')
      .insert({ task_id: task.id, user_id: profile.id, text: newComment })
      .select('*, profiles(*)')
      .single();
    if (error) { toast.error(error.message); return; }
    setComments([...comments, data as Comment]);
    setNewComment('');
  }

  async function deleteComment(id: string) {
    const { error } = await supabase.from('comments').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    setComments(comments.filter((c) => c.id !== id));
  }

  const assignee = members.find((m) => m.id === task.assigned_to);
  const priority = PRIORITIES.find((p) => p.value === task.priority);
  const status = TASK_STATUSES.find((s) => s.value === task.status);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 shadow-glass h-full flex flex-col animate-slide-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Badge color={status?.color}>{status?.label}</Badge>
            <Badge color={priority?.color}>{priority?.label}</Badge>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={onEdit} className="btn-ghost p-2 text-sm">Edit</button>
            <button onClick={onClose} className="btn-ghost p-2"><X className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <h2 className="text-xl font-bold">{task.title}</h2>
          {task.description && <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{task.description}</p>}
          {task.labels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {task.labels.map((l) => <span key={l} className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{l}</span>)}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-slate-400 mb-1">Assignee</p>
              {assignee ? (
                <div className="flex items-center gap-2">
                  <Avatar name={assignee.name} url={assignee.avatar_url} size="xs" />
                  <span>{assignee.name}</span>
                </div>
              ) : <span className="text-slate-400">Unassigned</span>}
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Deadline</p>
              <span className={cn(isOverdue(task.deadline) && 'text-rose-500 font-medium')}>{formatRelative(task.deadline)}</span>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5"><MessageSquare className="h-4 w-4" /> Comments</h3>
            {loadingComments ? (
              <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>
            ) : (
              <div className="space-y-3">
                {comments.map((c) => (
                  <div key={c.id} className="flex gap-2.5">
                    <Avatar name={c.profiles?.name || '?'} url={c.profiles?.avatar_url} size="sm" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{c.profiles?.name}</span>
                        {c.user_id === profile?.id && (
                          <button onClick={() => deleteComment(c.id)} className="text-xs text-slate-400 hover:text-rose-500">Delete</button>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{c.text}</p>
                      <p className="text-xs text-slate-400 mt-1">{new Date(c.created_at).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
                {comments.length === 0 && <p className="text-sm text-slate-400">No comments yet</p>}
              </div>
            )}
            <form onSubmit={addComment} className="mt-3 flex gap-2">
              <input
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment... (@mention)"
                className="input flex-1 text-sm"
              />
              <button type="submit" className="btn-primary text-sm px-3">Send</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

function statusDot(color: string) {
  const map: Record<string, string> = {
    slate: 'bg-slate-400', blue: 'bg-blue-500', amber: 'bg-amber-500', violet: 'bg-violet-500',
    cyan: 'bg-cyan-500', emerald: 'bg-emerald-500', rose: 'bg-rose-500',
  };
  return map[color] || 'bg-slate-400';
}
