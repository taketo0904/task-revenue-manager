-- ====================================
-- Task Revenue Manager - Database Schema
-- ====================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ====================================
-- 1. Profiles (extends Supabase auth.users)
-- ====================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, display_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ====================================
-- 2. Projects
-- ====================================
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  admin_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ====================================
-- 3. Project Members with Roles
-- ====================================
CREATE TYPE project_role AS ENUM ('admin', 'manager', 'member');

CREATE TABLE project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role project_role NOT NULL DEFAULT 'member',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(project_id, user_id)
);

CREATE INDEX idx_project_members_project ON project_members(project_id);
CREATE INDEX idx_project_members_user ON project_members(user_id);

-- ====================================
-- 4. Tasks
-- ====================================
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'done');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE task_category AS ENUM ('development', 'design', 'marketing', 'sales', 'management', 'other');

CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  assignee_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status task_status NOT NULL DEFAULT 'todo',
  priority task_priority NOT NULL DEFAULT 'medium',
  category task_category DEFAULT 'other',
  due_date DATE,
  start_date DATE,
  estimated_revenue NUMERIC(12, 0) DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX idx_tasks_status ON tasks(project_id, status);
CREATE INDEX idx_tasks_parent ON tasks(parent_id);

-- ====================================
-- 5. Revenue Records
-- ====================================
CREATE TABLE revenue_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  amount NUMERIC(12, 0) NOT NULL,
  recorded_by UUID NOT NULL REFERENCES profiles(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  description TEXT DEFAULT '',
  month_key TEXT NOT NULL
);

CREATE INDEX idx_revenue_project ON revenue_records(project_id);
CREATE INDEX idx_revenue_month ON revenue_records(month_key);
CREATE INDEX idx_revenue_project_month ON revenue_records(project_id, month_key);

-- ====================================
-- 6. Meeting Logs (議事録)
-- ====================================
CREATE TABLE meeting_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'text',
  source TEXT DEFAULT 'manual',
  uploaded_by UUID NOT NULL REFERENCES profiles(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_meeting_logs_project ON meeting_logs(project_id);

-- ====================================
-- 7. Task Proposals (議事録からのタスク提案)
-- ====================================
CREATE TYPE proposal_status AS ENUM ('pending', 'approved', 'rejected', 'partial');

CREATE TABLE task_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  meeting_log_id UUID REFERENCES meeting_logs(id) ON DELETE SET NULL,
  status proposal_status NOT NULL DEFAULT 'pending',
  summary TEXT DEFAULT '',
  proposed_changes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_proposals_project ON task_proposals(project_id);

-- ====================================
-- 8. Estimates (見積書)
-- ====================================
CREATE TYPE estimate_status AS ENUM ('draft', 'sent', 'accepted', 'rejected');

CREATE TABLE estimates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  estimate_number TEXT NOT NULL,
  client_name TEXT NOT NULL DEFAULT '',
  client_address TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  status estimate_status NOT NULL DEFAULT 'draft',
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  subtotal NUMERIC(12, 0) NOT NULL DEFAULT 0,
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
  tax_amount NUMERIC(12, 0) NOT NULL DEFAULT 0,
  total NUMERIC(12, 0) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE estimate_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_id UUID NOT NULL REFERENCES estimates(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(12, 0) NOT NULL DEFAULT 0,
  amount NUMERIC(12, 0) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_estimates_project ON estimates(project_id);

-- ====================================
-- 9. Invoices (請求書)
-- ====================================
CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'cancelled');

CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  estimate_id UUID REFERENCES estimates(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  client_name TEXT NOT NULL DEFAULT '',
  client_address TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  status invoice_status NOT NULL DEFAULT 'draft',
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  subtotal NUMERIC(12, 0) NOT NULL DEFAULT 0,
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
  tax_amount NUMERIC(12, 0) NOT NULL DEFAULT 0,
  total NUMERIC(12, 0) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  paid_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(12, 0) NOT NULL DEFAULT 0,
  amount NUMERIC(12, 0) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_invoices_project ON invoices(project_id);
CREATE INDEX idx_invoices_status ON invoices(status);

-- ====================================
-- 10. Slack Integration
-- ====================================
CREATE TABLE slack_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_name TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  bot_token TEXT NOT NULL,
  team_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, workspace_id)
);

