begin;

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  status text not null default 'draft' check (status in ('draft', 'published')),
  pass_mark_percentage numeric(5,2) check (pass_mark_percentage between 0 and 100),
  opens_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  group_roster_frozen_at timestamptz,
  constraint quizzes_publish_requirements check (
    status <> 'published'
    or (pass_mark_percentage is not null and opens_at is not null)
  )
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  position smallint not null check (position between 1 and 10),
  question_type text not null check (question_type in ('multiple_choice', 'true_false')),
  prompt text not null check (length(trim(prompt)) > 0),
  marks numeric(8,2) not null check (marks > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quiz_questions_position_unique unique (quiz_id, position),
  constraint quiz_questions_id_quiz_unique unique (id, quiz_id)
);

create table public.quiz_question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  option_key text not null check (option_key in ('A', 'B', 'C', 'D')),
  option_text text not null check (length(trim(option_text)) > 0),
  constraint quiz_question_options_key_unique unique (question_id, option_key),
  constraint quiz_question_options_id_question_unique unique (id, question_id)
);

create table public.quiz_question_answer_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  correct_option_id uuid,
  correct_boolean boolean,
  constraint quiz_question_answer_keys_one_shape check (
    (correct_option_id is not null and correct_boolean is null)
    or (correct_option_id is null and correct_boolean is not null)
  ),
  constraint quiz_question_answer_keys_option_fk
    foreign key (correct_option_id, question_id)
    references public.quiz_question_options (id, question_id)
    on delete cascade
);

create table public.student_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_groups_name_unique unique (name)
);

create table public.student_group_memberships (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  group_id uuid not null references public.student_groups (id) on delete cascade,
  added_at timestamptz not null default now()
);

create table public.quiz_student_assignments (
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  assigned_by uuid not null references auth.users (id) on delete restrict,
  assigned_at timestamptz not null default now(),
  primary key (quiz_id, student_id)
);

create table public.quiz_group_assignments (
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  group_id uuid not null references public.student_groups (id) on delete cascade,
  assigned_by uuid not null references auth.users (id) on delete restrict,
  assigned_at timestamptz not null default now(),
  primary key (quiz_id, group_id)
);

