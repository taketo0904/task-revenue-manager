import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Trash2, Edit2, ChevronDown, ChevronRight } from 'lucide-react';
import ProjectSubNav from '../components/layout/ProjectSubNav';
import { useProject } from '../hooks/useProjects';
import { useTasks, useCreateTask, useUpdateTask, useDeleteTask } from '../hooks/useTasks';
import { formatCurrency, formatDate } from '../lib/formatters';
import type { Task, TaskStatus, TaskPriority, TaskCategory } from '../types';

const statusLabels: Record<TaskStatus, string> = {
  todo: '未着手',
  in_progress: '進行中',
  done: '完了',
};

const statusColors: Record<TaskStatus, string> = {
  todo: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-blue-100 text-blue-700',
  done: 'bg-green-100 text-green-700',
};

const priorityLabels: Record<TaskPriority, string> = {
  low: '低',
  medium: '中',
  high: '高',
  urgent: '緊急',
};

const priorityColors: Record<TaskPriority, string> = {
  low: 'bg-gray-100 text-gray-600',
  medium: 'bg-yellow-100 text-yellow-700',
  high: 'bg-orange-100 text-orange-700',
  urgent: 'bg-red-100 text-red-700',
};

const categoryLabels: Record<TaskCategory, string> = {
  development: '開発',
  design: 'デザイン',
  marketing: 'マーケティング',
  sales: '営業',
  management: '管理',
  other: 'その他',
};

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: project } = useProject(id!);
  const { data: tasks, isLoading } = useTasks(id!);
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('development');
  const [dueDate, setDueDate] = useState('');
  const [estimatedRevenue, setEstimatedRevenue] = useState('0');
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setStatus('todo');
    setPriority('medium');
    setCategory('development');
    setDueDate('');
    setEstimatedRevenue('0');
    setEditingTask(null);
    setShowForm(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createTask.mutateAsync({
      project_id: id!,
      title,
      description,
      status,
      priority,
      category,
      due_date: dueDate || null,
      estimated_revenue: Number(estimatedRevenue),
    });
    resetForm();
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    await updateTask.mutateAsync({
      id: editingTask.id,
      project_id: id!,
      title,
      description,
      status,
      priority,
      category,
      due_date: dueDate || null,
      estimated_revenue: Number(estimatedRevenue),
    });
    resetForm();
  };

  const startEdit = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setCategory(task.category);
    setDueDate(task.due_date || '');
    setEstimatedRevenue(String(task.estimated_revenue));
    setShowForm(true);
  };

  const handleDelete = async (taskId: string) => {
    if (!confirm('このタスクを削除しますか？')) return;
    await deleteTask.mutateAsync({ id: taskId, projectId: id! });
  };

  const handleStatusChange = async (task: Task, newStatus: TaskStatus) => {
    await updateTask.mutateAsync({
      id: task.id,
      project_id: id!,
      status: newStatus,
    });
  };

  const toggleExpand = (taskId: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const rootTasks = tasks?.filter(t => !t.parent_id).sort((a, b) => a.sort_order - b.sort_order) || [];
  const childTasks = (parentId: string) => tasks?.filter(t => t.parent_id === parentId).sort((a, b) => a.sort_order - b.sort_order) || [];

  if (isLoading) return <div className="p-8">読み込み中...</div>;

  return (
    <div>
      <ProjectSubNav />
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">{project?.name}</h1>
            <p className="text-sm text-gray-500 mt-1">{project?.description}</p>
          </div>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />タスク追加
          </button>
        </div>

        {/* Task Form */}
        {showForm && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h3 className="font-semibold mb-4">{editingTask ? 'タスク編集' : '新規タスク'}</h3>
            <form onSubmit={editingTask ? handleUpdate : handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">タイトル</label>
                  <input value={title} onChange={e => setTitle(e.target.value)} className="w-full px-3 py-2 border rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">カテゴリ</label>
                  <select value={category} onChange={e => setCategory(e.target.value as TaskCategory)} className="w-full px-3 py-2 border rounded-lg">
                    {Object.entries(categoryLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">説明</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full px-3 py-2 border rounded-lg" rows={2} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">ステータス</label>
                  <select value={status} onChange={e => setStatus(e.target.value as TaskStatus)} className="w-full px-3 py-2 border rounded-lg">
                    {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">優先度</label>
                  <select value={priority} onChange={e => setPriority(e.target.value as TaskPriority)} className="w-full px-3 py-2 border rounded-lg">
                    {Object.entries(priorityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">期日</label>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">見積売上</label>
                  <input type="number" value={estimatedRevenue} onChange={e => setEstimatedRevenue(e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                  {editingTask ? '更新' : '作成'}
                </button>
                <button type="button" onClick={resetForm} className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                  キャンセル
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Task Table */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">タスク</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 w-24">ステータス</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 w-20">優先度</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 w-24">カテゴリ</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 w-28">担当者</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500 w-28">期日</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-500 w-28">見積売上</th>
                <th className="px-4 py-3 text-sm font-medium text-gray-500 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rootTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-500">タスクがありません</td>
                </tr>
              ) : (
                rootTasks.map(task => (
                  <>
                    <TaskRow
                      key={task.id}
                      task={task}
                      hasChildren={childTasks(task.id).length > 0}
                      expanded={expandedTasks.has(task.id)}
                      onToggle={() => toggleExpand(task.id)}
                      onEdit={() => startEdit(task)}
                      onDelete={() => handleDelete(task.id)}
                      onStatusChange={(s) => handleStatusChange(task, s)}
                      indent={0}
                    />
                    {expandedTasks.has(task.id) && childTasks(task.id).map(child => (
                      <TaskRow
                        key={child.id}
                        task={child}
                        hasChildren={false}
                        expanded={false}
                        onToggle={() => {}}
                        onEdit={() => startEdit(child)}
                        onDelete={() => handleDelete(child.id)}
                        onStatusChange={(s) => handleStatusChange(child, s)}
                        indent={1}
                      />
                    ))}
                  </>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Summary */}
        {tasks && tasks.length > 0 && (
          <div className="mt-4 flex gap-6 text-sm text-gray-500">
            <span>合計: {tasks.length} タスク</span>
            <span>完了: {tasks.filter(t => t.status === 'done').length}</span>
            <span>見積売上合計: {formatCurrency(tasks.reduce((sum, t) => sum + t.estimated_revenue, 0))}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function TaskRow({
  task, hasChildren, expanded, onToggle, onEdit, onDelete, onStatusChange, indent
}: {
  task: Task;
  hasChildren: boolean;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (s: TaskStatus) => void;
  indent: number;
}) {
  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3">
        <div className="flex items-center gap-1" style={{ paddingLeft: `${indent * 24}px` }}>
          {hasChildren ? (
            <button onClick={onToggle} className="p-0.5 hover:bg-gray-200 rounded">
              {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          ) : (
            <span className="w-5" />
          )}
          <span className="font-medium text-sm">{task.title}</span>
        </div>
      </td>
      <td className="px-4 py-3">
        <select
          value={task.status}
          onChange={e => onStatusChange(e.target.value as TaskStatus)}
          className={`text-xs px-2 py-1 rounded-full border-0 ${statusColors[task.status]}`}
        >
          {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </td>
      <td className="px-4 py-3">
        <span className={`text-xs px-2 py-1 rounded-full ${priorityColors[task.priority]}`}>
          {priorityLabels[task.priority]}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-gray-600">{categoryLabels[task.category]}</td>
      <td className="px-4 py-3 text-sm text-gray-600">{task.profiles?.display_name || '-'}</td>
      <td className="px-4 py-3 text-sm text-gray-600">{task.due_date ? formatDate(task.due_date) : '-'}</td>
      <td className="px-4 py-3 text-sm text-right">{formatCurrency(task.estimated_revenue)}</td>
      <td className="px-4 py-3">
        <div className="flex gap-1">
          <button onClick={onEdit} className="p-1 text-gray-400 hover:text-blue-600 rounded">
            <Edit2 size={16} />
          </button>
          <button onClick={onDelete} className="p-1 text-gray-400 hover:text-red-600 rounded">
            <Trash2 size={16} />
          </button>
        </div>
      </td>
    </tr>
  );
}
