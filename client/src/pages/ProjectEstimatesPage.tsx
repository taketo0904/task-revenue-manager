import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Eye, Send } from 'lucide-react';
import ProjectSubNav from '../components/layout/ProjectSubNav';
import { useProject } from '../hooks/useProjects';
import { useTasks } from '../hooks/useTasks';
import api from '../lib/api';
import { formatCurrency, formatDate } from '../lib/formatters';
import type { Estimate, EstimateItem, EstimateStatus } from '../types';

const statusLabels: Record<EstimateStatus, string> = {
  draft: '下書き',
  sent: '送信済',
  accepted: '承認済',
  rejected: '却下',
};

const statusColors: Record<EstimateStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-100 text-blue-700',
  accepted: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

export default function ProjectEstimatesPage() {
  const { id } = useParams<{ id: string }>();
  const { data: project } = useProject(id!);
  const { data: tasks } = useTasks(id!);
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [selectedEstimate, setSelectedEstimate] = useState<Estimate | null>(null);

  // Form state
  const [clientName, setClientName] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [subject, setSubject] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [validUntil, setValidUntil] = useState('');
  const [taxRate, setTaxRate] = useState('10');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<EstimateItem[]>([
    { description: '', quantity: 1, unit_price: 0, amount: 0, sort_order: 0 },
  ]);

  const { data: estimates, isLoading } = useQuery<Estimate[]>({
    queryKey: ['estimates', id],
    queryFn: async () => {
      const { data } = await api.get('/estimates', { params: { project_id: id } });
      return data;
    },
    enabled: !!id,
  });

  const createEstimate = useMutation({
    mutationFn: async (body: any) => {
      const { data } = await api.post('/estimates', body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estimates', id] });
      resetForm();
    },
  });

  const updateEstimateStatus = useMutation({
    mutationFn: async ({ estimateId, status }: { estimateId: string; status: EstimateStatus }) => {
      const { data } = await api.put(`/estimates/${estimateId}`, { status });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['estimates', id] }),
  });

  const deleteEstimate = useMutation({
    mutationFn: async (estimateId: string) => {
      await api.delete(`/estimates/${estimateId}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['estimates', id] }),
  });

  const resetForm = () => {
    setClientName('');
    setClientAddress('');
    setSubject('');
    setIssueDate(new Date().toISOString().split('T')[0]);
    setValidUntil('');
    setTaxRate('10');
    setNotes('');
    setItems([{ description: '', quantity: 1, unit_price: 0, amount: 0, sort_order: 0 }]);
    setShowForm(false);
  };

  const updateItem = (index: number, field: keyof EstimateItem, value: any) => {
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

  const addTaskAsItem = (taskId: string) => {
    const task = tasks?.find(t => t.id === taskId);
    if (!task) return;
    setItems([...items, {
      task_id: taskId,
      description: task.title,
      quantity: 1,
      unit_price: task.estimated_revenue,
      amount: task.estimated_revenue,
      sort_order: items.length,
    }]);
  };

  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const taxAmount = Math.floor(subtotal * Number(taxRate) / 100);
  const total = subtotal + taxAmount;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createEstimate.mutateAsync({
      project_id: id,
      client_name: clientName,
      client_address: clientAddress,
      subject,
      issue_date: issueDate,
      valid_until: validUntil || null,
      tax_rate: Number(taxRate),
      notes,
      items: items.filter(i => i.description),
    });
  };

  const handleDelete = async (estimateId: string) => {
    if (!confirm('この見積書を削除しますか？')) return;
    await deleteEstimate.mutateAsync(estimateId);
  };

  if (isLoading) return <div className="p-8">読み込み中...</div>;

  return (
    <div>
      <ProjectSubNav />
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">{project?.name} - 見積書</h1>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />見積書作成
          </button>
        </div>

        {/* Create Form */}
        {showForm && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h3 className="font-semibold mb-4">見積書の作成</h3>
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">有効期限</label>
                  <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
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
                  <div className="flex gap-2">
                    {tasks && tasks.length > 0 && (
                      <select
                        onChange={e => { if (e.target.value) addTaskAsItem(e.target.value); e.target.value = ''; }}
                        className="text-xs px-2 py-1 border rounded-lg"
                      >
                        <option value="">タスクから追加</option>
                        {tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                      </select>
                    )}
                    <button type="button" onClick={addItem} className="text-xs bg-gray-100 px-2 py-1 rounded-lg hover:bg-gray-200">
                      行を追加
                    </button>
                  </div>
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
                        <td className="px-2 py-1">
                          <input value={item.description} onChange={e => updateItem(i, 'description', e.target.value)} className="w-full px-2 py-1 border rounded" />
                        </td>
                        <td className="px-2 py-1">
                          <input type="number" value={item.quantity} onChange={e => updateItem(i, 'quantity', Number(e.target.value))} className="w-full px-2 py-1 border rounded text-right" min="0" />
                        </td>
                        <td className="px-2 py-1">
                          <input type="number" value={item.unit_price} onChange={e => updateItem(i, 'unit_price', Number(e.target.value))} className="w-full px-2 py-1 border rounded text-right" min="0" />
                        </td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.amount)}</td>
                        <td className="px-2 py-1">
                          <button type="button" onClick={() => removeItem(i)} className="text-gray-400 hover:text-red-500">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t">
                      <td colSpan={3} className="text-right px-2 py-2 font-medium">小計</td>
                      <td className="text-right px-2 py-2">{formatCurrency(subtotal)}</td>
                      <td></td>
                    </tr>
                    <tr>
                      <td colSpan={3} className="text-right px-2 py-1 text-gray-500">消費税 ({taxRate}%)</td>
                      <td className="text-right px-2 py-1">{formatCurrency(taxAmount)}</td>
                      <td></td>
                    </tr>
                    <tr className="border-t">
                      <td colSpan={3} className="text-right px-2 py-2 font-bold">合計</td>
                      <td className="text-right px-2 py-2 font-bold text-lg">{formatCurrency(total)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">備考</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} className="w-full px-3 py-2 border rounded-lg" rows={2} />
              </div>

              <div className="flex gap-2">
                <button type="submit" disabled={createEstimate.isPending} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  {createEstimate.isPending ? '作成中...' : '作成'}
                </button>
                <button type="button" onClick={resetForm} className="px-4 py-2 border rounded-lg hover:bg-gray-50">キャンセル</button>
              </div>
            </form>
          </div>
        )}

        {/* Estimate Detail Modal */}
        {selectedEstimate && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSelectedEstimate(null)}>
            <div className="bg-white rounded-xl shadow-xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto m-4" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-xl font-bold">見積書 {selectedEstimate.estimate_number}</h2>
                  <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full ${statusColors[selectedEstimate.status]}`}>
                    {statusLabels[selectedEstimate.status]}
                  </span>
                </div>
                <button onClick={() => setSelectedEstimate(null)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                  <p className="text-gray-500">取引先</p>
                  <p className="font-medium">{selectedEstimate.client_name}</p>
                  {selectedEstimate.client_address && <p className="text-gray-600 whitespace-pre-line">{selectedEstimate.client_address}</p>}
                </div>
                <div>
                  <p className="text-gray-500">件名</p>
                  <p className="font-medium">{selectedEstimate.subject}</p>
                  <p className="text-gray-500 mt-2">発行日: {formatDate(selectedEstimate.issue_date)}</p>
                  {selectedEstimate.valid_until && <p className="text-gray-500">有効期限: {formatDate(selectedEstimate.valid_until)}</p>}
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
                  {selectedEstimate.items?.map((item, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2">{item.description}</td>
                      <td className="px-3 py-2 text-right">{item.quantity}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(item.unit_price)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t"><td colSpan={3} className="text-right px-3 py-2">小計</td><td className="text-right px-3 py-2">{formatCurrency(selectedEstimate.subtotal)}</td></tr>
                  <tr><td colSpan={3} className="text-right px-3 py-1 text-gray-500">消費税 ({selectedEstimate.tax_rate}%)</td><td className="text-right px-3 py-1">{formatCurrency(selectedEstimate.tax_amount)}</td></tr>
                  <tr className="border-t"><td colSpan={3} className="text-right px-3 py-2 font-bold">合計</td><td className="text-right px-3 py-2 font-bold text-lg">{formatCurrency(selectedEstimate.total)}</td></tr>
                </tfoot>
              </table>
              {selectedEstimate.notes && <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">{selectedEstimate.notes}</p>}
            </div>
          </div>
        )}

        {/* Estimates List */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">見積番号</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">取引先</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">件名</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">発行日</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">ステータス</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-500">合計</th>
                <th className="px-4 py-3 w-28"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {estimates?.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-500">見積書がありません</td></tr>
              ) : (
                estimates?.map(estimate => (
                  <tr key={estimate.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-mono">{estimate.estimate_number}</td>
                    <td className="px-4 py-3 text-sm">{estimate.client_name}</td>
                    <td className="px-4 py-3 text-sm">{estimate.subject}</td>
                    <td className="px-4 py-3 text-sm">{formatDate(estimate.issue_date)}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full ${statusColors[estimate.status]}`}>
                        {statusLabels[estimate.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium">{formatCurrency(estimate.total)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => setSelectedEstimate(estimate)} className="p-1 text-gray-400 hover:text-blue-600">
                          <Eye size={16} />
                        </button>
                        {estimate.status === 'draft' && (
                          <button
                            onClick={() => updateEstimateStatus.mutate({ estimateId: estimate.id, status: 'sent' })}
                            className="p-1 text-gray-400 hover:text-green-600"
                            title="送信済にする"
                          >
                            <Send size={16} />
                          </button>
                        )}
                        <button onClick={() => handleDelete(estimate.id)} className="p-1 text-gray-400 hover:text-red-600">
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
