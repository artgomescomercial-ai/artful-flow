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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      alter_ego_messages: {
        Row: {
          context: Json | null
          created_at: string
          date: string
          id: string
          message: string
        }
        ComputedFields: never
        Insert: {
          context?: Json | null
          created_at?: string
          date: string
          id?: string
          message: string
        }
        Update: {
          context?: Json | null
          created_at?: string
          date?: string
          id?: string
          message?: string
        }
        Relationships: []
      }
      art_conversation_sessions: {
        Row: {
          active: boolean
          archived_at: string | null
          id: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          archived_at?: string | null
          id?: string
          started_at?: string
        }
        Update: {
          active?: boolean
          archived_at?: string | null
          id?: string
          started_at?: string
        }
        Relationships: []
      }
      art_conversations: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          saved_to_banco: boolean
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          saved_to_banco?: boolean
          session_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          saved_to_banco?: boolean
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "art_conversations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "art_conversation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          closed: boolean
          created_at: string
          date: string
          day_reflection: string
          energy_rating: number | null
          gratitude: string
          morning_writing: string
          ritual_done: boolean
          sleep_hours: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed?: boolean
          created_at?: string
          date: string
          day_reflection?: string
          energy_rating?: number | null
          gratitude?: string
          morning_writing?: string
          ritual_done?: boolean
          sleep_hours?: number | null
          updated_at?: string
        }
        Update: {
          closed?: boolean
          created_at?: string
          date?: string
          day_reflection?: string
          energy_rating?: number | null
          gratitude?: string
          morning_writing?: string
          ritual_done?: boolean
          sleep_hours?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      daily_rollover_log: {
        Row: {
          date: string
          executed_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          date: string
          executed_at?: string
          id?: string
        }
        Update: {
          date?: string
          executed_at?: string
          id?: string
        }
        Relationships: []
      }
      daily_tasks: {
        Row: {
          categoria: string | null
          created_at: string
          date: string
          done: boolean
          estimativa_min: number | null
          id: string
          original_date: string | null
          prioridade: string
          rolled_over: boolean
          rollover_count: number
          status: string
          suggested_by_art: boolean
          text: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          date: string
          done?: boolean
          estimativa_min?: number | null
          id?: string
          original_date?: string | null
          prioridade?: string
          rolled_over?: boolean
          rollover_count?: number
          status?: string
          suggested_by_art?: boolean
          text: string
        }
        Update: {
          categoria?: string | null
          created_at?: string
          date?: string
          done?: boolean
          estimativa_min?: number | null
          id?: string
          original_date?: string | null
          prioridade?: string
          rolled_over?: boolean
          rollover_count?: number
          status?: string
          suggested_by_art?: boolean
          text?: string
        }
        Relationships: []
      }
      food_log: {
        Row: {
          carb_g: number
          date: string
          fat_g: number
          food_name: string
          id: string
          kcal: number
          logged_at: string
          meal_type: string
          note: string | null
          protein_g: number
          quantity: number | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          carb_g?: number
          date: string
          fat_g?: number
          food_name: string
          id?: string
          kcal?: number
          logged_at?: string
          meal_type: string
          note?: string | null
          protein_g?: number
          quantity?: number | null
          unit?: string | null
        }
        Update: {
          carb_g?: number
          date?: string
          fat_g?: number
          food_name?: string
          id?: string
          kcal?: number
          logged_at?: string
          meal_type?: string
          note?: string | null
          protein_g?: number
          quantity?: number | null
          unit?: string | null
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          date: string
          done: boolean
          habit_key: string
        }
        ComputedFields: never
        Insert: {
          date: string
          done?: boolean
          habit_key: string
        }
        Update: {
          date?: string
          done?: boolean
          habit_key?: string
        }
        Relationships: []
      }
      knowledge_entries: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          source: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          source?: string | null
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          source?: string | null
          title?: string
        }
        Relationships: []
      }
      pantry: {
        Row: {
          available: boolean
          category: string
          created_at: string
          expiry_date: string | null
          id: string
          low_threshold: number | null
          name: string
          quantity: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          category: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          low_threshold?: number | null
          name: string
          quantity?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          category?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          low_threshold?: number | null
          name?: string
          quantity?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      plan_items: {
        Row: {
          created_at: string
          done: boolean
          id: string
          note: string
          order_index: number
          plan_key: string
          text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done?: boolean
          id?: string
          note?: string
          order_index: number
          plan_key: string
          text: string
        }
        Update: {
          created_at?: string
          done?: boolean
          id?: string
          note?: string
          order_index?: number
          plan_key?: string
          text?: string
        }
        Relationships: []
      }
      scanned_products: {
        Row: {
          barcode: string
          brand: string | null
          cached_at: string
          carb_100g: number | null
          fat_100g: number | null
          fiber_100g: number | null
          id: string
          image_url: string | null
          ingredients: string | null
          kcal_100g: number | null
          name: string | null
          nutriscore: string | null
          protein_100g: number | null
          raw_data: Json | null
          serving_g: number | null
          sodium_100g: number | null
        }
        ComputedFields: never
        Insert: {
          barcode: string
          brand?: string | null
          cached_at?: string
          carb_100g?: number | null
          fat_100g?: number | null
          fiber_100g?: number | null
          id?: string
          image_url?: string | null
          ingredients?: string | null
          kcal_100g?: number | null
          name?: string | null
          nutriscore?: string | null
          protein_100g?: number | null
          raw_data?: Json | null
          serving_g?: number | null
          sodium_100g?: number | null
        }
        Update: {
          barcode?: string
          brand?: string | null
          cached_at?: string
          carb_100g?: number | null
          fat_100g?: number | null
          fiber_100g?: number | null
          id?: string
          image_url?: string | null
          ingredients?: string | null
          kcal_100g?: number | null
          name?: string | null
          nutriscore?: string | null
          protein_100g?: number | null
          raw_data?: Json | null
          serving_g?: number | null
          sodium_100g?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
