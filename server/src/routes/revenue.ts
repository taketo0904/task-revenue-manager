import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { AuthRequest } from '../middleware/auth.js';

export const revenueRouter = Router();

// Get revenue records for a project
revenueRouter.get('/project/:projectId', async (req: AuthRequest, res) => {
  try {
    const { month } = req.query;
    let query = supabaseAdmin
      .from('revenue_records')
      .select('*, profiles:recorded_by(display_name)')
      .eq('project_id', req.params.projectId)
      .order('recorded_at', { ascending: false });

    if (month) query = query.eq('month_key', month as string);

    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Monthly summary for a project
revenueRouter.get('/project/:projectId/summary', async (req: AuthRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('monthly_revenue_summary')
      .select('*')
      .eq('project_id', req.params.projectId);

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Dashboard: all projects revenue summary
revenueRouter.get('/dashboard', async (req: AuthRequest, res) => {
  try {
    // Get user's projects
    const { data: memberships } = await supabaseAdmin
      .from('project_members')
      .select('project_id')
      .eq('user_id', req.userId!);

    if (!memberships?.length) {
      res.json({ projects: [], monthly: [], total: 0 });
      return;
    }

    const projectIds = memberships.map(m => m.project_id);

    // Get project names
    const { data: projects } = await supabaseAdmin
      .from('projects')
      .select('id, name')
      .in('id', projectIds);

    // Get monthly summary
    const { data: monthly } = await supabaseAdmin
      .from('monthly_revenue_summary')
      .select('*')
      .in('project_id', projectIds);

    // Calculate total
    const total = monthly?.reduce((sum, m) => sum + Number(m.total_revenue), 0) || 0;

    res.json({ projects, monthly, total });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Revenue by member
revenueRouter.get('/by-member', async (req: AuthRequest, res) => {
  try {
    const { project_id, month } = req.query;
    let query = supabaseAdmin
      .from('revenue_records')
      .select('recorded_by, amount, profiles:recorded_by(display_name)');

    if (project_id) query = query.eq('project_id', project_id as string);
    if (month) query = query.eq('month_key', month as string);

    const { data, error } = await query;
    if (error) throw error;

    // Aggregate by member
    const byMember: Record<string, { name: string; total: number }> = {};
    data?.forEach(r => {
      const id = r.recorded_by;
      if (!byMember[id]) {
        byMember[id] = { name: (r.profiles as any)?.display_name || 'Unknown', total: 0 };
      }
      byMember[id].total += Number(r.amount);
    });

    res.json(Object.entries(byMember).map(([id, v]) => ({ user_id: id, ...v })));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
