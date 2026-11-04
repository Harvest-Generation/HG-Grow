export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      save_track_module_group: {
        Args: {
          target_track_id: string
          previous_group: string | null
          new_group: string
          lesson_ids: string[]
        }
        Returns: undefined
      }
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          created_at: string
          entity_id: string | null
          entity_type: string | null
          event: Database["public"]["Enums"]["activity_event"]
          id: string
          metadata: Json | null
          user_id: string
        }
        Insert: {
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event: Database["public"]["Enums"]["activity_event"]
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event?: Database["public"]["Enums"]["activity_event"]
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_permissions: {
        Row: {
          created_at: string
          granted_by: string
          id: string
          permission: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by: string
          id?: string
          permission: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string
          id?: string
          permission?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      curriculum_sessions: {
        Row: {
          created_at: string
          created_by: string
          deleted_at: string | null
          ends_at: string
          id: string
          legacy_teacher_id: string | null
          module_id: string
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          deleted_at?: string | null
          ends_at: string
          id?: string
          legacy_teacher_id?: string | null
          module_id: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          ends_at?: string
          id?: string
          legacy_teacher_id?: string | null
          module_id?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_sessions_legacy_teacher_id_fkey"
            columns: ["legacy_teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_sessions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_profiles: {
        Row: {
          assigned_teacher_name: string | null
          baptism_date: string | null
          cohort_label: string | null
          created_at: string
          id: string
          notes: string | null
          updated_at: string
          user_id: string
          whatsapp_opt_in: boolean
        }
        Insert: {
          assigned_teacher_name?: string | null
          baptism_date?: string | null
          cohort_label?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          updated_at?: string
          user_id: string
          whatsapp_opt_in?: boolean
        }
        Update: {
          assigned_teacher_name?: string | null
          baptism_date?: string | null
          cohort_label?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          whatsapp_opt_in?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "learner_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_progress: {
        Row: {
          cohort_label: string | null
          completed_at: string | null
          completion_method: string | null
          created_at: string
          id: string
          last_reminded_at: string | null
          learner_id: string
          marked_by: string | null
          module_id: string
          notes: string | null
          source_session_id: string | null
          started_at: string | null
          status: string
          teacher_id: string | null
          updated_at: string
        }
        Insert: {
          cohort_label?: string | null
          completed_at?: string | null
          completion_method?: string | null
          created_at?: string
          id?: string
          last_reminded_at?: string | null
          learner_id: string
          marked_by?: string | null
          module_id: string
          notes?: string | null
          source_session_id?: string | null
          started_at?: string | null
          status?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Update: {
          cohort_label?: string | null
          completed_at?: string | null
          completion_method?: string | null
          created_at?: string
          id?: string
          last_reminded_at?: string | null
          learner_id?: string
          marked_by?: string | null
          module_id?: string
          notes?: string | null
          source_session_id?: string | null
          started_at?: string | null
          status?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_progress_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_progress_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_progress_source_session_fkey"
            columns: ["source_session_id", "module_id"]
            isOneToOne: false
            referencedRelation: "curriculum_sessions"
            referencedColumns: ["id", "module_id"]
          },
          {
            foreignKeyName: "learner_progress_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      module_teaching_permissions: {
        Row: {
          created_at: string
          granted_by: string
          id: string
          module_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by: string
          id?: string
          module_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string
          id?: string
          module_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_teaching_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_teaching_permissions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_teaching_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      module_versions: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          id: string
          is_current: boolean
          language: string
          module_id: string
          storage_path: string
          uploaded_by: string | null
          version: number
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          id?: string
          is_current?: boolean
          language?: string
          module_id: string
          storage_path: string
          uploaded_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          id?: string
          is_current?: boolean
          language?: string
          module_id?: string
          storage_path?: string
          uploaded_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "module_versions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_versions_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          archived_at: string | null
          category: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          estimated_minutes: number | null
          id: string
          is_published: boolean
          hidden_at: string | null
          module_code: string | null
          module_group: string | null
          module_order: number
          parent_id: string | null
          reminder_days: number | null
          tags: string[] | null
          title: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          is_published?: boolean
          hidden_at?: string | null
          module_code?: string | null
          module_group?: string | null
          module_order?: number
          parent_id?: string | null
          reminder_days?: number | null
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          is_published?: boolean
          hidden_at?: string | null
          module_code?: string | null
          module_group?: string | null
          module_order?: number
          parent_id?: string | null
          reminder_days?: number | null
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modules_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_deliveries: {
        Row: {
          attempts: number
          claimed_at: string
          created_at: string
          error_message: string | null
          failed_at: string | null
          id: string
          learner_progress_id: string
          reminder_key: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          claimed_at?: string
          created_at?: string
          error_message?: string | null
          failed_at?: string | null
          id?: string
          learner_progress_id: string
          reminder_key: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          claimed_at?: string
          created_at?: string
          error_message?: string | null
          failed_at?: string | null
          id?: string
          learner_progress_id?: string
          reminder_key?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_deliveries_learner_progress_id_fkey"
            columns: ["learner_progress_id"]
            isOneToOne: false
            referencedRelation: "learner_progress"
            referencedColumns: ["id"]
          },
        ]
      }
      session_attendances: {
        Row: {
          attendance_method: string
          completion_granted_at: string | null
          created_at: string
          id: string
          learner_id: string
          manual_recorded_at: string | null
          recorded_by: string | null
          scanned_at: string | null
          session_id: string
        }
        Insert: {
          attendance_method: string
          completion_granted_at?: string | null
          created_at?: string
          id?: string
          learner_id: string
          manual_recorded_at?: string | null
          recorded_by?: string | null
          scanned_at?: string | null
          session_id: string
        }
        Update: {
          attendance_method?: string
          completion_granted_at?: string | null
          created_at?: string
          id?: string
          learner_id?: string
          manual_recorded_at?: string | null
          recorded_by?: string | null
          scanned_at?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_attendances_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_attendances_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_attendances_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "curriculum_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_qr_tokens: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          revoked_at: string | null
          session_id: string
          token_hash: string
          valid_from: string
        }
        Insert: {
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          session_id: string
          token_hash: string
          valid_from: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          session_id?: string
          token_hash?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_qr_tokens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_qr_tokens_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "curriculum_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_teachers: {
        Row: {
          admin_id: string
          assigned_by: string | null
          created_at: string
          id: string
          session_id: string
        }
        Insert: {
          admin_id: string
          assigned_by?: string | null
          created_at?: string
          id?: string
          session_id: string
        }
        Update: {
          admin_id?: string
          assigned_by?: string | null
          created_at?: string
          id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_teachers_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_teachers_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_teachers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "curriculum_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          id: string
          is_active: boolean
          learner_id: string
          teacher_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          is_active?: boolean
          learner_id: string
          teacher_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          is_active?: boolean
          learner_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string
          deleted_at: string | null
          email: string
          full_name: string | null
          id: string
          is_active: boolean
          phone: string | null
          role: string
          removed_at: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email: string
          full_name?: string | null
          id: string
          is_active?: boolean
          phone?: string | null
          role?: string
          removed_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          phone?: string | null
          role?: string
          removed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_logs: {
        Row: {
          created_at: string
          delivered_at: string | null
          error_message: string | null
          id: string
          payload: Json
          phone_number: string
          recipient_id: string
          sent_at: string | null
          status: Database["public"]["Enums"]["whatsapp_status"]
          template_name: string
          wa_message_id: string | null
        }
        Insert: {
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          payload?: Json
          phone_number: string
          recipient_id: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["whatsapp_status"]
          template_name: string
          wa_message_id?: string | null
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          payload?: Json
          phone_number?: string
          recipient_id?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["whatsapp_status"]
          template_name?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_logs_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      curriculum_item_visible: { Args: { target_module_id: string }; Returns: boolean }
      can_delete_unused_account: { Args: { target_user_id: string }; Returns: boolean }
      add_session_attendees: {
        Args: { learner_ids: string[]; target_session_id: string }
        Returns: number
      }
      can_access_module_notes: {
        Args: { target_module_id: string }
        Returns: boolean
      }
      can_teach_module: { Args: { target_module_id: string }; Returns: boolean }
      can_view_session: {
        Args: { target_session_id: string }
        Returns: boolean
      }
      close_curriculum_session: {
        Args: { final_status: string; target_session_id: string }
        Returns: undefined
      }
      create_curriculum_session: {
        Args: {
          session_ends_at: string
          session_starts_at: string
          session_title: string
          target_module_id: string
          teacher_ids: string[]
        }
        Returns: string
      }
      get_my_completions: { Args: never; Returns: Json }
      get_my_module_completion: {
        Args: { target_module_id: string }
        Returns: Json
      }
      has_admin_permission: {
        Args: { requested_permission: string }
        Returns: boolean
      }
      is_active_app_user: { Args: { user_id?: string }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_assigned_teacher: {
        Args: { target_learner_id: string }
        Returns: boolean
      }
      is_session_manager: {
        Args: { target_session_id: string }
        Returns: boolean
      }
      is_session_teacher: {
        Args: { target_session_id: string }
        Returns: boolean
      }
      is_session_teacher_for_learner: {
        Args: { target_learner_id: string; target_module_id: string }
        Returns: boolean
      }
      is_session_teacher_of_learner: {
        Args: { target_learner_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: never; Returns: boolean }
      is_teacher: { Args: never; Returns: boolean }
      issue_session_qr_token: {
        Args: { target_session_id: string }
        Returns: {
          token: string
          token_expires_at: string
          token_id: string
          token_valid_from: string
        }[]
      }
      list_session_attendance_candidates: {
        Args: { target_session_id: string }
        Returns: {
          candidate_email: string
          candidate_id: string
          candidate_name: string
        }[]
      }
      list_session_teacher_candidates: {
        Args: { target_module_id: string }
        Returns: {
          candidate_id: string
          candidate_is_super_admin: boolean
          candidate_name: string
        }[]
      }
      log_activity_for_user: {
        Args: {
          activity: Database["public"]["Enums"]["activity_event"]
          activity_metadata?: Json
          target_entity_id?: string
          target_entity_type?: string
          target_user_id: string
        }
        Returns: string
      }
      revoke_session_qr_tokens: {
        Args: { target_session_id: string }
        Returns: number
      }
      scan_session_qr: { Args: { qr_token: string }; Returns: Json }
      set_module_completion: {
        Args: {
          completed: boolean
          target_learner_id: string
          target_module_id: string
        }
        Returns: Json
      }
      update_curriculum_session: {
        Args: {
          session_ends_at: string
          session_starts_at: string
          session_title: string
          target_session_id: string
          teacher_ids: string[]
        }
        Returns: undefined
      }
    }
    Enums: {
      activity_event:
        | "module_opened"
        | "pdf_downloaded"
        | "module_completed"
        | "module_started"
        | "user_login"
        | "teacher_assigned"
        | "teacher_unassigned"
        | "module_created"
        | "module_updated"
        | "pdf_uploaded"
        | "session_created"
        | "session_updated"
        | "session_cancelled"
        | "session_completed"
        | "session_qr_generated"
        | "session_qr_revoked"
        | "session_attendance_recorded"
        | "report_exported"
        | "account_provisioned"
      whatsapp_status: "pending" | "sent" | "failed" | "delivered"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      activity_event: [
        "module_opened",
        "pdf_downloaded",
        "module_completed",
        "module_started",
        "user_login",
        "teacher_assigned",
        "teacher_unassigned",
        "module_created",
        "module_updated",
        "pdf_uploaded",
        "session_created",
        "session_updated",
        "session_cancelled",
        "session_completed",
        "session_qr_generated",
        "session_qr_revoked",
        "session_attendance_recorded",
        "report_exported",
        "account_provisioned",
      ],
      whatsapp_status: ["pending", "sent", "failed", "delivered"],
    },
  },
} as const

