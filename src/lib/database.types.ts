
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "lesson_completions": {
                  Row: {
                    "completed_at": string,"first_completion": boolean,"id": string,"lesson_id": number,"local_date": string,"score": number,"user_id": string,"xp_earned": number
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string,"first_completion": boolean,"id": string,"lesson_id": number,"local_date": string,"score": number,"user_id": string,"xp_earned": number
                  }
                  Update: {
                    "completed_at"?: string,"first_completion"?: boolean,"id"?: string,"lesson_id"?: number,"local_date"?: string,"score"?: number,"user_id"?: string,"xp_earned"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_completions_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_completions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_items": {
                  Row: {
                    "lesson_id": number,"letter_id": number | null,"sentence_id": number | null,"sort_order": number,"word_id": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "lesson_id": number,"letter_id"?: number | null,"sentence_id"?: number | null,"sort_order": number,"word_id"?: number | null
                  }
                  Update: {
                    "lesson_id"?: number,"letter_id"?: number | null,"sentence_id"?: number | null,"sort_order"?: number,"word_id"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_items_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_items_letter_id_fkey"
      columns: ["letter_id"]
isOneToOne: false
      referencedRelation: "letters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_items_sentence_id_fkey"
      columns: ["sentence_id"]
isOneToOne: false
      referencedRelation: "sentences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_items_word_id_fkey"
      columns: ["word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_progress": {
                  Row: {
                    "attempts": number,"best_score": number,"completed_at": string,"lesson_id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"best_score": number,"completed_at"?: string,"lesson_id": number,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"best_score"?: number,"completed_at"?: string,"lesson_id"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_progress_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lessons": {
                  Row: {
                    "created_at": string,"id": number,"kind": Database["public"]['Enums']["lesson_kind"],"slug": string,"sort_order": number,"tip": Json | null,"title_en": string,"title_hi": string,"unit_id": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"kind": Database["public"]['Enums']["lesson_kind"],"slug": string,"sort_order": number,"tip"?: Json | null,"title_en": string,"title_hi": string,"unit_id": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"kind"?: Database["public"]['Enums']["lesson_kind"],"slug"?: string,"sort_order"?: number,"tip"?: Json | null,"title_en"?: string,"title_hi"?: string,"unit_id"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lessons_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"letters": {
                  Row: {
                    "arabic": string,"audio_path": string | null,"audio_source": Database["public"]['Enums']["audio_source"] | null,"created_at": string,"devanagari": string,"id": number,"key": string,"name": string,"roman": string,"sort_order": number,"updated_at": string,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "arabic": string,"audio_path"?: string | null,"audio_source"?: Database["public"]['Enums']["audio_source"] | null,"created_at"?: string,"devanagari": string,"id"?: never,"key": string,"name": string,"roman": string,"sort_order": number,"updated_at"?: string,"verified"?: boolean
                  }
                  Update: {
                    "arabic"?: string,"audio_path"?: string | null,"audio_source"?: Database["public"]['Enums']["audio_source"] | null,"created_at"?: string,"devanagari"?: string,"id"?: never,"key"?: string,"name"?: string,"roman"?: string,"sort_order"?: number,"updated_at"?: string,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"last_active_date": string | null,"onboarded_at": string | null,"script_pref": Database["public"]['Enums']["script_kind"],"show_roman": boolean,"streak_count": number,"support_lang": Database["public"]['Enums']["support_lang"],"track": Database["public"]['Enums']["learner_track"] | null,"updated_at": string,"xp": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"last_active_date"?: string | null,"onboarded_at"?: string | null,"script_pref"?: Database["public"]['Enums']["script_kind"],"show_roman"?: boolean,"streak_count"?: number,"support_lang"?: Database["public"]['Enums']["support_lang"],"track"?: Database["public"]['Enums']["learner_track"] | null,"updated_at"?: string,"xp"?: number
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"last_active_date"?: string | null,"onboarded_at"?: string | null,"script_pref"?: Database["public"]['Enums']["script_kind"],"show_roman"?: boolean,"streak_count"?: number,"support_lang"?: Database["public"]['Enums']["support_lang"],"track"?: Database["public"]['Enums']["learner_track"] | null,"updated_at"?: string,"xp"?: number
                  }
                  Relationships: [
                    
                  ]
                },"review_items": {
                  Row: {
                    "box": number,"created_at": string,"due_on": string,"id": number,"lapses": number,"last_reviewed_on": string | null,"letter_id": number | null,"reviews": number,"sentence_id": number | null,"user_id": string,"word_id": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "box"?: number,"created_at"?: string,"due_on": string,"id"?: never,"lapses"?: number,"last_reviewed_on"?: string | null,"letter_id"?: number | null,"reviews"?: number,"sentence_id"?: number | null,"user_id": string,"word_id"?: number | null
                  }
                  Update: {
                    "box"?: number,"created_at"?: string,"due_on"?: string,"id"?: never,"lapses"?: number,"last_reviewed_on"?: string | null,"letter_id"?: number | null,"reviews"?: number,"sentence_id"?: number | null,"user_id"?: string,"word_id"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_items_letter_id_fkey"
      columns: ["letter_id"]
isOneToOne: false
      referencedRelation: "letters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_items_sentence_id_fkey"
      columns: ["sentence_id"]
isOneToOne: false
      referencedRelation: "sentences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_items_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_items_word_id_fkey"
      columns: ["word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"review_sessions": {
                  Row: {
                    "completed_at": string,"correct_count": number,"id": string,"item_count": number,"local_date": string,"user_id": string,"xp_earned": number
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string,"correct_count": number,"id": string,"item_count": number,"local_date": string,"user_id": string,"xp_earned": number
                  }
                  Update: {
                    "completed_at"?: string,"correct_count"?: number,"id"?: string,"item_count"?: number,"local_date"?: string,"user_id"?: string,"xp_earned"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sentence_tokens": {
                  Row: {
                    "position": number,"sentence_id": number,"word_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "position": number,"sentence_id": number,"word_id": number
                  }
                  Update: {
                    "position"?: number,"sentence_id"?: number,"word_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sentence_tokens_sentence_id_fkey"
      columns: ["sentence_id"]
isOneToOne: false
      referencedRelation: "sentences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sentence_tokens_word_id_fkey"
      columns: ["word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"sentences": {
                  Row: {
                    "arabic": string,"audio_path": string | null,"audio_source": Database["public"]['Enums']["audio_source"] | null,"created_at": string,"devanagari": string,"id": number,"key": string,"meaning_en": string,"meaning_hi": string,"roman": string,"updated_at": string,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "arabic": string,"audio_path"?: string | null,"audio_source"?: Database["public"]['Enums']["audio_source"] | null,"created_at"?: string,"devanagari": string,"id"?: never,"key": string,"meaning_en": string,"meaning_hi": string,"roman": string,"updated_at"?: string,"verified"?: boolean
                  }
                  Update: {
                    "arabic"?: string,"audio_path"?: string | null,"audio_source"?: Database["public"]['Enums']["audio_source"] | null,"created_at"?: string,"devanagari"?: string,"id"?: never,"key"?: string,"meaning_en"?: string,"meaning_hi"?: string,"roman"?: string,"updated_at"?: string,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"units": {
                  Row: {
                    "created_at": string,"id": number,"slug": string,"sort_order": number,"title_en": string,"title_hi": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"slug": string,"sort_order": number,"title_en": string,"title_hi": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"slug"?: string,"sort_order"?: number,"title_en"?: string,"title_hi"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"words": {
                  Row: {
                    "arabic": string,"audio_path": string | null,"audio_source": Database["public"]['Enums']["audio_source"] | null,"created_at": string,"devanagari": string,"id": number,"key": string,"meaning_en": string,"meaning_hi": string,"roman": string,"updated_at": string,"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "arabic": string,"audio_path"?: string | null,"audio_source"?: Database["public"]['Enums']["audio_source"] | null,"created_at"?: string,"devanagari": string,"id"?: never,"key": string,"meaning_en": string,"meaning_hi": string,"roman": string,"updated_at"?: string,"verified"?: boolean
                  }
                  Update: {
                    "arabic"?: string,"audio_path"?: string | null,"audio_source"?: Database["public"]['Enums']["audio_source"] | null,"created_at"?: string,"devanagari"?: string,"id"?: never,"key"?: string,"meaning_en"?: string,"meaning_hi"?: string,"roman"?: string,"updated_at"?: string,"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "complete_lesson":
{ Args: { "p_completion_id": string,"p_lesson_id": number,"p_score": number,"p_tz": string }; Returns: Json
                           },
"complete_review":
{ Args: { "p_results": Json,"p_review_id": string,"p_tz": string }; Returns: Json
                           },
"get_lesson":
{ Args: { "p_lesson_id": number }; Returns: Json
                           },
"get_review":
{ Args: { "p_limit"?: number,"p_tz": string }; Returns: Json
                           },
"review_summary":
{ Args: { "p_tz": string }; Returns: Json
                           }
          }
          Enums: {
            "audio_source": "tts"|"recorded","learner_track": "beginner"|"heritage","lesson_kind": "alphabet"|"vocab"|"sentences","script_kind": "arabic"|"devanagari","support_lang": "en"|"hi"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "audio_source": ["tts", "recorded"],"learner_track": ["beginner", "heritage"],"lesson_kind": ["alphabet", "vocab", "sentences"],"script_kind": ["arabic", "devanagari"],"support_lang": ["en", "hi"]
          }
        }
} as const
