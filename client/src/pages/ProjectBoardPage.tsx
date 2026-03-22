import { useParams } from 'react-router-dom';
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState } from 'react';
import ProjectSubNav from '../components/layout/ProjectSubNav';
import { useProject } from '../hooks/useProjects';
import { useTasks, useUpdateTask } from '../hooks/useTasks';
import { formatCurrency } from '../lib/formatters';
import type { Task, TaskStatus, TaskPriority } from '../types';

const columns: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'todo', label: '未着手', color: 'bg-gray-200' },
  { id: 'in_progress', label: '進行中', color: 'bg-blue-200' },
  { id: 'done', label: '完了', color: 'bg-green-200' },
];

const priorityColors: Record<TaskPriority, string> = {
  low: 'border-l-gray-400',
  medium: 'border-l-yellow-400',
  high: 'border-l-orange-400',
  urgent: 'border-l-red-500',
};

const priorityLabels: Record<TaskPriority, string> = {
  low: '低',
  medium: '中',
  high: '高',
  urgent: '緊急',
};

function SortableTaskCard({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`bg-white rounded-lg shadow-sm p-3 cursor-grab active:cursor-grabbing border-l-4 ${priorityColors[task.priority]} hover:shadow-md transition-shadow`}
    >
      <h4 className="font-medium text-sm mb-1">{task.title}</h4>
      {task.description && (
        <p className="text-xs text-gray-500 line-clamp-2 mb-2">{task.description}</p>
      )}
      <div className="flex items-center justify-between text-xs text-gray-400">
        <span>{priorityLabels[task.priority]}</span>
        {task.estimated_revenue > 0 && (
          <span className="text-green-600 font-medium">{formatCurrency(task.estimated_revenue)}</span>
        )}
      </div>
      {task.profiles?.display_name && (
        <div className="mt-2 flex items-center gap-1">
          <div className="w-5 h-5 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
            {task.profiles.display_name.charAt(0)}
          </div>
          <span className="text-xs text-gray-500">{task.profiles.display_name}</span>
        </div>
      )}
      {task.due_date && (
        <p className="text-xs text-gray-400 mt-1">期日: {new Date(task.due_date).toLocaleDateString('ja-JP')}</p>
      )}
    </div>
  );
}

export default function ProjectBoardPage() {
  const { id } = useParams<{ id: string }>();
  const { data: project } = useProject(id!);
  const { data: tasks, isLoading } = useTasks(id!);
  const updateTask = useUpdateTask();
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const getTasksByStatus = (status: TaskStatus) =>
    tasks?.filter(t => t.status === status).sort((a, b) => a.sort_order - b.sort_order) || [];

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const activeTask = tasks?.find(t => t.id === active.id);
    if (!activeTask) return;

    // Determine the target column
    let targetStatus: TaskStatus | null = null;

    // Check if dropped over a column
    if (['todo', 'in_progress', 'done'].includes(over.id as string)) {
      targetStatus = over.id as TaskStatus;
    } else {
      // Dropped over another task - find its status
      const overTask = tasks?.find(t => t.id === over.id);
      if (overTask) {
        targetStatus = overTask.status;
      }
    }

    if (targetStatus && targetStatus !== activeTask.status) {
      await updateTask.mutateAsync({
        id: activeTask.id,
        project_id: id!,
        status: targetStatus,
      });
    }
  };

  const activeTask = tasks?.find(t => t.id === activeId);

  if (isLoading) return <div className="p-8">読み込み中...</div>;

  return (
    <div>
      <ProjectSubNav />
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-6">{project?.name} - ボード</h1>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {columns.map(column => {
              const columnTasks = getTasksByStatus(column.id);
              return (
                <div key={column.id} className="flex flex-col">
                  <div className={`${column.color} rounded-t-lg px-4 py-2 flex items-center justify-between`}>
                    <h3 className="font-semibold text-sm">{column.label}</h3>
                    <span className="text-xs bg-white/60 px-2 py-0.5 rounded-full">{columnTasks.length}</span>
                  </div>
                  <div className="bg-gray-50 rounded-b-lg p-3 flex-1 min-h-[200px] space-y-3">
                    <SortableContext items={columnTasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
                      {columnTasks.map(task => (
                        <SortableTaskCard key={task.id} task={task} />
                      ))}
                    </SortableContext>
                    {columnTasks.length === 0 && (
                      <div className="text-center py-8 text-gray-400 text-sm">
                        タスクなし
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <DragOverlay>
            {activeTask && (
              <div className={`bg-white rounded-lg shadow-lg p-3 border-l-4 ${priorityColors[activeTask.priority]} w-80`}>
                <h4 className="font-medium text-sm">{activeTask.title}</h4>
              </div>
            )}
          </DragOverlay>
        </DndContext>

        {/* Summary */}
        {tasks && tasks.length > 0 && (
          <div className="mt-6 grid grid-cols-3 gap-4">
            {columns.map(col => {
              const colTasks = getTasksByStatus(col.id);
              const totalRevenue = colTasks.reduce((sum, t) => sum + t.estimated_revenue, 0);
              return (
                <div key={col.id} className="bg-white rounded-lg shadow p-4 text-center">
                  <p className="text-sm text-gray-500">{col.label}</p>
                  <p className="text-xl font-bold">{colTasks.length}</p>
                  <p className="text-sm text-green-600">{formatCurrency(totalRevenue)}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
