/**
 * 서버 전용 암호화 유틸리티
 * Node.js 내장 crypto 모듈 사용 — 클라이언트 번들에 포함되어선 안 됩니다.
 * Route Handler / Server Action 에서만 import하세요.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'crypto';

// ── 키 초기화 ──────────────────────────────────────────────────────────────
// .env.local: ENCRYPTION_KEY, HMAC_KEY (base64 인코딩된 32바이트 이상)
function loadKey(envVar: string): Buffer {
  const raw = process.env[envVar];
  if (!raw) throw new Error(`환경변수 ${envVar}가 설정되지 않았습니다.`);
  const key = Buffer.from(raw, 'base64');
  if (key.byteLength < 32) {
    throw new Error(`${envVar}는 32바이트(256-bit) 이상이어야 합니다.`);
  }
  return key.subarray(0, 32); // AES-256 → 정확히 32바이트
}

// 실제 암/복호화 시점에 키를 로드 (모듈 로드 시점 오류 방지)
function getEncryptionKey(): Buffer {
  return loadKey('ENCRYPTION_KEY');
}

function getHmacKey(): Buffer {
  return loadKey('HMAC_KEY');
}

// ── 상수 ───────────────────────────────────────────────────────────────────
const ALGORITHM = 'aes-256-gcm' as const;
const IV_BYTES = 12;       // GCM 권장 96-bit IV
const AUTH_TAG_BYTES = 16; // GCM 인증 태그 128-bit

// ── 타입 ───────────────────────────────────────────────────────────────────
export interface Encrypted {
  /** 암호문 + 인증 태그가 연접된 base64 문자열 */
  ciphertext: string;
  /** 96-bit IV, base64 */
  iv: string;
}

// ── 암호화 ─────────────────────────────────────────────────────────────────
/**
 * AES-256-GCM으로 평문을 암호화합니다.
 * ciphertext = encrypt(plaintext) || authTag  (모두 base64 저장)
 */
export function encrypt(plaintext: string): Encrypted {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv, {
    authTagLength: AUTH_TAG_BYTES,
  });

  const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext, 'utf8')), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: Buffer.concat([encrypted, authTag]).toString('base64'),
    iv: iv.toString('base64'),
  };
}

// ── 복호화 ─────────────────────────────────────────────────────────────────
/**
 * AES-256-GCM으로 복호화합니다.
 * 잘못된 키/IV/인증 태그라면 예외를 던집니다.
 */
export function decrypt(ciphertext: string, iv: string): string {
  const data = Buffer.from(ciphertext, 'base64');
  const ivBuf = Buffer.from(iv, 'base64');

  if (data.byteLength <= AUTH_TAG_BYTES) {
    throw new Error('ciphertext가 너무 짧습니다. 손상된 데이터일 수 있습니다.');
  }

  const encryptedData = data.subarray(0, data.byteLength - AUTH_TAG_BYTES);
  const authTag = data.subarray(data.byteLength - AUTH_TAG_BYTES);

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), ivBuf, {
    authTagLength: AUTH_TAG_BYTES,
  });
  decipher.setAuthTag(authTag);

  try {
    return Buffer.concat([decipher.update(encryptedData), decipher.final()]).toString('utf8');
  } catch {
    throw new Error('복호화 실패: 키 또는 IV가 올바르지 않거나 데이터가 변조되었습니다.');
  }
}

// ── HMAC ───────────────────────────────────────────────────────────────────
/**
 * 정규화된 평문에 대해 HMAC-SHA256을 생성합니다.
 * 검색 인덱스(name_hmac, phone_hmac) 생성에 사용합니다.
 * 결과는 base64 문자열입니다.
 */
export function hmac(normalizedText: string): string {
  return createHmac('sha256', getHmacKey()).update(Buffer.from(normalizedText, 'utf8')).digest('base64');
}

// ── 정규화 ─────────────────────────────────────────────────────────────────
/**
 * 이름 정규화: 앞뒤 공백 제거, 다중 공백 → 단일 공백, 소문자 변환
 * HMAC 생성 전에 반드시 호출해야 동일한 입력이 같은 해시를 가집니다.
 */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * 전화번호 정규화: 숫자와 '+' 만 남기고 나머지 제거
 * 예) "010-1234-5678" → "01012345678", "+82 10-1234-5678" → "+821012345678"
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

// ── 편의 함수 ──────────────────────────────────────────────────────────────

/**
 * 이름: 원문(표시용)을 암호화하고, 정규화 값으로 HMAC을 생성합니다.
 * - ciphertext: 사용자가 입력한 그대로 (공백·대소문자 보존) — 복호화 후 그대로 표시
 * - nameHmac:   정규화된 값으로 생성 — 검색 시 동일한 정규화 후 비교
 */
export function encryptName(name: string): { encrypted: Encrypted; nameHmac: string } {
  const normalized = normalizeName(name);
  return { encrypted: encrypt(name.trim()), nameHmac: hmac(normalized) };
}

/**
 * 전화번호: 정규화된 값을 암호화하고, 같은 값으로 HMAC을 생성합니다.
 * - ciphertext: 정규화된 숫자열 — 복호화 후에도 일관된 형태
 * - phoneHmac:  동일 정규화 값으로 생성 — 검색 일치 보장
 */
export function encryptPhone(phone: string): { encrypted: Encrypted; phoneHmac: string } {
  const normalized = normalizePhone(phone);
  return { encrypted: encrypt(normalized), phoneHmac: hmac(normalized) };
}
