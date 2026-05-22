import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase-server';
import { encryptName, encryptPhone, encrypt, decrypt } from '@/lib/crypto';
import type { ContactPlain } from '@/types';

// TODO(auth): 실제 로그인 구현 후 auth.uid()로 교체
const USER_ID = process.env.DEV_USER_ID ?? '';

function missingUserId() {
  return NextResponse.json(
    { error: 'DEV_USER_ID 환경변수가 설정되지 않았습니다. .env.local을 확인하세요.' },
    { status: 500 },
  );
}

export async function GET() {
  if (!USER_ID) return missingUserId();

  const supabase = getServerSupabase() as any;
  const { data, error } = await supabase
    .from('contacts')
    .select('*')
    .eq('user_id', USER_ID)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const contacts: ContactPlain[] = ((data as any[]) ?? []).map((row: any) => ({
    id: row.id,
    name: decrypt(row.name_ciphertext, row.name_iv),
    phone: decrypt(row.phone_ciphertext, row.phone_iv),
    memo:
      row.memo_ciphertext && row.memo_iv
        ? decrypt(row.memo_ciphertext, row.memo_iv)
        : undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  return NextResponse.json(contacts);
}

export async function POST(request: Request) {
  if (!USER_ID) return missingUserId();

  const body = await request.json();
  const { name, phone, memo } = body as { name?: string; phone?: string; memo?: string };

  if (!name?.trim() || !phone?.trim()) {
    return NextResponse.json({ error: '이름과 전화번호를 입력해주세요.' }, { status: 400 });
  }

  const { encrypted: nameEnc, nameHmac } = encryptName(name);
  const { encrypted: phoneEnc, phoneHmac } = encryptPhone(phone);

  let memoCiphertext: string | null = null;
  let memoIv: string | null = null;
  if (memo?.trim()) {
    const enc = encrypt(memo.trim());
    memoCiphertext = enc.ciphertext;
    memoIv = enc.iv;
  }

  const supabase = getServerSupabase() as any;
  const { data, error } = await supabase
    .from('contacts')
    .insert([
      {
        user_id: USER_ID,
        name_ciphertext: nameEnc.ciphertext,
        name_iv: nameEnc.iv,
        phone_ciphertext: phoneEnc.ciphertext,
        phone_iv: phoneEnc.iv,
        memo_ciphertext: memoCiphertext,
        memo_iv: memoIv,
        name_hmac: nameHmac,
        phone_hmac: phoneHmac,
      } as any,
    ])
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const plain: ContactPlain = {
    id: (data as any).id,
    name: name.trim(),
    phone: phone.trim(),
    memo: memo?.trim() || undefined,
    created_at: (data as any).created_at,
    updated_at: (data as any).updated_at,
  };
  return NextResponse.json(plain, { status: 201 });
}
