import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { AuthRequest } from '../middleware/auth.js';

export const tasksRouter = Router();

// List tasks for a project
tasksRouter.get('/', async (req: AuthRequest, res) => {
  try {
    const { project_id, status, assignee_id } = req.query;
    let query = supabaseAdmin
      .from('tasks')
      .select('*, profiles:assignee_id(display_name, email, avatar_url)')
      .eq('project_id', project_id as string)
      .order('sort_order');

    if (status) query = query.eq('status', status as string);
    if (assignee_id) query = query.eq('assignee_id', assignee_id as string);

    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create task
tasksRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const { project_id, parent_id, title, description, assignee_id, priority, category, due_date, start_date, estimated_revenue, sort_order, level } = req.body;
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .insert({
        project_id, parent_id, title, description, assignee_id,
        priority: priority || 'medium',
        category: category || 'other',
        due_date, start_date,
        estimated_revenue: estimated_revenue || 0,
        sort_order: sort_order || 0,
        level: level || 0,
        created_by: req.userId
      })
      .select('*, profiles:assignee_id(display_name, email, avatar_url)')
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get single task
tasksRouter.get('/:id', async (req: AuthRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .select('*, profiles:assignee_id(display_name, email, avatar_url)')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update task
tasksRouter.put('/:id', async (req: AuthRequest, res) => {
  try {
    const updates = { ...req.body, updated_at: new Date().toISOString() };
    delete updates.id;
    delete updates.created_by;
    delete updates.created_at;

    const { data, error } = await supabaseAdmin
      .from('tasks')
      .update(updates)
      .eq('id', req.params.id)
      .select('*, profiles:assignee_id(display_name, email, avatar_url)')
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete task
tasksRouter.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('tasks')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Batch reorder tasks
tasksRouter.put('/reorder/batch', async (req: AuthRequest, res) => {
  try {
    const { updates } = req.body; // [{id, sort_order, status?}]
    for (const update of updates) {
      await supabaseAdmin
        .from('tasks')
        .update({ sort_order: update.sort_order, status: update.status, updated_at: new Date().toISOString() })
        .eq('id', update.id);
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
