import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, FileText, Check, X, ChevronDown, ChevronRight } from 'lucide-react';
import ProjectSubNav from '../components/layout/ProjectSubNav';
import { useProject } from '../hooks/useProjects';
import api from '../lib/api';
import { formatDateTime } from '../lib/formatters';
import type { MeetingLog, TaskProposal, ProposedChange } from '../types';

export default function ProjectMeetingsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: project } = useProject(id!);
  const queryClient = useQueryClient();

  const [showUploadForm, setShowUploadForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [expandedMeeting, setExpandedMeeting] = useState<string | null>(null);
  const [expandedProposal, setExpandedProposal] = useState<string | null>(null);

  const { data: meetings, isLoading } = useQuery<MeetingLog[]>({
    queryKey: ['meetings', id],
    queryFn: async () => {
      const { data } = await api.get('/meetings', { params: { project_id: id } });
      return data;
    },
    enabled: !!id,
  });

  const { data: proposals } = useQuery<TaskProposal[]>({
    queryKey: ['proposals', id],
    queryFn: async () => {
      const { data } = await api.get('/proposals', { params: { project_id: id } });
      return data;
    },
    enabled: !!id,
  });

  const uploadMeeting = useMutation({
    mutationFn: async (body: { project_id: string; title: string; content: string }) => {
      const { data } = await api.post('/meetings', body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meetings', id] });
      queryClient.invalidateQueries({ queryKey: ['proposals', id] });
    },
  });

  const generateProposal = useMutation({
    mutationFn: async (meetingId: string) => {
      const { data } = await api.post('/proposals/generate', {
        project_id: id,
        meeting_log_id: meetingId,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proposals', id] });
    },
  });

  const approveProposal = useMutation({
    mutationFn: async ({ proposalId, acceptedIds }: { proposalId: string; acceptedIds: string[] }) => {
      const { data } = await api.post(`/proposals/${proposalId}/approve`, { accepted_ids: acceptedIds });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proposals', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks', id] });
    },
  });

  const rejectProposal = useMutation({
    mutationFn: async (proposalId: string) => {
      const { data } = await api.post(`/proposals/${proposalId}/reject`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proposals', id] });
    },
  });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    await uploadMeeting.mutateAsync({ project_id: id!, title, content });
    setTitle('');
    setContent('');
    setShowUploadForm(false);
  };

  const handleApproveAll = async (proposal: TaskProposal) => {
    const allIds = proposal.proposed_changes.map(c => c.id);
    await approveProposal.mutateAsync({ proposalId: proposal.id, acceptedIds: allIds });
  };

  const handleReject = async (proposalId: string) => {
    await rejectProposal.mutateAsync(proposalId);
  };

  const statusLabels: Record<string, string> = {
    pending: '保留中',
    approved: '承認済',
    rejected: '却下',
    partial: '一部承認',
  };

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
    partial: 'bg-blue-100 text-blue-700',
  };

  const changeTypeLabels: Record<string, string> = {
    add: '追加',
    update: '更新',
    delete: '削除',
  };

  if (isLoading) return <div className="p-8">読み込み中...</div>;

  return (
    <div>
      <ProjectSubNav />
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">{project?.name} - 議事録</h1>
          <button
            onClick={() => setShowUploadForm(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />議事録を追加
          </button>
        </div>

        {/* Upload Form */}
        {showUploadForm && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h3 className="font-semibold mb-4">議事録の追加</h3>
            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">タイトル</label>
                <input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                  required
                  placeholder="例: 第3回プロジェクト定例会"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">内容</label>
                <textarea
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
                  rows={12}
                  required
                  placeholder="議事録の内容をここに貼り付けてください..."
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={uploadMeeting.isPending} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  {uploadMeeting.isPending ? '送信中...' : '追加'}
                </button>
                <button type="button" onClick={() => setShowUploadForm(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                  キャンセル
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Meetings List */}
          <div>
            <h2 className="text-lg font-semibold mb-4">議事録一覧</h2>
            {meetings?.length === 0 ? (
              <div className="bg-white rounded-xl shadow p-8 text-center text-gray-500">
                議事録がありません
              </div>
            ) : (
              <div className="space-y-3">
                {meetings?.map(meeting => (
                  <div key={meeting.id} className="bg-white rounded-xl shadow">
                    <div
                      className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-gray-50"
                      onClick={() => setExpandedMeeting(expandedMeeting === meeting.id ? null : meeting.id)}
                    >
                      <div className="flex items-center gap-2">
                        <FileText size={16} className="text-gray-400" />
                        <div>
                          <h4 className="font-medium text-sm">{meeting.title}</h4>
                          <p className="text-xs text-gray-500">
                            {formatDateTime(meeting.uploaded_at)} - {meeting.profiles?.display_name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            generateProposal.mutate(meeting.id);
                          }}
                          disabled={generateProposal.isPending}
                          className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded hover:bg-purple-200 disabled:opacity-50"
                        >
                          {generateProposal.isPending ? '生成中...' : 'タスク提案を生成'}
                        </button>
                        {expandedMeeting === meeting.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </div>
                    </div>
                    {expandedMeeting === meeting.id && (
                      <div className="px-4 pb-4 border-t">
                        <pre className="text-sm text-gray-700 whitespace-pre-wrap mt-3 bg-gray-50 p-3 rounded-lg max-h-64 overflow-y-auto">
                          {meeting.content}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Proposals List */}
          <div>
            <h2 className="text-lg font-semibold mb-4">タスク提案</h2>
            {proposals?.length === 0 ? (
              <div className="bg-white rounded-xl shadow p-8 text-center text-gray-500">
                タスク提案がありません
              </div>
            ) : (
              <div className="space-y-3">
                {proposals?.map(proposal => (
                  <div key={proposal.id} className="bg-white rounded-xl shadow">
                    <div
                      className="px-4 py-3 cursor-pointer hover:bg-gray-50"
                      onClick={() => setExpandedProposal(expandedProposal === proposal.id ? null : proposal.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium text-sm">{proposal.summary || 'タスク提案'}</h4>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[proposal.status]}`}>
                              {statusLabels[proposal.status]}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {formatDateTime(proposal.created_at)}
                            {proposal.meeting_logs && ` - ${proposal.meeting_logs.title}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-gray-400">{proposal.proposed_changes?.length || 0} 件</span>
                          {expandedProposal === proposal.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </div>
                      </div>
                    </div>
                    {expandedProposal === proposal.id && (
                      <div className="px-4 pb-4 border-t">
                        <div className="mt-3 space-y-2">
                          {proposal.proposed_changes?.map((change: ProposedChange) => (
                            <div key={change.id} className="bg-gray-50 rounded-lg p-3">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-xs px-1.5 py-0.5 rounded ${
                                  change.type === 'add' ? 'bg-green-100 text-green-700' :
                                  change.type === 'update' ? 'bg-blue-100 text-blue-700' :
                                  'bg-red-100 text-red-700'
                                }`}>
                                  {changeTypeLabels[change.type]}
                                </span>
                                <span className="text-sm font-medium">{change.data?.title || '-'}</span>
                              </div>
                              <p className="text-xs text-gray-500">{change.reason}</p>
                            </div>
                          ))}
                        </div>

                        {proposal.status === 'pending' && (
                          <div className="mt-4 flex gap-2">
                            <button
                              onClick={() => handleApproveAll(proposal)}
                              disabled={approveProposal.isPending}
                              className="flex items-center gap-1 bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700 disabled:opacity-50"
                            >
                              <Check size={14} />すべて承認
                            </button>
                            <button
                              onClick={() => handleReject(proposal.id)}
                              disabled={rejectProposal.isPending}
                              className="flex items-center gap-1 bg-red-100 text-red-700 px-3 py-1.5 rounded-lg text-sm hover:bg-red-200 disabled:opacity-50"
                            >
                              <X size={14} />却下
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
