-- Milestones inside a savings goal, plus merging goals, renewing a matured deposit and importing.
-- Safe to run before the new app version is live: the old app keeps working.

-- Ordered list of {"name": text, "amount": whole VND, "deadline": "YYYY-MM-DD" | null}.
-- Empty = a plain goal. Otherwise `target` is the sum of the amounts (kept in step by the app).
alter table public.savings_goals
  add column milestones jsonb not null default '[]'::jsonb,
  add constraint savings_goals_milestones_check check (jsonb_typeof(milestones) = 'array');

-- ---------------------------------------------------------------------------
-- Merge goals into a new one: each becomes a milestone, in the order given (a goal that
-- already has milestones brings its own). Entries move over with their expense links.
-- ---------------------------------------------------------------------------
create function public.merge_savings_goals(p_goal_ids uuid[], p_name text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  merged uuid;
  found_count int;
begin
  perform 1 from public.savings_goals where id = any (p_goal_ids) for update;
  select count(*) into found_count from public.savings_goals where id = any (p_goal_ids);
  if found_count < 2 or found_count <> cardinality(p_goal_ids) then
    raise exception 'merging needs at least two different goals of the user';
  end if;

  insert into public.savings_goals (name, target, started_on, deadline, icon, color, milestones)
  select
    p_name,
    (select sum(g.target) from public.savings_goals g where g.id = any (p_goal_ids)),
    (select min(g.started_on) from public.savings_goals g where g.id = any (p_goal_ids)),
    (select max(g.deadline) from public.savings_goals g where g.id = any (p_goal_ids)),
    first_goal.icon,
    first_goal.color,
    (
      select jsonb_agg(m.item order by ids.position, m.position)
      from unnest(p_goal_ids) with ordinality as ids (id, position)
      join public.savings_goals g on g.id = ids.id
      cross join lateral jsonb_array_elements(
        case
          when jsonb_array_length(g.milestones) > 0 then g.milestones
          else jsonb_build_array(jsonb_build_object('name', g.name, 'amount', g.target, 'deadline', g.deadline))
        end
      ) with ordinality as m (item, position)
    )
  from public.savings_goals first_goal
  where first_goal.id = p_goal_ids[1]
  returning id into merged;

  update public.savings_entries set goal_id = merged where goal_id = any (p_goal_ids);
  delete from public.savings_goals where id = any (p_goal_ids);
  return merged;
end;
$$;

-- ---------------------------------------------------------------------------
-- A deposit matured: keep the interest received as its own entry, so the money and any linked
-- expense stay untouched, then start the next term (or none, when p_matures_on is null).
-- ---------------------------------------------------------------------------
create function public.renew_savings_entry(
  p_entry_id uuid,
  p_matured_on date, -- the maturity date on screen; a repeated click no longer matches it
  p_interest_received bigint,
  p_interest_note text,
  p_expected_interest bigint default 0,
  p_matures_on date default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  goal uuid;
begin
  update public.savings_entries
    set expected_interest = p_expected_interest, matures_on = p_matures_on
    where id = p_entry_id and matures_on = p_matured_on
    returning goal_id into goal;
  if not found then
    raise exception 'savings entry % maturing on % not found', p_entry_id, p_matured_on using errcode = 'P0002';
  end if;

  if p_interest_received > 0 then
    insert into public.savings_entries (goal_id, amount, occurred_on, note)
    values (goal, p_interest_received, p_matured_on, p_interest_note);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Import goals with their entries, all or nothing. The app validates the file first.
-- ---------------------------------------------------------------------------
create function public.import_savings_goals(p_goals jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  g jsonb;
  new_goal uuid;
begin
  for g in select value from jsonb_array_elements(p_goals) loop
    insert into public.savings_goals (name, target, started_on, deadline, icon, color, archived, milestones)
    values (
      g ->> 'name', (g ->> 'target')::bigint, (g ->> 'started_on')::date, (g ->> 'deadline')::date,
      g ->> 'icon', g ->> 'color', (g ->> 'archived')::boolean, g -> 'milestones'
    )
    returning id into new_goal;

    insert into public.savings_entries (goal_id, amount, expected_interest, occurred_on, matures_on, note)
    select new_goal, e.amount, e.expected_interest, e.occurred_on, e.matures_on, e.note
    from jsonb_to_recordset(g -> 'entries')
      as e (amount bigint, expected_interest bigint, occurred_on date, matures_on date, note text);
  end loop;
end;
$$;

revoke execute on function public.merge_savings_goals(uuid[], text) from public, anon;
revoke execute on function public.renew_savings_entry(uuid, date, bigint, text, bigint, date) from public, anon;
revoke execute on function public.import_savings_goals(jsonb) from public, anon;
grant execute on function public.merge_savings_goals(uuid[], text) to authenticated;
grant execute on function public.renew_savings_entry(uuid, date, bigint, text, bigint, date) to authenticated;
grant execute on function public.import_savings_goals(jsonb) to authenticated;
