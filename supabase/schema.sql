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
  symptom_summary text,             -- 해결 사례 검색(RAG)에 쓰는 증상 요약 스냅샷
  root_cause text,                  -- 처방 카드의 추정 원인
  actions jsonb,                    -- 처방 카드의 실행 단계 [{label, instruction}]
  created_at timestamptz not null default now()
);

-- 이미 feedback_logs 테이블이 있는 DB용 마이그레이션 (최초 생성 시에는 no-op)
alter table public.feedback_logs add column if not exists equipment text;
alter table public.feedback_logs add column if not exists symptom_summary text;
alter table public.feedback_logs add column if not exists root_cause text;
alter table public.feedback_logs add column if not exists actions jsonb;

-- ---------------------------------------------------------------------------
-- Large-manual DB indexing (RAG over service manuals)
-- ---------------------------------------------------------------------------
create table if not exists public.manual_documents (
  id uuid primary key default gen_random_uuid(),
  equipment text not null,
  title text not null,
  total_pages int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.manual_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.manual_documents(id) on delete cascade,
  page_number int not null,
  chunk_index int not null default 0,
  content text not null,
  tsv tsvector generated always as (to_tsvector('simple', content)) stored,
  created_at timestamptz not null default now()
);

create index if not exists manual_chunks_tsv_gin_idx on public.manual_chunks using gin (tsv);
create index if not exists manual_chunks_document_id_idx on public.manual_chunks (document_id);

-- Top matching chunks for a manual document: full-text search (websearch + plainto)
-- with an ILIKE substring fallback (useful for Korean compound words / partial tokens).
create or replace function public.search_manual_chunks(
  p_document_id uuid,
  p_query text,
  p_limit int default 5
)
returns table (
  page_number int,
  content text,
  score float
)
language sql
stable
as $$
  with params as (
    select
      btrim(coalesce(p_query, '')) as q,
      websearch_to_tsquery('simple', btrim(coalesce(p_query, ''))) as web_query,
      plainto_tsquery('simple', btrim(coalesce(p_query, ''))) as plain_query
  )
  select
    mc.page_number,
    mc.content,
    greatest(
      coalesce(ts_rank(mc.tsv, p.web_query), 0.0),
      coalesce(ts_rank(mc.tsv, p.plain_query), 0.0),
      case
        when p.q <> '' and mc.content ilike ('%' || p.q || '%') then 0.001
        else 0.0
      end
    )::float as match_score
  from public.manual_chunks mc
  cross join params p
  where mc.document_id = p_document_id
    and (
      mc.tsv @@ p.web_query
      or mc.tsv @@ p.plain_query
      or (p.q <> '' and mc.content ilike ('%' || p.q || '%'))
    )
  order by match_score desc, mc.page_number asc, mc.chunk_index asc
  limit greatest(1, least(coalesce(p_limit, 5), 50));
$$;

-- Only the backend's service_role key may run manual search; clients never call this RPC directly.
-- PostgreSQL grants EXECUTE to PUBLIC by default, so revoke PUBLIC as well as anon/authenticated.
revoke all on function public.search_manual_chunks(uuid, text, int) from public, anon, authenticated;
grant execute on function public.search_manual_chunks(uuid, text, int) to service_role;

-- ---------------------------------------------------------------------------
-- 30-day free tester invite codes
-- ---------------------------------------------------------------------------
create table if not exists public.tester_codes (
  code text primary key,
  duration_days int not null default 30,
  max_uses int not null default 1,
  used_count int not null default 0,
  note text,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.tester_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.tester_codes(code) on delete cascade,
  device_id text not null,
  email text,
  activated_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists tester_redemptions_device_id_idx on public.tester_redemptions (device_id, expires_at desc);
create index if not exists tester_redemptions_code_device_idx on public.tester_redemptions (code, device_id);
