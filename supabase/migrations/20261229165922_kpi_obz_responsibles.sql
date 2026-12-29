create or replace function public.sync_kpi_obz_owners(p_year integer default 2027)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare total_expected integer; total_linked integer; updated_count integer;
begin
 if auth.uid() is null or not public.kpi_can_edit(null) then raise exception 'Somente gestores ativos podem vincular responsáveis.' using errcode='42501';end if;
 if p_year is distinct from 2027 then raise exception 'Esta vinculação usa os pacotes do exercício de 2027.';end if;
 select jsonb_array_length(c.payload->'matrix') into total_expected from public.kpi_catalog c where c.id='2027';
 with mapping(service_code,center_code) as (values
 ('SRV-01','MENSALIDADES_E_ASSOCIACOES'),('SRV-02','SPC_BRASIL'),('SRV-03','CERTIFICACAO_DIGITAL'),('SRV-04','LOCACAO_ESPACOS'),('SRV-05','SERVICOS_DE_TERCEIROS'),('SRV-06','REVISTA'),('SRV-07','EVENTOS'),('SRV-08','FORUM_CDL'),('SRV-09','CAMPANHAS'),('SRV-12','CDL_IA'))
 select count(*) into total_linked from public.kpi_catalog catalog cross join lateral jsonb_array_elements(catalog.payload->'matrix') item
 join mapping map on map.service_code=item->>'service'
 join public.obz_centers center on center.code=map.center_code and center.fiscal_year=p_year
 join public.profiles person on person.id=center.manager_id and person.active
 join public.kpi_records record on record.id=item->>'id'
 where catalog.id='2027';
 if total_expected is null or total_linked<>total_expected then raise exception 'Há indicador sem pacote correspondente ou pacote sem responsável ativo. Revise o OBZ antes de vincular.';end if;
 with mapping(service_code,center_code) as (values
 ('SRV-01','MENSALIDADES_E_ASSOCIACOES'),('SRV-02','SPC_BRASIL'),('SRV-03','CERTIFICACAO_DIGITAL'),('SRV-04','LOCACAO_ESPACOS'),('SRV-05','SERVICOS_DE_TERCEIROS'),('SRV-06','REVISTA'),('SRV-07','EVENTOS'),('SRV-08','FORUM_CDL'),('SRV-09','CAMPANHAS'),('SRV-12','CDL_IA')),
 assignments as (
 select item->>'id' indicator_id,center.id center_id,center.code center_code,person.id person_id,person.name person_name
 from public.kpi_catalog catalog cross join lateral jsonb_array_elements(catalog.payload->'matrix') item
 join mapping map on map.service_code=item->>'service'
 join public.obz_centers center on center.code=map.center_code and center.fiscal_year=p_year
 join public.profiles person on person.id=center.manager_id and person.active where catalog.id='2027')
 update public.kpi_records record set owner_id=a.person_id,
 payload=record.payload||jsonb_build_object('assignedUserId',a.person_id,'coord',a.person_name,'owner',a.person_name,'obzAssignment',jsonb_build_object('centerId',a.center_id,'centerCode',a.center_code,'fiscalYear',p_year))
 from assignments a where record.id=a.indicator_id and
 (record.owner_id is distinct from a.person_id or record.payload->>'coord' is distinct from a.person_name or record.payload->'obzAssignment'->>'centerId' is distinct from a.center_id::text);
 get diagnostics updated_count=row_count;
 return jsonb_build_object('updated',updated_count,'linked',total_linked,'fiscalYear',p_year);
end;
$$;
revoke all on function public.sync_kpi_obz_owners(integer) from public,anon;
grant execute on function public.sync_kpi_obz_owners(integer) to authenticated;
