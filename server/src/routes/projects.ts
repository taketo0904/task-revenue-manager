import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { AuthRequest } from '../middleware/auth.js';

export const projectsRouter = Router();

// List user's projects
projectsRouter.get('/', async (req: AuthRequest, res) => {
  try {
    const { data: memberships } = await supabaseAdmin
      .from('project_members')
      .select('project_id')
      .eq('user_id', req.userId!);

    if (!memberships?.length) {
      res.json([]);
      return;
    }

    const projectIds = memberships.map(m => m.project_id);
    const { data, error } = await supabaseAdmin
      .from('projects')
      .select('*, project_members(user_id, role, profiles(display_name, email, avatar_url))')
      .in('id', projectIds)
      .eq('is_archived', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create project
projectsRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const { name, description } = req.body;
    const { data: project, error } = await supabaseAdmin
      .from('projects')
      .insert({ name, description, admin_id: req.userId })
      .select()
      .single();

    if (error) throw error;

    // Add creator as admin member
    await supabaseAdmin.from('project_members').insert({
      project_id: project.id,
      user_id: req.userId,
      role: 'admin'
    });

    res.status(201).json(project);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get project detail
projectsRouter.get('/:id', async (req: AuthRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('projects')
      .select('*, project_members(id, user_id, role, profiles(display_name, email, avatar_url))')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update project
projectsRouter.put('/:id', async (req: AuthRequest, res) => {
  try {
    const { name, description, is_archived } = req.body;
    const { data, error } = await supabaseAdmin
      .from('projects')
      .update({ name, description, is_archived, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete project
projectsRouter.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('projects')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get members
projectsRouter.get('/:id/members', async (req: AuthRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('project_members')
      .select('*, profiles(display_name, email, avatar_url)')
      .eq('project_id', req.params.id);

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Add member by email
projectsRouter.post('/:id/members', async (req: AuthRequest, res) => {
  try {
    const { email, role } = req.body;

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .single();

    if (!profile) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('project_members')
      .insert({
        project_id: req.params.id,
        user_id: profile.id,
        role: role || 'member'
      })
      .select('*, profiles(display_name, email, avatar_url)')
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update member role
projectsRouter.put('/:id/members/:memberId', async (req: AuthRequest, res) => {
  try {
    const { role } = req.body;
    const { data, error } = await supabaseAdmin
      .from('project_members')
      .update({ role })
      .eq('id', req.params.memberId)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Remove member
projectsRouter.delete('/:id/members/:memberId', async (req: AuthRequest, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('project_members')
      .delete()
      .eq('id', req.params.memberId);

    if (error) throw error;
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
