import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import type { Task } from '../types';

export function useTasks(projectId: string) {
  return useQuery<Task[]>({
    queryKey: ['tasks', projectId],
    queryFn: async () => {
      const { data } = await api.get('/tasks', { params: { project_id: projectId } });
      return data;
    },
    enabled: !!projectId
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<Task>) => {
      const { data } = await api.post('/tasks', body);
      return data;
    },
    onSuccess: (_, variables) => queryClient.invalidateQueries({ queryKey: ['tasks', variables.project_id] })
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: Partial<Task> & { id: string }) => {
      const { data } = await api.put(`/tasks/${id}`, body);
      return data;
    },
    onSuccess: (data) => queryClient.invalidateQueries({ queryKey: ['tasks', data.project_id] })
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, projectId }: { id: string; projectId: string }) => {
      await api.delete(`/tasks/${id}`);
      return projectId;
    },
    onSuccess: (projectId) => queryClient.invalidateQueries({ queryKey: ['tasks', projectId] })
  });
}
