import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Project, Task, Profile, Notification } from '../lib/types';
import { useAuth } from '../context/AuthContext';

export function useDashboardData() {
  const { profile } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;

    async function load() {
      const [pRes, tRes, mRes, nRes] = await Promise.all([
        supabase.from('projects').select('*').order('created_at', { ascending: false }),
        supabase.from('tasks').select('*, projects(*)').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').order('name'),
        supabase
          .from('notifications')
          .select('*')
          .eq('user_id', profile!.id)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      if (cancelled) return;
      setProjects((pRes.data as Project[]) || []);
      setTasks((tRes.data as Task[]) || []);
      setMembers((mRes.data as Profile[]) || []);
      setNotifications((nRes.data as Notification[]) || []);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  return { projects, tasks, members, notifications, loading };
}
