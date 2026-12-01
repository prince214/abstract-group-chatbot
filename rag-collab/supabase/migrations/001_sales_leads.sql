-- Sales leads captured by the RAG chatbot lead capture flow.
-- Applied to Supabase project: abstract-rag-leads (xzjqxrufwsqkktnrcprq)

create table if not exists public.sales_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  company text,
  phone text,
  message text not null,
  bot_answer text,
  session_id text,
  matched_keywords text[],
  source text not null default 'website_chatbot',
  status text not null default 'new'
);

comment on table public.sales_leads is 'Sales leads captured by the RAG chatbot lead capture flow.';

alter table public.sales_leads enable row level security;

-- No public policies: only the service role (used by the backend) can read/write.
-- The service role bypasses RLS by default, so no explicit policy is needed for it.
