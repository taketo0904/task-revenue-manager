import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Eye, CreditCard, Send } from 'lucide-react';
import ProjectSubNav from '../components/layout/ProjectSubNav';
import { useProject } from '../hooks/useProjects';
import { useTasks } from '../hooks/useTasks';
import api from '../lib/api';
import { formatCurrency, formatDate } from '../lib/formatters';
import type { Invoice, InvoiceItem, InvoiceStatus, Estimate } from '../types';

const statusLabels: Record<InvoiceStatus, string> = {
  draft: '下書き',
  sent: '送信済',
  paid: '入金済',
  overdue: '期限超過',
  cancelled: 'キャンセル',
};

const statusColors: Record<InvoiceStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  overdue: 'bg-red-100 text-red-700',
  cancelled: 'bg-gray-200 text-gray-500',
};

export default function ProjectInvoicesPage() {
  const { id } = useParams<{ id: string }>();
  const { data: project } = useProject(id!);
  const { data: tasks } = useTasks(id!);
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  // Form state
  const [clientName, setClientName] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [subject, setSubject] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [taxRate, setTaxRate] = useState('10');
  const [notes, setNotes] = useState('');
  const [estimateId, setEstimateId] = useState('');
  const [items, setItems] = useState<InvoiceItem[]>([
    { description: '', quantity: 1, unit_price: 0, amount: 0, sort_order: 0 },
  ]);

  const { data: invoices, isLoading } = useQuery<Invoice[]>({
    queryKey: ['invoices', id],
    queryFn: async () => {
      const { data } = await api.get('/invoices', { params: { project_id: id } });
      return data;
    },
    enabled: !!id,
  });

  const { data: estimates } = useQuery<Estimate[]>({
    queryKey: ['estimates', id],
    queryFn: async () => {
      const { data } = await api.get('/estimates', { params: { project_id: id } });
      return data;
    },
    enabled: !!id,
  });

  const createInvoice = useMutation({
    mutationFn: async (body: any) => {
      const { data } = await api.post('/invoices', body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices', id] });
      resetForm();
    },
  });

  const updateInvoiceStatus = useMutation({
    mutationFn: async ({ invoiceId, status }: { invoiceId: string; status: InvoiceStatus }) => {
      const { data } = await api.put(`/invoices/${invoiceId}`, { status });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invoices', id] }),
  });

  const deleteInvoice = useMutation({
    mutationFn: async (invoiceId: string) => {
      await api.delete(`/invoices/${invoiceId}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invoices', id] }),
  });

  const resetForm = () => {
    setClientName('');
    setClientAddress('');
    setSubject('');
    setIssueDate(new Date().toISOString().split('T')[0]);
    setDueDate('');
    setTaxRate('10');
    setNotes('');
    setEstimateId('');
    setItems([{ description: '', quantity: 1, unit_price: 0, amount: 0, sort_order: 0 }]);
    setShowForm(false);
  };

  const loadFromEstimate = (estId: string) => {
    const est = estimates?.find(e => e.id === estId);
    if (!est) return;
    setEstimateId(estId);
    setClientName(est.client_name);
    setClientAddress(est.client_address);
    setSubject(est.subject);
    setTaxRate(String(est.tax_rate));
    setNotes(est.notes);
    if (est.items && est.items.length > 0) {
      setItems(est.items.map((item, i) => ({
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        amount: item.amount,
        sort_order: i,
        task_id: item.task_id,
      })));
    }
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    const newItems = [...items];
    (newItems[index] as any)[field] = value;
    if (field === 'quantity' || field === 'unit_price') {
      newItems[index].amount = newItems[index].quantity * newItems[index].unit_price;
    }
    setItems(newItems);
  };

  const addItem = () => {
    setItems([...items, { description: '', quantity: 1, unit_price: 0, amount: 0, sort_order: items.length }]);
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const taxAmount = Math.floor(subtotal * Number(taxRate) / 100);
  const total = subtotal + taxAmount;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createInvoice.mutateAsync({
      project_id: id,
      estimate_id: estimateId || null,
      client_name: clientName,
      client_address: clientAddress,
      subject,
      issue_date: issueDate,
      due_date: dueDate || null,
      tax_rate: Number(taxRate),
      notes,
      items: items.filter(i => i.description),
    });
  };

  const handleDelete = async (invoiceId: string) => {
    if (!confirm('この請求書を削除しますか？')) return;
    await deleteInvoice.mutateAsync(invoiceId);
  };

  const handleMarkPaid = async (invoiceId: string) => {
    await updateInvoiceStatus.mutateAsync({ invoiceId, status: 'paid' });
  };

  if (isLoading) return <div className="p-8">読み込み中...</div>;

  const acceptedEstimates = estimates?.filter(e => e.status === 'accepted') || [];

  return (
    <div>
      <ProjectSubNav />
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">{project?.name} - 請求書</h1>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />請求書作成
          </button>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">請求書数</p>
            <p className="text-xl font-bold">{invoices?.length || 0}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">未入金額</p>
            <p className="text-xl font-bold text-orange-600">
              {formatCurrency(invoices?.filter(i => i.status === 'sent' || i.status === 'overdue').reduce((s, i) => s + i.total, 0) || 0)}
            </p>
          </div>
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">入金済額</p>
            <p className="text-xl font-bold text-green-600">
              {formatCurrency(invoices?.filter(i => i.status === 'paid').reduce((s, i) => s + i.total, 0) || 0)}
            </p>
          </div>
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">請求合計</p>
            <p className="text-xl font-bold">
              {formatCurrency(invoices?.reduce((s, i) => s + i.total, 0) || 0)}
            </p>
          </div>
        </div>

        {/* Create Form */}
        {showForm && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h3 className="font-semibold mb-4">請求書の作成</h3>

            {acceptedEstimates.length > 0 && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <label className="block text-sm font-medium text-blue-700 mb-1">見積書から作成</label>
                <select
                  value={estimateId}
                  onChange={e => { if (e.target.value) loadFromEstimate(e.target.value); }}
                  className="px-3 py-2 border rounded-lg text-sm"
                >
                  <option value="">選択してください</option>
                  {acceptedEstimates.map(est => (
                    <option key={est.id} value={est.id}>
                      {est.estimate_number} - {est.client_name} ({formatCurrency(est.total)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">取引先名</label>
                  <input value={clientName} onChange={e => setClientName(e.target.value)} className="w-full px-3 py-2 border rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">件名</label>
                  <input value={subject} onChange={e => setSubject(e.target.value)} className="w-full px-3 py-2 border rounded-lg" required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">取引先住所</label>
                <textarea value={clientAddress} onChange={e => setClientAddress(e.target.value)} className="w-full px-3 py-2 border rounded-lg" rows={2} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">発行日</label>
                  <input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">支払期日</label>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">税率 (%)</label>
                  <input type="number" value={taxRate} onChange={e => setTaxRate(e.target.value)} className="w-full px-3 py-2 border rounded-lg" min="0" max="100" />
                </div>
              </div>

              {/* Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">明細</label>
                  <button type="button" onClick={addItem} className="text-xs bg-gray-100 px-2 py-1 rounded-lg hover:bg-gray-200">行を追加</button>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="text-left px-2 py-2">説明</th>
                      <th className="text-right px-2 py-2 w-20">数量</th>
                      <th className="text-right px-2 py-2 w-28">単価</th>
                      <th className="text-right px-2 py-2 w-28">金額</th>
                      <th className="w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1"><input value={item.description} onChange={e => updateItem(i, 'description', e.target.value)} className="w-full px-2 py-1 border rounded" /></td>
                        <td className="px-2 py-1"><input type="number" value={item.quantity} onChange={e => updateItem(i, 'quantity', Number(e.target.value))} className="w-full px-2 py-1 border rounded text-right" min="0" /></td>
                        <td className="px-2 py-1"><input type="number" value={item.unit_price} onChange={e => updateItem(i, 'unit_price', Number(e.target.value))} className="w-full px-2 py-1 border rounded text-right" min="0" /></td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.amount)}</td>
                        <td className="px-2 py-1"><button type="button" onClick={() => removeItem(i)} className="text-gray-400 hover:text-red-500"><Trash2 size={14} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t"><td colSpan={3} className="text-right px-2 py-2 font-medium">小計</td><td className="text-right px-2 py-2">{formatCurrency(subtotal)}</td><td></td></tr>
                    <tr><td colSpan={3} className="text-right px-2 py-1 text-gray-500">消費税 ({taxRate}%)</td><td className="text-right px-2 py-1">{formatCurrency(taxAmount)}</td><td></td></tr>
                    <tr className="border-t"><td colSpan={3} className="text-right px-2 py-2 font-bold">合計</td><td className="text-right px-2 py-2 font-bold text-lg">{formatCurrency(total)}</td><td></td></tr>
                  </tfoot>
                </table>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">備考</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} className="w-full px-3 py-2 border rounded-lg" rows={2} />
              </div>

              <div className="flex gap-2">
                <button type="submit" disabled={createInvoice.isPending} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  {createInvoice.isPending ? '作成中...' : '作成'}
                </button>
                <button type="button" onClick={resetForm} className="px-4 py-2 border rounded-lg hover:bg-gray-50">キャンセル</button>
              </div>
            </form>
          </div>
        )}

        {/* Invoice Detail Modal */}
        {selectedInvoice && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSelectedInvoice(null)}>
            <div className="bg-white rounded-xl shadow-xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto m-4" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-xl font-bold">請求書 {selectedInvoice.invoice_number}</h2>
                  <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full ${statusColors[selectedInvoice.status]}`}>
                    {statusLabels[selectedInvoice.status]}
                  </span>
                </div>
                <button onClick={() => setSelectedInvoice(null)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                  <p className="text-gray-500">取引先</p>
                  <p className="font-medium">{selectedInvoice.client_name}</p>
                  {selectedInvoice.client_address && <p className="text-gray-600 whitespace-pre-line">{selectedInvoice.client_address}</p>}
                </div>
                <div>
                  <p className="text-gray-500">件名</p>
                  <p className="font-medium">{selectedInvoice.subject}</p>
                  <p className="text-gray-500 mt-2">発行日: {formatDate(selectedInvoice.issue_date)}</p>
                  {selectedInvoice.due_date && <p className="text-gray-500">支払期日: {formatDate(selectedInvoice.due_date)}</p>}
                  {selectedInvoice.paid_at && <p className="text-green-600">入金日: {formatDate(selectedInvoice.paid_at)}</p>}
                </div>
              </div>
              <table className="w-full text-sm mb-4">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-3 py-2">説明</th>
                    <th className="text-right px-3 py-2 w-16">数量</th>
                    <th className="text-right px-3 py-2 w-24">単価</th>
                    <th className="text-right px-3 py-2 w-24">金額</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {selectedInvoice.items?.map((item, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2">{item.description}</td>
                      <td className="px-3 py-2 text-right">{item.quantity}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(item.unit_price)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t"><td colSpan={3} className="text-right px-3 py-2">小計</td><td className="text-right px-3 py-2">{formatCurrency(selectedInvoice.subtotal)}</td></tr>
                  <tr><td colSpan={3} className="text-right px-3 py-1 text-gray-500">消費税 ({selectedInvoice.tax_rate}%)</td><td className="text-right px-3 py-1">{formatCurrency(selectedInvoice.tax_amount)}</td></tr>
                  <tr className="border-t"><td colSpan={3} className="text-right px-3 py-2 font-bold">合計</td><td className="text-right px-3 py-2 font-bold text-lg">{formatCurrency(selectedInvoice.total)}</td></tr>
                </tfoot>
              </table>
              {selectedInvoice.notes && <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">{selectedInvoice.notes}</p>}
            </div>
          </div>
        )}

        {/* Invoices Table */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">請求番号</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">取引先</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">件名</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">発行日</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">支払期日</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">ステータス</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-500">合計</th>
                <th className="px-4 py-3 w-32"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoices?.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-gray-500">請求書がありません</td></tr>
              ) : (
                invoices?.map(invoice => (
                  <tr key={invoice.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-mono">{invoice.invoice_number}</td>
                    <td className="px-4 py-3 text-sm">{invoice.client_name}</td>
                    <td className="px-4 py-3 text-sm">{invoice.subject}</td>
                    <td className="px-4 py-3 text-sm">{formatDate(invoice.issue_date)}</td>
                    <td className="px-4 py-3 text-sm">{invoice.due_date ? formatDate(invoice.due_date) : '-'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full ${statusColors[invoice.status]}`}>
                        {statusLabels[invoice.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium">{formatCurrency(invoice.total)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => setSelectedInvoice(invoice)} className="p-1 text-gray-400 hover:text-blue-600">
                          <Eye size={16} />
                        </button>
                        {invoice.status === 'draft' && (
                          <button
                            onClick={() => updateInvoiceStatus.mutate({ invoiceId: invoice.id, status: 'sent' })}
                            className="p-1 text-gray-400 hover:text-blue-600"
                            title="送信済にする"
                          >
                            <Send size={16} />
                          </button>
                        )}
                        {(invoice.status === 'sent' || invoice.status === 'overdue') && (
                          <button
                            onClick={() => handleMarkPaid(invoice.id)}
                            className="p-1 text-gray-400 hover:text-green-600"
                            title="入金済にする"
                          >
                            <CreditCard size={16} />
                          </button>
                        )}
                        <button onClick={() => handleDelete(invoice.id)} className="p-1 text-gray-400 hover:text-red-600">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
