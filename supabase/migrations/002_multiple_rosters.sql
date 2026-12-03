begin;

-- Device sessions and pair slots still belong to the same two people.
alter table duo.rosters rename to owners;
create table duo.rosters (
  id uuid primary key default gen_random_uuid(),
  side text not null references duo.owners(side),
  representative text not null unique,
  server text not null,
  unique (id, side)
);

insert into duo.rosters(side, representative, server)
select side, representative, server from duo.owners where representative <> '';

alter table duo.characters add column roster_id uuid;
update duo.characters c set roster_id = r.id from duo.rosters r where c.side = r.side;
alter table duo.characters alter column roster_id set not null;
alter table duo.characters add foreign key (roster_id, side) references duo.rosters(id, side);

grant select, insert on duo.rosters to duo_runtime;
update duo.workspace set revision = revision + 1 where id = 1;
commit;
