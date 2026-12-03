begin;
insert into duo.raids values ('act4','4막 · 파멸의 성채'),('finale','종막 · 최후의 날'),('serka','세르카'),('belgardin','벨가르딘'),('horizon','지평의 성당') on conflict do nothing;
insert into duo.gates(raid,difficulty,gate)
select id,difficulty,gate from duo.raids
cross join lateral unnest(case when id='horizon' then array['1단계','2단계','3단계']
  when id in ('serka','belgardin') then array['노말','하드','나이트메어']
  else array['노말','하드'] end) difficulty cross join generate_series(1,2) gate
where id in ('act4','finale','serka','belgardin','horizon') on conflict do nothing;
insert into duo.rewards(raid,difficulty,gate,since,trade,bound,source) select raid,difficulty,gate,date '2026-06-24',trade,bound,
'https://lostark.game.onstove.com/News/Notice/Views/13472' from (values
('act4','노말',1,5000,5000),('act4','노말',2,8500,8500),
('act4','하드',1,13500,0),('act4','하드',2,24500,0),
('finale','노말',1,5500,5500),('finale','노말',2,10500,10500),
('finale','하드',1,16000,0),('finale','하드',2,32000,0),
('serka','노말',1,6500,6500),('serka','노말',2,9500,9500)
) as amounts(raid,difficulty,gate,trade,bound) on conflict do nothing;
insert into duo.rewards(raid,difficulty,gate,since,trade,bound,source)
select g.raid,g.difficulty,g.gate,(now() at time zone 'Asia/Seoul')::date,null,null,'보상 미입력'
from duo.gates g where not exists (
  select 1 from duo.rewards r where r.raid=g.raid and r.difficulty=g.difficulty and r.gate=g.gate
);
update duo.workspace set revision=revision+1;
commit;

