begin;

alter table duo.characters add column max_combat_power numeric check(max_combat_power >= 0);
update duo.characters set max_combat_power = combat_power;

create function duo.track_max_combat_power() returns trigger
language plpgsql set search_path = pg_catalog
as $$
begin
  if TG_OP = 'UPDATE' then
    NEW.max_combat_power := greatest(OLD.max_combat_power, OLD.combat_power, NEW.combat_power);
  else
    NEW.max_combat_power := NEW.combat_power;
  end if;
  return NEW;
end;
$$;

create trigger track_max_combat_power
before insert or update on duo.characters
for each row execute function duo.track_max_combat_power();

update duo.workspace set revision = revision + 1 where id = 1;
commit;
