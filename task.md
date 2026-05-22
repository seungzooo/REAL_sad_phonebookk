# Task 체크리스트

## 1) 프로젝트/리포지토리 준비

- [x] GitHub에 새 repo 생성(공개/비공개 선택)
- [x] 로컬에 clone
- [x] Next.js(TypeScript) 프로젝트 생성
- [x] 린트/포맷터 설정(ESLint/Prettier)
- [x] 기본 커밋 & main push

---

## 2) Supabase 프로젝트 준비

- [x] Supabase 프로젝트 생성
- [ ] Supabase에서 Auth 설정(Email 로그인 또는 Magic link 중 택1)
- [x] 로컬 개발용 환경변수 확보
  - [x] SUPABASE_URL
  - [x] SUPABASE_ANON_KEY

---

## 3) DB 스키마 생성(contacts)

- [x] contacts 테이블 생성
- [x] 컬럼 추가
  - [x] id(uuid, PK)
  - [x] user_id(uuid)
  - [x] name_ciphertext(text)
  - [x] name_iv(text)
  - [x] phone_ciphertext(text)
  - [x] phone_iv(text)
  - [x] memo_ciphertext(text, nullable)
  - [x] memo_iv(text, nullable)
  - [x] name_hmac(text)
  - [x] phone_hmac(text)
  - [x] created_at, updated_at, deleted_at
- [x] 인덱스 생성
  - [x] (user_id, deleted_at)
  - [x] (user_id, name_hmac)
  - [x] (user_id, phone_hmac)
  - [x] (선택) 중복 방지 유니크 제약(user_id + phone_hmac)

---

## 4) RLS(Row Level Security) 설정

- [x] contacts에 RLS 활성화
- [x] 정책 작성
  - [x] SELECT: auth.uid() = user_id AND deleted_at IS NULL
  - [x] INSERT: auth.uid() = user_id
  - [x] UPDATE: auth.uid() = user_id
  - [x] DELETE(하드 삭제를 쓸 경우): auth.uid() = user_id
- [ ] 실제 로그인 사용자로 CRUD가 되는지 확인
- [ ] 다른 사용자로 접근이 차단되는지 확인

---

## 5) 암호화/해시 유틸 구현

### 5.1 키 준비

- [x] 로컬 .env.local에 키 추가
  - [x] ENCRYPTION_KEY (32바이트 이상, base64 권장)
  - [x] HMAC_KEY (별도 키 권장)
- [x] 키가 클라이언트 번들에 포함되지 않도록 서버에서만 사용하도록 설계

### 5.2 정규화 함수

- [x] name 정규화(공백 트림, 다중 공백 축소, 대소문자 규칙 등)
- [x] phone 정규화(하이픈 제거, 국가코드 처리 규칙 결정)

### 5.3 AES-GCM 암/복호화

- [x] encrypt(text) → {ciphertext, iv}
- [x] decrypt(ciphertext, iv) → text
- [x] 잘못된 키/iv로 복호화 실패 시 에러 처리

### 5.4 HMAC 생성

- [x] hmac(normalizedText) → hex/base64 문자열
- [x] name_hmac, phone_hmac 생성 규칙 문서화

---

## 6) Supabase 서버 클라이언트 구성(서버 전용)

- [x] 서버에서 사용할 Supabase 클라이언트 구성 (`lib/supabase-server.ts`, service role key 사용)
- [x] Auth 세션/사용자 식별 로직 결정 (현재 DEV_USER_ID, auth 구현 후 auth.uid()로 교체)
- [x] 서버 액션/Route Handler에서만 DB 접근하도록 분리

---

## 7) 기능 구현 — Create

- [x] UI: 연락처 추가 폼 구현(이름/전화/메모)
- [x] 서버: 입력 정규화 → 암호화 → HMAC 생성 → insert
- [x] 성공/실패 토스트/메시지 처리
- [x] 로컬에서 추가 동작 확인
- [x] Supabase 테이블에서 평문이 저장되지 않았는지 확인

---

## 8) 기능 구현 — Read(목록)

- [x] 서버: 내 연락처 목록 조회(`deleted_at IS NULL`)
- [x] 서버: 각 row 복호화 후 UI에 전달
- [x] UI: 목록 렌더링(이름/전화/메모)
- [x] 로컬에서 목록 확인

---

## 9) 기능 구현 — Update

- [x] UI: 수정 화면/모달 구현
- [x] 서버: 업데이트 시 재암호화 + HMAC 갱신
- [x] updated_at 갱신 확인
- [x] 로컬에서 수정 확인

---

## 10) 기능 구현 — Delete(소프트 삭제)

- [x] UI: 삭제 버튼 + 확인 다이얼로그
- [x] 서버: deleted_at 설정
- [x] 목록에서 제거되는지 확인
- [x] (선택) 휴지통/복구 기능 추가

---

## 11) 검색 구현(선택한 방식대로)

- [x] 검색 정책 확정(PRD 기준)
  - [x] 정확일치(HMAC)만 지원 또는 접두사/n-gram 지원
- [x] UI: 검색 입력창
- [x] 서버: 검색어 정규화 → HMAC 생성 → where 조건 적용
- [x] 결과가 내 데이터로만 제한되는지 확인

---

## 12) 보안 점검

- [x] 클라이언트 번들에 키가 포함되지 않았는지 확인
- [x] 서버 로그에 평문이 남지 않게 확인
- [x] Supabase RLS로 타 사용자 접근 차단 확인

---

## 13) 배포(Vercel)

- [ ] Vercel에 GitHub repo 연결
- [x] Vercel 환경변수 설정
  - [x] SUPABASE_URL
  - [x] SUPABASE_ANON_KEY
  - [x] ENCRYPTION_KEY
  - [x] HMAC_KEY
- [ ] 배포 후 로그인/CRUD 동작 확인
- [ ] 배포 환경에서 평문 저장이 없는지 확인

---

## 14) 마무리 산출물

- [ ] README에 실행 방법 정리
- [ ] PRD와 TASK 링크를 repo/문서에 연결
- [ ] 시연 체크: 추가/수정/삭제/검색 + DB 암호문 확인 + 배포 URL
