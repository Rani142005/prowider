create table if not exists services(id int primary key, cursor int not null default 0);
create table if not exists providers(id int primary key, name text not null, active boolean not null default true,
  used int not null default 0 check(used between 0 and 10), period text not null default '', subscription text not null default 'none');
create table if not exists rules(service_id int references services, provider_id int references providers, mandatory boolean not null, primary key(service_id,provider_id));
create table if not exists leads(id serial primary key, name text not null, mobile text not null check(mobile ~ '^[0-9]{10}$'), city text not null,
  service_id int not null references services, description text not null, status text not null default 'pending', reason text,
  created_at timestamptz not null default now(), unique(mobile,service_id));
create table if not exists assignments(lead_id int references leads, provider_id int references providers, created_at timestamptz not null default now(), primary key(lead_id,provider_id));
create table if not exists notifications(lead_id int, provider_id int, status text not null default 'pending', attempts int not null default 0, error text,
  primary key(lead_id,provider_id), foreign key(lead_id,provider_id) references assignments);
create table if not exists settings(key text primary key, value text not null);
create table if not exists payments(id uuid primary key default gen_random_uuid(), provider_id int not null references providers, status text not null default 'pending', created_at timestamptz default now());
create table if not exists processed_events(event_id text primary key);
create table if not exists payment_events(id serial primary key, event_id text, payment_id text, type text, outcome text not null, created_at timestamptz default now());
insert into services(id) values(1),(2),(3) on conflict do nothing;
insert into providers(id,name) select i,'Provider '||i from generate_series(1,8) i on conflict do nothing;
insert into rules select 1,i,i=1 from generate_series(1,4) i on conflict do nothing;
insert into rules select 2,i,i=5 from generate_series(5,8) i on conflict do nothing;
insert into rules select 3,i,i in(1,4) from generate_series(1,8) i on conflict do nothing;
