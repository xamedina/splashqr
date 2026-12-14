-- Owner access: every Pro feature and no limit on dynamic codes, whatever the Stripe plan says.
-- The Stripe webhook only writes `plan`, so a renewal or plan change never turns this off.
-- Users can read their own profile but have no update policy, so they can't set this themselves.
-- Turn it on for an account by hand in the SQL Editor:
--   update public.profiles set owner_access = true where id = '<user id>';
alter table public.profiles add column if not exists owner_access boolean not null default false;

comment on column public.profiles.owner_access is
  'Set by hand. Every Pro feature with no code limit, independent of Stripe. Never written by the app.';
