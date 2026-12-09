create extension if not exists pgcrypto;
create type public.user_role as enum ('VISITOR','STAFF','ADMIN');
create type public.token_status as enum ('WAITING','CALLED','COMPLETED','SKIPPED','CANCELLED');
create table public.users (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null,
 email text not null unique,
 role public.user_role not null default 'VISITOR',
 student_id text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.queues (
 id uuid primary key default gen_random_uuid(), name text not null,
 description text, day text not null default 'ALL', status text not null default 'OPEN' check(status in ('OPEN','CLOSED')),
 next_sequence bigint not null default 1 check(next_sequence>0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.counters (
 id uuid primary key default gen_random_uuid(), counter_name text not null unique,
 location text, status text not null default 'ACTIVE' check(status in ('ACTIVE','INACTIVE')),
 created_at timestamptz not null default now()
);
create table public.staff (
 id uuid primary key default gen_random_uuid(), user_id uuid not null unique references public.users(id) on delete cascade,
 employee_id text not null unique, department text not null, is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.staff_assignments (
 id uuid primary key default gen_random_uuid(), queue_id uuid not null references public.queues(id) on delete cascade,
 staff_id uuid not null references public.staff(id) on delete cascade,
 counter_id uuid not null references public.counters(id) on delete restrict,
 assigned_at timestamptz not null default now(), unique(queue_id,staff_id,counter_id)
);
create table public.tokens (
 id uuid primary key default gen_random_uuid(), queue_id uuid not null references public.queues(id) on delete restrict,
 sequence bigint not null, user_id uuid not null references public.users(id) on delete restrict,
 status public.token_status not null default 'WAITING', issued_at timestamptz not null default now(),
 called_at timestamptz, completed_at timestamptz, cancelled_at timestamptz,
 created_at timestamptz not null default now(), unique(queue_id,sequence)
);
create unique index one_active_token_per_user_queue on public.tokens(queue_id,user_id) where status in ('WAITING','CALLED');
create index tokens_queue_status_sequence_idx on public.tokens(queue_id,status,sequence);
create index tokens_user_created_idx on public.tokens(user_id,created_at desc);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
 token_id uuid references public.tokens(id) on delete set null, title text not null, message text not null,
 is_read boolean not null default false, created_at timestamptz not null default now()
);
create index notifications_user_unread_idx on public.notifications(user_id,is_read,created_at desc);
create table public.queue_history (
 id uuid primary key default gen_random_uuid(), queue_id uuid not null references public.queues(id) on delete restrict,
 token_id uuid references public.tokens(id) on delete set null, staff_id uuid references public.staff(id) on delete set null,
 action text not null, action_timestamp timestamptz not null default now()
);
create index queue_history_queue_time_idx on public.queue_history(queue_id,action_timestamp desc);
create table public.system_settings (
 id uuid primary key default gen_random_uuid(), setting_key text not null unique,
 setting_value text not null, updated_at timestamptz not null default now()
);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.users(id,full_name,email,student_id,role) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','Campus Visitor'),new.email,new.raw_user_meta_data->>'student_id','VISITOR') on conflict(id) do nothing; return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end; $$;
create trigger users_updated_at before update on public.users for each row execute procedure public.set_updated_at();
create trigger queues_updated_at before update on public.queues for each row execute procedure public.set_updated_at();
-- Atomic, concurrency-safe token numbering and duplicate-active-token protection.
create or replace function public.join_queue(p_queue_id uuid,p_user_id uuid)
returns setof public.tokens language plpgsql security definer set search_path=public as $$
declare v_seq bigint; v_token public.tokens;
begin
 update public.queues set next_sequence=next_sequence+1 where id=p_queue_id and status='OPEN' returning next_sequence-1 into v_seq;
 if v_seq is null then raise exception 'QUEUE_CLOSED_OR_NOT_FOUND'; end if;
 insert into public.tokens(queue_id,sequence,user_id,status) values(p_queue_id,v_seq,p_user_id,'WAITING') returning * into v_token;
 insert into public.queue_history(queue_id,token_id,action) values(p_queue_id,v_token.id,'JOINED');
 return next v_token;
end; $$;
-- Lock a single oldest waiting token so concurrent operators cannot call it twice.
create or replace function public.call_next_token(p_queue_id uuid,p_staff_user_id uuid)
returns setof public.tokens language plpgsql security definer set search_path=public as $$
declare v_staff_id uuid; v_token public.tokens;
begin
 select id into v_staff_id from public.staff where user_id=p_staff_user_id and is_active=true;
 if v_staff_id is null then raise exception 'STAFF_NOT_ACTIVE'; end if;
 if not exists(select 1 from public.staff_assignments where queue_id=p_queue_id and staff_id=v_staff_id) then raise exception 'QUEUE_NOT_ASSIGNED'; end if;
 select * into v_token from public.tokens where queue_id=p_queue_id and status='WAITING' order by sequence for update skip locked limit 1;
 if v_token.id is null then return; end if;
 update public.tokens set status='CALLED',called_at=now() where id=v_token.id returning * into v_token;
 insert into public.queue_history(queue_id,token_id,staff_id,action) values(p_queue_id,v_token.id,v_staff_id,'CALLED');
 insert into public.notifications(user_id,token_id,title,message) values(v_token.user_id,v_token.id,'Your turn is here','Your token has been called. Please proceed to the counter.');
 return next v_token;
end; $$;
revoke all on function public.join_queue(uuid,uuid) from public,anon,authenticated;
revoke all on function public.call_next_token(uuid,uuid) from public,anon,authenticated;
grant execute on function public.join_queue(uuid,uuid) to service_role;
grant execute on function public.call_next_token(uuid,uuid) to service_role;
-- Client-side reads are scoped; writes are performed by the trusted API server.
alter table public.users enable row level security; alter table public.queues enable row level security;
alter table public.tokens enable row level security; alter table public.notifications enable row level security;
alter table public.staff enable row level security; alter table public.staff_assignments enable row level security;
alter table public.counters enable row level security; alter table public.queue_history enable row level security;
alter table public.system_settings enable row level security;
create policy "Users can read own profile" on public.users for select to authenticated using(auth.uid()=id);
create policy "Queues visible to authenticated users" on public.queues for select to authenticated using(true);
create policy "Users can read own tokens" on public.tokens for select to authenticated using(user_id=auth.uid());
create policy "Users can read own notifications" on public.notifications for select to authenticated using(user_id=auth.uid());
create policy "Staff can read own staff record" on public.staff for select to authenticated using(user_id=auth.uid());
create policy "Authenticated can read active counters" on public.counters for select to authenticated using(status='ACTIVE');
insert into public.system_settings(setting_key,setting_value) values('average_service_minutes','5') on conflict(setting_key) do nothing;
-- Enable Postgres Changes for client subscriptions. Apply if publication exists (Supabase default).
alter publication supabase_realtime add table public.tokens;
alter publication supabase_realtime add table public.queues;
alter publication supabase_realtime add table public.notifications;
