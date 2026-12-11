-- Enforce plan limits in the database, not only in the app.
--
-- Row level security lets a signed-in user write their own codes straight through the
-- Supabase API with their own session, which skipped the checks in src/app/codes/actions.ts.
-- This trigger repeats those checks for every insert and update a signed-in user makes, so the
-- rules in src/lib/plans.ts hold however the request arrives. Keep the two in step.
-- Requests made with the service role key (no signed-in user) are not checked.

-- What a user's plan allows right now. A free account still on its trial gets Pro.
create or replace function public.plan_limits(uid uuid)
returns table (plan text, editable_dynamic int, custom_splash boolean, all_animations boolean, logo_in_code boolean)
language sql stable security invoker set search_path = '' as $$
  with p as (
    select case
             when coalesce(pr.plan, 'free') = 'free' and pr.trial_ends_at > now() then 'pro'
             else coalesce(pr.plan, 'free')
           end as plan
    from (select 1) one
    left join public.profiles pr on pr.id = uid
  )
  select p.plan,
         case p.plan when 'free' then 1 when 'starter' then 10 else null end,  -- null = no limit
         p.plan in ('starter', 'pro'),
         p.plan = 'pro',
         p.plan = 'pro'
  from p;
$$;

create or replace function public.enforce_code_plan()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  lim record;
  dyn_count int;
begin
  if uid is null then
    return new;  -- service role or SQL editor
  end if;

  select * into lim from public.plan_limits(uid);

  if tg_op = 'INSERT' then
    if new.mode = 'dynamic' and lim.editable_dynamic is not null then
      select count(*) into dyn_count from public.codes where user_id = uid and mode = 'dynamic';
      if dyn_count >= lim.editable_dynamic then
        raise exception 'Your plan includes % dynamic code(s).', lim.editable_dynamic using errcode = 'P0001';
      end if;
    end if;
  else
    -- The address printed in a QR code depends on these, so they never change after creation.
    if new.mode is distinct from old.mode or new.slug is distinct from old.slug then
      raise exception 'A code''s type of link and short address can''t be changed.' using errcode = 'P0001';
    end if;
    -- Dynamic codes over the plan's limit are frozen: they keep working but can't be edited.
    if old.mode = 'dynamic' and lim.editable_dynamic is not null and old.id not in (
      select c.id from public.codes c
      where c.user_id = old.user_id and c.mode = 'dynamic'
      order by c.created_at
      limit lim.editable_dynamic
    ) then
      raise exception 'This code is frozen on your plan.' using errcode = 'P0001';
    end if;
  end if;

  -- Switch off what the plan doesn't include, as the app does.
  if not lim.custom_splash then
    new.design := jsonb_set(new.design, '{splash,on}', 'false'::jsonb);
  end if;
  if not lim.all_animations then
    new.design := jsonb_set(new.design, '{splash,anim}', '"rise"'::jsonb);
  end if;
  if not lim.logo_in_code then
    new.design := jsonb_set(new.design, '{qr,logo}', 'false'::jsonb);
  end if;

  return new;
end $$;

drop trigger if exists codes_enforce_plan on public.codes;
create trigger codes_enforce_plan
  before insert or update on public.codes
  for each row execute function public.enforce_code_plan();

-- Only used by the triggers above, never called directly through the API.
revoke execute on function public.plan_limits(uuid) from public, anon;
grant execute on function public.plan_limits(uuid) to authenticated;  -- the trigger runs as the signed-in user
revoke execute on function public.enforce_code_plan() from public, anon, authenticated;

-- The signup trigger function was callable through the API (/rest/v1/rpc/handle_new_user).
-- Triggers don't need this permission, so take it away.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
