begin;

-- Timo Auth and multi-device workspace sync.
-- Only the browser-safe anon key is needed by clients; all writes go through
-- the owner-scoped RPCs below.

-- ---------------------------------------------------------------------------
-- Workspace, journal, and device-session tables
-- ---------------------------------------------------------------------------

create table public.timo_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null
    check (jsonb_typeof(data) = 'object' and data ->> 'schemaVersion' = '3'),
  revision bigint not null default 0 check (revision >= 0),
  reset_revision bigint not null default 0
    check (reset_revision >= 0 and reset_revision <= revision),
  updated_at timestamptz not null default now()
);

create table public.timo_changes (
  user_id uuid not null references auth.users (id) on delete cascade,
  revision bigint not null check (revision > 0),
  session_id uuid not null,
  patches jsonb not null,
  is_reset boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, revision),
  check (jsonb_typeof(patches) = 'array')
);

create table public.timo_device_sessions (
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  device_label text not null check (char_length(device_label) between 1 and 80),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, session_id)
);

alter table public.timo_workspaces enable row level security;
alter table public.timo_changes enable row level security;
alter table public.timo_device_sessions enable row level security;

revoke all on table public.timo_workspaces from anon, authenticated;
revoke all on table public.timo_changes from anon, authenticated;
revoke all on table public.timo_device_sessions from anon, authenticated;
grant select on table public.timo_workspaces to authenticated;
grant select on table public.timo_changes to authenticated;
grant select on table public.timo_device_sessions to authenticated;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER avoids recursive RLS while checking the device registry.
-- The active-session window is intentionally short; heartbeat_timo_device()
-- can refresh an expired-but-not-revoked row when a suspended tab resumes.
create function public.timo_session_is_active(p_user_id uuid, p_session_id text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select coalesce(
    p_user_id is not null
    and p_session_id is not null
    and exists (
      select 1
      from public.timo_device_sessions as device
      join auth.users as account on account.id = device.user_id
      where device.user_id = p_user_id
        and account.email_confirmed_at is not null
        and device.session_id::text = p_session_id
        and device.revoked_at is null
        and device.last_seen_at > pg_catalog.now() - interval '2 minutes'
    ),
    false
  );
$$;

-- RLS needs a zero-argument predicate so authenticated clients cannot use
-- the internal helper as an oracle for another account's session IDs.
create function public.timo_current_session_is_active()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select public.timo_session_is_active(
    auth.uid(),
    auth.jwt() ->> 'session_id'
  );
$$;

-- Apply a JSON-pointer-like path. Array path segments use @id:<value> so
-- concurrent edits target stable nested IDs rather than array positions.
create function public.timo_jsonb_mutate_path(
  p_target jsonb,
  p_path text[],
  p_value jsonb,
  p_remove boolean
)
returns jsonb
language plpgsql
immutable
set search_path = pg_catalog, public
as $$
declare
  v_target jsonb := p_target;
  v_key text;
  v_child jsonb;
  v_changed jsonb;
  v_index bigint;
  v_length integer;
begin
  v_length := coalesce(pg_catalog.array_length(p_path, 1), 0);
  if v_length = 0 then
    if p_remove then
      return null;
    end if;
    return p_value;
  end if;

  if v_target is null or v_target = 'null'::jsonb then
    if p_path[1] like '@id:%' then
      v_target := '[]'::jsonb;
    else
      v_target := '{}'::jsonb;
    end if;
  end if;

  if pg_catalog.jsonb_typeof(v_target) = 'object' then
    v_key := p_path[1];
    if v_length = 1 then
      if p_remove then
        return v_target - v_key;
      end if;
      return pg_catalog.jsonb_set(v_target, array[v_key], p_value, true);
    end if;

    v_child := v_target -> v_key;
    if v_child is null and p_remove then
      return v_target;
    end if;
    v_changed := public.timo_jsonb_mutate_path(
      v_child, p_path[2:v_length], p_value, p_remove
    );
    return pg_catalog.jsonb_set(v_target, array[v_key], v_changed, true);
  end if;

  if pg_catalog.jsonb_typeof(v_target) = 'array' and p_path[1] like '@id:%' then
    v_key := pg_catalog.substr(p_path[1], 5);
    select element.ordinality
      into v_index
    from pg_catalog.jsonb_array_elements(v_target) with ordinality as element(value, ordinality)
    where element.value ->> 'id' = v_key
    order by element.ordinality
    limit 1;

    if v_index is null then
      if p_remove or v_length > 1 then
        return v_target;
      end if;
      return v_target || pg_catalog.jsonb_build_array(p_value);
    end if;

    if v_length = 1 and p_remove then
      select coalesce(pg_catalog.jsonb_agg(element.value order by element.ordinality), '[]'::jsonb)
        into v_changed
      from pg_catalog.jsonb_array_elements(v_target) with ordinality as element(value, ordinality)
      where element.ordinality <> v_index;
      return v_changed;
    end if;

    if v_length = 1 then
      v_changed := p_value;
    else
      select element.value
        into v_child
      from pg_catalog.jsonb_array_elements(v_target) with ordinality as element(value, ordinality)
      where element.ordinality = v_index;
      v_changed := public.timo_jsonb_mutate_path(
        v_child, p_path[2:v_length], p_value, p_remove
      );
    end if;

    return (
      select coalesce(
        pg_catalog.jsonb_agg(
          case when element.ordinality = v_index then v_changed else element.value end
          order by element.ordinality
        ),
        '[]'::jsonb
      )
      from pg_catalog.jsonb_array_elements(v_target) with ordinality as element(value, ordinality)
    );
  end if;

  -- A concurrently removed parent must not be recreated by a stale nested edit.
  return v_target;
end;
$$;

create function public.timo_empty_workspace(p_language text)
returns jsonb
language sql
immutable
set search_path = pg_catalog, public
as $$
  select pg_catalog.jsonb_build_object(
    'schemaVersion', 3,
    'settings', pg_catalog.jsonb_build_object(
      'displayName', '',
      'email', '',
      'avatarDataUrl', '',
      'bio', '',
      'studentInfo', pg_catalog.jsonb_build_object(
        'institution', '',
        'major', '',
        'academicLevel', ''
      ),
      'studyStart', '09:00',
      'studyEnd', '18:00',
      'breakMinutes', 15,
      'notifications', true,
      'notificationPrefs', pg_catalog.jsonb_build_object(
        'taskReminders', true,
        'upcomingDeadlineReminders', true,
        'overdueTaskNotifications', true,
        'classScheduleReminders', true,
        'upcomingActivityReminders', true,
        'learningScheduleReminders', true,
        'learningProgressReminders', true,
        'dailyExpenseSummary', true,
        'browserNotifications', false,
        'generalUpdates', true,
        'reminderLeadMinutes', 4320
      ),
      'darkMode', false,
      'theme', 'light',
      'language', p_language,
      'dateFormat', 'locale',
      'timeFormat', '12h',
      'weekStartsOn', 1,
      'learningGoal', '',
      'aiPrefs', pg_catalog.jsonb_build_object(
        'responseStyle', 'balanced',
        'explanationLevel', 'intermediate',
        'autoTaskPriorityAnalysis', true,
        'learningRecommendations', true,
        'autoPrepareMaterials', true,
        'assistantSuggestions', true,
        'allowScheduleContext', true
      ),
      'calendarPrefs', pg_catalog.jsonb_build_object(
        'defaultView', 'Month',
        'defaultReminder', '',
        'defaultEventDurationMinutes', 60,
        'showTaskDeadlines', true,
        'timezone', 'auto'
      )
    ),
    'tasks', '[]'::jsonb,
    'events', '[]'::jsonb,
    'topics', '[]'::jsonb,
    'roadmap', '[]'::jsonb,
    'learningGoal', 'null'::jsonb,
    'learningPath', '[]'::jsonb,
    'learningMaterials', '[]'::jsonb,
    'practiceAttempts', '[]'::jsonb,
    'learningActivity', '[]'::jsonb,
    'learningChat', '[]'::jsonb,
    'expenses', '[]'::jsonb,
    'dailySummaries', '[]'::jsonb
  );
$$;

create function public.timo_validate_patches(p_patches jsonb, p_base_revision bigint)
returns void
language plpgsql
immutable
set search_path = pg_catalog, public
as $$
declare
  v_patch jsonb;
  v_op text;
  v_collection text;
  v_key text;
  v_path text;
  v_decoded_segment text;
  v_segments text[];
  v_paths text[];
  v_i integer;
  v_j integer;
  v_field text;
  v_key_field text;
  v_root_value jsonb;
begin
  if p_patches is null or pg_catalog.jsonb_typeof(p_patches) <> 'array' then
    raise exception using errcode = '22023', message = 'patches must be a JSON array';
  end if;
  if pg_catalog.jsonb_array_length(p_patches) > 1000
     or pg_catalog.pg_column_size(p_patches) > 5000000 then
    raise exception using errcode = '22023', message = 'patch batch exceeds the supported size';
  end if;
  if p_base_revision is null or p_base_revision < 0 then
    raise exception using errcode = '22023', message = 'invalid base revision';
  end if;

  for v_patch in select value from pg_catalog.jsonb_array_elements(p_patches)
  loop
    if pg_catalog.jsonb_typeof(v_patch) <> 'object'
       or (v_patch - array['op', 'collection', 'key', 'changes', 'deletedFields', 'baseRevision']) <> '{}'::jsonb then
      raise exception using errcode = '22023', message = 'invalid patch object';
    end if;

    v_op := v_patch ->> 'op';
    v_collection := v_patch ->> 'collection';
    v_key := v_patch ->> 'key';
    if v_op is null or v_op not in ('upsert', 'delete', 'merge')
       or v_collection is null or v_collection not in (
         'tasks', 'events', 'topics', 'roadmap', 'learningPath',
         'learningMaterials', 'practiceAttempts', 'learningActivity',
         'learningChat', 'expenses', 'dailySummaries', 'settings',
         'learningGoal', 'schemaVersion'
       )
       or v_key is null or pg_catalog.char_length(v_key) not between 1 and 256
       or pg_catalog.jsonb_typeof(v_patch -> 'key') <> 'string'
       or pg_catalog.jsonb_typeof(v_patch -> 'baseRevision') <> 'number'
       or (v_patch ->> 'baseRevision')::numeric < 0
       or (v_patch ->> 'baseRevision')::numeric <> trunc((v_patch ->> 'baseRevision')::numeric) then
      raise exception using errcode = '22023', message = 'invalid patch metadata';
    end if;

    if v_patch ? 'changes' and pg_catalog.jsonb_typeof(v_patch -> 'changes') <> 'object' then
      raise exception using errcode = '22023', message = 'patch changes must be an object';
    end if;
    if v_patch ? 'deletedFields' and pg_catalog.jsonb_typeof(v_patch -> 'deletedFields') <> 'array' then
      raise exception using errcode = '22023', message = 'deletedFields must be an array';
    end if;
    if v_op = 'delete' then
      if v_collection in ('settings', 'schemaVersion') then
        raise exception using errcode = '22023', message = 'this collection cannot be deleted';
      end if;
      if v_patch ? 'changes' or v_patch ? 'deletedFields' then
        raise exception using errcode = '22023', message = 'delete patches cannot include field changes';
      end if;
    elsif v_op = 'upsert' then
      if not (v_patch ? 'changes')
         or not (v_patch -> 'changes' ? '')
         or (select count(*) from pg_catalog.jsonb_object_keys(v_patch -> 'changes')) <> 1
         or (v_patch ? 'deletedFields' and v_patch -> 'deletedFields' <> '[]'::jsonb) then
        raise exception using errcode = '22023', message = 'upsert patches require a root value';
      end if;
    elsif (select count(*) from pg_catalog.jsonb_object_keys(v_patch -> 'changes')) = 0
       and coalesce(pg_catalog.jsonb_array_length(v_patch -> 'deletedFields'), 0) = 0 then
      raise exception using errcode = '22023', message = 'empty merge patch';
    end if;

    v_key_field := case v_collection
      when 'tasks' then 'id'
      when 'events' then 'id'
      when 'topics' then 'id'
      when 'roadmap' then 'id'
      when 'learningPath' then 'id'
      when 'learningMaterials' then 'moduleId'
      when 'practiceAttempts' then 'id'
      when 'learningActivity' then 'id'
      when 'learningChat' then 'id'
      when 'expenses' then 'id'
      when 'dailySummaries' then 'date'
      else null
    end;

    if v_op = 'upsert' and v_key_field is not null then
      v_root_value := v_patch -> 'changes' -> '';
      if pg_catalog.jsonb_typeof(v_root_value) <> 'object'
         or v_root_value ->> v_key_field is distinct from v_key then
        raise exception using errcode = '22023', message = 'upsert key does not match its record';
      end if;
    end if;
    if v_collection in ('settings', 'learningGoal', 'schemaVersion') and v_key <> 'singleton' then
      raise exception using errcode = '22023', message = 'invalid singleton key';
    end if;
    if v_collection = 'schemaVersion' then
      if v_op <> 'merge'
         or v_patch -> 'changes' ->> '' is distinct from '3'
         or (select count(*) from pg_catalog.jsonb_object_keys(v_patch -> 'changes')) <> 1
         or (v_patch ? 'deletedFields' and v_patch -> 'deletedFields' <> '[]'::jsonb) then
        raise exception using errcode = '22023', message = 'unsupported workspace schema version';
      end if;
    end if;

    v_paths := array[]::text[];
    if v_patch ? 'changes' then
      for v_field in select key from pg_catalog.jsonb_each(v_patch -> 'changes')
      loop
        v_path := v_field;
        if v_path = '' then
          if v_op <> 'upsert' and v_collection <> 'schemaVersion' then
            raise exception using errcode = '22023', message = 'root path is only valid for upserts';
          end if;
          if v_collection = 'settings' and v_op = 'upsert' then
            v_root_value := v_patch -> 'changes' -> '';
            if pg_catalog.jsonb_typeof(v_root_value) <> 'object'
               or v_root_value ? 'email' then
              raise exception using errcode = '22023', message = 'settings snapshots cannot set Auth email';
            end if;
          end if;
        else
          if pg_catalog.left(v_path, 1) <> '/'
             or v_path ~ '(^/|/$|//|~([^01]|$))' then
            raise exception using errcode = '22023', message = 'invalid JSON pointer path';
          end if;
          v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_path, 2), '/');
          for v_i in 1..pg_catalog.array_length(v_segments, 1)
          loop
            v_decoded_segment := pg_catalog.replace(
              pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
            );
            if v_decoded_segment in ('__proto__', 'prototype', 'constructor') then
              raise exception using errcode = '22023', message = 'unsupported field path';
            end if;
            v_segments[v_i] := v_decoded_segment;
          end loop;
          if v_collection = 'settings' and v_segments[1] = 'email' then
            raise exception using errcode = '22023', message = 'Auth email is not workspace data';
          end if;
        end if;
        v_paths := pg_catalog.array_append(v_paths, v_path);
      end loop;
    end if;

    if v_patch ? 'deletedFields' then
      if exists (
        select 1
        from pg_catalog.jsonb_array_elements(v_patch -> 'deletedFields') as deleted(value)
        where pg_catalog.jsonb_typeof(deleted.value) <> 'string'
      ) then
        raise exception using errcode = '22023', message = 'deleted field paths must be strings';
      end if;
      for v_path in
        select value #>> '{}' from pg_catalog.jsonb_array_elements(v_patch -> 'deletedFields')
      loop
        if v_path is null or pg_catalog.left(v_path, 1) <> '/'
           or v_path ~ '(^/|/$|//|~([^01]|$))' then
          raise exception using errcode = '22023', message = 'invalid deleted field path';
        end if;
        v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_path, 2), '/');
        for v_i in 1..pg_catalog.array_length(v_segments, 1)
        loop
          v_decoded_segment := pg_catalog.replace(
            pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
          );
          if v_decoded_segment in ('__proto__', 'prototype', 'constructor')
             or (v_collection = 'settings' and v_i = 1 and v_decoded_segment = 'email') then
            raise exception using errcode = '22023', message = 'unsupported deleted field path';
          end if;
        end loop;
        v_paths := pg_catalog.array_append(v_paths, v_path);
      end loop;
    end if;

    -- Reject ambiguous parent/child edits in one patch; the client emits
    -- non-overlapping paths and each accepted patch has a deterministic result.
    for v_i in 1..coalesce(pg_catalog.array_length(v_paths, 1), 0)
    loop
      for v_j in v_i + 1..coalesce(pg_catalog.array_length(v_paths, 1), 0)
      loop
        if v_paths[v_i] = v_paths[v_j]
           or pg_catalog.left(v_paths[v_i], pg_catalog.length(v_paths[v_j]) + 1) = v_paths[v_j] || '/'
           or pg_catalog.left(v_paths[v_j], pg_catalog.length(v_paths[v_i]) + 1) = v_paths[v_i] || '/' then
          raise exception using errcode = '22023', message = 'overlapping paths in patch';
        end if;
      end loop;
    end loop;
  end loop;