CREATE TABLE slack_saved_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slack_account_id UUID NOT NULL REFERENCES slack_accounts(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT DEFAULT '',
  message_ts TEXT NOT NULL,
  message_text TEXT NOT NULL,
  author_name TEXT DEFAULT '',
  saved_by UUID NOT NULL REFERENCES profiles(id),
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  linked_task_id UUID REFERENCES tasks(id) ON DELETE SET NULL
);

CREATE INDEX idx_slack_messages_project ON slack_saved_messages(project_id);
CREATE INDEX idx_slack_messages_account ON slack_saved_messages(slack_account_id);

-- ====================================
-- 11. Sequences for document numbers
-- ====================================
CREATE SEQUENCE estimate_number_seq START 1;
CREATE SEQUENCE invoice_number_seq START 1;

CREATE OR REPLACE FUNCTION next_estimate_number()
RETURNS TEXT AS $$
  SELECT 'EST-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('estimate_number_seq')::text, 4, '0');
$$ LANGUAGE sql;

CREATE OR REPLACE FUNCTION next_invoice_number()
RETURNS TEXT AS $$
  SELECT 'INV-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('invoice_number_seq')::text, 4, '0');
$$ LANGUAGE sql;

-- ====================================
-- 12. Auto-record revenue on task completion
-- ====================================
CREATE OR REPLACE FUNCTION handle_task_completion()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'done' AND (OLD.status IS NULL OR OLD.status != 'done') AND NEW.estimated_revenue > 0 THEN
    NEW.completed_at = now();
    INSERT INTO revenue_records (project_id, task_id, amount, recorded_by, month_key, description)
    VALUES (
      NEW.project_id,
      NEW.id,
      NEW.estimated_revenue,
      NEW.assignee_id,
      to_char(now(), 'YYYY-MM'),
      NEW.title
    );
  END IF;
  IF NEW.status != 'done' AND OLD.status = 'done' THEN
    NEW.completed_at = NULL;
    DELETE FROM revenue_records WHERE task_id = NEW.id;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_task_status_change
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION handle_task_completion();

-- ====================================
-- 13. Monthly revenue summary view
-- ====================================
CREATE OR REPLACE VIEW monthly_revenue_summary AS
SELECT
  project_id,
  month_key,
  COUNT(*) as record_count,
  SUM(amount) as total_revenue
FROM revenue_records
GROUP BY project_id, month_key
ORDER BY month_key DESC;

-- ====================================
-- 14. RLS Policies
-- ====================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE revenue_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE estimate_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE slack_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE slack_saved_messages ENABLE ROW LEVEL SECURITY;

