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
  diagnosis_id uuid not null references public.diagnoses(id) on delete cascade,
  solved boolean not null,
  note text,
  created_at timestamptz not null default now()
);