end;
$$;

-- Internal patch application helper. Never directly exposed to browser roles.
create function public.timo_apply_patch(p_data jsonb, p_patch jsonb)
returns jsonb
language plpgsql
immutable
set search_path = pg_catalog, public
as $$
declare
  v_data jsonb := p_data;
  v_collection text := p_patch ->> 'collection';
  v_op text := p_patch ->> 'op';
  v_key text := p_patch ->> 'key';
  v_key_field text;
  v_array jsonb;
  v_item jsonb;
  v_incoming jsonb;
  v_field record;
  v_path text[];
  v_segments text[];
  v_i integer;
  v_index bigint;
  v_email jsonb;
begin
  v_key_field := case v_collection
    when 'tasks' then 'id'
    when 'events' then 'id'
    when 'topics' then 'id'
    when 'roadmap' then 'id'
    when 'learningPath' then 'id'
    when 'learningMaterials' then 'moduleId'
    when 'practiceAttempts' then 'id'
    when 'learningActivity' then 'id'
    when 'learningChat' then 'id'
    when 'expenses' then 'id'
    when 'dailySummaries' then 'date'
    else null
  end;

  if v_key_field is not null then
    v_array := coalesce(v_data -> v_collection, '[]'::jsonb);
    select element.ordinality
      into v_index
    from pg_catalog.jsonb_array_elements(v_array) with ordinality as element(value, ordinality)
    where element.value ->> v_key_field = v_key
    order by element.ordinality
    limit 1;

    if v_op = 'delete' then
      select coalesce(pg_catalog.jsonb_agg(element.value order by element.ordinality), '[]'::jsonb)
        into v_array
      from pg_catalog.jsonb_array_elements(v_array) with ordinality as element(value, ordinality)
      where element.value ->> v_key_field is distinct from v_key;
    elsif v_op = 'upsert' then
      v_incoming := p_patch -> 'changes' -> '';
      if v_index is null then
        v_array := v_array || pg_catalog.jsonb_build_array(v_incoming);
      else
        v_array := (
          select coalesce(pg_catalog.jsonb_agg(
            case when element.ordinality = v_index then v_incoming else element.value end
            order by element.ordinality
          ), '[]'::jsonb)
          from pg_catalog.jsonb_array_elements(v_array) with ordinality as element(value, ordinality)
        );
      end if;
    elsif v_op = 'merge' and v_index is not null then
      select element.value into v_item
      from pg_catalog.jsonb_array_elements(v_array) with ordinality as element(value, ordinality)
      where element.ordinality = v_index;

      for v_field in
        select key, value from pg_catalog.jsonb_each(coalesce(p_patch -> 'changes', '{}'::jsonb))
        order by key
      loop
        v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_field.key, 2), '/');
        for v_i in 1..pg_catalog.array_length(v_segments, 1)
        loop
          v_segments[v_i] := pg_catalog.replace(
            pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
          );
        end loop;
        v_item := public.timo_jsonb_mutate_path(v_item, v_segments, v_field.value, false);
      end loop;

      for v_field in
        select value #>> '{}' as path
        from pg_catalog.jsonb_array_elements(coalesce(p_patch -> 'deletedFields', '[]'::jsonb))
        order by value #>> '{}'
      loop
        v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_field.path, 2), '/');
        for v_i in 1..pg_catalog.array_length(v_segments, 1)
        loop
          v_segments[v_i] := pg_catalog.replace(
            pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
          );
        end loop;
        v_item := public.timo_jsonb_mutate_path(v_item, v_segments, null, true);
      end loop;

      v_array := (
        select coalesce(pg_catalog.jsonb_agg(
          case when element.ordinality = v_index then v_item else element.value end
          order by element.ordinality
        ), '[]'::jsonb)
        from pg_catalog.jsonb_array_elements(v_array) with ordinality as element(value, ordinality)
      );
    end if;

    return pg_catalog.jsonb_set(v_data, array[v_collection], v_array, true);
  end if;

  if v_collection = 'settings' then
    v_item := coalesce(v_data -> 'settings', '{}'::jsonb);
    if v_op = 'upsert' then
      v_incoming := p_patch -> 'changes' -> '';
      v_email := coalesce(v_item -> 'email', '""'::jsonb);
      v_item := (v_incoming - 'email') || pg_catalog.jsonb_build_object('email', v_email);
    elsif v_op = 'merge' then
      for v_field in
        select key, value from pg_catalog.jsonb_each(coalesce(p_patch -> 'changes', '{}'::jsonb))
        order by key
      loop
        v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_field.key, 2), '/');
        for v_i in 1..pg_catalog.array_length(v_segments, 1)
        loop
          v_segments[v_i] := pg_catalog.replace(
            pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
          );
        end loop;
        v_item := public.timo_jsonb_mutate_path(v_item, v_segments, v_field.value, false);
      end loop;
      for v_field in
        select value #>> '{}' as path
        from pg_catalog.jsonb_array_elements(coalesce(p_patch -> 'deletedFields', '[]'::jsonb))
        order by value #>> '{}'
      loop
        v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_field.path, 2), '/');
        for v_i in 1..pg_catalog.array_length(v_segments, 1)
        loop
          v_segments[v_i] := pg_catalog.replace(
            pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
          );
        end loop;
        v_item := public.timo_jsonb_mutate_path(v_item, v_segments, null, true);
      end loop;
    end if;
    return pg_catalog.jsonb_set(v_data, '{settings}', v_item, true);
  end if;

  if v_collection = 'learningGoal' then
    if v_op = 'delete' then
      return pg_catalog.jsonb_set(v_data, '{learningGoal}', 'null'::jsonb, true);
    elsif v_op = 'upsert' then
      return pg_catalog.jsonb_set(v_data, '{learningGoal}', p_patch -> 'changes' -> '', true);
    elsif v_op = 'merge' and v_data -> 'learningGoal' <> 'null'::jsonb then
      v_item := v_data -> 'learningGoal';
      for v_field in
        select key, value from pg_catalog.jsonb_each(coalesce(p_patch -> 'changes', '{}'::jsonb))
        order by key
      loop
        v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_field.key, 2), '/');
        for v_i in 1..pg_catalog.array_length(v_segments, 1)
        loop
          v_segments[v_i] := pg_catalog.replace(
            pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
          );
        end loop;
        v_item := public.timo_jsonb_mutate_path(v_item, v_segments, v_field.value, false);
      end loop;
      for v_field in
        select value #>> '{}' as path
        from pg_catalog.jsonb_array_elements(coalesce(p_patch -> 'deletedFields', '[]'::jsonb))
        order by value #>> '{}'
      loop
        v_segments := pg_catalog.string_to_array(pg_catalog.substr(v_field.path, 2), '/');
        for v_i in 1..pg_catalog.array_length(v_segments, 1)
        loop
          v_segments[v_i] := pg_catalog.replace(
            pg_catalog.replace(v_segments[v_i], '~1', '/'), '~0', '~'
          );
        end loop;
        v_item := public.timo_jsonb_mutate_path(v_item, v_segments, null, true);
      end loop;
      return pg_catalog.jsonb_set(v_data, '{learningGoal}', v_item, true);
    end if;
  end if;

  if v_collection = 'schemaVersion' then
    return pg_catalog.jsonb_set(v_data, '{schemaVersion}', p_patch -> 'changes' -> '', true);
  end if;

  return v_data;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

