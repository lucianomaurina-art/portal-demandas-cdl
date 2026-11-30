create table if not exists public.purchase_portal_states (
  singleton boolean primary key default true check (singleton),
  payload jsonb not null default '{}'::jsonb,
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create index if not exists purchase_portal_states_updated_by_idx
on public.purchase_portal_states(updated_by);

alter table public.purchase_portal_states enable row level security;

drop policy if exists purchase_portal_states_read on public.purchase_portal_states;
create policy purchase_portal_states_read
on public.purchase_portal_states for select
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active = true
  )
);

insert into public.purchase_portal_states(singleton, payload)
values (true, '{}'::jsonb)
on conflict (singleton) do nothing;

create or replace function public.purchase_inactive_signature(p_payload jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $function$
declare
  v_result jsonb := '{}'::jsonb;
  v_kind text;
  v_items jsonb;
  v_signature jsonb;
begin
  foreach v_kind in array array['drafts', 'requests', 'orders'] loop
    v_items := coalesce(p_payload->v_kind, '[]'::jsonb);
    select coalesce(
      jsonb_object_agg(coalesce(item->>'id', '?'), coalesce(item->'inactive', 'null'::jsonb)),
      '{}'::jsonb
    ) into v_signature
    from jsonb_array_elements(v_items) item;
    v_result := v_result || jsonb_build_object(v_kind, v_signature);
  end loop;
  return v_result;
end;
$function$;

create or replace function public.save_purchase_portal_state(
  p_payload jsonb,
  p_expected_version bigint
)
returns bigint
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_current public.purchase_portal_states%rowtype;
  v_next bigint;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active = true
  ) then
    raise exception 'Usuário sem acesso ao Portal de Compras' using errcode = '42501';
  end if;

  if jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Estado de compras inválido' using errcode = '22023';
  end if;

  select * into v_current
  from public.purchase_portal_states
  where singleton = true
  for update;

  if v_current.version <> p_expected_version then
    raise exception 'PURCHASE_STATE_CONFLICT:%', v_current.version using errcode = '40001';
  end if;

  if not public.is_cdl_admin()
     and public.purchase_inactive_signature(v_current.payload)
         is distinct from public.purchase_inactive_signature(p_payload) then
    raise exception 'Somente administradores podem inativar ou reativar registros de compras' using errcode = '42501';
  end if;

  v_next := v_current.version + 1;
  update public.purchase_portal_states
  set payload = p_payload,
      version = v_next,
      updated_at = now(),
      updated_by = auth.uid()
  where singleton = true;

  return v_next;
end;
$function$;

revoke all on function public.purchase_inactive_signature(jsonb) from public;
revoke all on function public.purchase_inactive_signature(jsonb) from anon;
revoke all on function public.purchase_inactive_signature(jsonb) from authenticated;
revoke all on function public.save_purchase_portal_state(jsonb, bigint) from public;
revoke all on function public.save_purchase_portal_state(jsonb, bigint) from anon;
grant execute on function public.save_purchase_portal_state(jsonb, bigint) to authenticated;

revoke all on table public.purchase_portal_states from anon;
grant select on table public.purchase_portal_states to authenticated;
