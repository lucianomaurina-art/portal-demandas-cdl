begin;
create schema if not exists kpi_private;
revoke all on schema kpi_private from public;

create table public.kpi_catalog (
 id text primary key check(id='2027'),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 updated_at timestamptz not null default now()
);
create table public.kpi_records (
 id text primary key,
 payload jsonb not null check(jsonb_typeof(payload)='object' and payload->>'id'=id),
 owner_id uuid references public.profiles(id),
 version integer not null default 1,
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);
create index kpi_records_owner_idx on public.kpi_records(owner_id);
create table public.kpi_audit (
 id bigint generated always as identity primary key,
 indicator_id text not null references public.kpi_records(id),
 actor_id uuid references auth.users(id),
 version integer not null,
 previous_payload jsonb,
 payload jsonb not null,
 created_at timestamptz not null default now()
);
create index kpi_audit_indicator_idx on public.kpi_audit(indicator_id,created_at desc);

create function public.kpi_has_access() returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and active=true);
$$;
create function public.kpi_can_edit(p_owner uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and active=true and (role in ('admin','manager') or id=p_owner));
$$;
revoke all on function public.kpi_has_access(),public.kpi_can_edit(uuid) from public,anon;
grant execute on function public.kpi_has_access(),public.kpi_can_edit(uuid) to authenticated;

alter table public.kpi_catalog enable row level security;
alter table public.kpi_records enable row level security;
alter table public.kpi_audit enable row level security;
revoke all on public.kpi_catalog,public.kpi_records,public.kpi_audit from public,anon,authenticated;
grant select on public.kpi_catalog,public.kpi_records,public.kpi_audit to authenticated;
grant insert(id,payload,owner_id),update(payload,owner_id) on public.kpi_records to authenticated;
create policy kpi_catalog_read on public.kpi_catalog for select to authenticated using(public.kpi_has_access());
create policy kpi_records_read on public.kpi_records for select to authenticated using(public.kpi_has_access());
create policy kpi_records_insert on public.kpi_records for insert to authenticated with check(public.kpi_can_edit(null));
create policy kpi_records_update on public.kpi_records for update to authenticated using(public.kpi_can_edit(owner_id)) with check(public.kpi_can_edit(owner_id));
create policy kpi_audit_read on public.kpi_audit for select to authenticated using(public.kpi_has_access());

create function kpi_private.validate_record() returns trigger language plpgsql security invoker set search_path='' as $$
declare yr record; p jsonb;
begin
 if tg_op='UPDATE' then
  if new.owner_id is distinct from old.owner_id and not public.kpi_can_edit(null) then raise exception 'Somente gestores podem atribuir responsáveis.'; end if;
  new.version=old.version+1;
 end if;
 if new.payload->>'id' is distinct from new.id or length(trim(coalesce(new.payload->>'name','')))=0 or octet_length(new.payload::text)>500000 then raise exception 'Cadastro de indicador inválido.'; end if;
 if jsonb_typeof(new.payload->'years') is distinct from 'object' then raise exception 'Séries inválidas.'; end if;
 for yr in select * from jsonb_each(new.payload->'years') loop
  if yr.key !~ '^[12][0-9]{3}$' or jsonb_typeof(yr.value)<>'array' then raise exception 'Ano inválido.'; end if;
  if jsonb_array_length(yr.value)<>12 then raise exception 'A série deve conter 12 competências.'; end if;
  for p in select * from jsonb_array_elements(yr.value) loop
   if jsonb_typeof(p)<>'array' then raise exception 'Competência inválida.'; end if;
   if jsonb_array_length(p)<>2 or jsonb_typeof(p->0) not in ('null','number') or jsonb_typeof(p->1) not in ('null','number') then raise exception 'Meta ou realizado inválido.'; end if;
  end loop;
 end loop;
 new.updated_at=now(); new.updated_by=auth.uid();
 return new;
end;
$$;
create function kpi_private.audit_record() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.kpi_audit(indicator_id,actor_id,version,previous_payload,payload)
 values(new.id,auth.uid(),new.version,case when tg_op='UPDATE' then old.payload else null end,new.payload);
 return new;
end;
$$;
revoke all on function kpi_private.validate_record(),kpi_private.audit_record() from public,anon,authenticated;
create trigger kpi_validate before insert or update on public.kpi_records for each row execute function kpi_private.validate_record();
create trigger kpi_audit after insert or update on public.kpi_records for each row execute function kpi_private.audit_record();
commit;
