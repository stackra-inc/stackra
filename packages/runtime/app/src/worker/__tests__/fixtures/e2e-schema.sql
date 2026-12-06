-- Stackra file contract:
-- Purpose: the Postgres schema of the Workers end-to-end fixture service (`e2e-worker.fixture.ts`): tenant tables under
--          forced row-level security keyed on the transaction's `app.scope_id`, as every Stackra tenant table is, an
--          unscoped ticks table the Cron Trigger task writes, and the grants of the NOBYPASSRLS service role the Worker
--          connects as. `workers-e2e.worker.test.ts` applies it over the direct (superuser) connection before the run.
-- Boundary: test data only; idempotent (the schema is dropped and made again). No secret. The role is created only
--           when the job did not create it already (the worker tier workflow does, as the Compose target does).
-- Governing contract: ADR 0542 (decision 11: isolation proven on workerd); `.agents/rules/tenancy.md` (fail closed).
do $$
begin
  if not exists (select from pg_roles where rolname = 'stackra_app') then
    create role stackra_app login nobypassrls;
  end if;
end
$$;

drop schema if exists e2e cascade;
create schema e2e;

-- A tenant's notes: a row is visible and writable only inside its own scope. The fixture maps it as the `E2eNote`
-- entity (an `integer` key, so `serial`), written and read through MikroORM.
create table e2e.notes (
  id serial primary key,
  scope_id text not null,
  body text not null
);
alter table e2e.notes enable row level security;
alter table e2e.notes force row level security;
create policy notes_in_scope on e2e.notes
  using (scope_id = current_setting('app.scope_id', true))
  with check (scope_id = current_setting('app.scope_id', true));

-- What the queue consumer stored, per tenant, under the same rule.
create table e2e.inbox (
  id bigserial primary key,
  scope_id text not null,
  text text not null
);
alter table e2e.inbox enable row level security;
alter table e2e.inbox force row level security;
create policy inbox_in_scope on e2e.inbox
  using (scope_id = current_setting('app.scope_id', true))
  with check (scope_id = current_setting('app.scope_id', true));

-- Platform rows: each Cron Trigger firing the named task recorded.
create table e2e.ticks (
  id bigserial primary key,
  cron text not null,
  at timestamptz not null
);

grant usage on schema e2e to stackra_app;
grant select, insert on all tables in schema e2e to stackra_app;
grant usage on all sequences in schema e2e to stackra_app;
