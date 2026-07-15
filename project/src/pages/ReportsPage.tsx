import { useEffect, useState } from 'react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { supabase } from '../lib/supabase';
import type { Task, Project } from '../lib/types';
import { PRIORITIES, TASK_STATUSES } from '../lib/types';
import { Loader2 } from 'lucide-react';

export default function ReportsPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from('tasks').select('*'),
      supabase.from('projects').select('*'),
    ]).then(([tRes, pRes]) => {
      setTasks((tRes.data as Task[]) || []);
      setProjects((pRes.data as Project[]) || []);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-brand-600" /></div>;
  }

  const completionRate = tasks.length > 0 ? Math.round((tasks.filter((t) => t.status === 'completed').length / tasks.length) * 100) : 0;

  // Monthly progress - last 6 months
  const monthlyData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i));
    const monthTasks = tasks.filter((t) => new Date(t.created_at).getMonth() === d.getMonth() && new Date(t.created_at).getFullYear() === d.getFullYear());
    const completed = monthTasks.filter((t) => t.status === 'completed').length;
    return { month: d.toLocaleDateString('en-US', { month: 'short' }), created: monthTasks.length, completed };
  });

  // Tasks by priority
  const priorityData = PRIORITIES.map((p) => ({
    name: p.label,
    value: tasks.filter((t) => t.priority === p.value).length,
    color: priorityColor(p.value),
  }));

  // Tasks by status
  const statusData = TASK_STATUSES.map((s) => ({
    name: s.label,
    value: tasks.filter((t) => t.status === s.value).length,
    color: statusColor(s.value),
  }));

  // Project completion
  const projectData = projects.map((p) => {
    const pTasks = tasks.filter((t) => t.project_id === p.id);
    const completed = pTasks.filter((t) => t.status === 'completed').length;
    return { name: p.name.slice(0, 15), total: pTasks.length, completed };
  });

  // Team productivity (by assignee)
  const assigneeMap: Record<string, { name: string; completed: number; total: number }> = {};
  tasks.forEach((t) => {
    if (!t.assigned_to) return;
    const key = t.assigned_to;
    if (!assigneeMap[key]) assigneeMap[key] = { name: key.slice(0, 8), completed: 0, total: 0 };
    assigneeMap[key].total++;
    if (t.status === 'completed') assigneeMap[key].completed++;
  });
  const productivityData = Object.values(assigneeMap).map((a) => ({ name: a.name, completed: a.completed, assigned: a.total }));

  const ts = { borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px', background: 'white' };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Reports & Analytics</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Insights into team performance and task metrics</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI label="Completion Rate" value={`${completionRate}%`} color="emerald" />
        <KPI label="Total Tasks" value={tasks.length} color="blue" />
        <KPI label="Active Projects" value={projects.filter((p) => p.status === 'active').length} color="brand" />
        <KPI label="Blocked Tasks" value={tasks.filter((t) => t.status === 'blocked').length} color="rose" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="font-semibold mb-4">Monthly Progress</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
              <Tooltip contentStyle={ts} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="created" stroke="#6366f1" strokeWidth={2} name="Created" />
              <Line type="monotone" dataKey="completed" stroke="#10b981" strokeWidth={2} name="Completed" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <h3 className="font-semibold mb-4">Tasks by Status</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={statusData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
              <XAxis type="number" tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" width={80} />
              <Tooltip contentStyle={ts} cursor={{ fill: 'rgba(99,102,241,0.05)' }} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {statusData.map((d) => <Cell key={d.name} fill={d.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <h3 className="font-semibold mb-4">Tasks by Priority</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={priorityData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                {priorityData.map((d) => <Cell key={d.name} fill={d.color} />)}
              </Pie>
              <Tooltip contentStyle={ts} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <h3 className="font-semibold mb-4">Project Completion</h3>
          {projectData.length === 0 ? (
            <div className="h-[280px] flex items-center justify-center text-sm text-slate-400">No projects</div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={projectData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
                <Tooltip contentStyle={ts} cursor={{ fill: 'rgba(99,102,241,0.05)' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" fill="#c7d2fe" name="Total" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" fill="#6366f1" name="Completed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="card p-5">
        <h3 className="font-semibold mb-4">Team Productivity</h3>
        {productivityData.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">No assigned tasks</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={productivityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
              <Tooltip contentStyle={ts} cursor={{ fill: 'rgba(99,102,241,0.05)' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="assigned" fill="#c7d2fe" name="Assigned" radius={[6, 6, 0, 0]} />
              <Bar dataKey="completed" fill="#10b981" name="Completed" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function KPI({ label, value, color }: { label: string; value: string | number; color: string }) {
  const bg = {
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400',
    brand: 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
  }[color] || '';
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-3xl font-bold mt-1 inline-block px-2 py-0.5 rounded-lg ${bg}`}>{value}</p>
    </div>
  );
}

function priorityColor(p: string) {
  return { low: '#94a3b8', medium: '#3b82f6', high: '#f59e0b', urgent: '#f43f5e' }[p] || '#94a3b8';
}
function statusColor(s: string) {
  return { backlog: '#94a3b8', todo: '#3b82f6', in_progress: '#f59e0b', review: '#8b5cf6', testing: '#06b6d4', completed: '#10b981', blocked: '#f43f5e' }[s] || '#94a3b8';
}
