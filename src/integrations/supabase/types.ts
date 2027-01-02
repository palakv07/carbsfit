export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      meals: {
        Row: {
          id: string;
          user_id: string;
          day: string;
          name: string;
          calories: number;
          carbs: number;
          protein: number;
          fat: number;
          fiber: number;
          portion: string | null;
          score: string;
          meal_type: string;
          servings: number;
          image_url: string | null;
          recipe_id: string | null;
          is_ai_estimate: boolean;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          day?: string;
          name: string;
          calories: number;
          carbs: number;
          protein: number;
          fat: number;
          fiber: number;
          portion?: string | null;
          score: string;
          meal_type?: string;
          servings?: number;
          image_url?: string | null;
          recipe_id?: string | null;
          is_ai_estimate?: boolean;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          day?: string;
          name?: string;
          calories?: number;
          carbs?: number;
          protein?: number;
          fat?: number;
          fiber?: number;
          portion?: string | null;
          score?: string;
          meal_type?: string;
          servings?: number;
          image_url?: string | null;
          recipe_id?: string | null;
          is_ai_estimate?: boolean;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      recipes: {
        Row: {
          id: string;
          slug: string | null;
          title: string;
          description: string | null;
          meal_type: string;
          image_url: string | null;
          calories: number;
          protein: number;
          carbs: number;
          fat: number;
          fiber: number;
          prep_time_min: number;
          servings_default: number;
          serving_unit: string;
          ingredients: Json;
          instructions: Json;
          dietary_tags: string[];
          is_ai_estimate: boolean;
          is_curated: boolean;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug?: string | null;
          title: string;
          description?: string | null;
          meal_type: string;
          image_url?: string | null;
          calories: number;
          protein: number;
          carbs: number;
          fat: number;
          fiber?: number;
          prep_time_min?: number;
          servings_default?: number;
          serving_unit?: string;
          ingredients?: Json;
          instructions?: Json;
          dietary_tags?: string[];
          is_ai_estimate?: boolean;
          is_curated?: boolean;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string | null;
          title?: string;
          description?: string | null;
          meal_type?: string;
          image_url?: string | null;
          calories?: number;
          protein?: number;
          carbs?: number;
          fat?: number;
          fiber?: number;
          prep_time_min?: number;
          servings_default?: number;
          serving_unit?: string;
          ingredients?: Json;
          instructions?: Json;
          dietary_tags?: string[];
          is_ai_estimate?: boolean;
          is_curated?: boolean;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      meal_plan_entries: {
        Row: {
          id: string;
          user_id: string;
          day: string;
          meal_type: string;
          recipe_id: string;
          servings: number;
          logged_meal_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          day: string;
          meal_type: string;
          recipe_id: string;
          servings?: number;
          logged_meal_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          day?: string;
          meal_type?: string;
          recipe_id?: string;
          servings?: number;
          logged_meal_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      weight_logs: {
        Row: {
          id: string;
          user_id: string;
          day: string;
          weight_kg: number;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          day: string;
          weight_kg: number;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          day?: string;
          weight_kg?: number;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      xp_ledger: {
        Row: {
          id: string;
          user_id: string;
          day: string;
          event_key: string;
          amount: number;
          label: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          day: string;
          event_key: string;
          amount: number;
          label: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          day?: string;
          event_key?: string;
          amount?: number;
          label?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      activity_logs: {
        Row: {
          id: string;
          user_id: string;
          day: string;
          kind: string;
          amount: number;
          ref: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          day?: string;
          kind?: string;
          amount?: number;
          ref?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          day?: string;
          kind?: string;
          amount?: number;
          ref?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      workout_plans: {
        Row: { user_id: string; day: string; plan: Json };
        Insert: { user_id?: string; day?: string; plan?: Json };
        Update: { user_id?: string; day?: string; plan?: Json };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: number;
          user_id: string;
          role: string;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: number;
          user_id?: string;
          role?: string;
          content?: string;
          created_at?: string;
        };
        Update: {
          id?: number;
          user_id?: string;
          role?: string;
          content?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          activity_level: string | null;
          age: number | null;
          avatar_url: string | null;
          created_at: string;
          email: string | null;
          full_name: string | null;
          gender: string | null;
          height_cm: number | null;
          height_unit: string | null;
          id: string;
          language: string | null;
          notifications_enabled: boolean;
          onboarding_completed: boolean;
          primary_goal: string | null;
          target_weight_kg: number | null;
          theme: string | null;
          updated_at: string;
          water_goal_l: number | null;
          weight_kg: number | null;
          weight_unit: string | null;
          workout_preferences: string[] | null;
        };
        Insert: {
          activity_level?: string | null;
          age?: number | null;
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          gender?: string | null;
          height_cm?: number | null;
          height_unit?: string | null;
          id: string;
          language?: string | null;
          notifications_enabled?: boolean;
          onboarding_completed?: boolean;
          primary_goal?: string | null;
          target_weight_kg?: number | null;
          theme?: string | null;
          updated_at?: string;
          water_goal_l?: number | null;
          weight_kg?: number | null;
          weight_unit?: string | null;
          workout_preferences?: string[] | null;
        };
        Update: {
          activity_level?: string | null;
          age?: number | null;
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          gender?: string | null;
          height_cm?: number | null;
          height_unit?: string | null;
          id?: string;
          language?: string | null;
          notifications_enabled?: boolean;
          onboarding_completed?: boolean;
          primary_goal?: string | null;
          target_weight_kg?: number | null;
          theme?: string | null;
          updated_at?: string;
          water_goal_l?: number | null;
          weight_kg?: number | null;
          weight_unit?: string | null;
          workout_preferences?: string[] | null;
        };
        Relationships: [];
      };
    };
    Views: {
      daily_totals: {
        Row: {
          user_id: string;
          day: string;
          calories: number;
          carbs: number;
          protein: number;
          fat: number;
          fiber: number;
          water: number;
          steps: number;
          workout: number;
          meals: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      consume_ai_quota: { Args: never; Returns: boolean };
      sync_daily_xp: { Args: { p_day?: string }; Returns: number };
      get_ai_quota_remaining: { Args: never; Returns: number };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
