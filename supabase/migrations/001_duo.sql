begin;
create schema duo;
revoke all on schema duo from public, anon, authenticated;
create role duo_runtime nologin;
grant usage on schema duo to duo_runtime;

create table duo.workspace (
  id int primary key check(id=1), revision bigint not null default 0
);
insert into duo.workspace(id) values(1);
create table duo.rosters (
  side text primary key check(side in ('left','right')),
  representative text not null default '', server text not null default ''
);
insert into duo.rosters(side) values ('left'),('right');
create table duo.characters (
  id uuid primary key default gen_random_uuid(), side text not null references duo.rosters,
  name text not null unique, server text not null, class text not null,
  level numeric not null, image text, memo text not null default '', active boolean not null default true,
  unique(id,side)
);
create table duo.pairs (
  id uuid primary key default gen_random_uuid(), position int unique deferrable initially deferred,
  l uuid unique deferrable initially deferred, r uuid unique deferrable initially deferred,
  ls text generated always as ('left'::text) stored, rs text generated always as ('right'::text) stored,
  foreign key(l,ls) references duo.characters(id,side), foreign key(r,rs) references duo.characters(id,side),
  check(l is not null or r is not null)
);
create table duo.raids (id text primary key, name text not null);
create table duo.gates (
  raid text references duo.raids, difficulty text, gate int check(gate>0),
  biweekly_anchor date check(extract(isodow from biweekly_anchor)=3),
  primary key(raid,difficulty,gate)
);
create table duo.rewards (
  raid text, difficulty text, gate int, since date, trade int check(trade>=0),
  bound int check(bound>=0), source text not null,
  primary key(raid,difficulty,gate,since),
  foreign key(raid,difficulty,gate) references duo.gates
);
create table duo.plans (
  character uuid references duo.characters, raid text references duo.raids,
  difficulty text not null, gold boolean not null, primary key(character,raid)
);
create table duo.records (
  week date not null, period date not null, character uuid references duo.characters, raid text, gate int, difficulty text not null,
  trade int check(trade>=0), bound int check(bound>=0), gold boolean not null, reward_since date,
  primary key(period,character,raid,gate),
  foreign key(raid,difficulty,gate) references duo.gates,
  check ((trade is null)=(bound is null))
);
create function duo.week_start(at_time timestamptz) returns date language sql immutable
as $$ select date '2000-01-05' + 7 * floor(((at_time at time zone 'Asia/Seoul' - interval '6 hours')::date - date '2000-01-05') / 7.0)::int $$;
create function duo.period_start(week date, anchor date) returns date language sql immutable
as $$ select case when anchor is null then week else anchor + 14 * floor((week-anchor)/14.0)::int end $$;
create table duo.invites (hash text primary key, side text references duo.rosters not null, expires timestamptz not null);
create table duo.sessions (hash text primary key, side text references duo.rosters not null, expires timestamptz not null);
grant select,update on duo.workspace,duo.rosters to duo_runtime;
grant select,insert,update on duo.characters to duo_runtime;
grant select,insert,update,delete on duo.pairs,duo.plans,duo.records to duo_runtime;
grant select on duo.raids,duo.gates,duo.rewards to duo_runtime;
grant insert on duo.rewards to duo_runtime;
grant select,delete on duo.invites to duo_runtime;
grant select,insert on duo.sessions to duo_runtime;
commit;

