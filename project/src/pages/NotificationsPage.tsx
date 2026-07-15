import { useEffect, useState } from 'react';
import { Bell, Check, Trash2, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { Notification } from '../lib/types';
import { cn } from '../lib/utils';

export default function NotificationsPage() {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setNotifications((data as Notification[]) || []);
        setLoading(false);
      });
  }, [profile]);

  async function markRead(id: string) {
    await supabase.from('notifications').update({ read: true }).eq('id', id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }

  async function markAllRead() {
    if (!profile) return;
    await supabase.from('notifications').update({ read: true }).eq('user_id', profile.id).eq('read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  async function deleteNotif(id: string) {
    await supabase.from('notifications').delete().eq('id', id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }

  const unread = notifications.filter((n) => !n.read).length;

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-brand-600" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">{unread} unread notification{unread !== 1 && 's'}</p>
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} className="btn-secondary text-sm">
            <Check className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      <div className="space-y-2">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={cn(
              'card p-4 flex items-start gap-3 transition-colors',
              !n.read && 'border-brand-300 dark:border-brand-700 bg-brand-50/30 dark:bg-brand-500/5'
            )}
          >
            <div className={cn('flex items-center justify-center h-9 w-9 rounded-xl flex-shrink-0', typeColor(n.type))}>
              <Bell className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">{n.title}</p>
              {n.message && <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{n.message}</p>}
              <p className="text-xs text-slate-400 mt-1">{new Date(n.created_at).toLocaleString()}</p>
            </div>
            <div className="flex gap-1">
              {!n.read && (
                <button onClick={() => markRead(n.id)} className="btn-ghost p-2" title="Mark read">
                  <Check className="h-4 w-4" />
                </button>
              )}
              <button onClick={() => deleteNotif(n.id)} className="btn-ghost p-2 text-slate-400 hover:text-rose-500" title="Delete">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {notifications.length === 0 && (
          <div className="card p-12 text-center">
            <Bell className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">You're all caught up! No notifications.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function typeColor(type: string) {
  const map: Record<string, string> = {
    assigned: 'bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400',
    updated: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    completed: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    deadline: 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
    mentioned: 'bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
    invited: 'bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
  };
  return map[type] || 'bg-slate-100 text-slate-600';
}
