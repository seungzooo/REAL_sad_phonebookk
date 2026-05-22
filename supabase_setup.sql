-- ============================================================
-- Supabase SQL Editor에 전체를 복사해서 한 번에 실행하세요
-- ============================================================


-- ------------------------------------------------------------
-- 1. contacts 테이블
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contacts (
  -- 식별자
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- 암호화된 이름 (AES-256-GCM)
  name_ciphertext  TEXT NOT NULL,
  name_iv          TEXT NOT NULL,          -- base64 인코딩된 12-byte IV

  -- 암호화된 전화번호 (AES-256-GCM)
  phone_ciphertext TEXT NOT NULL,
  phone_iv         TEXT NOT NULL,

  -- 암호화된 메모 (선택)
  memo_ciphertext  TEXT,
  memo_iv          TEXT,

  -- HMAC-SHA256 (검색용, 정규화된 평문으로 생성)
  name_hmac        TEXT NOT NULL,
  phone_hmac       TEXT NOT NULL,

  -- 타임스탬프
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at  TIMESTAMPTZ                          -- NULL = 활성, NOT NULL = 소프트 삭제
);

-- memo 필드 NULL 일관성 제약: iv는 ciphertext가 있을 때만 존재
ALTER TABLE contacts
  ADD CONSTRAINT memo_iv_consistency
    CHECK (
      (memo_ciphertext IS NULL AND memo_iv IS NULL) OR
      (memo_ciphertext IS NOT NULL AND memo_iv IS NOT NULL)
    );


-- ------------------------------------------------------------
-- 2. 인덱스
-- ------------------------------------------------------------
-- 목록 조회: 내 연락처 중 삭제되지 않은 것
CREATE INDEX IF NOT EXISTS idx_contacts_user_deleted
  ON contacts (user_id, deleted_at);

-- HMAC 검색
CREATE INDEX IF NOT EXISTS idx_contacts_user_name_hmac
  ON contacts (user_id, name_hmac);

CREATE INDEX IF NOT EXISTS idx_contacts_user_phone_hmac
  ON contacts (user_id, phone_hmac);

-- (선택) 전화번호 중복 방지: 활성 연락처에서 user_id + phone_hmac 유니크
-- 중복 허용이 필요하면 아래 줄을 주석 처리하세요
CREATE UNIQUE INDEX IF NOT EXISTS idx_contacts_user_phone_unique
  ON contacts (user_id, phone_hmac)
  WHERE deleted_at IS NULL;


-- ------------------------------------------------------------
-- 3. updated_at 자동 갱신 트리거
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contacts_set_updated_at ON contacts;
CREATE TRIGGER contacts_set_updated_at
  BEFORE UPDATE ON contacts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();


-- ------------------------------------------------------------
-- 4. RLS (Row Level Security)
-- ------------------------------------------------------------
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

-- 기존 정책 초기화 (재실행 시 충돌 방지)
DROP POLICY IF EXISTS "contacts_select" ON contacts;
DROP POLICY IF EXISTS "contacts_insert" ON contacts;
DROP POLICY IF EXISTS "contacts_update" ON contacts;
DROP POLICY IF EXISTS "contacts_delete" ON contacts;

-- SELECT: 본인 소유 + 삭제되지 않은 행만
CREATE POLICY "contacts_select" ON contacts
  FOR SELECT
  USING (auth.uid() = user_id AND deleted_at IS NULL);

-- INSERT: 본인 user_id로만 삽입 가능
CREATE POLICY "contacts_insert" ON contacts
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- UPDATE: 본인 소유 행만 수정 가능 (소프트 삭제 포함)
CREATE POLICY "contacts_update" ON contacts
  FOR UPDATE
  USING (auth.uid() = user_id);

-- DELETE: 하드 삭제가 필요한 경우 (기본은 소프트 삭제로 운용)
CREATE POLICY "contacts_delete" ON contacts
  FOR DELETE
  USING (auth.uid() = user_id);
