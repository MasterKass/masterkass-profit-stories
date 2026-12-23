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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      mk_billing_settings: {
        Row: {
          id: number
          requisites: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: number
          requisites: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: number
          requisites?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      mk_blog_posts: {
        Row: {
          author_name: string
          category: string
          excerpt: string
          published_at: string
          quick_answer: string
          reading_minutes: number
          reviewed: boolean
          sections: NonNullable<Json>
          slug: string
          sources: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          category?: string
          excerpt: string
          published_at?: string
          quick_answer: string
          reading_minutes?: number
          reviewed?: boolean
          sections?: NonNullable<Json>
          slug: string
          sources?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          author_name?: string
          category?: string
          excerpt?: string
          published_at?: string
          quick_answer?: string
          reading_minutes?: number
          reviewed?: boolean
          sections?: NonNullable<Json>
          slug?: string
          sources?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      mk_blog_topics: {
        Row: {
          created_at: string
          created_by_phone: string
          id: number
          notes: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_phone: string
          id?: number
          notes?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_phone?: string
          id?: number
          notes?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      mk_bonus_ops: {
        Row: {
          amount: number
          created_at: string
          evotor_user_id: string | null
          guest_key: string
          id: string
          points: number
          receipt_at: string | null
          receipt_id: string
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          evotor_user_id?: string | null
          guest_key: string
          id?: string
          points: number
          receipt_at?: string | null
          receipt_id: string
          store_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          evotor_user_id?: string | null
          guest_key?: string
          id?: string
          points?: number
          receipt_at?: string | null
          receipt_id?: string
          store_id?: string | null
        }
        Relationships: []
      }
      mk_calendar_events: {
        Row: {
          cabinet: string
          completed: boolean
          created_at: string
          created_by_phone: string
          day: string
          id: string
          note: string | null
          time_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cabinet?: string
          completed?: boolean
          created_at?: string
          created_by_phone: string
          day: string
          id?: string
          note?: string | null
          time_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          cabinet?: string
          completed?: boolean
          created_at?: string
          created_by_phone?: string
          day?: string
          id?: string
          note?: string | null
          time_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      mk_client_cards: {
        Row: {
          address: string | null
          company_name: string
          contact_address: string | null
          contact_name: string
          contact_note: string | null
          created_at: string
          email: string | null
          id: number
          inn: string | null
          note: string | null
          phone: string
          registers: NonNullable<Json>
          services: string[]
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          company_name: string
          contact_address?: string | null
          contact_name: string
          contact_note?: string | null
          created_at?: string
          email?: string | null
          id?: number
          inn?: string | null
          note?: string | null
          phone: string
          registers?: NonNullable<Json>
          services?: string[]
          source?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          company_name?: string
          contact_address?: string | null
          contact_name?: string
          contact_note?: string | null
          created_at?: string
          email?: string | null
          id?: number
          inn?: string | null
          note?: string | null
          phone?: string
          registers?: NonNullable<Json>
          services?: string[]
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      mk_clients: {
        Row: {
          created_at: string
          email: string | null
          phone: string
          source: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          phone: string
          source?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          phone?: string
          source?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mk_devices: {
        Row: {
          device_id: string
          evotor_user_id: string | null
          model: string | null
          name: string | null
          raw: Json | null
          serial_number: string | null
          store_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          device_id: string
          evotor_user_id?: string | null
          model?: string | null
          name?: string | null
          raw?: Json | null
          serial_number?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Update: {
          device_id?: string
          evotor_user_id?: string | null
          model?: string | null
          name?: string | null
          raw?: Json | null
          serial_number?: string | null
          store_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mk_employee_roles: {
        Row: {
          employee_phone: string
          role: string
        }
        ComputedFields: never
        Insert: {
          employee_phone: string
          role: string
        }
        Update: {
          employee_phone?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "mk_employee_roles_employee_phone_fkey"
            columns: ["employee_phone"]
            isOneToOne: true
            referencedRelation: "mk_employees"
            referencedColumns: ["phone"]
          },
        ]
      }
      mk_employees: {
        Row: {
          active: boolean
          created_at: string
          created_by_phone: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by_phone: string
          name: string
          phone: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by_phone?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      mk_evotor_accounts: {
        Row: {
          api_token: string | null
          deal_id: number | null
          evotor_user_id: string
          installed: boolean
          installed_at: string | null
          linked_at: string | null
          phone: string | null
          redeem_percent: number
          removed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_token?: string | null
          deal_id?: number | null
          evotor_user_id: string
          installed?: boolean
          installed_at?: string | null
          linked_at?: string | null
          phone?: string | null
          redeem_percent?: number
          removed_at?: string | null
          updated_at?: string
        }
        Update: {
          api_token?: string | null
          deal_id?: number | null
          evotor_user_id?: string
          installed?: boolean
          installed_at?: string | null
          linked_at?: string | null
          phone?: string | null
          redeem_percent?: number
          removed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mk_guests: {
        Row: {
          balance: number
          created_at: string
          guest_key: string
          id: string
          name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          guest_key: string
          id?: string
          name?: string | null
          updated_at?: string
        }
        Update: {
          balance?: number
          created_at?: string
          guest_key?: string
          id?: string
          name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mk_invoices: {
        Row: {
          buyer_inn: string | null
          buyer_name: string
          cancelled_at: string | null
          claimed_at: string | null
          client_phone: string
          comment: string
          created_by_phone: string
          id: number
          issued_at: string
          lines: NonNullable<Json>
          paid_at: string | null
          seller: NonNullable<Json>
          status: string
          total_kopecks: number
        }
        ComputedFields: never
        Insert: {
          buyer_inn?: string | null
          buyer_name: string
          cancelled_at?: string | null
          claimed_at?: string | null
          client_phone: string
          comment?: string
          created_by_phone: string
          id?: number
          issued_at?: string
          lines: NonNullable<Json>
          paid_at?: string | null
          seller: NonNullable<Json>
          status?: string
          total_kopecks: number
        }
        Update: {
          buyer_inn?: string | null
          buyer_name?: string
          cancelled_at?: string | null
          claimed_at?: string | null
          client_phone?: string
          comment?: string
          created_by_phone?: string
          id?: number
          issued_at?: string
          lines?: NonNullable<Json>
          paid_at?: string | null
          seller?: NonNullable<Json>
          status?: string
          total_kopecks?: number
        }
        Relationships: []
      }
      mk_kb_chunks: {
        Row: {
          body: string
          id: string
          official: boolean
          part: number
          search: unknown
          section: string
          source_url: string
          title: string
          title_search: unknown
          topic: number
        }
        ComputedFields: never
        Insert: {
          body: string
          id: string
          official: boolean
          part: number
          search?: never
          section?: string
          source_url: string
          title: string
          title_search?: never
          topic: number
        }
        Update: {
          body?: string
          id?: string
          official?: boolean
          part?: number
          search?: never
          section?: string
          source_url?: string
          title?: string
          title_search?: never
          topic?: number
        }
        Relationships: []
      }
      mk_points: {
        Row: {
          address: string | null
          client_phone: string
          created_at: string
          created_by_phone: string
          evotor_account: string
          id: string
          name: string
          owner_name: string | null
          serial: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          client_phone: string
          created_at?: string
          created_by_phone: string
          evotor_account?: string
          id?: string
          name: string
          owner_name?: string | null
          serial?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          client_phone?: string
          created_at?: string
          created_by_phone?: string
          evotor_account?: string
          id?: string
          name?: string
          owner_name?: string | null
          serial?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mk_price_items: {
        Row: {
          active: boolean
          code: string
          created_at: string
          id: number
          kind: string
          name: string
          note: string
          price_kopecks: number | null
          section: string
          unit: string
          updated_at: string
          vat: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string
          created_at?: string
          id?: number
          kind: string
          name: string
          note?: string
          price_kopecks?: number | null
          section: string
          unit?: string
          updated_at?: string
          vat?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          id?: number
          kind?: string
          name?: string
          note?: string
          price_kopecks?: number | null
          section?: string
          unit?: string
          updated_at?: string
          vat?: string
        }
        Relationships: []
      }
      mk_push_deliveries: {
        Row: {
          claimed_at: string
          endpoint: string
          notice_key: string
          sent_at: string | null
          state: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          endpoint: string
          notice_key: string
          sent_at?: string | null
          state?: string
        }
        Update: {
          claimed_at?: string
          endpoint?: string
          notice_key?: string
          sent_at?: string | null
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "mk_push_deliveries_endpoint_fkey"
            columns: ["endpoint"]
            isOneToOne: false
            referencedRelation: "mk_push_subscriptions"
            referencedColumns: ["endpoint"]
          },
        ]
      }
      mk_push_subscriptions: {
        Row: {
          created_at: string
          endpoint: string
          phone: string
          subscription: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          phone: string
          subscription: NonNullable<Json>
        }
        Update: {
          created_at?: string
          endpoint?: string
          phone?: string
          subscription?: NonNullable<Json>
        }
        Relationships: []
      }
      mk_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          last_active_at: string
          phone: string
          role: string
          token_hash: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          last_active_at?: string
          phone: string
          role: string
          token_hash: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          last_active_at?: string
          phone?: string
          role?: string
          token_hash?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      mk_subscriptions: {
        Row: {
          client_phone: string
          created_at: string
          evotor_user_id: string | null
          id: string
          status: string
          tariff: string
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_phone: string
          created_at?: string
          evotor_user_id?: string | null
          id?: string
          status?: string
          tariff?: string
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Update: {
          client_phone?: string
          created_at?: string
          evotor_user_id?: string | null
          id?: string
          status?: string
          tariff?: string
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mk_subscriptions_client_phone_fkey"
            columns: ["client_phone"]
            isOneToOne: true
            referencedRelation: "mk_clients"
            referencedColumns: ["phone"]
          },
        ]
      }
      mk_task_attachments: {
        Row: {
          by_phone: string
          content: string
          created_at: string
          id: string
          mime: string
          name: string
          size: number
          task_id: number
        }
        ComputedFields: never
        Insert: {
          by_phone: string
          content: string
          created_at?: string
          id?: string
          mime: string
          name: string
          size: number
          task_id: number
        }
        Update: {
          by_phone?: string
          content?: string
          created_at?: string
          id?: string
          mime?: string
          name?: string
          size?: number
          task_id?: number
        }
        Relationships: []
      }
      mk_task_events: {
        Row: {
          at: string
          by_name: string | null
          by_phone: string | null
          id: number
          task_id: number
          text: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          by_name?: string | null
          by_phone?: string | null
          id?: number
          task_id: number
          text: string
        }
        Update: {
          at?: string
          by_name?: string | null
          by_phone?: string | null
          id?: number
          task_id?: number
          text?: string
        }
        Relationships: []
      }
      mk_tasks: {
        Row: {
          address: string | null
          amount: number | null
          assignee_phone: string | null
          company_id: number | null
          consent_at: string | null
          contact_id: number | null
          created_at: string
          created_by_phone: string | null
          deadline: string | null
          description: string | null
          done_at: string | null
          done_note: string | null
          email: string | null
          id: number
          inn: string | null
          kind: string
          name: string | null
          next_action: string | null
          next_at: string | null
          phone: string | null
          pipeline: string | null
          register_brand: string | null
          source: string
          stage: string | null
          status: string
          support_request_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          amount?: number | null
          assignee_phone?: string | null
          company_id?: number | null
          consent_at?: string | null
          contact_id?: number | null
          created_at?: string
          created_by_phone?: string | null
          deadline?: string | null
          description?: string | null
          done_at?: string | null
          done_note?: string | null
          email?: string | null
          id?: number
          inn?: string | null
          kind: string
          name?: string | null
          next_action?: string | null
          next_at?: string | null
          phone?: string | null
          pipeline?: string | null
          register_brand?: string | null
          source: string
          stage?: string | null
          status?: string
          support_request_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          amount?: number | null
          assignee_phone?: string | null
          company_id?: number | null
          consent_at?: string | null
          contact_id?: number | null
          created_at?: string
          created_by_phone?: string | null
          deadline?: string | null
          description?: string | null
          done_at?: string | null
          done_note?: string | null
          email?: string | null
          id?: number
          inn?: string | null
          kind?: string
          name?: string | null
          next_action?: string | null
          next_at?: string | null
          phone?: string | null
          pipeline?: string | null
          register_brand?: string | null
          source?: string
          stage?: string | null
          status?: string
          support_request_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      mk_apply_bonus: {
        Args: {
          p_amount: number
          p_evotor_user_id: string
          p_guest_key: string
          p_points: number
          p_receipt_at: string
          p_receipt_id: string
          p_store_id: string
        }
        Returns: number
      }
      mk_kb_search: {
        Args: { n?: number; q: string }
        Returns: {
          body: string
          id: string
          official: boolean
          part: number
          source_url: string
          title: string
          topic: number
        }[]
      }
      mk_redeem_bonus: {
        Args: {
          p_amount: number
          p_evotor_user_id: string
          p_guest_key: string
          p_points: number
          p_request_id: string
          p_store_id: string
        }
        Returns: number
      }
      mk_register_engineer: {
        Args: { p_created_by_phone: string; p_name: string; p_phone: string }
        Returns: undefined
      }
      mk_submit_support: {
        Args: {
          p_assignee: string
          p_name: string
          p_phone: string
          p_photo_base64?: string
          p_photo_mime?: string
          p_photo_name?: string
          p_problem: string
          p_request: string
        }
        Returns: number
      }
      mk_submit_support_category: {
        Args: {
          p_assignee: string
          p_category: string
          p_name: string
          p_phone: string
          p_photo_base64?: string
          p_photo_mime?: string
          p_photo_name?: string
          p_problem: string
          p_request: string
        }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
