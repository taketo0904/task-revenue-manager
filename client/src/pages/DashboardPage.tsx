import { useProjects } from '../hooks/useProjects';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { formatCurrency } from '../lib/formatters';
import { Link } from 'react-router-dom';
import { FolderKanban, TrendingUp, CheckCircle2, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function DashboardPage() {
  const { data: projects, isLoading: projectsLoading } = useProjects();
  const { data: dashboard } = useQuery({
    queryKey: ['revenue-dashboard'],
    queryFn: async () => {
      const { data } = await api.get('/revenue/dashboard');
      return data;
    }
  });

  if (projectsLoading) return <div className="p-8">読み込み中...</div>;

  const monthlyData = dashboard?.monthly?.reduce((acc: any[], m: any) => {
    const existing = acc.find((a: any) => a.month === m.month_key);
    if (existing) {
      existing.revenue += Number(m.total_revenue);
    } else {
      acc.push({ month: m.month_key, revenue: Number(m.total_revenue) });
    }
    return acc;
  }, [])?.sort((a: any, b: any) => a.month.localeCompare(b.month)).slice(-12) || [];

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">ダッシュボード</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><FolderKanban className="text-blue-600" size={24} /></div>
            <div>
              <p className="text-sm text-gray-500">プロジェクト数</p>
              <p className="text-2xl font-bold">{projects?.length || 0}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg"><TrendingUp className="text-green-600" size={24} /></div>
            <div>
              <p className="text-sm text-gray-500">累計売上</p>
              <p className="text-2xl font-bold">{formatCurrency(dashboard?.total || 0)}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg"><CheckCircle2 className="text-purple-600" size={24} /></div>
            <div>
              <p className="text-sm text-gray-500">今月の売上</p>
              <p className="text-2xl font-bold">
                {formatCurrency(
                  monthlyData.length > 0 ? monthlyData[monthlyData.length - 1]?.revenue || 0 : 0
                )}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg"><Clock className="text-orange-600" size={24} /></div>
            <div>
              <p className="text-sm text-gray-500">メンバー数</p>
              <p className="text-2xl font-bold">
                {projects?.reduce((sum, p) => sum + (p.project_members?.length || 0), 0) || 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Revenue Chart */}
      {monthlyData.length > 0 && (
        <div className="bg-white rounded-xl shadow p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">月別売上推移</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(v) => `${(v / 10000).toFixed(0)}万`} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Projects List */}
      <div className="bg-white rounded-xl shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">プロジェクト一覧</h2>
          <Link to="/projects" className="text-blue-600 text-sm hover:underline">すべて表示</Link>
        </div>
        {projects?.length === 0 ? (
          <p className="text-gray-500 text-center py-8">プロジェクトがありません</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects?.slice(0, 6).map(project => (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="border rounded-lg p-4 hover:border-blue-300 hover:shadow-md transition-all"
              >
                <h3 className="font-semibold">{project.name}</h3>
                <p className="text-sm text-gray-500 mt-1 line-clamp-2">{project.description || 'No description'}</p>
                <p className="text-xs text-gray-400 mt-2">
                  {project.project_members?.length || 0} メンバー
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
