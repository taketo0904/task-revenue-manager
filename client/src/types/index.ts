export type ProjectRole = 'admin' | 'manager' | 'member';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskCategory = 'development' | 'design' | 'marketing' | 'sales' | 'management' | 'other';
export type EstimateStatus = 'draft' | 'sent' | 'accepted' | 'rejected';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
export type ProposalStatus = 'pending' | 'approved' | 'rejected' | 'partial';

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  admin_id: string;
  is_archived: boolean;
  created_at: string;
  project_members?: ProjectMember[];
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: ProjectRole;
  joined_at: string;
  profiles?: Profile;
}

export interface Task {
  id: string;
  project_id: string;
  parent_id: string | null;
  title: string;
  description: string;
  assignee_id: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  due_date: string | null;
  start_date: string | null;
  estimated_revenue: number;
  sort_order: number;
  level: number;
  completed_at: string | null;
  created_by: string;
  created_at: string;
  profiles?: Profile;
}

export interface RevenueRecord {
  id: string;
  project_id: string;
  task_id: string | null;
  amount: number;
  recorded_by: string;
  recorded_at: string;
  description: string;
  month_key: string;
  profiles?: { display_name: string };
}

export interface MonthlySummary {
  project_id: string;
  month_key: string;
  record_count: number;
  total_revenue: number;
}

export interface MeetingLog {
  id: string;
  project_id: string;
  title: string;
  content: string;
  format: string;
  source: string;
  uploaded_by: string;
  uploaded_at: string;
  profiles?: { display_name: string };
}

export interface TaskProposal {
  id: string;
  project_id: string;
  meeting_log_id: string | null;
  status: ProposalStatus;
  summary: string;
  proposed_changes: ProposedChange[];
  created_by: string;
  created_at: string;
  meeting_logs?: { title: string };
  profiles?: { display_name: string };
}

export interface ProposedChange {
  id: string;
  type: 'add' | 'update' | 'delete';
  entity: 'task';
  data: any;
  reason: string;
  accepted?: boolean;
}

export interface Estimate {
  id: string;
  project_id: string;
  estimate_number: string;
  client_name: string;
  client_address: string;
  subject: string;
  status: EstimateStatus;
  issue_date: string;
  valid_until: string | null;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  notes: string;
  items?: EstimateItem[];
}

export interface EstimateItem {
  id?: string;
  estimate_id?: string;
  task_id?: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
  sort_order: number;
}

export interface Invoice {
  id: string;
  project_id: string;
  estimate_id: string | null;
  invoice_number: string;
  client_name: string;
  client_address: string;
  subject: string;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string | null;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  notes: string;
  paid_at: string | null;
  items?: InvoiceItem[];
}

export interface InvoiceItem {
  id?: string;
  invoice_id?: string;
  task_id?: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
  sort_order: number;
}

export interface SlackAccount {
  id: string;
  workspace_name: string;
  workspace_id: string;
  team_name: string;
  created_at: string;
}

export interface SlackMessage {
  id: string;
  slack_account_id: string;
  project_id: string | null;
  channel_id: string;
  channel_name: string;
  message_ts: string;
  message_text: string;
  author_name: string;
  saved_by: string;
  saved_at: string;
  linked_task_id: string | null;
  slack_accounts?: { workspace_name: string };
}
