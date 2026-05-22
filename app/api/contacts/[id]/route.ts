import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase-server';
import { encryptName, encryptPhone, encrypt } from '@/lib/crypto';
import type { ContactPlain } from '@/types';

// TODO(auth): 실제 로그인 구현 후 auth.uid()로 교체
const USER_ID = process.env.DEV_USER_ID ?? '';

type Params = { params: { id: string } };

export async function PUT(request: Request, { params }: Params) {
  const { id } = params;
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
    .update({
      name_ciphertext: nameEnc.ciphertext,
      name_iv: nameEnc.iv,
      phone_ciphertext: phoneEnc.ciphertext,
      phone_iv: phoneEnc.iv,
      memo_ciphertext: memoCiphertext,
      memo_iv: memoIv,
      name_hmac: nameHmac,
      phone_hmac: phoneHmac,
      updated_at: new Date().toISOString(),
    } as any)
    .eq('id', id)
    .eq('user_id', USER_ID)
    .is('deleted_at', null)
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
  return NextResponse.json(plain);
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = params;
  const supabase = getServerSupabase() as any;

  const { error } = await supabase
    .from('contacts')
    .update({ deleted_at: new Date().toISOString() } as any)
    .eq('id', id)
    .eq('user_id', USER_ID);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return new NextResponse(null, { status: 204 });
}
