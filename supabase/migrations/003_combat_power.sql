begin;
alter table duo.characters add column combat_power numeric check(combat_power >= 0);
update duo.workspace set revision = revision + 1 where id = 1;
commit;
