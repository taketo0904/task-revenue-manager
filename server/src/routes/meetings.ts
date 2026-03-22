import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { AuthRequest } from '../middleware/auth.js';

export const meetingsRouter = Router();

// List meeting logs for a project
meetingsRouter.get('/', async (req: AuthRequest, res) => {
  try {
    const { project_id } = req.query;
    const { data, error } = await supabaseAdmin
      .from('meeting_logs')
      .select('*, profiles:uploaded_by(display_name)')
      .eq('project_id', project_id as string)
      .order('uploaded_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Upload meeting log
meetingsRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const { project_id, title, content, format } = req.body;
    const { data, error } = await supabaseAdmin
      .from('meeting_logs')
      .insert({
        project_id, title, content,
        format: format || 'text',
        uploaded_by: req.userId
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// List proposals
meetingsRouter.get('/proposals', async (req: AuthRequest, res) => {
  try {
    const { project_id } = req.query;
    const { data, error } = await supabaseAdmin
      .from('task_proposals')
      .select('*, meeting_logs(title), profiles:created_by(display_name)')
      .eq('project_id', project_id as string)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create proposal (from AI analysis)
meetingsRouter.post('/proposals', async (req: AuthRequest, res) => {
  try {
    const { project_id, meeting_log_id, summary, proposed_changes } = req.body;
    const { data, error } = await supabaseAdmin
      .from('task_proposals')
      .insert({
        project_id, meeting_log_id, summary,
        proposed_changes: proposed_changes || [],
        created_by: req.userId
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Approve proposal (selective)
meetingsRouter.post('/proposals/:id/approve', async (req: AuthRequest, res) => {
  try {
    const { accepted_change_ids } = req.body;

    const { data: proposal } = await supabaseAdmin
      .from('task_proposals')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (!proposal) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }

    const changes = proposal.proposed_changes as any[];
    const accepted = changes.filter((c: any) => accepted_change_ids.includes(c.id));

    // Apply accepted changes
    for (const change of accepted) {
      if (change.type === 'add' && change.entity === 'task') {
        await supabaseAdmin.from('tasks').insert({
          ...change.data,
          project_id: proposal.project_id,
          created_by: req.userId
        });
      } else if (change.type === 'update' && change.entity === 'task') {
        const { id, ...updateData } = change.data;
        await supabaseAdmin.from('tasks').update(updateData).eq('id', id);
      } else if (change.type === 'delete' && change.entity === 'task') {
        await supabaseAdmin.from('tasks').delete().eq('id', change.data.id);
      }
    }

    // Update proposal status
    const status = accepted.length === changes.length ? 'approved' :
      accepted.length > 0 ? 'partial' : 'rejected';

    await supabaseAdmin
      .from('task_proposals')
      .update({ status })
      .eq('id', req.params.id);

    res.json({ status, applied: accepted.length, total: changes.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Reject proposal
meetingsRouter.post('/proposals/:id/reject', async (req: AuthRequest, res) => {
  try {
    await supabaseAdmin
      .from('task_proposals')
      .update({ status: 'rejected' })
      .eq('id', req.params.id);

    res.json({ status: 'rejected' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
