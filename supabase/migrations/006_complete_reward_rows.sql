begin;

-- NULL represents a reward that the owner has not entered yet.
alter table duo.rewards alter column trade drop not null;
alter table duo.rewards alter column bound drop not null;

insert into duo.rewards(raid, difficulty, gate, since, trade, bound, source)
select g.raid, g.difficulty, g.gate,
       (now() at time zone 'Asia/Seoul')::date, null, null, '보상 미입력'
from duo.gates g
where not exists (
  select 1 from duo.rewards r
  where r.raid = g.raid and r.difficulty = g.difficulty and r.gate = g.gate
);

update duo.workspace set revision = revision + 1 where id = 1;
commit;
