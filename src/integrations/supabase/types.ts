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
      analytics_events: {
        Row: {
          created_at: string
          event: string
          id: string
          props: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          props?: Json | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          props?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      business_documents: {
        Row: {
          content: string
          created_at: string
          doc_type: string
          highlights: NonNullable<Json>
          id: string
          inputs: NonNullable<Json>
          meta: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          doc_type: string
          highlights?: NonNullable<Json>
          id?: string
          inputs?: NonNullable<Json>
          meta?: NonNullable<Json>
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          doc_type?: string
          highlights?: NonNullable<Json>
          id?: string
          inputs?: NonNullable<Json>
          meta?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      business_email_sessions: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          email_type: string
          feedback: Json | null
          id: string
          scenario_key: string
          session_data: NonNullable<Json>
          updated_at: string
          user_email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          email_type: string
          feedback?: Json | null
          id?: string
          scenario_key: string
          session_data?: NonNullable<Json>
          updated_at?: string
          user_email?: string | null
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          email_type?: string
          feedback?: Json | null
          id?: string
          scenario_key?: string
          session_data?: NonNullable<Json>
          updated_at?: string
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      business_interview_sessions: {
        Row: {
          abandoned: boolean
          company_type: string
          completed: boolean
          completed_at: string | null
          created_at: string
          debrief: Json | null
          id: string
          quota_charged: boolean
          result: string | null
          role_title: string
          scenario_key: string
          session_data: NonNullable<Json>
          transcript: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          abandoned?: boolean
          company_type: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          quota_charged?: boolean
          result?: string | null
          role_title: string
          scenario_key: string
          session_data?: NonNullable<Json>
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          abandoned?: boolean
          company_type?: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          quota_charged?: boolean
          result?: string | null
          role_title?: string
          scenario_key?: string
          session_data?: NonNullable<Json>
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      business_meeting_sessions: {
        Row: {
          company_type: string
          completed: boolean
          completed_at: string | null
          created_at: string
          debrief: Json | null
          id: string
          meeting_type: string
          result: string | null
          scenario_key: string
          session_data: NonNullable<Json>
          transcript: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_type: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          meeting_type: string
          result?: string | null
          scenario_key: string
          session_data?: NonNullable<Json>
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          company_type?: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          meeting_type?: string
          result?: string | null
          scenario_key?: string
          session_data?: NonNullable<Json>
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      business_presentation_sessions: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          debrief: Json | null
          id: string
          presentation_topic: string
          result: string | null
          scenario_key: string
          session_data: NonNullable<Json>
          transcript: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          presentation_topic: string
          result?: string | null
          scenario_key: string
          session_data?: NonNullable<Json>
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          presentation_topic?: string
          result?: string | null
          scenario_key?: string
          session_data?: NonNullable<Json>
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      business_reassessments: {
        Row: {
          answers: Json | null
          created_at: string
          id: string
          level_after: string | null
          level_before: string | null
          open_text: string | null
          score_pct: number
          test_version: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          created_at?: string
          id?: string
          level_after?: string | null
          level_before?: string | null
          open_text?: string | null
          score_pct: number
          test_version: number
          user_id: string
        }
        Update: {
          answers?: Json | null
          created_at?: string
          id?: string
          level_after?: string | null
          level_before?: string | null
          open_text?: string | null
          score_pct?: number
          test_version?: number
          user_id?: string
        }
        Relationships: []
      }
      business_resumes: {
        Row: {
          achievements: NonNullable<Json>
          created_at: string
          education: string | null
          file_name: string | null
          full_name: string | null
          graduation_year: string | null
          id: string
          industry: string | null
          job_title: string | null
          languages: NonNullable<Json>
          mime_type: string | null
          raw_text: string | null
          skills: NonNullable<Json>
          soft_skills: NonNullable<Json>
          storage_path: string | null
          technical_skills: NonNullable<Json>
          updated_at: string
          user_id: string
          years_of_experience: string | null
        }
        ComputedFields: never
        Insert: {
          achievements?: NonNullable<Json>
          created_at?: string
          education?: string | null
          file_name?: string | null
          full_name?: string | null
          graduation_year?: string | null
          id?: string
          industry?: string | null
          job_title?: string | null
          languages?: NonNullable<Json>
          mime_type?: string | null
          raw_text?: string | null
          skills?: NonNullable<Json>
          soft_skills?: NonNullable<Json>
          storage_path?: string | null
          technical_skills?: NonNullable<Json>
          updated_at?: string
          user_id: string
          years_of_experience?: string | null
        }
        Update: {
          achievements?: NonNullable<Json>
          created_at?: string
          education?: string | null
          file_name?: string | null
          full_name?: string | null
          graduation_year?: string | null
          id?: string
          industry?: string | null
          job_title?: string | null
          languages?: NonNullable<Json>
          mime_type?: string | null
          raw_text?: string | null
          skills?: NonNullable<Json>
          soft_skills?: NonNullable<Json>
          storage_path?: string | null
          technical_skills?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          years_of_experience?: string | null
        }
        Relationships: []
      }
      business_state: {
        Row: {
          created_at: string
          self_intros: NonNullable<Json>
          state: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          self_intros?: NonNullable<Json>
          state?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          self_intros?: NonNullable<Json>
          state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      business_vocab_progress: {
        Row: {
          confidence: number
          correct_count: number
          created_at: string
          due_at: string
          field: string | null
          id: string
          last_seen_at: string | null
          manual_label: string | null
          meta: NonNullable<Json>
          source: string
          updated_at: string
          user_id: string
          word_key: string
          wrong_count: number
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          correct_count?: number
          created_at?: string
          due_at?: string
          field?: string | null
          id?: string
          last_seen_at?: string | null
          manual_label?: string | null
          meta?: NonNullable<Json>
          source?: string
          updated_at?: string
          user_id: string
          word_key: string
          wrong_count?: number
        }
        Update: {
          confidence?: number
          correct_count?: number
          created_at?: string
          due_at?: string
          field?: string | null
          id?: string
          last_seen_at?: string | null
          manual_label?: string | null
          meta?: NonNullable<Json>
          source?: string
          updated_at?: string
          user_id?: string
          word_key?: string
          wrong_count?: number
        }
        Relationships: []
      }
      business_vocab_sessions: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          id: string
          new_words: number
          review_words: number
          score: number
          session_data: NonNullable<Json>
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          new_words?: number
          review_words?: number
          score?: number
          session_data?: NonNullable<Json>
          total?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          new_words?: number
          review_words?: number
          score?: number
          session_data?: NonNullable<Json>
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      lessons: {
        Row: {
          completed: boolean
          created_at: string
          ended_at: string | null
          id: string
          level: string | null
          messages: NonNullable<Json>
          summary: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          id?: string
          level?: string | null
          messages?: NonNullable<Json>
          summary?: Json | null
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          id?: string
          level?: string | null
          messages?: NonNullable<Json>
          summary?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      level_test_results: {
        Row: {
          answers: Json | null
          created_at: string
          id: string
          level: string
          score: number
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          created_at?: string
          id?: string
          level: string
          score: number
          total: number
          user_id: string
        }
        Update: {
          answers?: Json | null
          created_at?: string
          id?: string
          level?: string
          score?: number
          total?: number
          user_id?: string
        }
        Relationships: []
      }
      mistakes: {
        Row: {
          corrected_sentence: string
          created_at: string
          explanation_ka: string | null
          id: string
          lesson_id: string | null
          original_sentence: string
          tag: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          corrected_sentence: string
          created_at?: string
          explanation_ka?: string | null
          id?: string
          lesson_id?: string | null
          original_sentence: string
          tag?: string
          user_id: string
        }
        Update: {
          corrected_sentence?: string
          created_at?: string
          explanation_ka?: string | null
          id?: string
          lesson_id?: string | null
          original_sentence?: string
          tag?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mistakes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_answers: {
        Row: {
          age_group: string | null
          confidence: string | null
          created_at: string
          georgian_preference: string | null
          id: string
          learning_goal: string | null
          speaking_comfort: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age_group?: string | null
          confidence?: string | null
          created_at?: string
          georgian_preference?: string | null
          id?: string
          learning_goal?: string | null
          speaking_comfort?: string | null
          user_id: string
        }
        Update: {
          age_group?: string | null
          confidence?: string | null
          created_at?: string
          georgian_preference?: string | null
          id?: string
          learning_goal?: string | null
          speaking_comfort?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payment_events: {
        Row: {
          amount: number | null
          created_at: string
          id: string
          order_id: string | null
          payment_id: string | null
          raw: Json | null
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          id?: string
          order_id?: string | null
          payment_id?: string | null
          raw?: Json | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string
          id?: string
          order_id?: string | null
          payment_id?: string | null
          raw?: Json | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          english_level: string | null
          first_name: string | null
          id: string
          last_activity: string | null
          level_test_completed: boolean
          longest_streak: number
          onboarding_completed: boolean
          selected_learning_path: string | null
          speaking_current_streak: number
          speaking_last_practice_date: string | null
          speaking_longest_streak: number
          streak: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          english_level?: string | null
          first_name?: string | null
          id: string
          last_activity?: string | null
          level_test_completed?: boolean
          longest_streak?: number
          onboarding_completed?: boolean
          selected_learning_path?: string | null
          speaking_current_streak?: number
          speaking_last_practice_date?: string | null
          speaking_longest_streak?: number
          streak?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          english_level?: string | null
          first_name?: string | null
          id?: string
          last_activity?: string | null
          level_test_completed?: boolean
          longest_streak?: number
          onboarding_completed?: boolean
          selected_learning_path?: string | null
          speaking_current_streak?: number
          speaking_last_practice_date?: string | null
          speaking_longest_streak?: number
          streak?: number
          updated_at?: string
        }
        Relationships: []
      }
      pronunciation_attempts: {
        Row: {
          created_at: string
          feedback_ka: string | null
          id: string
          missing_words: string[] | null
          score: number
          source: string | null
          target_phrase: string
          topic: string | null
          transcript: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feedback_ka?: string | null
          id?: string
          missing_words?: string[] | null
          score?: number
          source?: string | null
          target_phrase: string
          topic?: string | null
          transcript?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          feedback_ka?: string | null
          id?: string
          missing_words?: string[] | null
          score?: number
          source?: string | null
          target_phrase?: string
          topic?: string | null
          transcript?: string | null
          user_id?: string
        }
        Relationships: []
      }
      resume_parse_events: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      speaking_scenario_progress: {
        Row: {
          completed_at: string
          id: string
          scenario_id: string
          score: number
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          scenario_id: string
          score?: number
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          scenario_id?: string
          score?: number
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancelled_at: string | null
          charge_attempts: number
          consent_at: string | null
          consent_terms: string | null
          created_at: string
          current_period_end: string | null
          last_charge_attempt: string | null
          masked_card: string | null
          next_notice_sent: string | null
          order_id: string
          rectoken: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          charge_attempts?: number
          consent_at?: string | null
          consent_terms?: string | null
          created_at?: string
          current_period_end?: string | null
          last_charge_attempt?: string | null
          masked_card?: string | null
          next_notice_sent?: string | null
          order_id: string
          rectoken?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancelled_at?: string | null
          charge_attempts?: number
          consent_at?: string | null
          consent_terms?: string | null
          created_at?: string
          current_period_end?: string | null
          last_charge_attempt?: string | null
          masked_card?: string | null
          next_notice_sent?: string | null
          order_id?: string
          rectoken?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      trial_claims: {
        Row: {
          claimed_at: string
          declined: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          declined?: boolean
          user_id: string
        }
        Update: {
          claimed_at?: string
          declined?: boolean
          user_id?: string
        }
        Relationships: []
      }
      vocabulary: {
        Row: {
          created_at: string
          difficulty: string | null
          english_word: string
          example_sentence: string | null
          georgian_meaning: string
          id: string
          lesson_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty?: string | null
          english_word: string
          example_sentence?: string | null
          georgian_meaning: string
          id?: string
          lesson_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: string | null
          english_word?: string
          example_sentence?: string | null
          georgian_meaning?: string
          id?: string
          lesson_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vocabulary_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      word_game_plays: {
        Row: {
          anon_id: string | null
          created_at: string
          day_number: number
          duration_ms: number
          game: string
          hints: number
          id: number
          solved: boolean
          tries: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anon_id?: string | null
          created_at?: string
          day_number: number
          duration_ms?: number
          game: string
          hints?: number
          id?: never
          solved: boolean
          tries?: number
          user_id?: string | null
        }
        Update: {
          anon_id?: string | null
          created_at?: string
          day_number?: number
          duration_ms?: number
          game?: string
          hints?: number
          id?: never
          solved?: boolean
          tries?: number
          user_id?: string | null
        }
        Relationships: []
      }
      word_game_settings: {
        Row: {
          id: number
          launch_date: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          launch_date: string
        }
        Update: {
          id?: number
          launch_date?: string
        }
        Relationships: []
      }
      word_reports: {
        Row: {
          created_at: string
          id: string
          note: string | null
          reason: string
          status: string
          user_id: string | null
          word_en: string | null
          word_ka: string | null
          word_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          reason: string
          status?: string
          user_id?: string | null
          word_en?: string | null
          word_ka?: string | null
          word_key: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          reason?: string
          status?: string
          user_id?: string | null
          word_en?: string | null
          word_ka?: string | null
          word_key?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_trial: { Args: { p_declined?: boolean }; Returns: Json }
      consume_ai_session: {
        Args: { p_limit: number; p_user_id: string; p_week: string }
        Returns: Json
      }
      has_active_subscription: { Args: { p_user_id: string }; Returns: boolean }
      has_claimed_trial: { Args: Record<PropertyKey, never>; Returns: boolean }
      refund_ai_session: {
        Args: { p_user_id: string; p_week: string }
        Returns: undefined
      }
      subscriptions_needing_notice: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_gel: number
          email: string
          next_charge: string
          user_id: string
        }[]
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
