import { useState } from 'react';
import { Identity } from './Management';
import { powerText } from './format';

function DifficultyBadge({ difficulty }) {
  const tier = ['나이트메어', '3단계'].includes(difficulty)
    ? 'highest'
    : ['하드', '2단계'].includes(difficulty)
      ? 'hard'
      : 'normal';
  return <small className={'duo-raid-badge ' + tier}>{difficulty}</small>;
}

const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
function gatesFor(d, id) {
  const plans = d.plans.filter((p) => p.character === id);
  return plans.flatMap((p) =>
    d.gates
      .filter((g) => g.raid === p.raid && g.difficulty === p.difficulty)
      .map((g) => ({
        ...g,
        gold: p.gold,
        record: [...d.records, ...d.carry].find(
          (r) => r.character === id && r.raid === g.raid && r.gate === g.gate,
        ),
        carried: d.carry.some(
          (r) => r.character === id && r.raid === g.raid && r.gate === g.gate,
        ),
      })),
  );
}
function raidsFor(d, id) {
  const gates = gatesFor(d, id);
  const order = ['belgardin', 'serka', 'horizon'];
  return d.plans
    .filter((p) => p.character === id)
    .sort(
      (a, b) =>
        (order.includes(a.raid) ? order.indexOf(a.raid) : order.length) -
          (order.includes(b.raid) ? order.indexOf(b.raid) : order.length) ||
        a.raid.localeCompare(b.raid),
    )
    .map((p) => {
      const selected = gates.filter((g) => g.raid === p.raid);
      const completed = selected.filter((g) => g.record).length;
      const amount = (key) =>
        selected.reduce(
          (sum, g) =>
            sum + (g.record ? g.record[key] || 0 : g.gold ? g[key] || 0 : 0),
          0,
        );
      return {
        ...p,
        name: selected[0]?.name || p.raid,
        done: selected.length > 0 && completed === selected.length,
        partial: completed > 0 && completed < selected.length,
        trade: amount('trade'),
        bound: amount('bound'),
        pending: selected.some(
          (g) => g.gold && (g.record ? g.record.trade : g.trade) == null,
        ),
      };
    });
}
function RemainingChips({ counts }) {
  const groups = new Map();
  for (const entry of counts) {
    if (!groups.has(entry.raid))
      groups.set(entry.raid, {
        name: entry.name,
        raid: entry.raid,
        entries: [],
      });
    groups.get(entry.raid).entries.push(entry);
  }
  const raidOrder = ['belgardin', 'serka', 'horizon'];
  const difficultyOrder = [
    '노말',
    '하드',
    '나이트메어',
    '1단계',
    '2단계',
    '3단계',
  ];
  const ordered = [...groups.values()].sort(
    (a, b) =>
      (raidOrder.includes(a.raid)
        ? raidOrder.indexOf(a.raid)
        : raidOrder.length) -
        (raidOrder.includes(b.raid)
          ? raidOrder.indexOf(b.raid)
          : raidOrder.length) || a.name.localeCompare(b.name, 'ko'),
  );
  return (
    <div className="duo-remaining-chips duo-remaining-grouped">
      {ordered.map((group) => (
        <div className="duo-remaining-raid-row" key={group.raid}>
          <strong>{group.name}</strong>
          <div className="duo-remaining-difficulties">
            {group.entries
              .sort(
                (a, b) =>
                  difficultyOrder.indexOf(a.difficulty) -
                  difficultyOrder.indexOf(b.difficulty),
              )
              .map((entry) => (
                <span
                  key={entry.difficulty}
                  className="duo-remaining-difficulty"
                >
                  <DifficultyBadge difficulty={entry.difficulty} />
                  <b>{entry.count}</b>
                </span>
              ))}
          </div>
        </div>
      ))}
      {!counts.length && <small>남은 레이드 없음</small>}
    </div>
  );
}
function Summary({ d, side }) {
  const [infoRoster, setInfoRoster] = useState(null);
  const characters = d.characters.filter((c) => c.side === side);
  const active = characters.filter((c) => c.active);
  const ids = new Set(characters.map((c) => c.id));
  const records = d.records.filter((r) => ids.has(r.character));
  const sum = (entries, key) =>
    entries.reduce((value, row) => value + (row[key] || 0), 0);
  const pending = records.filter((r) => r.trade == null).length;
  const rosters = d.rosters
    .filter((r) => r.side === side)
    .map((roster) => {
      const unfinished = active
        .filter((c) => c.roster_id === roster.id)
        .flatMap((c) => raidsFor(d, c.id))
        .filter((r) => !r.done);
      const counts = new Map();
      for (const raid of unfinished) {
        const key = raid.raid + ':' + raid.difficulty;
        const row = counts.get(key) || { ...raid, count: 0 };
        row.count++;
        counts.set(key, row);
      }
      return {
        ...roster,
        remaining: unfinished.length,
        counts: [...counts.values()].sort(
          (a, b) =>
            a.name.localeCompare(b.name, 'ko') ||
            a.difficulty.localeCompare(b.difficulty, 'ko'),
        ),
      };
    });
  const count = rosters.reduce((total, r) => total + r.remaining, 0);
  const combined = new Map();
  for (const roster of rosters)
    for (const raid of roster.counts) {
      const key = raid.raid + ':' + raid.difficulty;
      const previous = combined.get(key);
      combined.set(key, {
        ...raid,
        count: (previous?.count || 0) + raid.count,
      });
    }
  const counts = [...combined.values()].sort(
    (a, b) =>
      a.name.localeCompare(b.name, 'ko') ||
      a.difficulty.localeCompare(b.difficulty, 'ko'),
  );
  const info = rosters.find((r) => r.id === infoRoster);
  return (
    <article
      className={'duo-total-card ' + side}
      aria-label={(side === 'left' ? '푸룬' : '벳포') + ' 원정대 요약'}
    >
      <div className="duo-total-heading">
        <h2>
          {side === 'left' ? '푸룬' : '벳포'} 원정대{' '}
          <small>{rosters.length}개 합계</small>
        </h2>
        <span>
          남은 레이드 <b>{count}</b>
        </span>
      </div>
      <div className="duo-total-body">
        <div className="duo-earned-column">
          <div className="duo-total-money">
            {[['지금까지 획득', records]].map(([label, entries]) => (
              <div key={label}>
                <h3>{label}</h3>
                <div className="duo-gold-values">
                  <div className="duo-trade-gold">
                    <small>거래 골드</small>
                    <strong>
                      {fmt(sum(entries, 'trade'))}
                      <span> G</span>
                    </strong>
                  </div>
                  <div className="duo-bound-gold">
                    <small>귀속 골드</small>
                    <strong>
                      {fmt(sum(entries, 'bound'))}
                      <span> G</span>
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {pending > 0 && (
            <small className="duo-pending-gold">
              보상 확인 중 {pending}관문 · 합계 제외
            </small>
          )}
        </div>
        <div className="duo-remaining-rosters">
          <div className="duo-remaining-titlebar">
            <div className="duo-remaining-heading">전체 원정대 남은 레이드</div>
            <div
              className="duo-roster-info-list"
              onMouseLeave={() => setInfoRoster(null)}
            >
              <div className="duo-roster-info-buttons">
                {rosters.map((roster) => (
                  <button
                    type="button"
                    key={roster.id}
                    onMouseEnter={() => setInfoRoster(roster.id)}
                    onFocus={() => setInfoRoster(roster.id)}
                    onClick={() => setInfoRoster(roster.id)}
                    onBlur={() => setInfoRoster(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setInfoRoster(null);
                    }}
                    aria-expanded={infoRoster === roster.id}
                    aria-describedby={
                      infoRoster === roster.id
                        ? 'roster-info-' + side
                        : undefined
                    }
                    className="duo-roster-info-trigger"
                  >
                    <strong>{roster.representative}</strong>
                    <span>{roster.remaining}개 남음</span>
                    <span aria-hidden="true">ⓘ</span>
                  </button>
                ))}
              </div>
              {info && (
                <div
                  className="duo-roster-info-panel"
                  id={'roster-info-' + side}
                  role="tooltip"
                >
                  <div className="duo-roster-caption">
                    <strong>{info.representative}</strong>
                    <small>{info.server}</small>
                    <span>{info.remaining}개 남음</span>
                  </div>
                  <RemainingChips counts={info.counts} />
                </div>
              )}
            </div>
          </div>
          <RemainingChips counts={counts} />
        </div>
      </div>
    </article>
  );
}
function CharacterTasks({ d, id, act }) {
  const c = d.characters.find((x) => x.id === id);
  if (!c) return <div />;
  const raids = raidsFor(d, id);
  return (
    <div className="duo-character-line">
      <Identity c={c} />
      <div className="duo-raid-cells">
        {!raids.length && <small>캐릭터 설정에서 레이드를 선택하세요.</small>}
        {raids.map((r) => (
          <label key={r.raid} className={'duo-task' + (r.done ? ' done' : '')}>
            <input
              type="checkbox"
              checked={r.done}
              ref={(node) => {
                if (node) node.indeterminate = r.partial;
              }}
              onChange={(e) =>
                act('checkRaid', {
                  ids: [id],
                  raid: r.raid,
                  difficulty: r.difficulty,
                  done: e.target.checked,
                })
              }
            />
            <span className="duo-raid-label">
              {r.name}
              <span className="duo-raid-label-meta">
                <DifficultyBadge difficulty={r.difficulty} />
                {r.partial && <small>일부 완료</small>}
              </span>
            </span>
          </label>
        ))}
      </div>
      {c.memo?.trim() && <p className="duo-homework-memo">{c.memo}</p>}
    </div>
  );
}
function CharacterList({ d, characters, act }) {
  return (
    <div className="duo-owner-characters">
      {['left', 'right'].map((side) => (
        <section key={side}>
          <h2>{side === 'left' ? '푸룬 캐릭터' : '벳포 캐릭터'}</h2>
          {d.rosters
            .filter((r) => r.side === side)
            .map((roster) => {
              const members = characters
                .filter((c) => c.roster_id === roster.id)
                .sort((a, b) => Number(b.level) - Number(a.level));
              if (!members.length) return null;
              return (
                <section key={roster.id}>
                  <h3>
                    {roster.representative} · {roster.server}
                  </h3>
                  <div className="duo-solo-grid">
                    {members.map((c) => (
                      <article key={c.id} data-owner={side}>
                        <CharacterTasks d={d} id={c.id} act={act} />
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
        </section>
      ))}
    </div>
  );
}
export function Homework({ d, act, manage }) {
  const [view, setView] = useState('character');
  const active = d.characters.filter((c) => c.active);
  const solo = active.filter(
    (c) => !d.pairs.some((p) => p.l === c.id || p.r === c.id),
  );
  return (
    <>
      <div className="duo-overview">
        {['left', 'right'].map((s) => (
          <Summary key={s} d={d} side={s} />
        ))}
      </div>
      {!active.length && (
        <section>
          <h2>이번 주 숙제를 등록하세요</h2>
          <button onClick={manage}>원정대 등록</button>
        </section>
      )}
      <div className="duo-controls duo-owner-switch">
        <button
          aria-pressed={view === 'group'}
          onClick={() => setView('group')}
        >
          그룹별 보기
        </button>
        <button
          aria-pressed={view === 'character'}
          onClick={() => setView('character')}
        >
          캐릭터별 보기
        </button>
      </div>
      {view === 'character' ? (
        <CharacterList d={d} characters={active} act={act} />
      ) : (
        <>
          <div className="duo-homework-grid">
            {[...d.pairs].map((p, i) => {
              const right = raidsFor(d, p.r);
              const common = raidsFor(d, p.l).filter((g) =>
                right.some(
                  (r) =>
                    r.raid === g.raid &&
                    r.difficulty === g.difficulty &&
                    !(r.done && g.done),
                ),
              );
              return (
                <section key={p.id} className="duo-homework-group">
                  <h2>{p.solo ? '미매칭' : '그룹 ' + (i + 1)}</h2>
                  <div className="duo-group-lines">
                    {[
                      ['l', '푸룬 캐릭터'],
                      ['r', '벳포 캐릭터'],
                    ].map(([key, title]) => (
                      <article key={key} data-owner={key}>
                        <small className="duo-owner-label">{title}</small>
                        <CharacterTasks d={d} id={p[key]} act={act} />
                      </article>
                    ))}
                  </div>
                  {!!common.length && (
                    <div className="duo-controls">
                      {common.map((g) => (
                        <button
                          key={g.raid}
                          onClick={() =>
                            act('checkRaid', {
                              ids: [p.l, p.r],
                              raid: g.raid,
                              difficulty: g.difficulty,
                              done: true,
                            })
                          }
                        >
                          {g.name} · 둘 다 완료
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
          {solo.length > 0 && (
            <section>
              <h2>미매칭 캐릭터</h2>
              <CharacterList d={d} characters={solo} act={act} />
            </section>
          )}
        </>
      )}
    </>
  );
}
function totals(rows) {
  return rows.reduce(
    (a, r) => ({
      trade: a.trade + (r.trade || 0),
      bound: a.bound + (r.bound || 0),
      pending: a.pending + r.pending,
    }),
    { trade: 0, bound: 0, pending: 0 },
  );
}
function StatPortrait({ c }) {
  return (
    <span className="duo-stat-portrait">
      {c.image ? (
        <img
          src={c.image}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      ) : (
        c.name.slice(0, 1)
      )}
    </span>
  );
}
function GoldProgress({ d, side, characters }) {
  const ids = new Set(characters.map((c) => c.id));
  const records = d.records.filter((r) => ids.has(r.character));
  const remaining = characters
    .filter((c) => c.active)
    .flatMap((c) => gatesFor(d, c.id))
    .filter((g) => !g.record && g.gold);
  const sum = (entries, key) => entries.reduce((v, r) => v + (r[key] || 0), 0);
  const raids = characters
    .filter((c) => c.active)
    .flatMap((c) => raidsFor(d, c.id));
  const completed = raids.filter((r) => r.done).length;
  const percent = raids.length
    ? Math.round((100 * completed) / raids.length)
    : 0;
  const pending =
    records.filter((r) => r.trade == null).length +
    remaining.filter((r) => r.trade == null).length;
  return (
    <article className={'duo-progress-card ' + side}>
      <div className="duo-total-heading">
        <h2>{side === 'left' ? '푸룬' : '벳포'} 원정대</h2>
        <span>
          {completed} / {raids.length} 레이드 완료
        </span>
      </div>
      <div
        className="duo-progress-track"
        role="progressbar"
        aria-label={(side === 'left' ? '푸룬' : '벳포') + ' 레이드 진행률'}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: percent + '%' }} />
      </div>
      <div className="duo-progress-money">
        {[
          ['현재 획득', records],
          ['남은 획득 가능', remaining],
        ].map(([label, entries]) => (
          <div key={label}>
            <h3>{label}</h3>
            <div className="duo-trade-gold">
              <small>거래</small>
              <strong>
                {fmt(sum(entries, 'trade'))}
                <span> G</span>
              </strong>
            </div>
            <div className="duo-bound-gold">
              <small>귀속</small>
              <strong>
                {fmt(sum(entries, 'bound'))}
                <span> G</span>
              </strong>
            </div>
          </div>
        ))}
      </div>
      {pending > 0 && (
        <small className="duo-pending-gold">
          보상 미확정 {pending}관문 · 금액 합계 제외
        </small>
      )}
    </article>
  );
}
export function Stats({ d }) {
  const [selected, setSelected] = useState('');
  const [owner, setOwner] = useState('all');
  const [rosterId, setRosterId] = useState('all');
  const available = d.rosters.filter(
    (r) => owner === 'all' || r.side === owner,
  );
  const selectedRoster = available.some((r) => r.id === rosterId)
    ? rosterId
    : 'all';
  const rosters = available.filter(
    (r) => selectedRoster === 'all' || r.id === selectedRoster,
  );
  const rosterIds = new Set(rosters.map((r) => r.id));
  const characters = d.characters.filter((c) => rosterIds.has(c.roster_id));
  const ids = new Set(characters.map((c) => c.id));
  const history = d.history.filter((r) => ids.has(r.character));
  const weeks = [...new Set([d.week, ...d.history.map((r) => r.week)])]
    .sort()
    .reverse();
  const week = weeks.includes(selected) ? selected : d.week;
  const rows = history.filter((r) => r.week === week);
  const rosterTotals = rosters.map((roster) => {
    const members = characters.filter((c) => c.roster_id === roster.id);
    return {
      ...roster,
      ...totals(rows.filter((r) => members.some((c) => c.id === r.character))),
    };
  });
  return (
    <>
      <div className="duo-stat-toolbar">
        <div
          className="duo-controls duo-owner-switch"
          role="group"
          aria-label="수익 소유자"
        >
          {[
            ['all', '전체'],
            ['left', '푸룬'],
            ['right', '벳포'],
          ].map(([id, name]) => (
            <button
              key={id}
              aria-pressed={owner === id}
              onClick={() => {
                setOwner(id);
                setRosterId('all');
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <label>
          원정대{' '}
          <select
            aria-label="통계 원정대"
            value={selectedRoster}
            onChange={(e) => setRosterId(e.target.value)}
          >
            <option value="all">전체 원정대</option>
            {available.map((r) => (
              <option key={r.id} value={r.id}>
                {r.representative} · {r.server}
              </option>
            ))}
          </select>
        </label>
        <label>
          수익 주차{' '}
          <select
            aria-label="수익 주차"
            value={week}
            onChange={(e) => setSelected(e.target.value)}
          >
            {weeks.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="duo-stat-section-title">
        <h2>이번 주 획득 현황</h2>
        <small>{d.week} 시작 주차</small>
      </div>
      <div className="duo-progress-grid">
        {['left', 'right']
          .filter((side) => owner === 'all' || owner === side)
          .filter(
            (side) =>
              selectedRoster === 'all' || rosters.some((r) => r.side === side),
          )
          .map((side) => (
            <GoldProgress
              key={side}
              d={d}
              side={side}
              characters={characters.filter((c) => c.side === side)}
            />
          ))}
      </div>
      <section>
        <h2>원정대·캐릭터 상세 수익</h2>
        <div className="duo-stat-details">
          {['left', 'right']
            .filter((side) => owner === 'all' || owner === side)
            .map((side) => (
              <div className="duo-detail-owner" key={side}>
                <h3>{side === 'left' ? '푸룬 원정대' : '벳포 원정대'}</h3>
                {rosterTotals
                  .filter((r) => r.side === side)
                  .map((r) => {
                    const members = characters
                      .filter(
                        (c) =>
                          c.roster_id === r.id &&
                          (c.active || rows.some((x) => x.character === c.id)),
                      )
                      .sort((a, b) => {
                        const earned = (c) => {
                          const t = rows.find((x) => x.character === c.id);
                          return (t?.trade || 0) + (t?.bound || 0);
                        };
                        return (
                          earned(b) - earned(a) ||
                          Number(b.level) - Number(a.level)
                        );
                      });
                    return (
                      <article
                        key={r.id}
                        className={'duo-roster-detail ' + r.side}
                      >
                        <small>
                          {r.side === 'left' ? '푸룬' : '벳포'} · {r.server}
                        </small>
                        <h3>{r.representative}</h3>
                        <p>
                          <span className="duo-trade-gold">
                            거래 {fmt(r.trade)} G
                          </span>{' '}
                          ·{' '}
                          <span className="duo-bound-gold">
                            귀속 {fmt(r.bound)} G
                          </span>
                        </p>
                        <div className="duo-stat-table-scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>캐릭터</th>
                                <th>거래</th>
                                <th>귀속</th>
                                {week === d.week && <th>남은 레이드</th>}
                              </tr>
                            </thead>
                            <tbody>
                              {members.map((c) => {
                                const row = rows.find(
                                  (x) => x.character === c.id,
                                );
                                return (
                                  <tr key={c.id}>
                                    <td>
                                      <div className="duo-stat-character">
                                        <StatPortrait c={c} />
                                        <span>
                                          {c.name}
                                          {!c.active && ' (해제)'}
                                          <small>
                                            Lv. {Number(c.level).toFixed(2)} ·{' '}
                                            {powerText(c)}
                                          </small>
                                        </span>
                                      </div>
                                    </td>
                                    <td className="duo-trade-gold">
                                      {fmt(row?.trade)}
                                    </td>
                                    <td className="duo-bound-gold">
                                      {fmt(row?.bound)}
                                    </td>
                                    {week === d.week && (
                                      <td>
                                        {c.active
                                          ? raidsFor(d, c.id).filter(
                                              (r) => !r.done,
                                            ).length
                                          : 0}
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {r.pending > 0 && (
                          <small>보상 미확정 {r.pending}관문 · 합계 제외</small>
                        )}
                      </article>
                    );
                  })}
              </div>
            ))}
        </div>
      </section>
    </>
  );
}
