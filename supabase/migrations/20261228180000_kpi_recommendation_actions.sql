begin;
create table public.kpi_recommendation_demands (
 indicator_id text not null references public.kpi_records(id),
 recommendation_id text not null,
 demand_id uuid not null references public.demands(id),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 primary key(indicator_id,recommendation_id)
);
create index kpi_recommendation_demand_idx on public.kpi_recommendation_demands(demand_id);
create index kpi_recommendation_creator_idx on public.kpi_recommendation_demands(created_by);
alter table public.kpi_recommendation_demands enable row level security;
revoke all on public.kpi_recommendation_demands from public,anon,authenticated;
grant select on public.kpi_recommendation_demands to authenticated;
create policy kpi_recommendation_demands_read on public.kpi_recommendation_demands for select to authenticated using(public.kpi_has_access());

create function kpi_private.create_action_demand(p_indicator text,p_recommendation text,p_owner uuid,p_deadline date,p_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare k public.kpi_records%rowtype; a jsonb; a_index integer; o public.profiles%rowtype; actor public.profiles%rowtype;
 demand_uuid uuid; new_protocol text; out_payload jsonb; existing uuid; y text; m integer; goal numeric; actual numeric; numerator_id text; numerator numeric; denominator numeric;
begin
 select * into k from public.kpi_records where id=p_indicator for update;
 if not found or not public.kpi_can_edit(k.owner_id) then raise exception 'Sem permissão para este indicador.'; end if;
 select demand_id into existing from public.kpi_recommendation_demands where indicator_id=p_indicator and recommendation_id=p_recommendation;
 if existing is not null then
  return (select jsonb_build_object('id',id,'protocol',d.protocol) from public.demands d where id=existing);
 end if;
 if k.version<>p_version then raise exception 'Indicador alterado em outro acesso. Atualize os dados.' using errcode='40001'; end if;
 select item,(ord-1)::integer into a,a_index from jsonb_array_elements(coalesce(k.payload->'recommendations','[]')) with ordinality t(item,ord) where item->>'id'=p_recommendation;
 if a is null or a->>'status' not in ('suggested','accepted') then raise exception 'Recomendação indisponível.'; end if;
 y=a->'context'->>'year';m=(a->'context'->>'month')::integer;
 if y !~ '^[12][0-9]{3}$' or m not between 0 and 11 then raise exception 'Competência inválida.'; end if;
 goal=(k.payload->'years'->y->m->>0)::numeric;
 actual=(k.payload->'years'->y->m->>1)::numeric;
 numerator_id=case when y='2027' then case p_indicator when 'MAT-8' then 'MAT-7' when 'MAT-13' then 'MAT-14' when 'MAT-19' then 'MAT-20' end end;
 if numerator_id is not null then
  select (payload->'years'->y->m->>1)::numeric into numerator from public.kpi_records where id=numerator_id;
  select (payload->'years'->y->m->>1)::numeric into denominator from public.kpi_records where id='MAT-2';
  actual=case when denominator>0 then 100*numerator/denominator else null end;
 end if;
 if goal is null or actual is null or a->'context'->>'target' is null or a->'context'->>'actual' is null
 or abs(goal-(a->'context'->>'target')::numeric)>0.00000001*greatest(1,abs(goal))
 or abs(actual-(a->'context'->>'actual')::numeric)>0.00000001*greatest(1,abs(actual)) then raise exception 'Dados alterados. Atualize a análise.'; end if;
 if (coalesce(k.payload->>'pol','up')='down' and actual<=goal) or (coalesce(k.payload->>'pol','up')<>'down' and actual>=goal) then raise exception 'Não há desvio desfavorável nesta competência.'; end if;
 if p_deadline is null or p_deadline<current_date then raise exception 'Defina um prazo válido.'; end if;
 select * into o from public.profiles where id=p_owner and active and nullif(email,'') is not null and nullif(sector,'') is not null;
 if not found then raise exception 'Selecione um responsável ativo com setor cadastrado.'; end if;
 select * into actor from public.profiles where id=auth.uid() and active;
 new_protocol=public.submit_demand_with_assignee(
 coalesce(nullif(actor.name,''),'Gestão de KPIs'),actor.email,'Outro',o.sector,o.id,
 left((a->>'title')||E'\n'||(a->>'action'),1500),left(a->>'expected',800),p_deadline,'Média',
 left('Origem: KPIs da CDL. Indicador '||p_indicator||'. Competência '||(a->'context'->>'year')||'/'||((a->'context'->>'month')::integer+1)::text||'. Recomendação '||p_recommendation||'.',800));
 select id into demand_uuid from public.demands d where d.protocol=new_protocol;
 insert into public.kpi_recommendation_demands(indicator_id,recommendation_id,demand_id,created_by)
 values(p_indicator,p_recommendation,demand_uuid,auth.uid());
 a=a||jsonb_build_object('status','accepted','demandId',demand_uuid,'demandProtocol',new_protocol,'deadline',p_deadline,'assigneeId',o.id);
 out_payload=jsonb_set(k.payload,array['recommendations',a_index::text],a);
 out_payload=jsonb_set(out_payload,'{portalLinks}',coalesce(out_payload->'portalLinks','{}'));
 out_payload=jsonb_set(out_payload,'{portalLinks,demand}',coalesce(out_payload->'portalLinks'->'demand','[]')||jsonb_build_array(demand_uuid::text));
 update public.kpi_records set payload=out_payload where id=p_indicator;
 return jsonb_build_object('id',demand_uuid,'protocol',new_protocol);
end;
$$;
revoke all on function kpi_private.create_action_demand(text,text,uuid,date,integer) from public,anon,authenticated;
grant usage on schema kpi_private to authenticated;
grant execute on function kpi_private.create_action_demand(text,text,uuid,date,integer) to authenticated;
create function public.create_kpi_action_demand(p_indicator text,p_recommendation text,p_owner uuid,p_deadline date,p_version integer)
returns jsonb language sql security invoker set search_path='' as $$
 select kpi_private.create_action_demand(p_indicator,p_recommendation,p_owner,p_deadline,p_version);
$$;
revoke all on function public.create_kpi_action_demand(text,text,uuid,date,integer) from public,anon;
grant execute on function public.create_kpi_action_demand(text,text,uuid,date,integer) to authenticated;
commit;

begin;
create table kpi_private.ai_daily_usage (
 user_id uuid not null references auth.users(id), usage_day date not null,
 used integer not null default 0, primary key(user_id,usage_day)
);
alter table kpi_private.ai_daily_usage enable row level security;
revoke all on kpi_private.ai_daily_usage from public,anon,authenticated;
create function kpi_private.reserve_ai(p_indicator text) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not exists(select 1 from public.kpi_records where id=p_indicator and public.kpi_can_edit(owner_id)) then raise exception 'Sem permissão.'; end if;
 insert into kpi_private.ai_daily_usage(user_id,usage_day,used) values(auth.uid(),current_date,1)
 on conflict(user_id,usage_day) do update set used=ai_daily_usage.used+1 where ai_daily_usage.used<20 returning used into n;
 return n is not null;
end;$$;
revoke all on function kpi_private.reserve_ai(text) from public,anon;
grant execute on function kpi_private.reserve_ai(text) to authenticated;
create function public.reserve_kpi_ai_request(p_indicator text) returns boolean language sql security invoker set search_path='' as $$select kpi_private.reserve_ai(p_indicator);$$;
revoke all on function public.reserve_kpi_ai_request(text) from public,anon;
grant execute on function public.reserve_kpi_ai_request(text) to authenticated;
commit;
