# PRD — 암호화 전화번호부 웹 애플리케이션

| 항목 | 내용 |
|---|---|
| 문서 버전 | v1.1 |
| 최종 수정 | 2026-05-21 |
| 상태 | 진행 중 |

---

## 1. 배경 및 목적

개인 전화번호는 개인정보보호법상 민감 정보에 해당한다. 기존 클라우드 기반 주소록 서비스는 평문 데이터를 서버에 저장하므로 DB 침해 사고 발생 시 연락처 전체가 그대로 유출된다. 본 서비스는 **애플리케이션 레벨 암호화**를 적용해 Supabase(DB 운영자) 포함 어떤 제3자도 저장된 연락처 원문을 열람할 수 없도록 보장한다.

---

## 2. 목표

1. 사용자가 웹 브라우저에서 연락처(이름·전화번호·메모)를 안전하게 저장·조회·수정·삭제할 수 있다.
2. DB에는 암호문만 저장되며, 복호화 키는 서버 환경변수에만 존재한다.
3. Supabase RLS로 사용자 간 데이터 격리를 보장한다.
4. Vercel 서버리스 환경에서 운영 가능한 수준의 성능을 제공한다.

---

## 3. 범위 및 비범위

### In-Scope
- 이메일 기반 회원가입 / 로그인 (Supabase Auth)
- 연락처 CRUD (이름, 전화번호, 메모)
- 소프트 삭제 (deleted_at 타임스탬프)
- AES-256-GCM 애플리케이션 레벨 암호화
- HMAC-SHA256 기반 검색 인덱스
- Vercel 배포

### Out-of-Scope (v1)
- 소셜 로그인(Google, Kakao 등)
- 연락처 공유·그룹 기능
- 파일 import/export (vCard, CSV)
- 모바일 네이티브 앱
- 전문(Full-text) 검색 — 접두사·부분일치는 HMAC 방식의 특성상 지원 불가

---

## 4. 사용자 스토리

| ID | 역할 | 행위 | 기대 결과 |
|---|---|---|---|
| US-01 | 신규 방문자 | 이메일로 회원가입 | 인증 메일 수신 후 로그인 가능 |
| US-02 | 로그인 사용자 | 연락처 추가 (이름·전화·메모) | 암호화 저장 후 목록에 표시 |
| US-03 | 로그인 사용자 | 연락처 목록 조회 | 본인 연락처만 복호화되어 표시 |
| US-04 | 로그인 사용자 | 이름 또는 전화번호로 검색 | HMAC 일치 결과만 반환 |
| US-05 | 로그인 사용자 | 연락처 수정 | 재암호화 후 저장, updated_at 갱신 |
| US-06 | 로그인 사용자 | 연락처 삭제 | deleted_at 설정 (소프트 삭제), 목록에서 즉시 제거 |
| US-07 | 미인증 사용자 | API 직접 호출 시도 | 401 / RLS 차단 |

---

## 5. 기능 요구사항

### 5.1 인증 (Auth)

- **FR-AUTH-01** Supabase Auth의 이메일+패스워드 방식을 사용한다.
- **FR-AUTH-02** 세션은 Supabase SSR 쿠키 방식으로 유지한다.
- **FR-AUTH-03** 모든 연락처 API는 인증된 사용자만 접근 가능하다.
- **FR-AUTH-04** 로그아웃 시 세션을 즉시 무효화한다.

### 5.2 연락처 관리 (CRUD)

- **FR-CRUD-01** 연락처 항목: 이름(필수), 전화번호(필수), 메모(선택).
- **FR-CRUD-02** 저장 전 이름·전화번호를 정규화한다 (§7.2 참조).
- **FR-CRUD-03** 연락처 삭제는 `deleted_at` 타임스탬프를 설정하는 소프트 삭제로 처리한다.
- **FR-CRUD-04** 목록 조회는 `deleted_at IS NULL` 조건으로 활성 연락처만 반환한다.
- **FR-CRUD-05** 수정 시 `updated_at`을 현재 시각으로 갱신한다.

### 5.3 검색

- **FR-SEARCH-01** 검색 방식은 **정확 일치(Exact Match)** 기반이다.
- **FR-SEARCH-02** 검색어를 정규화한 뒤 HMAC을 생성해 `name_hmac` 또는 `phone_hmac` 컬럼과 비교한다.
- **FR-SEARCH-03** 검색 결과는 본인 소유 연락처로만 제한된다.

---

## 6. 비기능 요구사항

| 분류 | 요구사항 |
|---|---|
| 보안 | 암호화 키(`ENCRYPTION_KEY`, `HMAC_KEY`)는 서버 환경변수에만 존재하며 클라이언트 번들에 포함되지 않는다 |
| 보안 | DB 직접 조회 시 모든 민감 필드는 암호문으로만 보인다 |
| 보안 | RLS 정책으로 사용자 간 데이터 격리를 DB 레벨에서 강제한다 |
| 가용성 | Vercel + Supabase 무료 티어에서 정상 운영 가능 |
| 유지보수 | 암호화 유틸은 `lib/crypto.ts` 한 파일에 집중한다 |
| 유지보수 | DB 스키마 변경 시 `supabase_setup.sql` 단일 파일로 재현 가능해야 한다 |

---

## 7. 암호화 설계

### 7.1 알고리즘

| 항목 | 선택 | 이유 |
|---|---|---|
| 대칭 암호화 | AES-256-GCM | 인증 암호화(AEAD)로 변조 탐지 내장, NIST 권장 |
| IV | `randomBytes(12)` per record | GCM 권장 96-bit, 레코드마다 독립 생성 |
| 인증 태그 | 128-bit | 암호문 뒤에 연접 후 base64 저장 |
| 검색 해시 | HMAC-SHA256 | 결정론적(동일 입력 = 동일 해시), 역산 불가 |
| 키 길이 | 256-bit (32 byte) | AES-256 필수, base64 인코딩으로 환경변수 관리 |

