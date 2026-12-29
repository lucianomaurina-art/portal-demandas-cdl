create or replace function public.save_kpi_entries(p_entries jsonb,p_year integer,p_month integer)
returns table(id text,version integer,owner_id uuid,payload jsonb)
language plpgsql security invoker set search_path='' as $$
declare entry jsonb; current_row public.kpi_records%rowtype; next_payload jsonb; rows_json jsonb; input_json jsonb; part record; value_json jsonb; day_limit integer; deadline date; current_day date:=(now() at time zone 'America/Sao_Paulo')::date; actor_name text;
begin
 if auth.uid() is null or not public.kpi_has_access() then raise exception 'Entre com um usuário interno ativo.' using errcode='42501';end if;
 if p_year is null or p_year<2016 or p_year>2100 or p_month is null or p_month<0 or p_month>11 then raise exception 'Competência inválida.';end if;
 if jsonb_typeof(p_entries) is distinct from 'array' then raise exception 'Lançamentos inválidos.';end if;
 if jsonb_array_length(p_entries)<1 or jsonb_array_length(p_entries)>3 then raise exception 'Informe de um a três lançamentos.';end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(p_entries) x)<>jsonb_array_length(p_entries) then raise exception 'Indicadores repetidos ou inválidos.';end if;
 select p.name into actor_name from public.profiles p where p.id=auth.uid();
 for entry in select x from jsonb_array_elements(p_entries) x order by x->>'id' loop
  if jsonb_typeof(entry) is distinct from 'object' or jsonb_typeof(entry->'version') is distinct from 'number' or not(entry?'actual' or entry?'inputs') then raise exception 'Lançamento inválido.';end if;
  select r.* into current_row from public.kpi_records r where r.id=entry->>'id' for update;
  if not found then raise exception 'Indicador indisponível. Atualize os dados.' using errcode='40001';end if;
  if not public.kpi_can_edit(current_row.owner_id) then raise exception 'Sem permissão para editar um dos indicadores de origem.' using errcode='42501';end if;
  if current_row.version<>(entry->>'version')::integer then raise exception 'Um indicador mudou em outro acesso. Atualize os dados antes de salvar.' using errcode='40001';end if;
  if coalesce((current_row.payload->>'lock')::boolean,false) then
   if p_year<extract(year from current_day)::integer then raise exception 'Esta competência está fechada.';end if;
   day_limit=nullif(current_row.payload->>'day','')::integer;
   if day_limit is not null then
    deadline=(make_date(p_year,p_month+1,1)+interval '2 months'-interval '1 day')::date;
    deadline=date_trunc('month',deadline)::date+least(day_limit,extract(day from deadline)::integer)-1;
    if current_day>deadline then raise exception 'Esta competência está fechada.';end if;
   end if;
  end if;
  next_payload=current_row.payload;
  if next_payload->'years'->p_year::text is null then
   select jsonb_agg(jsonb_build_array(null,null)) into rows_json from generate_series(1,12);
   next_payload=jsonb_set(next_payload,array['years',p_year::text],rows_json,true);
  end if;
  if p_year>=2027 and entry?'actual' and current_row.id in ('MAT-8','MAT-13','MAT-19','MAT-6','MAT-12','MAT-27','MAT-41','MAT-4','MAT-10','MAT-17','MAT-22','MAT-24','MAT-26','MAT-30','MAT-33','MAT-36','MAT-39') then raise exception 'Preencha os componentes deste indicador calculado.';end if;
  if entry?'actual' then
   value_json=entry->'actual';
   if jsonb_typeof(value_json) not in ('null','number') then raise exception 'Realizado inválido.';end if;
   if jsonb_typeof(value_json)='number' and abs((value_json#>>'{}')::numeric)>1e15 then raise exception 'Realizado fora do limite.';end if;
   if current_row.id in ('MAT-2','MAT-7','MAT-14','MAT-20') and jsonb_typeof(value_json)='number' and ((value_json#>>'{}')::numeric<0 or trunc((value_json#>>'{}')::numeric)<>(value_json#>>'{}')::numeric) then raise exception 'Informe uma quantidade inteira não negativa.';end if;
   rows_json=next_payload->'years'->p_year::text;
   if rows_json is null then select jsonb_agg(jsonb_build_array(null,null)) into rows_json from generate_series(1,12);end if;
   rows_json=jsonb_set(rows_json,array[p_month::text,'1'],value_json,false);
   next_payload=jsonb_set(next_payload,array['years',p_year::text],rows_json,true);
  end if;
  if entry?'inputs' then
   input_json=entry->'inputs';
   if jsonb_typeof(input_json) is distinct from 'object' or input_json='{}'::jsonb then raise exception 'Componentes inválidos.';end if;
   for part in select * from jsonb_each(input_json) loop
    if not ((part.key='arrears' and current_row.id in ('MAT-6','MAT-12','MAT-27','MAT-41')) or (part.key='directCosts' and current_row.id in ('MAT-4','MAT-10','MAT-17','MAT-22','MAT-24','MAT-26','MAT-30','MAT-33','MAT-36','MAT-39'))) then raise exception 'Componente não permitido neste indicador.';end if;
    if jsonb_typeof(part.value) not in ('null','number') then raise exception 'Componente inválido.';end if;
    if jsonb_typeof(part.value)='number' and ((part.value#>>'{}')::numeric<0 or (part.value#>>'{}')::numeric>1e15) then raise exception 'Informe um valor não negativo para o componente.';end if;
   end loop;
   next_payload=jsonb_set(next_payload,'{calculationInputs}',coalesce(next_payload->'calculationInputs','{}'::jsonb),true);
   next_payload=jsonb_set(next_payload,array['calculationInputs',p_year::text],coalesce(next_payload->'calculationInputs'->p_year::text,'{}'::jsonb),true);
   next_payload=jsonb_set(next_payload,array['calculationInputs',p_year::text,p_month::text],coalesce(next_payload->'calculationInputs'->p_year::text->p_month::text,'{}'::jsonb)||input_json,true);
  end if;
  next_payload=jsonb_set(next_payload,'{log}',coalesce(next_payload->'log','[]'::jsonb)||jsonb_build_array(jsonb_build_object('text',coalesce(actor_name,'Usuário interno')||' · Lançamento rápido de '||(p_month+1)||'/'||p_year||' atualizado.','date',now())),true);
  update public.kpi_records r set payload=next_payload where r.id=current_row.id and r.version=current_row.version;
  if not found then raise exception 'Não foi possível gravar. Atualize os dados.' using errcode='40001';end if;
 end loop;
 return query select r.id,r.version,r.owner_id,r.payload from public.kpi_records r where r.id in(select x->>'id' from jsonb_array_elements(p_entries) x) order by r.id;
end;
$$;
revoke all on function public.save_kpi_entries(jsonb,integer,integer) from public,anon;
grant execute on function public.save_kpi_entries(jsonb,integer,integer) to authenticated;
