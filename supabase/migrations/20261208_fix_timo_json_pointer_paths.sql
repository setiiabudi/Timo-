begin;

-- The first migration accidentally rejects every merge field: ^/ matches
-- every valid JSON pointer, including /status. Patch only this predicate on
-- already-installed databases; preserve the function's grants and other logic.
do $migration$
declare
  v_function text;
  v_bad constant text := '(^/|/$|//|~([^01]|$))';
  v_good constant text := '(/$|//|~([^01]|$))';
  v_occurrences integer;
  v_rejected boolean := false;
begin
  select pg_catalog.pg_get_functiondef(
    'public.timo_validate_patches(jsonb,bigint)'::pg_catalog.regprocedure
  ) into v_function;

  v_occurrences :=
    (pg_catalog.length(v_function) - pg_catalog.length(pg_catalog.replace(v_function, v_bad, '')))
    / pg_catalog.length(v_bad);
  if v_occurrences <> 2
     or pg_catalog.left(v_function, 26) <> 'CREATE OR REPLACE FUNCTION' then
    raise exception 'Unexpected Timo patch validator; migration not applied';
  end if;

  execute replace(v_function, v_bad, v_good);

  -- Run against the actual database validator, not merely the regex text.
  perform public.timo_validate_patches(
    '[{"op":"merge","collection":"tasks","key":"test","changes":{"/status":"pending"},"baseRevision":0}]'::jsonb,
    0
  );
  begin
    perform public.timo_validate_patches(
      '[{"op":"merge","collection":"tasks","key":"test","changes":{"/a//b":true},"baseRevision":0}]'::jsonb,
      0
    );
  exception when sqlstate '22023' then
    v_rejected := true;
  end;
  if not v_rejected then
    raise exception 'Timo patch validator accepted a malformed JSON pointer';
  end if;
  if pg_catalog.has_function_privilege(
    'authenticated', 'public.timo_validate_patches(jsonb,bigint)', 'EXECUTE'
  ) then
    raise exception 'Timo patch validator unexpectedly accessible to browser roles';
  end if;
end;
$migration$;

commit;
