import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { AuthRequest } from '../middleware/auth.js';

export const estimatesRouter = Router();

// List estimates for a project
estimatesRouter.get('/', async (req: AuthRequest, res) => {
  try {
    const { project_id } = req.query;
    const { data, error } = await supabaseAdmin
      .from('estimates')
      .select('*')
      .eq('project_id', project_id as string)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create estimate
estimatesRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const { project_id, client_name, client_address, subject, valid_until, notes, items } = req.body;

    // Get next number
    const { data: numData } = await supabaseAdmin.rpc('next_estimate_number');
    const estimate_number = numData || `EST-${new Date().getFullYear()}-0001`;

    // Calculate totals
    const subtotal = items?.reduce((sum: number, item: any) => sum + (item.quantity * item.unit_price), 0) || 0;
    const tax_rate = 10;
    const tax_amount = Math.floor(subtotal * tax_rate / 100);
    const total = subtotal + tax_amount;

    const { data: estimate, error } = await supabaseAdmin
      .from('estimates')
      .insert({
        project_id, estimate_number, client_name, client_address, subject,
        valid_until, notes, subtotal, tax_rate, tax_amount, total,
        created_by: req.userId
      })
      .select()
      .single();

    if (error) throw error;

    // Insert items
    if (items?.length) {
      const itemRows = items.map((item: any, i: number) => ({
        estimate_id: estimate.id,
        task_id: item.task_id || null,
        description: item.description,
        quantity: item.quantity || 1,
        unit_price: item.unit_price || 0,
        amount: (item.quantity || 1) * (item.unit_price || 0),
        sort_order: i
      }));
      await supabaseAdmin.from('estimate_items').insert(itemRows);
    }

    res.status(201).json(estimate);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get estimate with items
estimatesRouter.get('/:id', async (req: AuthRequest, res) => {
  try {
    const { data: estimate, error } = await supabaseAdmin
      .from('estimates')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;

    const { data: items } = await supabaseAdmin
      .from('estimate_items')
      .select('*')
      .eq('estimate_id', req.params.id)
      .order('sort_order');

    res.json({ ...estimate, items: items || [] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update estimate
estimatesRouter.put('/:id', async (req: AuthRequest, res) => {
  try {
    const { items, ...updates } = req.body;

    // Recalculate if items provided
    if (items) {
      updates.subtotal = items.reduce((sum: number, item: any) => sum + (item.quantity * item.unit_price), 0);
      updates.tax_amount = Math.floor(updates.subtotal * (updates.tax_rate || 10) / 100);
      updates.total = updates.subtotal + updates.tax_amount;
    }

    updates.updated_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from('estimates')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    // Replace items if provided
    if (items) {
      await supabaseAdmin.from('estimate_items').delete().eq('estimate_id', req.params.id);
      const itemRows = items.map((item: any, i: number) => ({
        estimate_id: req.params.id,
        task_id: item.task_id || null,
        description: item.description,
        quantity: item.quantity || 1,
        unit_price: item.unit_price || 0,
        amount: (item.quantity || 1) * (item.unit_price || 0),
        sort_order: i
      }));
      await supabaseAdmin.from('estimate_items').insert(itemRows);
    }

    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete estimate
estimatesRouter.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const { error } = await supabaseAdmin.from('estimates').delete().eq('id', req.params.id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Convert estimate to invoice
estimatesRouter.post('/:id/convert', async (req: AuthRequest, res) => {
  try {
    // Get estimate
    const { data: estimate } = await supabaseAdmin
      .from('estimates')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (!estimate) {
      res.status(404).json({ error: 'Estimate not found' });
      return;
    }

    // Get estimate items
    const { data: items } = await supabaseAdmin
      .from('estimate_items')
      .select('*')
      .eq('estimate_id', req.params.id)
      .order('sort_order');

    // Get next invoice number
    const { data: numData } = await supabaseAdmin.rpc('next_invoice_number');
    const invoice_number = numData || `INV-${new Date().getFullYear()}-0001`;

    // Create invoice
    const { data: invoice, error } = await supabaseAdmin
      .from('invoices')
      .insert({
        project_id: estimate.project_id,
        estimate_id: estimate.id,
        invoice_number,
        client_name: estimate.client_name,
        client_address: estimate.client_address,
        subject: estimate.subject,
        subtotal: estimate.subtotal,
        tax_rate: estimate.tax_rate,
        tax_amount: estimate.tax_amount,
        total: estimate.total,
        notes: estimate.notes,
        created_by: req.userId
      })
      .select()
      .single();

    if (error) throw error;

    // Copy items
    if (items?.length) {
      const invoiceItems = items.map(item => ({
        invoice_id: invoice.id,
        task_id: item.task_id,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        amount: item.amount,
        sort_order: item.sort_order
      }));
      await supabaseAdmin.from('invoice_items').insert(invoiceItems);
    }

    // Update estimate status
    await supabaseAdmin
      .from('estimates')
      .update({ status: 'accepted' })
      .eq('id', req.params.id);

    res.status(201).json(invoice);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
