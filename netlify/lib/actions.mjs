import { requireValue, siblings, profile } from './duo.mjs';

const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const validId = (id) => typeof id === 'string' && idPattern.test(id);
const validName = (name) =>
  typeof name === 'string' && name.trim().length > 0 && name.length <= 32;
export async function prepare(action, b) {
  if (action === 'search' || action === 'register') {
    requireValue(validName(b.name), '대표 캐릭터명을 확인해 주세요.');
    const members = await siblings(b.name.trim());
    requireValue(
      Array.isArray(members) && members.length,
      '원정대를 찾을 수 없습니다.',
      404,
    );
    const rep =
      members.find((c) => c.CharacterName === b.name.trim()) ||
      members.find(
        (c) => c.CharacterName.toLowerCase() === b.name.trim().toLowerCase(),
      );
    requireValue(rep, '대표 캐릭터를 확인할 수 없습니다.');
    const choices = members
      .filter((c) => c.ServerName === rep.ServerName)
      .map((c) => ({
        name: c.CharacterName,
        server: c.ServerName,
        class: c.CharacterClassName,
        level: c.ItemAvgLevel,
      }));
    if (action === 'search') {
      const itemLevel = (character) =>
        Number(String(character.level).replace(/,/g, '')) || 0;
      return choices.sort((a, b) => itemLevel(b) - itemLevel(a));
    }
    requireValue(
      ['left', 'right'].includes(b.side) &&
        Array.isArray(b.names) &&
        b.names.length &&
        b.names.length <= 40 &&
        new Set(b.names).size === b.names.length &&
        b.names.every((n) => choices.some((c) => c.name === n)),
      '캐릭터 선택을 확인해 주세요.',
    );
    const profiles = [];
    for (let i = 0; i < b.names.length; i += 4)
      profiles.push(
        ...(await Promise.all(b.names.slice(i, i + 4).map(profile))),
      );
    return {
      rep: rep.CharacterName,
      server: rep.ServerName,
      profiles,
      members: choices,
    };
  }
  if (action === 'refresh') {
    requireValue(validName(b.name), '잘못된 캐릭터명입니다.');
    return profile(b.name);
  }
}
export async function mutate(q, a, b, data, week) {
  if (a === 'selectPlans') {
    requireValue(
      validId(b.id) && Array.isArray(b.plans) && b.plans.length <= 50,
      '레이드 목록을 확인해 주세요.',
    );
    for (const plan of b.plans) {
      requireValue(
        plan && typeof plan.raid === 'string',
        '레이드를 확인해 주세요.',
      );
      const [existing] = await q(
        'select 1 from plans where character=$1 and raid=$2',
        [b.id, plan.raid],
      );
      if (!existing)
        await mutate(
          q,
          'plan',
          { id: b.id, raid: plan.raid, difficulty: plan.difficulty },
          data,
          week,
        );
    }
    return;
  }
  if (a === 'checkRaid') {
    requireValue(
      typeof b.done === 'boolean' &&
        Array.isArray(b.ids) &&
        [1, 2].includes(b.ids.length) &&
        b.ids.every(validId) &&
        new Set(b.ids).size === b.ids.length,
      '캐릭터 선택을 확인해 주세요.',
    );
    const [validation] = await q(
      `select (select count(*)::int from characters c join plans p on p.character=c.id
         where c.id=any($1::uuid[]) and c.active and p.raid=$2 and p.difficulty=$3) as characters,
        exists(select 1 from gates where raid=$2 and difficulty=$3) as gates,
        ($4::int=1 or exists(select 1 from pairs where
          (l=($1::uuid[])[1] and r=($1::uuid[])[2]) or (r=($1::uuid[])[1] and l=($1::uuid[])[2]))) as paired`,
      [b.ids, b.raid, b.difficulty, b.ids.length],
    );
    requireValue(
      validation.characters === b.ids.length &&
        validation.gates &&
        validation.paired,
      '캐릭터 매칭 또는 레이드 설정이 변경되었습니다.',
      409,
    );
    if (!b.done) {
      const removed = await q(
        'delete from records where week=$1 and character=any($2::uuid[]) and raid=$3 returning *',
        [week, b.ids, b.raid],
      );
      return { added: [], removed };
    }
    const added = await q(
      `insert into records(week,period,character,raid,gate,difficulty,gold,trade,bound,reward_since)
      select $1,period_start($1,g.biweekly_anchor),c.id,g.raid,g.gate,g.difficulty,true,
        case when w.trade is not null and w.bound is not null then w.trade end,
        case when w.trade is not null and w.bound is not null then w.bound end,w.since
      from unnest($2::uuid[]) c(id) cross join gates g
      left join lateral(select trade,bound,since from rewards
        where raid=g.raid and difficulty=g.difficulty and gate=g.gate
        and since<=(now() at time zone 'Asia/Seoul')::date order by since desc limit 1) w on true
      where g.raid=$3 and g.difficulty=$4 on conflict do nothing returning *`,
      [week, b.ids, b.raid, b.difficulty],
    );
    return { added, removed: [] };
  }
  if (a === 'register') {
    const matches = await q(
      `select r.id,r.side from rosters r where r.server=$1 and
       (r.representative=any($2::text[]) or exists (
         select 1 from characters c where c.roster_id=r.id and c.name=any($2::text[])
       ))`,
      [data.server, data.members.map((c) => c.name)],
    );
    requireValue(
      matches.every((r) => r.side === b.side),
      '이미 반대쪽에 등록한 원정대입니다.',
    );
    requireValue(
      matches.length <= 1,
      '검색 결과가 여러 기존 원정대와 겹칩니다.',
    );
    const roster =
      matches[0] ??
      (
        await q(
          'insert into rosters(side,representative,server) values($1,$2,$3) returning id',
          [b.side, data.rep, data.server],
        )
      )[0];
    for (const p of data.profiles) {
      requireValue(p[1] === data.server, '캐릭터 서버가 변경되었습니다.');
      const rows = await q(
        `insert into characters(name,server,class,level,image,combat_power,side,roster_id) values($1,$2,$3,$4,$5,$6,$7,$8)
        on conflict(name) do update set class=excluded.class,level=excluded.level,image=excluded.image,combat_power=excluded.combat_power,active=true
        where characters.roster_id=excluded.roster_id and characters.server=excluded.server returning id`,
        [...p, b.side, roster.id],
      );
      requireValue(rows.length, '반대쪽 원정대에 등록된 캐릭터입니다.');
    }
    return;
  }
  if (a === 'pairs') {
    requireValue(
      Array.isArray(b.pairs) && b.pairs.length <= 200,
      '그룹 목록을 확인해 주세요.',
    );
    const chars = await q('select id,side from characters where active');
    const used = new Set(),
      groups = new Set();
    for (const p of b.pairs) {
      requireValue(
        validId(p.id) && !groups.has(p.id) && (p.l || p.r),
        '그룹을 확인해 주세요.',
      );
      groups.add(p.id);
      for (const [key, side] of [
        ['l', 'left'],
        ['r', 'right'],
      ]) {
        if (p[key] == null) continue;
        requireValue(
          !used.has(p[key]) &&
            chars.some((c) => c.id === p[key] && c.side === side),
          '매칭 위치를 확인해 주세요.',
        );
        used.add(p[key]);
      }
    }
    await q('delete from pairs');
    for (const [i, p] of b.pairs.entries())
      await q('insert into pairs(id,position,l,r) values($1,$2,$3,$4)', [
        p.id,
        i,
        p.l,
        p.r,
      ]);
    return;
  }
  if (a === 'check') {
    requireValue(
      typeof b.done === 'boolean' &&
        Array.isArray(b.ids) &&
        [1, 2].includes(b.ids.length) &&
        b.ids.every(validId) &&
        new Set(b.ids).size === b.ids.length,
      '캐릭터 선택을 확인해 주세요.',
    );
    if (b.ids.length === 2)
      requireValue(
        (
          await q(
            'select id from pairs where l=$1 and r=$2 or r=$1 and l=$2',
            b.ids,
          )
        ).length,
        '매칭이 변경되었습니다.',
        409,
      );
    for (const id of b.ids) {
      const [plan] = await q(
        `select p.* from plans p join characters c on c.id=p.character and c.active
        join gates g on g.raid=p.raid and g.difficulty=p.difficulty where character=$1 and p.raid=$2 and g.gate=$3`,
        [id, b.raid, b.gate],
      );
      if (!b.done) {
        await q(
          'delete from records where week=$1 and character=$2 and raid=$3 and gate=$4',
          [week, id, b.raid, b.gate],
        );
        continue;
      }
      requireValue(
        plan && plan.difficulty === b.difficulty,
        '레이드 설정이 변경되었습니다.',
        409,
      );
      await q(
        `insert into records(week,period,character,raid,gate,difficulty,gold,trade,bound,reward_since)
        select $1,period_start($1,g.biweekly_anchor),$2,$3,$4,$5,$6,case when $6 then w.trade else 0 end,case when $6 then w.bound else 0 end,w.since
        from gates g left join lateral (select since,
          case when trade is not null and bound is not null then trade end trade,
          case when trade is not null and bound is not null then bound end bound
          from rewards where raid=$3 and gate=$4 and difficulty=$5
          and since<=(now() at time zone 'Asia/Seoul')::date order by since desc limit 1) w on true
        where g.raid=$3 and g.difficulty=$5 and g.gate=$4 on conflict do nothing`,
        [week, id, b.raid, b.gate, b.difficulty, true],
      );
    }
    return;
  }
  requireValue(validId(b.id), '캐릭터를 확인해 주세요.');
  const [c] = await q('select * from characters where id=$1 and active', [
    b.id,
  ]);
  requireValue(c, '캐릭터가 변경되었습니다.', 409);
  if (a === 'combatPower') {
    requireValue(
      [b.current, b.maximum].every(
        (value) =>
          typeof value === 'number' &&
          Number.isFinite(value) &&
          value >= 0 &&
          value <= 1000000000,
      ),
      '전투력은 0 이상 10억 이하의 숫자로 입력해 주세요.',
    );
    requireValue(
      b.maximum >= b.current,
      '최대 전투력은 현재 전투력 이상이어야 합니다.',
    );
    await q("select set_config('duo.manual_power', 'on', true)");
    await q(
      'update characters set combat_power=$1,max_combat_power=$2 where id=$3',
      [b.current, b.maximum, c.id],
    );
    await q("select set_config('duo.manual_power', 'off', true)");
  } else if (a === 'memo') {
    requireValue(
      typeof b.memo === 'string' && b.memo.length <= 2000,
      '메모는 2000자까지 저장할 수 있습니다.',
    );
    requireValue(
      c.memo === b.previous,
      '메모가 다른 기기에서 수정되었습니다.',
      409,
    );
    await q('update characters set memo=$1 where id=$2', [b.memo, b.id]);
  } else if (a === 'refresh') {
    requireValue(
      c.name === data[0] && c.server === data[1],
      '캐릭터를 다시 확인해 주세요.',
    );
    await q(
      'update characters set class=$1,level=$2,image=$3,combat_power=$4 where id=$5',
      [...data.slice(2), c.id],
    );
  } else if (a === 'archive') {
    await q(
      'delete from pairs where (l=$1 and r is null) or (r=$1 and l is null)',
      [c.id],
    );
    await q('update pairs set l=null where l=$1', [c.id]);
    await q('update pairs set r=null where r=$1', [c.id]);
    await q('update characters set active=false where id=$1', [c.id]);
    await q('delete from plans where character=$1', [c.id]);
  } else if (a === 'plan') {
    const args = [c.id, b.raid];
    b.gold = true;
    if (b.remove) {
      await q('delete from plans where character=$1 and raid=$2', args);
      return;
    }
    requireValue(
      typeof b.gold === 'boolean' &&
        (
          await q('select 1 from gates where raid=$1 and difficulty=$2', [
            b.raid,
            b.difficulty,
          ])
        ).length,
      '난이도를 확인해 주세요.',
    );
    if (b.gold) {
      const rows = await q(
        `select character,raid from plans union
        select character,raid from records where gold and week=$1`,
        [week],
      );
      requireValue(
        new Set([
          ...rows.filter((x) => x.character === c.id).map((x) => x.raid),
          b.raid,
        ]).size <= 3,
        '캐릭터당 골드 레이드는 3개까지 지정할 수 있습니다.',
      );
      const roster = await q('select id from characters where roster_id=$1', [
        c.roster_id,
      ]);
      requireValue(
        new Set([
          ...rows
            .filter((x) => roster.some((y) => y.id === x.character))
            .map((x) => x.character),
          c.id,
        ]).size <= 6,
        '원정대당 골드 캐릭터는 6개까지 지정할 수 있습니다.',
      );
    }
    await q(
      `insert into plans values($1,$2,$3,$4) on conflict(character,raid)
      do update set difficulty=excluded.difficulty,gold=excluded.gold`,
      [...args, b.difficulty, b.gold],
    );
  } else requireValue(false, '지원하지 않는 요청입니다.');
}
