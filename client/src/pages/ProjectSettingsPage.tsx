import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Trash2, Save, AlertTriangle } from 'lucide-react';
import ProjectSubNav from '../components/layout/ProjectSubNav';
import { useProject } from '../hooks/useProjects';
import { useAuth } from '../hooks/useAuth';
import api from '../lib/api';
import { formatDate } from '../lib/formatters';
import type { ProjectMember, ProjectRole } from '../types';

const roleLabels: Record<ProjectRole, string> = {
  admin: '管理者',
  manager: 'マネージャー',
  member: 'メンバー',
};

export default function ProjectSettingsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: project, isLoading } = useProject(id!);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<ProjectRole>('member');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (project) {
      setName(project.name);
      setDescription(project.description);
    }
  }, [project]);

  const { data: members } = useQuery<ProjectMember[]>({
    queryKey: ['project-members', id],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${id}/members`);
      return data;
    },
    enabled: !!id,
  });

  const updateProject = useMutation({
    mutationFn: async (body: { name: string; description: string }) => {
      const { data } = await api.put(`/projects/${id}`, body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', id] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const inviteMember = useMutation({
    mutationFn: async (body: { email: string; role: ProjectRole }) => {
      const { data } = await api.post(`/projects/${id}/members`, body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-members', id] });
      setInviteEmail('');
    },
  });

  const updateMemberRole = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: ProjectRole }) => {
      const { data } = await api.put(`/projects/${id}/members/${memberId}`, { role });
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project-members', id] }),
  });

  const removeMember = useMutation({
    mutationFn: async (memberId: string) => {
      await api.delete(`/projects/${id}/members/${memberId}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project-members', id] }),
  });

  const archiveProject = useMutation({
    mutationFn: async () => {
      const { data } = await api.put(`/projects/${id}`, { is_archived: true });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      navigate('/projects');
    },
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProject.mutateAsync({ name, description });
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    await inviteMember.mutateAsync({ email: inviteEmail, role: inviteRole });
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('このメンバーを削除しますか？')) return;
    await removeMember.mutateAsync(memberId);
  };

  const handleArchive = async () => {
    if (!confirm('このプロジェクトをアーカイブしますか？この操作は元に戻せます。')) return;
    await archiveProject.mutateAsync();
  };

  const isAdmin = project?.admin_id === user?.id;

  if (isLoading) return <div className="p-8">読み込み中...</div>;

  return (
    <div>
      <ProjectSubNav />
      <div className="p-6 max-w-3xl">
        <h1 className="text-2xl font-bold mb-6">プロジェクト設定</h1>

        {/* Project Info */}
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">基本情報</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">プロジェクト名</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg"
                required
                disabled={!isAdmin}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">説明</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg"
                rows={3}
                disabled={!isAdmin}
              />
            </div>
            {isAdmin && (
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={updateProject.isPending}
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  <Save size={16} />
                  {updateProject.isPending ? '保存中...' : '保存'}
                </button>
                {saved && <span className="text-green-600 text-sm">保存しました</span>}
              </div>
            )}
          </form>
        </div>

        {/* Members */}
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">メンバー管理</h2>

          {/* Invite Form */}
          {isAdmin && (
            <form onSubmit={handleInvite} className="flex gap-2 mb-6">
              <input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="メールアドレスで招待"
                className="flex-1 px-3 py-2 border rounded-lg"
                required
              />
              <select
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value as ProjectRole)}
                className="px-3 py-2 border rounded-lg"
              >
                <option value="member">メンバー</option>
                <option value="manager">マネージャー</option>
                <option value="admin">管理者</option>
              </select>
              <button
                type="submit"
                disabled={inviteMember.isPending}
                className="flex items-center gap-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                <UserPlus size={16} />
                {inviteMember.isPending ? '招待中...' : '招待'}
              </button>
            </form>
          )}

          {inviteMember.isError && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">
              招待に失敗しました。メールアドレスを確認してください。
            </div>
          )}

          {/* Members List */}
          <div className="divide-y">
            {members?.map(member => (
              <div key={member.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-medium">
                    {member.profiles?.display_name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{member.profiles?.display_name || 'Unknown'}</p>
                    <p className="text-xs text-gray-500">{member.profiles?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {isAdmin && member.user_id !== user?.id ? (
                    <>
                      <select
                        value={member.role}
                        onChange={e => updateMemberRole.mutate({ memberId: member.id, role: e.target.value as ProjectRole })}
                        className="text-sm px-2 py-1 border rounded-lg"
                      >
                        {Object.entries(roleLabels).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleRemoveMember(member.id)}
                        className="p-1 text-gray-400 hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  ) : (
                    <span className="text-sm text-gray-500 bg-gray-100 px-2 py-1 rounded">
                      {roleLabels[member.role]}
                      {member.user_id === user?.id && ' (自分)'}
                    </span>
                  )}
                  <span className="text-xs text-gray-400">{formatDate(member.joined_at)}</span>
                </div>
              </div>
            ))}
            {(!members || members.length === 0) && (
              <p className="text-gray-500 text-center py-6">メンバーがいません</p>
            )}
          </div>
        </div>

        {/* Danger Zone */}
        {isAdmin && (
          <div className="bg-white rounded-xl shadow p-6 border border-red-200">
            <h2 className="text-lg font-semibold text-red-600 mb-4 flex items-center gap-2">
              <AlertTriangle size={20} />
              危険な操作
            </h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-sm">プロジェクトのアーカイブ</p>
                <p className="text-xs text-gray-500">プロジェクトをアーカイブします。データは保持されます。</p>
              </div>
              <button
                onClick={handleArchive}
                className="bg-red-100 text-red-700 px-4 py-2 rounded-lg hover:bg-red-200 text-sm"
              >
                アーカイブ
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
