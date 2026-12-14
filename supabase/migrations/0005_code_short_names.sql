-- Readable short links: a dynamic code can have a short name its owner picks,
-- so the printed code opens /r/<name> (like /r/bold) instead of only /r/<random slug>.
-- The random slug never changes and keeps working, so codes already printed with it are safe.
-- Names are lowercase letters, numbers and hyphens, 2 to 40 characters, and unique across all accounts.
alter table public.codes add column if not exists alias text;

alter table public.codes drop constraint if exists codes_alias_format;
alter table public.codes add constraint codes_alias_format
  check (alias is null or alias ~ '^[a-z0-9][a-z0-9-]{0,38}[a-z0-9]$');

create unique index if not exists codes_alias_key on public.codes (alias) where alias is not null;

comment on column public.codes.alias is
  'Optional readable short name for a dynamic code. /r/<alias> and /r/<slug> both open the code.';
