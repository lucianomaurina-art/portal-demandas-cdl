begin;
create table public.portal_assistant_runs (
 id uuid primary key,
 user_id uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 module text not null check(module in ('todos','demandas','ideias','compras','obz','kpis')),
 mode text not null check(mode in ('ajuda','consultar','criar')),
 question text not null check(length(question) between 3 and 2000),
 draft jsonb,
 source_ids jsonb not null default '[]',
 model text not null,
 input_tokens integer not null default 0 check(input_tokens>=0),
 output_tokens integer not null default 0 check(output_tokens>=0),
 opened_in_form_at timestamptz
);
create index portal_assistant_user_created_idx on public.portal_assistant_runs(user_id,created_at desc);
alter table public.portal_assistant_runs enable row level security;
revoke all on public.portal_assistant_runs from public,anon,authenticated;
grant select on public.portal_assistant_runs to authenticated;
grant insert(id,user_id,module,mode,question,draft,source_ids,model,input_tokens,output_tokens) on public.portal_assistant_runs to authenticated;
grant update(opened_in_form_at) on public.portal_assistant_runs to authenticated;
create policy portal_assistant_own_read on public.portal_assistant_runs for select to authenticated
 using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active and (user_id=p.id or p.role='admin')));
create policy portal_assistant_own_insert on public.portal_assistant_runs for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active));
create policy portal_assistant_own_update on public.portal_assistant_runs for update to authenticated
 using(user_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active))
 with check(user_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active));
create table kpi_private.portal_assistant_usage (
 user_id uuid not null references auth.users(id),usage_day date not null,ai boolean not null,used integer not null default 0,
 primary key(user_id,usage_day,ai)
);
alter table kpi_private.portal_assistant_usage enable row level security;
revoke all on kpi_private.portal_assistant_usage from public,anon,authenticated;
create function kpi_private.reserve_portal_assistant(p_ai boolean) returns boolean
 language plpgsql security definer set search_path='' as $$
declare n integer; daily_limit integer:=case when p_ai then 30 else 100 end;
begin
 if p_ai is null or not exists(select 1 from public.profiles where id=auth.uid() and active) then raise exception 'Sem acesso ao assistente.';end if;
 insert into kpi_private.portal_assistant_usage(user_id,usage_day,ai,used)
 values(auth.uid(),(now() at time zone 'America/Sao_Paulo')::date,p_ai,1)
 on conflict(user_id,usage_day,ai) do update set used=portal_assistant_usage.used+1 where portal_assistant_usage.used<daily_limit returning used into n;
 return n is not null;
end;$$;
revoke all on function kpi_private.reserve_portal_assistant(boolean) from public,anon,authenticated;
grant usage on schema kpi_private to authenticated;
grant execute on function kpi_private.reserve_portal_assistant(boolean) to authenticated;
create function public.reserve_portal_assistant(p_ai boolean) returns boolean language sql security invoker set search_path='' as $$select kpi_private.reserve_portal_assistant(p_ai);$$;
revoke all on function public.reserve_portal_assistant(boolean) from public,anon;
grant execute on function public.reserve_portal_assistant(boolean) to authenticated;
commit;
