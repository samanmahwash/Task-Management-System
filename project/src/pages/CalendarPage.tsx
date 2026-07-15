import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import type { Task } from '../lib/types';
import { cn, isOverdue } from '../lib/utils';
import Badge from '../components/ui/Badge';
import { PRIORITIES } from '../lib/types';

type View = 'month' | 'week' | 'day';

export default function CalendarPage() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [view, setView] = useState<View>('month');
  const [current, setCurrent] = useState(new Date());

  useEffect(() => {
    supabase.from('tasks').select('*, projects(*)').then(({ data }) => setTasks((data as Task[]) || []));
  }, []);

  function shiftDate(amount: number) {
    const d = new Date(current);
    if (view === 'month') d.setMonth(d.getMonth() + amount);
    else if (view === 'week') d.setDate(d.getDate() + amount * 7);
    else d.setDate(d.getDate() + amount);
    setCurrent(d);
  }

  function tasksOnDate(date: Date): Task[] {
    return tasks.filter((t) => t.deadline && new Date(t.deadline).toDateString() === date.toDateString());
  }

  const today = new Date();
  const isToday = (d: Date) => d.toDateString() === today.toDateString();

  // Month view
  const monthStart = new Date(current.getFullYear(), current.getMonth(), 1);
  const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 0);
  const startWeekday = monthStart.getDay();
  const days: (Date | null)[] = [];
  for (let i = 0; i < startWeekday; i++) days.push(null);
  for (let i = 1; i <= monthEnd.getDate(); i++) days.push(new Date(current.getFullYear(), current.getMonth(), i));
  while (days.length % 7 !== 0) days.push(null);

  // Week view
  const weekStart = new Date(current);
  weekStart.setDate(current.getDate() - current.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const headerLabel = view === 'month'
    ? current.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : view === 'week'
    ? `Week of ${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    : current.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const upcomingTasks = tasks
    .filter((t) => t.deadline && new Date(t.deadline) >= today)
    .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
    .slice(0, 8);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Track deadlines and upcoming tasks</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {(['month', 'week', 'day'] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn('px-3 py-2 text-sm font-medium capitalize transition-colors', view === v ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800')}
              >
                {v}
              </button>
            ))}
          </div>
          <button onClick={() => setCurrent(new Date())} className="btn-secondary text-sm">Today</button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{headerLabel}</h2>
        <div className="flex gap-1">
          <button onClick={() => shiftDate(-1)} className="btn-ghost p-2"><ChevronLeft className="h-5 w-5" /></button>
          <button onClick={() => shiftDate(1)} className="btn-ghost p-2"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3 card p-4">
          {view === 'month' && (
            <>
              <div className="grid grid-cols-7 mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="text-center text-xs font-semibold text-slate-400 py-2">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {days.map((date, i) => {
                  if (!date) return <div key={i} className="min-h-[80px] rounded-lg bg-slate-50 dark:bg-slate-800/50" />;
                  const dayTasks = tasksOnDate(date);
                  return (
                    <div
                      key={i}
                      className={cn(
                        'min-h-[80px] rounded-lg border p-1.5 transition-colors',
                        isToday(date) ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-500/10' : 'border-slate-200 dark:border-slate-800'
                      )}
                    >
                      <span className={cn('text-xs font-medium', isToday(date) && 'text-brand-600')}>{date.getDate()}</span>
                      <div className="space-y-0.5 mt-1">
                        {dayTasks.slice(0, 3).map((t) => (
                          <button
                            key={t.id}
                            onClick={() => navigate('/app/board')}
                            className={cn('block w-full text-left text-[10px] truncate rounded px-1 py-0.5', priorityBg(t.priority))}
                          >
                            {t.title}
                          </button>
                        ))}
                        {dayTasks.length > 3 && <p className="text-[10px] text-slate-400 px-1">+{dayTasks.length - 3} more</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {view === 'week' && (
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((date) => {
                const dayTasks = tasksOnDate(date);
                return (
                  <div key={date.toISOString()} className={cn('rounded-lg border p-2 min-h-[200px]', isToday(date) ? 'border-brand-500 bg-brand-50/30 dark:bg-brand-500/5' : 'border-slate-200 dark:border-slate-800')}>
                    <div className="text-center mb-2">
                      <p className="text-xs text-slate-400">{date.toLocaleDateString('en-US', { weekday: 'short' })}</p>
                      <p className={cn('text-lg font-bold', isToday(date) && 'text-brand-600')}>{date.getDate()}</p>
                    </div>
                    <div className="space-y-1">
                      {dayTasks.map((t) => (
                        <button key={t.id} onClick={() => navigate('/app/board')} className={cn('block w-full text-left text-xs rounded px-2 py-1', priorityBg(t.priority))}>
                          {t.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {view === 'day' && (
            <div className="space-y-2">
              {tasksOnDate(current).length === 0 ? (
                <p className="text-center text-slate-400 py-12">No tasks due on this day</p>
              ) : (
                tasksOnDate(current).map((t) => (
                  <button key={t.id} onClick={() => navigate('/app/board')} className="card p-3 flex items-center justify-between w-full text-left hover:shadow-soft">
                    <div>
                      <p className="font-medium text-sm">{t.title}</p>
                      <p className="text-xs text-slate-400">{t.projects?.name}</p>
                    </div>
                    <Badge color={PRIORITIES.find((p) => p.value === t.priority)?.color}>{PRIORITIES.find((p) => p.value === t.priority)?.label}</Badge>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="card p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> Upcoming</h3>
          <div className="space-y-2">
            {upcomingTasks.map((t) => (
              <button key={t.id} onClick={() => navigate('/app/board')} className="flex items-center gap-2 w-full text-left p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                <span className={cn('h-2 w-2 rounded-full flex-shrink-0', isOverdue(t.deadline) ? 'bg-rose-500' : 'bg-brand-500')} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{t.title}</p>
                  <p className="text-xs text-slate-400">{new Date(t.deadline!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                </div>
              </button>
            ))}
            {upcomingTasks.length === 0 && <p className="text-sm text-slate-400 text-center py-4">No upcoming tasks</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function priorityBg(p: string) {
  return {
    low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    medium: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
    high: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  }[p] || 'bg-slate-100';
}
