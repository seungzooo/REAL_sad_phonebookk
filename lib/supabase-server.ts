import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

/**
 * 서버 전용 Supabase 클라이언트 (service role key 사용, RLS 우회)
 * Route Handler / Server Action 에서만 import하세요.
 * SUPABASE_SERVICE_ROLE_KEY는 절대 클라이언트에 노출하지 마세요.
 */
export function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) throw new Error('NEXT_PUBLIC_SUPABASE_URL이 설정되지 않았습니다.');
  if (!key)
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY가 설정되지 않았습니다. ' +
        'Supabase 대시보드 → Project Settings → API → service_role 키를 .env.local에 추가하세요.',
    );

  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
