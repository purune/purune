begin;
create or replace function duo.track_max_combat_power() returns trigger
language plpgsql set search_path = pg_catalog
as $$
begin
  if TG_OP = 'INSERT' then
    NEW.max_combat_power := NEW.combat_power;
  elsif current_setting('duo.manual_power', true) = 'on' then
    if NEW.combat_power < 0 or NEW.max_combat_power < NEW.combat_power
       or NEW.combat_power is null or NEW.max_combat_power is null then
      raise exception 'Invalid manual combat power';
    end if;
  else
    NEW.max_combat_power := greatest(OLD.max_combat_power, OLD.combat_power, NEW.combat_power);
  end if;
  return NEW;
end;
$$;
update duo.workspace set revision = revision + 1 where id = 1;
commit;