create policy timo_workspaces_select_own_active
  on public.timo_workspaces for select to authenticated
  using (
    user_id = (select auth.uid())
    and public.timo_current_session_is_active()
  );

create policy timo_changes_select_own_active
  on public.timo_changes for select to authenticated
  using (
    user_id = (select auth.uid())
    and public.timo_current_session_is_active()
  );

-- An active session can list its owner's devices. A revoked session may read
-- only its own registry row so Realtime can deliver the revocation event; it
-- still cannot read the workspace or change journal.
create policy timo_device_sessions_select_own
  on public.timo_device_sessions for select to authenticated
  using (
    user_id = (select auth.uid())
    and (
      public.timo_current_session_is_active()
      or session_id::text = (select auth.jwt() ->> 'session_id')
    )
  );

-- ---------------------------------------------------------------------------
-- Authenticated RPCs
-- ---------------------------------------------------------------------------

create function public.register_timo_device(p_device_label text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_text text := auth.jwt() ->> 'session_id';
  v_session_id uuid;
  v_device public.timo_device_sessions%rowtype;
begin
  if v_user_id is null or v_session_text is null then
    raise exception using errcode = '42501', message = 'verified authentication session required';
  end if;
  if not exists (
    select 1 from auth.users as account
    where account.id = v_user_id and account.email_confirmed_at is not null
  ) then
    raise exception using errcode = '42501', message = 'verified email address required';
  end if;
  begin
    v_session_id := v_session_text::uuid;
  exception when invalid_text_representation then
    raise exception using errcode = '42501', message = 'invalid authentication session';
  end;
  if p_device_label is null or pg_catalog.char_length(pg_catalog.btrim(p_device_label)) not between 1 and 80 then
    raise exception using errcode = '22023', message = 'device label must be 1 to 80 characters';
  end if;

  insert into public.timo_device_sessions (user_id, session_id, device_label)
  values (v_user_id, v_session_id, pg_catalog.btrim(p_device_label))
  on conflict (user_id, session_id) do update
    set device_label = excluded.device_label,
        last_seen_at = pg_catalog.now()
    where public.timo_device_sessions.revoked_at is null
  returning * into v_device;

  if not found then
    raise exception using errcode = '42501', message = 'this device session has been revoked';
  end if;
  return pg_catalog.to_jsonb(v_device);
end;
$$;

create function public.heartbeat_timo_device()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_text text := auth.jwt() ->> 'session_id';
begin
  if v_user_id is null or v_session_text is null then
    raise exception using errcode = '42501', message = 'authenticated session required';
  end if;
  update public.timo_device_sessions
    set last_seen_at = pg_catalog.now()
    where user_id = v_user_id
      and session_id::text = v_session_text
      and revoked_at is null;
  if not found then
    raise exception using errcode = '42501', message = 'device session is not registered or has been revoked';
  end if;
  return true;
end;
$$;

create function public.get_or_create_timo_workspace(p_language text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session text := auth.jwt() ->> 'session_id';
  v_workspace public.timo_workspaces%rowtype;
begin
  if v_user_id is null or not public.timo_session_is_active(v_user_id, v_session) then
    raise exception using errcode = '42501', message = 'active device session required';
  end if;
  if p_language is null or p_language not in ('id', 'en') then
    raise exception using errcode = '22023', message = 'language must be id or en';
  end if;

  insert into public.timo_workspaces (user_id, data, revision, reset_revision)
  values (v_user_id, public.timo_empty_workspace(p_language), 0, 0)
  on conflict (user_id) do nothing;

  select * into v_workspace
  from public.timo_workspaces
  where user_id = v_user_id
  for update;

  return pg_catalog.jsonb_build_object(
    'data', v_workspace.data,
    'revision', v_workspace.revision,
    'reset_revision', v_workspace.reset_revision
  );
end;
$$;

create function public.apply_timo_patches(p_base_revision bigint, p_patches jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_text text := auth.jwt() ->> 'session_id';
  v_session_id uuid;
  v_workspace public.timo_workspaces%rowtype;
  v_patch jsonb;
  v_data jsonb;
  v_revision bigint;
begin
  if v_user_id is null or not public.timo_session_is_active(v_user_id, v_session_text) then
    raise exception using errcode = '42501', message = 'active device session required';
  end if;
  perform public.timo_validate_patches(p_patches, p_base_revision);

  v_session_id := v_session_text::uuid;
  select * into v_workspace
  from public.timo_workspaces
  where user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'workspace has not been initialized';
  end if;
  if v_workspace.revision > 0 and v_workspace.data ->> 'schemaVersion' is distinct from '3' then
    raise exception using errcode = '22023', message = 'unsupported workspace schema version';
  end if;
  if p_base_revision < v_workspace.reset_revision then
    raise exception using errcode = '40001', message = 'workspace was cleared; reload before syncing';
  end if;
  if p_base_revision > v_workspace.revision then
    raise exception using errcode = '22023', message = 'base revision is ahead of the server';
  end if;
  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_patches) as submitted(patch)
    where (submitted.patch ->> 'baseRevision')::bigint < v_workspace.reset_revision
  ) then
    raise exception using errcode = '40001', message = 'a queued patch predates the workspace clear';
  end if;
  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_patches) as submitted(patch)
    where (submitted.patch ->> 'baseRevision')::bigint > v_workspace.revision
  ) then
    raise exception using errcode = '22023', message = 'patch revision is ahead of the server';
  end if;

  if pg_catalog.jsonb_array_length(p_patches) = 0 then
    return pg_catalog.jsonb_build_object(
      'data', v_workspace.data,
      'revision', v_workspace.revision,
      'reset_revision', v_workspace.reset_revision
    );
  end if;

  v_data := v_workspace.data;
  for v_patch in select value from pg_catalog.jsonb_array_elements(p_patches)
  loop
    v_data := public.timo_apply_patch(v_data, v_patch);
  end loop;
  if v_data ->> 'schemaVersion' is distinct from '3' then
    raise exception using errcode = '22023', message = 'unsupported workspace schema version';
  end if;
  if pg_catalog.pg_column_size(v_data) > 10000000 then
    raise exception using errcode = '22023', message = 'workspace exceeds the supported size';
  end if;

  v_revision := v_workspace.revision + 1;
  update public.timo_workspaces
    set data = v_data,
        revision = v_revision,
        updated_at = pg_catalog.now()
    where user_id = v_user_id;
  insert into public.timo_changes (user_id, revision, session_id, patches)
  values (v_user_id, v_revision, v_session_id, p_patches);

  return pg_catalog.jsonb_build_object(
    'data', v_data,
    'revision', v_revision,
    'reset_revision', v_workspace.reset_revision
  );
