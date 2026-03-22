import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { AuthRequest } from '../middleware/auth.js';

export const invoicesRouter = Router();

// List invoices for a project
invoicesRouter.get('/', async (req: AuthRequest, res) => {
  try {
    const { project_id } = req.query;
    const { data, error } = await supabaseAdmin
      .from('invoices')
      .select('*')
      .eq('project_id', project_id as string)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create invoice
invoicesRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const { project_id, client_name, client_address, subject, due_date, notes, items } = req.body;

    const { data: numData } = await supabaseAdmin.rpc('next_invoice_number');
    const invoice_number = numData || `INV-${new Date().getFullYear()}-0001`;

    const subtotal = items?.reduce((sum: number, item: any) => sum + (item.quantity * item.unit_price), 0) || 0;
    const tax_rate = 10;
    const tax_amount = Math.floor(subtotal * tax_rate / 100);
    const total = subtotal + tax_amount;

    const { data: invoice, error } = await supabaseAdmin
      .from('invoices')
      .insert({
        project_id, invoice_number, client_name, client_address, subject,
        due_date, notes, subtotal, tax_rate, tax_amount, total,
        created_by: req.userId
      })
      .select()
      .single();

    if (error) throw error;

    if (items?.length) {
      const itemRows = items.map((item: any, i: number) => ({
        invoice_id: invoice.id,
        task_id: item.task_id || null,
        description: item.description,
        quantity: item.quantity || 1,
        unit_price: item.unit_price || 0,
        amount: (item.quantity || 1) * (item.unit_price || 0),
        sort_order: i
      }));
      await supabaseAdmin.from('invoice_items').insert(itemRows);
    }

    res.status(201).json(invoice);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get invoice with items
invoicesRouter.get('/:id', async (req: AuthRequest, res) => {
  try {
    const { data: invoice, error } = await supabaseAdmin
      .from('invoices')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;

    const { data: items } = await supabaseAdmin
      .from('invoice_items')
      .select('*')
      .eq('invoice_id', req.params.id)
      .order('sort_order');

    res.json({ ...invoice, items: items || [] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update invoice
invoicesRouter.put('/:id', async (req: AuthRequest, res) => {
  try {
    const { items, ...updates } = req.body;

    if (items) {
      updates.subtotal = items.reduce((sum: number, item: any) => sum + (item.quantity * item.unit_price), 0);
      updates.tax_amount = Math.floor(updates.subtotal * (updates.tax_rate || 10) / 100);
      updates.total = updates.subtotal + updates.tax_amount;
    }

    updates.updated_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from('invoices')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    if (items) {
      await supabaseAdmin.from('invoice_items').delete().eq('invoice_id', req.params.id);
      const itemRows = items.map((item: any, i: number) => ({
        invoice_id: req.params.id,
        task_id: item.task_id || null,
        description: item.description,
        quantity: item.quantity || 1,
        unit_price: item.unit_price || 0,
        amount: (item.quantity || 1) * (item.unit_price || 0),
        sort_order: i
      }));
      await supabaseAdmin.from('invoice_items').insert(itemRows);
    }

    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update invoice status
invoicesRouter.put('/:id/status', async (req: AuthRequest, res) => {
  try {
    const { status } = req.body;
    const updates: any = { status, updated_at: new Date().toISOString() };
    if (status === 'paid') updates.paid_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from('invoices')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete invoice
invoicesRouter.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const { error } = await supabaseAdmin.from('invoices').delete().eq('id', req.params.id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
