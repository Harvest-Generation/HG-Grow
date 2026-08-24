export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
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
      categories: {
        Row: {
          color: string | null
          created_at: string | null
          id: string
          name: string
        }
        Insert: {
          color?: string | null
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          color?: string | null
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      event_attendances: {
        Row: {
          event_id: string
          id: string
          joined_at: string
          learner_id: string
        }
        Insert: {
          event_id: string
          id?: string
          joined_at?: string
          learner_id: string
        }
        Update: {
          event_id?: string
          id?: string
          joined_at?: string
          learner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendances_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendances_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          created_by: string
          deleted_at: string | null
          end_date: string | null
          id: string
          module_id: string
          name: string
          start_date: string | null
          teacher_id: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          module_id: string
          name: string
          start_date?: string | null
          teacher_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          module_id?: string
          name?: string
          start_date?: string | null
          teacher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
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
          created_at: string
          id: string
          last_reminded_at: string | null
          learner_id: string
          marked_by: string | null
          module_id: string
          notes: string | null
          started_at: string | null
          status: string
          teacher_id: string | null
          updated_at: string
        }
        Insert: {
          cohort_label?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          last_reminded_at?: string | null
          learner_id: string
          marked_by?: string | null
          module_id: string
          notes?: string | null
          started_at?: string | null
          status?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Update: {
          cohort_label?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          last_reminded_at?: string | null
          learner_id?: string
          marked_by?: string | null
          module_id?: string
          notes?: string | null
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
            foreignKeyName: "learner_progress_teacher_id_fkey"
            columns: ["teacher_id"]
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
          category: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          estimated_minutes: number | null
          id: string
          is_published: boolean
          module_code: string | null
          module_order: number
          parent_id: string | null
          reminder_days: number | null
          tags: string[] | null
          title: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          is_published?: boolean
          module_code?: string | null
          module_order?: number
          parent_id?: string | null
          reminder_days?: number | null
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          is_published?: boolean
          module_code?: string | null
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
      actor_can_manage_event: {
        Args: { actor_id: string; target_event_id: string }
        Returns: boolean
      }
      actor_can_manage_learner: {
        Args: {
          actor_id: string
          target_learner_id: string
          target_module_id?: string
        }
        Returns: boolean
      }
      add_learners_to_event_atomic: {
        Args: {
          actor_id: string
          learner_ids: string[]
          target_event_id: string
        }
        Returns: Json
      }
      assert_rpc_actor: {
        Args: { actor_id: string }
        Returns: {
          avatar_url: string | null
          created_at: string
          deleted_at: string | null
          email: string
          full_name: string | null
          id: string
          is_active: boolean
          phone: string | null
          role: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "users"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_due_module_reminders: {
        Args: { batch_limit?: number; claim_token?: string }
        Returns: {
          delivery_id: string
          learner_email: string
          learner_id: string
          learner_name: string
          learner_progress_id: string
          module_id: string
          module_title: string
          reminder_key: string
        }[]
      }
      complete_module_atomic: {
        Args: {
          actor_id: string
          target_learner_id: string
          target_module_id: string
        }
        Returns: Json
      }
      create_module_atomic: {
        Args: {
          actor_id: string
          estimated_minutes?: number
          module_code?: string
          module_description?: string
          module_title: string
          parent_module_id?: string
          reminder_days?: number
        }
        Returns: Json
      }
      enroll_in_event_atomic: {
        Args: { actor_id: string; target_event_id: string }
        Returns: Json
      }
      finalize_module_version_atomic: {
        Args: {
          actor_id: string
          target_file_name: string
          target_language?: string
          target_module_id: string
          target_storage_path: string
        }
        Returns: Json
      }
      is_active_app_user: { Args: { user_id?: string }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_assigned_teacher: {
        Args: { target_learner_id: string }
        Returns: boolean
      }
      is_event_manager: { Args: { target_event_id: string }; Returns: boolean }
      is_teacher: { Args: never; Returns: boolean }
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
      mark_reminder_failed: {
        Args: { delivery_id: string; failure_message: string }
        Returns: undefined
      }
      mark_reminder_sent: { Args: { delivery_id: string }; Returns: undefined }
      reopen_module_atomic: {
        Args: {
          actor_id: string
          target_learner_id: string
          target_module_id: string
        }
        Returns: Json
      }
      reorder_modules_atomic: {
        Args: {
          actor_id: string
          ordered_module_ids: string[]
          parent_module_id: string
        }
        Returns: Json
      }
      save_reflection_atomic: {
        Args: {
          actor_id: string
          reflection_notes: string
          target_module_id: string
        }
        Returns: Json
      }
      start_module_atomic: {
        Args: { actor_id: string; target_module_id: string }
        Returns: Json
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
      progress_status: "not_started" | "in_progress" | "completed"
      user_role: "admin" | "teacher" | "learner"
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
      ],
      progress_status: ["not_started", "in_progress", "completed"],
      user_role: ["admin", "teacher", "learner"],
      whatsapp_status: ["pending", "sent", "failed", "delivered"],
    },
  },
} as const
