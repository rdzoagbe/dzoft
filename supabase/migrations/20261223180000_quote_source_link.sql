-- A quote prepared from an existing project keeps a link to it (23 Dec 2026, Roland's request).
-- Only the NEW quote carries the link: the original quote, its signature, invoices and payments are never written.
-- Owner-only: clients read quotes through portal_data / my_* functions, which list their fields and do not include it.
alter table public.quotes add column if not exists source_quote_id uuid;
alter table public.quotes drop constraint if exists quotes_source_quote_id_fkey;
alter table public.quotes add constraint quotes_source_quote_id_fkey
  foreign key (source_quote_id) references public.quotes(id) on delete set null;
alter table public.quotes drop constraint if exists quotes_source_not_itself;
alter table public.quotes add constraint quotes_source_not_itself check (source_quote_id is null or source_quote_id <> id);
create index if not exists quotes_source_quote_id_idx on public.quotes (source_quote_id) where source_quote_id is not null;
