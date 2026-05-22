export interface Contact {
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
}

/** 복호화 후 UI에서 사용하는 평문 형태 */
export interface ContactPlain {
  id: string;
  name: string;
  phone: string;
  memo?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateContactInput {
  name: string;
  phone: string;
  memo?: string;
}

export interface UpdateContactInput {
  name?: string;
  phone?: string;
  memo?: string;
}
