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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      alert_settings: {
        Row: {
          id: boolean
          notify_daily: boolean
          notify_medium: boolean
          notify_strong_down: boolean
          notify_strong_up: boolean
          updated_at: string
          watch_symbols: string[]
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          notify_daily?: boolean
          notify_medium?: boolean
          notify_strong_down?: boolean
          notify_strong_up?: boolean
          updated_at?: string
          watch_symbols?: string[]
        }
        Update: {
          id?: boolean
          notify_daily?: boolean
          notify_medium?: boolean
          notify_strong_down?: boolean
          notify_strong_up?: boolean
          updated_at?: string
          watch_symbols?: string[]
        }
        Relationships: []
      }
      alerts: {
        Row: {
          created_at: string
          hour_slot: number
          id: string
          is_demo: boolean
          read_at: string | null
          session_date: string
          signal: Database["public"]["Enums"]["momentum_signal"]
          symbol: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hour_slot?: number
          id?: string
          is_demo?: boolean
          read_at?: string | null
          session_date: string
          signal: Database["public"]["Enums"]["momentum_signal"]
          symbol: string
        }
        Update: {
          created_at?: string
          hour_slot?: number
          id?: string
          is_demo?: boolean
          read_at?: string | null
          session_date?: string
          signal?: Database["public"]["Enums"]["momentum_signal"]
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_symbol_fkey"
            columns: ["symbol"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["symbol"]
          },
        ]
      }
      daily_momentum: {
        Row: {
          call_contracts: number
          is_demo: boolean
          put_contracts: number
          session_date: string
          signal: Database["public"]["Enums"]["momentum_signal"] | null
          source: string
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          call_contracts?: number
          is_demo?: boolean
          put_contracts?: number
          session_date: string
          signal?: never
          source?: string
          symbol: string
          updated_at?: string
        }
        Update: {
          call_contracts?: number
          is_demo?: boolean
          put_contracts?: number
          session_date?: string
          signal?: never
          source?: string
          symbol?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_momentum_symbol_fkey"
            columns: ["symbol"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["symbol"]
          },
        ]
      }
      daily_signals: {
        Row: {
          call_contracts: number
          created_at: string
          id: string
          is_demo: boolean
          put_contracts: number
          session_date: string
          signal: Database["public"]["Enums"]["momentum_signal"] | null
          source: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          call_contracts?: number
          created_at?: string
          id?: string
          is_demo?: boolean
          put_contracts?: number
          session_date: string
          signal?: never
          source?: string
          symbol: string
        }
        Update: {
          call_contracts?: number
          created_at?: string
          id?: string
          is_demo?: boolean
          put_contracts?: number
          session_date?: string
          signal?: never
          source?: string
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_signals_symbol_fkey"
            columns: ["symbol"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["symbol"]
          },
        ]
      }
      hourly_momentum: {
        Row: {
          call_contracts: number
          created_at: string
          hour_slot: number
          id: string
          is_demo: boolean
          put_contracts: number
          session_date: string
          signal: Database["public"]["Enums"]["momentum_signal"] | null
          source: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          call_contracts?: number
          created_at?: string
          hour_slot: number
          id?: string
          is_demo?: boolean
          put_contracts?: number
          session_date: string
          signal?: never
          source?: string
          symbol: string
        }
        Update: {
          call_contracts?: number
          created_at?: string
          hour_slot?: number
          id?: string
          is_demo?: boolean
          put_contracts?: number
          session_date?: string
          signal?: never
          source?: string
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "hourly_momentum_symbol_fkey"
            columns: ["symbol"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["symbol"]
          },
        ]
      }
      ingest_runs: {
        Row: {
          hour_slot: number | null
          id: string
          message: string | null
          ran_at: string
          rows_written: number
          session_date: string | null
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          hour_slot?: number | null
          id?: string
          message?: string | null
          ran_at?: string
          rows_written?: number
          session_date?: string | null
          source: string
          status: string
        }
        Update: {
          hour_slot?: number | null
          id?: string
          message?: string | null
          ran_at?: string
          rows_written?: number
          session_date?: string | null
          source?: string
          status?: string
        }
        Relationships: []
      }
      stocks: {
        Row: {
          created_at: string
          is_active: boolean
          name: string
          name_ar: string | null
          symbol: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active?: boolean
          name: string
          name_ar?: string | null
          symbol: string
        }
        Update: {
          created_at?: string
          is_active?: boolean
          name?: string
          name_ar?: string | null
          symbol?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      daily_session_dates: {
        Row: {
          is_demo: boolean | null
          session_date: string | null
          stocks_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      session_dates: {
        Row: {
          is_demo: boolean | null
          session_date: string | null
          stocks_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      session_totals: {
        Row: {
          call_contracts: number | null
          dominance_pct: number | null
          hours_reported: number | null
          is_demo: boolean | null
          put_contracts: number | null
          session_date: string | null
          signal: Database["public"]["Enums"]["momentum_signal"] | null
          symbol: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "hourly_momentum_symbol_fkey"
            columns: ["symbol"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["symbol"]
          },
        ]
      }
    }
    Functions: {
      classify_momentum: {
        Args: { _calls: number; _puts: number }
        Returns: Database["public"]["Enums"]["momentum_signal"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin"
      momentum_signal: "strong_up" | "medium_up" | "medium_down" | "strong_down"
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
    Enums: {
      app_role: ["admin"],
      momentum_signal: ["strong_up", "medium_up", "medium_down", "strong_down"],
    },
  },
} as const
