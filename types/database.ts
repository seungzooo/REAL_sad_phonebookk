export type Database = {
  public: {
    Tables: {
      contacts: {
        Row: {
          id: string;
          user_id: string;
          name_ciphertext: string;
          name_iv: string;
          phone_ciphertext: string;
          phone_iv: string;
          memo_ciphertext: string | null;
          memo_iv: string | null;
          name_hmac: string;
          phone_hmac: string;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          name_ciphertext: string;
          name_iv: string;
          phone_ciphertext: string;
          phone_iv: string;
          memo_ciphertext?: string | null;
          memo_iv?: string | null;
          name_hmac: string;
          phone_hmac: string;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          name_ciphertext?: string;
          name_iv?: string;
          phone_ciphertext?: string;
          phone_iv?: string;
          memo_ciphertext?: string | null;
          memo_iv?: string | null;
          name_hmac?: string;
          phone_hmac?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
