import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ProjectSubNav from '../components/layout/ProjectSubNav';
import { useProject } from '../hooks/useProjects';
import { useTasks } from '../hooks/useTasks';
import api from '../lib/api';
import { formatCurrency, formatDate } from '../lib/formatters';
import type { RevenueRecord, MonthlySummary } from '../types';

export default function ProjectRevenuePage() {
  const { id } = useParams<{ id: string }>();
  const { data: project } = useProject(id!);
  const { data: tasks } = useTasks(id!);
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [taskId, setTaskId] = useState('');
  const [monthKey, setMonthKey] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const { data: records, isLoading: recordsLoading } = useQuery<RevenueRecord[]>({
    queryKey: ['revenue', id],
    queryFn: async () => {
      const { data } = await api.get('/revenue', { params: { project_id: id } });
      return data;
    },
    enabled: !!id,
  });

  const { data: monthlySummary } = useQuery<MonthlySummary[]>({
    queryKey: ['revenue-monthly', id],
    queryFn: async () => {
      const { data } = await api.get('/revenue/monthly', { params: { project_id: id } });
      return data;
    },
    enabled: !!id,
  });

  const createRevenue = useMutation({
    mutationFn: async (body: { project_id: string; amount: number; description: string; task_id?: string; month_key: string }) => {
      const { data } = await api.post('/revenue', body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revenue', id] });
      queryClient.invalidateQueries({ queryKey: ['revenue-monthly', id] });
      queryClient.invalidateQueries({ queryKey: ['revenue-dashboard'] });
    },
  });

  const deleteRevenue = useMutation({
    mutationFn: async (recordId: string) => {
      await api.delete(`/revenue/${recordId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revenue', id] });
      queryClient.invalidateQueries({ queryKey: ['revenue-monthly', id] });
      queryClient.invalidateQueries({ queryKey: ['revenue-dashboard'] });
    },
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createRevenue.mutateAsync({
      project_id: id!,
      amount: Number(amount),
      description,
      task_id: taskId || undefined,
      month_key: monthKey,
    });
    setAmount('');
    setDescription('');
    setTaskId('');
    setShowForm(false);
  };

  const handleDelete = async (recordId: string) => {
    if (!confirm('この売上記録を削除しますか？')) return;
    await deleteRevenue.mutateAsync(recordId);
  };

  const chartData = monthlySummary
    ?.map(m => ({
      month: m.month_key,
      revenue: Number(m.total_revenue),
    }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12) || [];

  const totalRevenue = records?.reduce((sum, r) => sum + Number(r.amount), 0) || 0;

  if (recordsLoading) return <div className="p-8">読み込み中...</div>;

  return (
    <div>
      <ProjectSubNav />
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">{project?.name} - 売上管理</h1>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />売上記録
          </button>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow p-5">
            <p className="text-sm text-gray-500">累計売上</p>
            <p className="text-2xl font-bold text-green-600">{formatCurrency(totalRevenue)}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-5">
            <p className="text-sm text-gray-500">記録件数</p>
            <p className="text-2xl font-bold">{records?.length || 0}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-5">
            <p className="text-sm text-gray-500">見積売上合計</p>
            <p className="text-2xl font-bold text-blue-600">
              {formatCurrency(tasks?.reduce((sum, t) => sum + t.estimated_revenue, 0) || 0)}
            </p>
          </div>
        </div>

        {/* Chart */}
        {chartData.length > 0 && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">月別売上推移</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis tickFormatter={(v) => `${(v / 10000).toFixed(0)}万`} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Add Revenue Form */}
        {showForm && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h3 className="font-semibold mb-4">売上記録の追加</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">金額</label>
                  <input
                    type="number"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                    min="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">対象月</label>
                  <input
                    type="month"
                    value={monthKey}
                    onChange={e => setMonthKey(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">関連タスク</label>
                  <select value={taskId} onChange={e => setTaskId(e.target.value)} className="w-full px-3 py-2 border rounded-lg">
                    <option value="">なし</option>
                    {tasks?.map(t => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">説明</label>
                <input
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">追加</button>
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">キャンセル</button>
              </div>
            </form>
          </div>
        )}

        {/* Revenue Records Table */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">日時</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">説明</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">対象月</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">記録者</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-500">金額</th>
                <th className="px-4 py-3 w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {records?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-500">売上記録がありません</td>
                </tr>
              ) : (
                records?.map(record => (
                  <tr key={record.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm">{formatDate(record.recorded_at)}</td>
                    <td className="px-4 py-3 text-sm">{record.description}</td>
                    <td className="px-4 py-3 text-sm">{record.month_key}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{record.profiles?.display_name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-right font-medium text-green-600">{formatCurrency(Number(record.amount))}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => handleDelete(record.id)} className="p-1 text-gray-400 hover:text-red-600">
                        <Trash2 size={16} />
                      </button>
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
