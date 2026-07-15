import {
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Users,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useDashboardData } from '../hooks/useDashboardData';
import { CardSkeleton } from '../components/ui/Skeleton';
import Avatar from '../components/ui/Avatar';
import Badge from '../components/ui/Badge';
import { PRIORITIES, TASK_STATUSES, type Task } from '../lib/types';
import { isOverdue, formatRelative, cn } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

export default function DashboardPage() {
  const { projects, tasks, members, loading } = useDashboardData();
  const navigate = useNavigate();

  const completed = tasks.filter((t) => t.status === 'completed').length;
  const pending = tasks.filter((t) => t.status !== 'completed').length;
  const overdue = tasks.filter((t) => isOverdue(t.deadline) && t.status !== 'completed').length;

  const stats = [
    { label: 'Total Projects', value: projects.length, icon: FolderKanban, color: 'brand', trend: '+12%' },
    { label: 'Total Tasks', value: tasks.length, icon: TrendingUp, color: 'blue', trend: '+8%' },
    { label: 'Completed', value: completed, icon: CheckCircle2, color: 'emerald', trend: '+15%' },
    { label: 'Pending', value: pending, icon: Clock, color: 'amber', trend: '-3%' },
    { label: 'Overdue', value: overdue, icon: AlertTriangle, color: 'rose', trend: '+2%' },
    { label: 'Team Members', value: members.length, icon: Users, color: 'violet', trend: '+1' },
  ];

  // Productivity chart - last 7 days
  const productivityData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dayStr = d.toDateString();
    const created = tasks.filter((t) => new Date(t.created_at).toDateString() === dayStr).length;
    const done = tasks.filter(
      (t) => t.status === 'completed' && new Date(t.updated_at).toDateString() === dayStr
    ).length;
    return { day: d.toLocaleDateString('en-US', { weekday: 'short' }), created, completed: done };
  });

  // Tasks by priority
  const priorityData = PRIORITIES.map((p) => ({
    name: p.label,
    value: tasks.filter((t) => t.priority === p.value).length,
    color: priorityColor(p.value),
  })).filter((d) => d.value > 0);

  // Tasks by status
  const statusData = TASK_STATUSES.map((s) => ({
    name: s.label,
    value: tasks.filter((t) => t.status === s.value).length,
    color: statusColor(s.value),
  })).filter((d) => d.value > 0);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Overview of your workspace performance</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className={cn('flex items-center justify-center h-10 w-10 rounded-xl', iconBg(stat.color))}>
                <stat.icon className="h-5 w-5" />
              </div>
              <span className={cn('text-xs font-semibold flex items-center gap-0.5', stat.trend.startsWith('-') ? 'text-rose-500' : 'text-emerald-500')}>
                {stat.trend.startsWith('-') ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                {stat.trend}
              </span>
            </div>
            <p className="text-2xl font-bold">{stat.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-semibold mb-4">Weekly Productivity</h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={productivityData}>
              <defs>
                <linearGradient id="gCreated" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gDone" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="created" stroke="#6366f1" fill="url(#gCreated)" strokeWidth={2} name="Created" />
              <Area type="monotone" dataKey="completed" stroke="#10b981" fill="url(#gDone)" strokeWidth={2} name="Completed" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <h3 className="font-semibold mb-4">Tasks by Priority</h3>
          {priorityData.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={priorityData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={2}>
                  {priorityData.map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="flex flex-wrap gap-2 justify-center mt-2">
            {priorityData.map((d) => (
              <span key={d.name} className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                {d.name} ({d.value})
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-semibold mb-4">Tasks by Status</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={statusData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(99,102,241,0.05)' }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {statusData.map((d) => <Cell key={d.name} fill={d.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <h3 className="font-semibold mb-4">Recent Tasks</h3>
          <div className="space-y-2 max-h-[240px] overflow-y-auto">
            {tasks.slice(0, 6).map((task) => (
              <RecentTaskRow key={task.id} task={task} onClick={() => navigate('/app/board')} />
            ))}
            {tasks.length === 0 && <p className="text-sm text-slate-400 text-center py-8">No tasks yet</p>}
          </div>
        </div>
      </div>

      {/* Team members */}
      <div className="card p-5">
        <h3 className="font-semibold mb-4">Team Members</h3>
        <div className="flex flex-wrap gap-4">
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-3">
              <Avatar name={m.name} url={m.avatar_url} size="sm" />
              <div>
                <p className="text-sm font-medium">{m.name}</p>
                <p className="text-xs text-slate-500 capitalize">{m.role}</p>
              </div>
            </div>
          ))}
          {members.length === 0 && <p className="text-sm text-slate-400">No team members yet</p>}
        </div>
      </div>
    </div>
  );
}

function RecentTaskRow({ task, onClick }: { task: Task; onClick: () => void }) {
  const overdue = isOverdue(task.deadline) && task.status !== 'completed';
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 rounded-xl p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left">
      <span className={cn('h-2 w-2 rounded-full flex-shrink-0', priorityDot(task.priority))} />
      <span className="text-sm font-medium truncate flex-1">{task.title}</span>
      {overdue && <Badge color="rose">Overdue</Badge>}
      <span className="text-xs text-slate-400 flex-shrink-0">{formatRelative(task.deadline)}</span>
    </button>
  );
}

function EmptyChart() {
  return <div className="h-[280px] flex items-center justify-center text-sm text-slate-400">No data</div>;
}

const tooltipStyle = {
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  fontSize: '12px',
  background: 'white',
};

function iconBg(color: string) {
  const map: Record<string, string> = {
    brand: 'bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
    blue: 'bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400',
    emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    amber: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    rose: 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
    violet: 'bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
  };
  return map[color] || map.brand;
}

function priorityColor(p: string) {
  return { low: '#94a3b8', medium: '#3b82f6', high: '#f59e0b', urgent: '#f43f5e' }[p] || '#94a3b8';
}
function statusColor(s: string) {
  return {
    backlog: '#94a3b8', todo: '#3b82f6', in_progress: '#f59e0b', review: '#8b5cf6',
    testing: '#06b6d4', completed: '#10b981', blocked: '#f43f5e',
  }[s] || '#94a3b8';
}
function priorityDot(p: string) {
  return { low: 'bg-slate-400', medium: 'bg-blue-500', high: 'bg-amber-500', urgent: 'bg-rose-500' }[p] || 'bg-slate-400';
}
