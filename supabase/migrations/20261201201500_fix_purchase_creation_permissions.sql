create or replace function public.purchase_inactive_signature(p_payload jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(kind, markers), '{}'::jsonb)
  from (
    select kind, coalesce(jsonb_object_agg(item->>'id', marker)
      filter (where marker is not null and marker <> 'null'::jsonb and item->>'id' is not null), '{}'::jsonb) as markers
    from (values ('requests','inactive'), ('drafts','inactive'), ('orders','inactive'), ('vendors','deleted')) as collections(kind, field)
    left join lateral (
      select item, item->field as marker
      from jsonb_array_elements(coalesce(p_payload->kind,'[]'::jsonb)) as entries(item)
    ) as records on true
    group by kind
  ) as signatures;
$$;