end;
$$;

create function public.clear_timo_workspace(p_language text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_text text := auth.jwt() ->> 'session_id';
  v_session_id uuid;
  v_workspace public.timo_workspaces%rowtype;
  v_revision bigint;
  v_data jsonb;
begin
  if v_user_id is null or not public.timo_session_is_active(v_user_id, v_session_text) then
    raise exception using errcode = '42501', message = 'active device session required';
  end if;
  if p_language is null or p_language not in ('id', 'en') then
    raise exception using errcode = '22023', message = 'language must be id or en';
  end if;

  v_session_id := v_session_text::uuid;
  select * into v_workspace
  from public.timo_workspaces
  where user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'workspace has not been initialized';
  end if;

  v_revision := v_workspace.revision + 1;
  v_data := public.timo_empty_workspace(p_language);
  update public.timo_workspaces
    set data = v_data,
        revision = v_revision,
        reset_revision = v_revision,
        updated_at = pg_catalog.now()
    where user_id = v_user_id;

  delete from public.timo_changes where user_id = v_user_id;
  insert into public.timo_changes (user_id, revision, session_id, patches, is_reset)
  values (v_user_id, v_revision, v_session_id, '[]'::jsonb, true);

  return pg_catalog.jsonb_build_object(
    'data', v_data,
    'revision', v_revision,
    'reset_revision', v_revision
  );
end;
$$;

create function public.revoke_timo_device(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_current_session text := auth.jwt() ->> 'session_id';
begin
  if v_user_id is null or not public.timo_session_is_active(v_user_id, v_current_session) then
    raise exception using errcode = '42501', message = 'active device session required';
  end if;
  if p_session_id is null or p_session_id::text = v_current_session then
    raise exception using errcode = '22023', message = 'cannot revoke the current device';
  end if;

  update public.timo_device_sessions
    set revoked_at = pg_catalog.now()
    where user_id = v_user_id
      and session_id = p_session_id
      and revoked_at is null;
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- Least-privilege function grants
-- ---------------------------------------------------------------------------

revoke all on function public.timo_session_is_active(uuid, text) from public, anon;
revoke all on function public.timo_session_is_active(uuid, text) from authenticated;
revoke all on function public.timo_current_session_is_active() from public, anon, authenticated;
grant execute on function public.timo_current_session_is_active() to authenticated;

revoke all on function public.timo_jsonb_mutate_path(jsonb, text[], jsonb, boolean)
  from public, anon, authenticated;
revoke all on function public.timo_empty_workspace(text)
  from public, anon, authenticated;
revoke all on function public.timo_validate_patches(jsonb, bigint)
  from public, anon, authenticated;
revoke all on function public.timo_apply_patch(jsonb, jsonb)
  from public, anon, authenticated;

revoke all on function public.register_timo_device(text) from public, anon, authenticated;
revoke all on function public.heartbeat_timo_device() from public, anon, authenticated;
revoke all on function public.get_or_create_timo_workspace(text) from public, anon, authenticated;
revoke all on function public.apply_timo_patches(bigint, jsonb) from public, anon, authenticated;
revoke all on function public.clear_timo_workspace(text) from public, anon, authenticated;
revoke all on function public.revoke_timo_device(uuid) from public, anon, authenticated;

grant execute on function public.register_timo_device(text) to authenticated;
grant execute on function public.heartbeat_timo_device() to authenticated;
grant execute on function public.get_or_create_timo_workspace(text) to authenticated;
grant execute on function public.apply_timo_patches(bigint, jsonb) to authenticated;
grant execute on function public.clear_timo_workspace(text) to authenticated;
grant execute on function public.revoke_timo_device(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime publication
-- ---------------------------------------------------------------------------

alter table public.timo_workspaces replica identity full;
alter table public.timo_changes replica identity full;
alter table public.timo_device_sessions replica identity full;

do $$
declare
  v_table text;
begin
  if not exists (
    select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime'
  ) then
    raise exception 'Supabase publication "supabase_realtime" is missing; enable Realtime and rerun this migration';
  end if;

  foreach v_table in array array['timo_workspaces', 'timo_changes', 'timo_device_sessions']
  loop
    if not exists (
      select 1
      from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute pg_catalog.format(
        'alter publication supabase_realtime add table public.%I', v_table
      );
    end if;
  end loop;
end;
$$;

commit;
