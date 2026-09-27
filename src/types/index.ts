import type { UserRole } from '@/lib/types/app.types';
export type { UserRole } from '@/lib/types/app.types';
export type ProgressStatus = 'not_started' | 'in_progress' | 'completed';
export type WhatsAppStatus = 'queued' | 'sent' | 'failed';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  full_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface LearnerProfile {
  id: string;
  phone_number: string | null;
  whatsapp_enabled: boolean;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  tags: string[] | null;
  order_index: number;
  estimated_duration: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModuleVersion {
  id: string;
  module_id: string;
  version_number: number;
  pdf_url: string;
  notes: string | null;
  created_at: string;
}

export interface LearnerProgress {
  id: string;
  learner_id: string;
  module_id: string;
  status: ProgressStatus;
  completed_at: string | null;
  last_activity_at: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action_type: string;
  metadata: Record<string, any>;
  created_at: string;
}

export interface TeacherAssignment {
  teacher_id: string;
  learner_id: string;
  assigned_at: string;
}
