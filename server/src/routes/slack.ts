import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { AuthRequest } from '../middleware/auth.js';

export const slackRouter = Router();

// List user's Slack accounts
slackRouter.get('/accounts', async (req: AuthRequest, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('slack_accounts')
      .select('id, workspace_name, workspace_id, team_name, created_at')
      .eq('user_id', req.userId!);

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Add Slack account
slackRouter.post('/accounts', async (req: AuthRequest, res) => {
  try {
    const { workspace_name, workspace_id, bot_token, team_name } = req.body;
    const { data, error } = await supabaseAdmin
      .from('slack_accounts')
      .insert({
        user_id: req.userId,
        workspace_name, workspace_id, bot_token, team_name
      })
      .select('id, workspace_name, workspace_id, team_name, created_at')
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete Slack account
slackRouter.delete('/accounts/:id', async (req: AuthRequest, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('slack_accounts')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.userId!);

    if (error) throw error;
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// List saved messages
slackRouter.get('/messages', async (req: AuthRequest, res) => {
  try {
    const { project_id, slack_account_id } = req.query;
    let query = supabaseAdmin
      .from('slack_saved_messages')
      .select('*, slack_accounts(workspace_name)')
      .eq('saved_by', req.userId!)
      .order('saved_at', { ascending: false });

    if (project_id) query = query.eq('project_id', project_id as string);
    if (slack_account_id) query = query.eq('slack_account_id', slack_account_id as string);

    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Save a Slack message
slackRouter.post('/messages', async (req: AuthRequest, res) => {
  try {
    const { slack_account_id, project_id, channel_id, channel_name, message_ts, message_text, author_name, linked_task_id } = req.body;
    const { data, error } = await supabaseAdmin
      .from('slack_saved_messages')
      .insert({
        slack_account_id, project_id, channel_id, channel_name,
        message_ts, message_text, author_name,
        linked_task_id, saved_by: req.userId
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete saved message
slackRouter.delete('/messages/:id', async (req: AuthRequest, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('slack_saved_messages')
      .delete()
      .eq('id', req.params.id)
      .eq('saved_by', req.userId!);

    if (error) throw error;
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Link message to task
slackRouter.put('/messages/:id/link', async (req: AuthRequest, res) => {
  try {
    const { task_id } = req.body;
    const { data, error } = await supabaseAdmin
      .from('slack_saved_messages')
      .update({ linked_task_id: task_id })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
