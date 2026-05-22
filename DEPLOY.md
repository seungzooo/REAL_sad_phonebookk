# 배포 가이드

## 1. Supabase 설정

1. [supabase.com](https://supabase.com) → 새 프로젝트 생성
2. **SQL Editor** → `supabase_setup.sql` 내용 붙여넣기 → 실행
3. **Project Settings → API** 에서 아래 두 값 복사:
   - `Project URL`
   - `anon public` key

## 2. 로컬 개발

```bash
# .env.local 파일 생성
cp .env.local.example .env.local
# 복사한 값으로 채우기

npm install
npm run dev
# http://localhost:3000 에서 확인
```

## 3. Vercel 배포

```bash
npm i -g vercel
vercel
```

배포 중 Environment Variables 입력 화면에서:
- `NEXT_PUBLIC_SUPABASE_URL` = Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase anon key

또는 [vercel.com](https://vercel.com) → 프로젝트 → Settings → Environment Variables 에서 추가 후 재배포.