### 7.2 정규화 규칙

정규화는 HMAC 생성 **전**에 수행해야 동일 입력이 동일 해시를 생성한다.

| 필드 | 정규화 규칙 |
|---|---|
| 이름 | 앞뒤 공백 제거 → 다중 공백을 단일 공백으로 축소 → 소문자 변환 |
| 전화번호 | 숫자와 `+` 문자만 남기고 나머지(하이픈, 공백, 괄호) 제거 |

### 7.3 저장 포맷

```
name_ciphertext  = base64( AES-GCM(원문이름) || authTag )
name_iv          = base64( 12-byte random IV )
name_hmac        = base64( HMAC-SHA256(normalize(이름)) )

phone_ciphertext = base64( AES-GCM(normalize(전화번호)) || authTag )
phone_iv         = base64( 12-byte random IV )
phone_hmac       = base64( HMAC-SHA256(normalize(전화번호)) )
```

> **이름 암호화 원문**: 사용자 입력 그대로 (표시용)  
> **전화번호 암호화 원문**: 정규화된 값 (검색과 일관성 유지)

### 7.4 키 관리

- `ENCRYPTION_KEY`: AES-256 암/복호화 전용 키
- `HMAC_KEY`: HMAC 전용 별도 키 (키 분리로 용도 혼용 방지)
- 두 키 모두 `NEXT_PUBLIC_` 접두사 없이 서버 전용으로 선언
- Vercel 환경변수에 등록하며 로컬은 `.env.local`에 보관 (`.gitignore` 필수)

---

## 8. DB 스키마 (contacts)

```sql
CREATE TABLE contacts (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name_ciphertext  TEXT        NOT NULL,
  name_iv          TEXT        NOT NULL,
  phone_ciphertext TEXT        NOT NULL,
  phone_iv         TEXT        NOT NULL,
  memo_ciphertext  TEXT,
  memo_iv          TEXT,
  name_hmac        TEXT        NOT NULL,
  phone_hmac       TEXT        NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ           -- NULL = 활성, NOT NULL = 소프트 삭제
);
```

**인덱스**

| 인덱스 | 목적 |
|---|---|
| `(user_id, deleted_at)` | 활성 연락처 목록 조회 |
| `(user_id, name_hmac)` | 이름 검색 |
| `(user_id, phone_hmac)` | 전화번호 검색 |
| `UNIQUE (user_id, phone_hmac) WHERE deleted_at IS NULL` | 활성 연락처 중 전화번호 중복 방지 |

---

## 9. RLS 정책

```
SELECT : auth.uid() = user_id AND deleted_at IS NULL
INSERT : auth.uid() = user_id
UPDATE : auth.uid() = user_id
DELETE : auth.uid() = user_id  (하드 삭제가 필요한 경우)
```

---

## 10. 기술 스택

| 레이어 | 기술 |
|---|---|
| 프레임워크 | Next.js 14 (App Router, TypeScript) |
| 호스팅 | Vercel (서버리스) |
| DB / Auth | Supabase (PostgreSQL + Supabase Auth) |
| 암호화 | Node.js 내장 `crypto` 모듈 (AES-256-GCM, HMAC-SHA256) |
| 린트/포맷 | ESLint (`eslint-config-next`) + Prettier |

---

## 11. 소프트 삭제 정책

- 연락처 삭제 요청 시 `DELETE` SQL을 실행하지 않고 `deleted_at = NOW()`로 업데이트한다.
- 모든 조회 쿼리는 `WHERE deleted_at IS NULL` 조건을 포함한다.
- RLS SELECT 정책에도 `deleted_at IS NULL` 조건이 포함되어 우회 불가다.
- (선택 구현) 휴지통 기능: `deleted_at IS NOT NULL` 행을 별도 목록으로 조회해 복구 가능.
- 영구 삭제(하드 삭제)는 관리자 기능으로만 허용하거나 별도 API로 분리한다.

---

## 12. 보안 점검 목록

- [ ] `ENCRYPTION_KEY`, `HMAC_KEY`가 클라이언트 번들에 포함되지 않는지 확인
- [ ] 서버 로그(Vercel Function Logs)에 평문이 출력되지 않는지 확인
- [ ] Supabase Dashboard에서 DB 직접 조회 시 암호문만 보이는지 확인
- [ ] 다른 사용자의 JWT로 API 호출 시 RLS가 차단하는지 확인
- [ ] 잘못된 키로 복호화 시 에러가 외부에 노출되지 않는지 확인

---

## 13. 마일스톤

| # | 항목 | 완료 기준 |
|---|---|---|
| M1 | 프로젝트 초기 세팅 | Next.js App Router + TS, ESLint/Prettier, Vercel 연결 |
| M2 | Supabase 연동 | contacts 테이블 + RLS 정책 적용, 환경변수 설정 |
| M3 | 암호화 유틸 | `lib/crypto.ts` 단위 검증 (encrypt→decrypt 라운드트립, HMAC 재현성) |
| M4 | CRUD 구현 | 연락처 추가·목록·수정·소프트 삭제 동작 확인 |
| M5 | 검색 구현 | HMAC 기반 정확 일치 검색 동작 확인 |
| M6 | 보안 점검 | §12 체크리스트 전항목 통과 |
| M7 | 배포 | Vercel 프로덕션 URL에서 전체 기능 시연 가능 |