-- Helper functions
CREATE OR REPLACE FUNCTION is_project_member(p_project_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM project_members
    WHERE project_id = p_project_id AND user_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION get_project_role(p_project_id UUID)
RETURNS project_role AS $$
  SELECT role FROM project_members
  WHERE project_id = p_project_id AND user_id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Profiles
CREATE POLICY profiles_select ON profiles FOR SELECT USING (true);
CREATE POLICY profiles_update ON profiles FOR UPDATE USING (id = auth.uid());

-- Projects
CREATE POLICY projects_select ON projects FOR SELECT USING (is_project_member(id));
CREATE POLICY projects_insert ON projects FOR INSERT WITH CHECK (admin_id = auth.uid());
CREATE POLICY projects_update ON projects FOR UPDATE USING (get_project_role(id) = 'admin');
CREATE POLICY projects_delete ON projects FOR DELETE USING (admin_id = auth.uid());

-- Project Members
CREATE POLICY pm_select ON project_members FOR SELECT USING (is_project_member(project_id));
CREATE POLICY pm_insert ON project_members FOR INSERT
  WITH CHECK (get_project_role(project_id) IN ('admin', 'manager'));
CREATE POLICY pm_update ON project_members FOR UPDATE
  USING (get_project_role(project_id) = 'admin');
CREATE POLICY pm_delete ON project_members FOR DELETE
  USING (get_project_role(project_id) = 'admin');

-- Tasks
CREATE POLICY tasks_select ON tasks FOR SELECT USING (is_project_member(project_id));
CREATE POLICY tasks_insert ON tasks FOR INSERT WITH CHECK (is_project_member(project_id));
CREATE POLICY tasks_update ON tasks FOR UPDATE USING (is_project_member(project_id));
CREATE POLICY tasks_delete ON tasks FOR DELETE
  USING (get_project_role(project_id) IN ('admin', 'manager') OR created_by = auth.uid());

-- Revenue
CREATE POLICY revenue_select ON revenue_records FOR SELECT USING (is_project_member(project_id));
CREATE POLICY revenue_insert ON revenue_records FOR INSERT WITH CHECK (is_project_member(project_id));

-- Meeting Logs
CREATE POLICY meetings_select ON meeting_logs FOR SELECT USING (is_project_member(project_id));
CREATE POLICY meetings_insert ON meeting_logs FOR INSERT WITH CHECK (is_project_member(project_id));

-- Proposals
CREATE POLICY proposals_select ON task_proposals FOR SELECT USING (is_project_member(project_id));
CREATE POLICY proposals_insert ON task_proposals FOR INSERT WITH CHECK (is_project_member(project_id));
CREATE POLICY proposals_update ON task_proposals FOR UPDATE USING (is_project_member(project_id));

-- Estimates
CREATE POLICY estimates_select ON estimates FOR SELECT USING (is_project_member(project_id));
CREATE POLICY estimates_insert ON estimates FOR INSERT WITH CHECK (is_project_member(project_id));
CREATE POLICY estimates_update ON estimates FOR UPDATE USING (is_project_member(project_id));
CREATE POLICY estimates_delete ON estimates FOR DELETE
  USING (get_project_role(project_id) IN ('admin', 'manager'));

-- Estimate items (access via parent)
CREATE POLICY ei_select ON estimate_items FOR SELECT
  USING (EXISTS (SELECT 1 FROM estimates e WHERE e.id = estimate_id AND is_project_member(e.project_id)));
CREATE POLICY ei_insert ON estimate_items FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM estimates e WHERE e.id = estimate_id AND is_project_member(e.project_id)));
CREATE POLICY ei_update ON estimate_items FOR UPDATE
  USING (EXISTS (SELECT 1 FROM estimates e WHERE e.id = estimate_id AND is_project_member(e.project_id)));
CREATE POLICY ei_delete ON estimate_items FOR DELETE
  USING (EXISTS (SELECT 1 FROM estimates e WHERE e.id = estimate_id AND is_project_member(e.project_id)));

-- Invoices
CREATE POLICY invoices_select ON invoices FOR SELECT USING (is_project_member(project_id));
CREATE POLICY invoices_insert ON invoices FOR INSERT WITH CHECK (is_project_member(project_id));
CREATE POLICY invoices_update ON invoices FOR UPDATE USING (is_project_member(project_id));
CREATE POLICY invoices_delete ON invoices FOR DELETE
  USING (get_project_role(project_id) IN ('admin', 'manager'));

-- Invoice items
CREATE POLICY ii_select ON invoice_items FOR SELECT
  USING (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND is_project_member(i.project_id)));
CREATE POLICY ii_insert ON invoice_items FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND is_project_member(i.project_id)));
CREATE POLICY ii_update ON invoice_items FOR UPDATE
  USING (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND is_project_member(i.project_id)));
CREATE POLICY ii_delete ON invoice_items FOR DELETE
  USING (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND is_project_member(i.project_id)));

-- Slack
CREATE POLICY slack_accounts_select ON slack_accounts FOR SELECT USING (user_id = auth.uid());
CREATE POLICY slack_accounts_insert ON slack_accounts FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY slack_accounts_delete ON slack_accounts FOR DELETE USING (user_id = auth.uid());

CREATE POLICY slack_messages_select ON slack_saved_messages FOR SELECT USING (saved_by = auth.uid());
CREATE POLICY slack_messages_insert ON slack_saved_messages FOR INSERT WITH CHECK (saved_by = auth.uid());
CREATE POLICY slack_messages_delete ON slack_saved_messages FOR DELETE USING (saved_by = auth.uid());
