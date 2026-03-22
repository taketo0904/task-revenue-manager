import { Link, useParams, useLocation } from 'react-router-dom';
import { List, Kanban, TrendingUp, FileText, Receipt, MessageSquare, Settings } from 'lucide-react';

export default function ProjectSubNav() {
  const { id } = useParams();
  const location = useLocation();

  const tabs = [
    { path: `/projects/${id}`, label: 'タスク', icon: List },
    { path: `/projects/${id}/board`, label: 'ボード', icon: Kanban },
    { path: `/projects/${id}/revenue`, label: '売上', icon: TrendingUp },
    { path: `/projects/${id}/meetings`, label: '議事録', icon: MessageSquare },
    { path: `/projects/${id}/estimates`, label: '見積書', icon: FileText },
    { path: `/projects/${id}/invoices`, label: '請求書', icon: Receipt },
    { path: `/projects/${id}/settings`, label: '設定', icon: Settings },
  ];

  return (
    <div className="flex gap-1 border-b bg-white px-4 overflow-x-auto">
      {tabs.map(tab => (
        <Link
          key={tab.path}
          to={tab.path}
          className={`flex items-center gap-1.5 px-3 py-2 text-sm border-b-2 transition-colors whitespace-nowrap
            ${location.pathname === tab.path
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          <tab.icon size={16} />
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
