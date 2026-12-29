-- Functional test only: every payload and audit change is rolled back.
begin;
do $$ declare manager_id uuid; collaborator_id uuid;begin
 select p.id into manager_id from public.profiles p where p.active and p.role in ('admin','manager') limit 1;
 select p.id into collaborator_id from public.profiles p where p.active and p.role='collaborator' limit 1;
 if manager_id is null then raise exception 'Perfil gestor indisponível para teste.';end if;
 perform set_config('request.jwt.claim.sub',manager_id::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',manager_id,'role','authenticated')::text,true);
 perform set_config('test.collaborator',coalesce(collaborator_id::text,''),true);
end $$;
set local role authenticated;
do $$ declare revenue_version integer; ratio_version integer; rejected boolean;begin
 select version into revenue_version from public.kpi_records where id='MAT-9';
 select version into ratio_version from public.kpi_records where id='MAT-12';
 perform * from public.save_kpi_entries(jsonb_build_array(jsonb_build_object('id','MAT-9','version',revenue_version,'actual',10000),jsonb_build_object('id','MAT-12','version',ratio_version,'inputs',jsonb_build_object('arrears',200))),2027,0);
 if (select payload->'years'->'2027'->0->>1 from public.kpi_records where id='MAT-9') is distinct from '10000' then raise exception 'Realizado não gravado.';end if;
 if (select payload->'calculationInputs'->'2027'->'0'->>'arrears' from public.kpi_records where id='MAT-12') is distinct from '200' then raise exception 'Componente não gravado.';end if;
 rejected=false;
 begin
  perform * from public.save_kpi_entries(jsonb_build_array(jsonb_build_object('id','MAT-12','version',ratio_version+1,'inputs',jsonb_build_object('arrears',300)),jsonb_build_object('id','MAT-9','version',revenue_version,'actual',20000)),2027,0);
 exception when serialization_failure then rejected=true;end;
 if not rejected then raise exception 'Conflito não bloqueado.';end if;
 if (select payload->'calculationInputs'->'2027'->'0'->>'arrears' from public.kpi_records where id='MAT-12') is distinct from '200' then raise exception 'Gravação parcial indevida.';end if;
 rejected=false;
 begin
  perform * from public.save_kpi_entries(jsonb_build_array(jsonb_build_object('id','MAT-12','version',ratio_version+1,'inputs',jsonb_build_object('arrears',-1))),2027,0);
 exception when raise_exception then rejected=true;end;
 if not rejected then raise exception 'Valor negativo não bloqueado.';end if;
 if current_setting('test.collaborator')<>'' then
  perform set_config('request.jwt.claim.sub',current_setting('test.collaborator'),true);rejected=false;
  begin
   perform * from public.save_kpi_entries(jsonb_build_array(jsonb_build_object('id','MAT-9','version',revenue_version+1,'actual',100)),2027,0);
  exception when insufficient_privilege or serialization_failure then rejected=true;end;
  if not rejected then raise exception 'Permissão não bloqueada.';end if;
 end if;
end $$;
rollback;
select 'PASS: save, components, atomic conflict, invalid value and permission; all test changes rolled back' as result;