create table public.quiz_group_roster (
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  group_id uuid not null references public.student_groups (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  frozen_at timestamptz not null,
  primary key (quiz_id, student_id),
  foreign key (quiz_id, group_id)
    references public.quiz_group_assignments (quiz_id, group_id)
    on delete cascade
);

create index student_group_memberships_group_idx
  on public.student_group_memberships (group_id, student_id);
create index quiz_student_assignments_student_idx
  on public.quiz_student_assignments (student_id, quiz_id);
create index quiz_group_assignments_group_idx
  on public.quiz_group_assignments (group_id, quiz_id);
create index quiz_group_roster_student_idx
  on public.quiz_group_roster (student_id, quiz_id);
create index quiz_group_roster_group_idx
  on public.quiz_group_roster (quiz_id, group_id, student_id);
create index quizzes_status_opens_at_idx
  on public.quizzes (status, opens_at);

alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_question_options enable row level security;
alter table public.quiz_question_answer_keys enable row level security;
alter table public.student_groups enable row level security;
alter table public.student_group_memberships enable row level security;
alter table public.quiz_student_assignments enable row level security;
alter table public.quiz_group_assignments enable row level security;
alter table public.quiz_group_roster enable row level security;

revoke insert, update on public.quizzes from authenticated;
grant select, delete on public.quizzes to authenticated;
grant insert (title, status, pass_mark_percentage, opens_at, created_by)
  on public.quizzes to authenticated;
grant update (title, status, pass_mark_percentage, opens_at, updated_at)
  on public.quizzes to authenticated;

grant select, insert, update, delete on
  public.quiz_questions,
  public.quiz_question_options,
  public.quiz_question_answer_keys,
  public.student_groups,
  public.student_group_memberships,
  public.quiz_student_assignments,
  public.quiz_group_assignments,
  public.quiz_group_roster
  to authenticated;

create policy "Administrators can manage quizzes"
  on public.quizzes for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage quiz questions"
  on public.quiz_questions for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage quiz question options"
  on public.quiz_question_options for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage quiz answer keys"
  on public.quiz_question_answer_keys for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage student groups"
  on public.student_groups for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage student group memberships"
  on public.student_group_memberships for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage individual quiz targeting"
  on public.quiz_student_assignments for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage group quiz targeting"
  on public.quiz_group_assignments for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "Administrators can manage frozen group rosters"
  on public.quiz_group_roster for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create function public.assert_quiz_structure(p_quiz_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  quiz_status text;
  attempt_started_at timestamptz;
  question_total integer;
  multiple_choice_total integer;
  true_false_total integer;
  malformed_question_total integer;
begin
  select q.status, q.first_attempt_at
    into quiz_status, attempt_started_at
  from public.quizzes q
  where q.id = p_quiz_id;

  if not found or quiz_status <> 'published' or attempt_started_at is not null then
    return;
  end if;

  select
    count(*),
    count(*) filter (where q.question_type = 'multiple_choice'),
    count(*) filter (where q.question_type = 'true_false'),
    count(*) filter (
      where (q.question_type = 'multiple_choice' and (
        (select count(*) from public.quiz_question_options o where o.question_id = q.id) <> 4
        or (select count(*) from public.quiz_question_answer_keys k
            where k.question_id = q.id and k.correct_option_id is not null) <> 1
      ))
      or (q.question_type = 'true_false' and (
        exists (select 1 from public.quiz_question_options o where o.question_id = q.id)
        or (select count(*) from public.quiz_question_answer_keys k
            where k.question_id = q.id and k.correct_boolean is not null) <> 1
      ))
    )
  into question_total, multiple_choice_total, true_false_total, malformed_question_total
  from public.quiz_questions q
  where q.quiz_id = p_quiz_id;

  if question_total <> 10
    or multiple_choice_total <> 6
    or true_false_total <> 4
    or malformed_question_total <> 0
    or not exists (
      select 1
      from public.quiz_questions q
      where q.quiz_id = p_quiz_id
      group by q.quiz_id
      having min(q.position) = 1
        and max(q.position) = 10
        and count(distinct q.position) = 10
    )
  then
    raise exception 'A published quiz must have 10 complete questions: 6 multiple choice and 4 true or false';
  end if;
end;
$$;

create function public.validate_quiz_when_published()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' then
    if tg_op = 'INSERT' then
      perform public.assert_quiz_structure(new.id);
    elsif old.status is distinct from 'published' then
      perform public.assert_quiz_structure(new.id);
    end if;

    if new.pass_mark_percentage is null or new.opens_at is null then
      raise exception 'A published quiz requires a pass mark and opening time';
    end if;
  end if;

  return new;
end;
$$;

create trigger quizzes_validate_when_published
  after insert or update of status on public.quizzes
  for each row execute function public.validate_quiz_when_published();

create function public.validate_published_quiz_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published'
    and (new.pass_mark_percentage is null or new.opens_at is null) then
    raise exception 'A published quiz requires a pass mark and opening time';
  end if;

  perform public.assert_quiz_structure(new.id);
  return new;
end;
$$;

create trigger quizzes_validate_published_settings
  after update of pass_mark_percentage, opens_at on public.quizzes
  for each row execute function public.validate_published_quiz_settings();

create function public.validate_published_quiz_content()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  old_quiz_id uuid;
  new_quiz_id uuid;
begin
  if tg_table_name = 'quiz_questions' then
    if tg_op <> 'INSERT' then old_quiz_id := old.quiz_id; end if;
    if tg_op <> 'DELETE' then new_quiz_id := new.quiz_id; end if;
  else
    if tg_op <> 'INSERT' then
      select q.quiz_id into old_quiz_id
      from public.quiz_questions q where q.id = old.question_id;
    end if;
    if tg_op <> 'DELETE' then
      select q.quiz_id into new_quiz_id
      from public.quiz_questions q where q.id = new.question_id;
    end if;
  end if;

  if old_quiz_id is not null then
    perform public.assert_quiz_structure(old_quiz_id);
  end if;
  if new_quiz_id is not null and new_quiz_id is distinct from old_quiz_id then
    perform public.assert_quiz_structure(new_quiz_id);
  end if;

  return null;
end;
$$;

create constraint trigger quiz_questions_revalidate_published
  after insert or update or delete on public.quiz_questions
  deferrable initially deferred
  for each row execute function public.validate_published_quiz_content();

create constraint trigger quiz_options_revalidate_published
  after insert or update or delete on public.quiz_question_options
  deferrable initially deferred
  for each row execute function public.validate_published_quiz_content();

create constraint trigger quiz_answer_keys_revalidate_published
  after insert or update or delete on public.quiz_question_answer_keys
  deferrable initially deferred
  for each row execute function public.validate_published_quiz_content();

create function public.protect_system_managed_quiz_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.first_attempt_at is distinct from old.first_attempt_at then
    if old.first_attempt_at is not null or current_user <> 'service_role' then
      raise exception 'first_attempt_at is system-managed';
    end if;
  end if;

  if new.group_roster_frozen_at is distinct from old.group_roster_frozen_at then
    if old.group_roster_frozen_at is not null or current_user <> 'service_role' then
      raise exception 'group_roster_frozen_at is system-managed';
    end if;
  end if;

  return new;
end;
$$;

create trigger quizzes_protect_system_managed_fields
  before update of first_attempt_at, group_roster_frozen_at on public.quizzes
  for each row execute function public.protect_system_managed_quiz_fields();

create function public.prevent_quiz_assessment_changes_after_first_attempt()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  old_quiz_id uuid;
  new_quiz_id uuid;
  attempt_started boolean;
begin
  if tg_table_name = 'quizzes' then
    old_quiz_id := old.id;
    if tg_op <> 'DELETE' then new_quiz_id := new.id; end if;
  elsif tg_table_name = 'quiz_questions' then
    if tg_op <> 'INSERT' then old_quiz_id := old.quiz_id; end if;
    if tg_op <> 'DELETE' then new_quiz_id := new.quiz_id; end if;
  else
    if tg_op <> 'INSERT' then
      select q.quiz_id into old_quiz_id
      from public.quiz_questions q where q.id = old.question_id;
    end if;
    if tg_op <> 'DELETE' then
      select q.quiz_id into new_quiz_id
      from public.quiz_questions q where q.id = new.question_id;
    end if;
  end if;

  select exists (
    select 1 from public.quizzes q
    where q.id in (old_quiz_id, new_quiz_id)
      and q.first_attempt_at is not null
  ) into attempt_started;

  if attempt_started then
    raise exception 'Quiz assessment content, pass mark and schedule are locked after the first attempt begins';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger quizzes_lock_assessment_settings_after_attempt
  before update of pass_mark_percentage, opens_at on public.quizzes
  for each row execute function public.prevent_quiz_assessment_changes_after_first_attempt();

create trigger quizzes_prevent_delete_after_attempt
  before delete on public.quizzes
  for each row execute function public.prevent_quiz_assessment_changes_after_first_attempt();

create trigger quiz_questions_lock_after_first_attempt
  before insert or update or delete on public.quiz_questions
  for each row execute function public.prevent_quiz_assessment_changes_after_first_attempt();

create trigger quiz_question_options_lock_after_first_attempt
  before insert or update or delete on public.quiz_question_options
  for each row execute function public.prevent_quiz_assessment_changes_after_first_attempt();

create trigger quiz_question_answer_keys_lock_after_first_attempt
  before insert or update or delete on public.quiz_question_answer_keys
  for each row execute function public.prevent_quiz_assessment_changes_after_first_attempt();

commit;