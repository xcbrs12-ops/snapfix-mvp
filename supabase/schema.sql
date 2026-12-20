-- SnapFix MVP Supabase Schema

create table if not exists public.equipment_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  mode text not null check (mode in ('maker', 'field')),
  name text not null,              -- e.g. "Bambu Lab X1C" or "Carrier 30XA Chiller"
  material_or_spec text,           -- e.g. "PLA+ / 0.4mm" or "R-134a / 380V"
  created_at timestamptz not null default now()
);

create table if not exists public.diagnoses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  equipment_id uuid references public.equipment_profiles(id) on delete set null,
  mode text not null check (mode in ('maker', 'field')),
  symptom_summary text not null,
  qa_pairs jsonb not null default '[]'::jsonb,
  prescription jsonb not null,
  confidence_pct int,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_logs (
  id uuid primary key default gen_random_uuid(),
  diagnosis_id text not null,       -- /api/diagnose/step2 가 부여한 진단 ID (추후 diagnoses.id와 연결 가능)
  equipment text,                   -- 피드백 시점의 장비명 스냅샷
  solved boolean not null,
  note text,
  created_at timestamptz not null default now()
);

-- 이미 feedback_logs 테이블이 있는 DB용 마이그레이션 (최초 생성 시에는 no-op)
alter table public.feedback_logs add column if not exists equipment text;
