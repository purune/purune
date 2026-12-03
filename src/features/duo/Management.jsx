import { useState } from 'react';
import PairBoard from './PairBoard';
import { powerText } from './format';

export function Identity({ c }) {
  return (
    <div className="duo-id">
      {c.image && (
        <span className="duo-portrait">
          <img
            src={c.image}
            alt=""
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        </span>
      )}
      <div>
        <strong>{c.name}</strong>
        <small>
          {c.class} · Lv. {Number(c.level).toFixed(2)} · {c.server}
          <span className="duo-power">{powerText(c)}</span>
        </small>
      </div>
    </div>
  );
}
export function Memo({ c, act }) {
  const [draft, setDraft] = useState(null);
  return (
    <div className="duo-memo">
      <div className="duo-section-heading">
        <span>메모</span>
        <button
          disabled={!draft}
          onClick={async () => {
            if (
              await act('memo', {
                id: c.id,
                memo: draft.text,
                previous: draft.base,
              })
            )
              setDraft(null);
          }}
        >
          메모 저장
        </button>
      </div>
      <textarea
        aria-label={c.name + ' 메모'}
        maxLength={2000}
        value={draft?.text ?? c.memo}
        onChange={(e) =>
          setDraft({ text: e.target.value, base: draft?.base ?? c.memo })
        }
      />
      {draft && <button onClick={() => setDraft(null)}>다시 읽기</button>}
    </div>
  );
}
function Register({ side, rosters, act }) {
  const [name, setName] = useState(''),
    [found, setFound] = useState([]),
    [chosen, setChosen] = useState([]);
  return (
    <article>
      <h3>
        {side === 'left' ? '푸룬 원정대' : '벳포 원정대'} · {rosters.length}개
      </h3>
      <div className="duo-controls">
        {rosters.map((r) => (
          <button
            key={r.id}
            onClick={async () => {
              setName(r.representative);
              setFound((await act('search', { name: r.representative })) || []);
              setChosen([]);
            }}
          >
            {r.representative} · {r.server}
          </button>
        ))}
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setFound((await act('search', { name })) || []);
          setChosen([]);
        }}
      >
        <input
          aria-label="대표 캐릭터명"
          placeholder="추가할 원정대의 대표 캐릭터명"
          value={name}
          required
          maxLength={32}
          onChange={(e) => {
            setName(e.target.value);
            setFound([]);
          }}
        />
        <button>조회</button>
      </form>
      <div className="duo-search-grid">
        {found.map((c) => (
          <label className="duo-item" key={c.name}>
            <input
              type="checkbox"
              checked={chosen.includes(c.name)}
              onChange={(e) =>
                setChosen(
                  e.target.checked
                    ? [...chosen, c.name]
                    : chosen.filter((n) => n !== c.name),
                )
              }
            />
            {c.name} · {c.class} · {c.level} · {powerText(c)}
          </label>
        ))}
      </div>
      {!!found.length && (
        <button
          disabled={!chosen.length}
          onClick={async () => {
            if (await act('register', { side, name, names: chosen }))
              setFound([]);
          }}
        >
          선택 등록 ({chosen.length})
        </button>
      )}
    </article>
  );
}
function PowerEditor({ c, act, close }) {
  const [current, setCurrent] = useState(c.combat_power ?? '');
  const [maximum, setMaximum] = useState(
    c.max_combat_power ?? c.combat_power ?? '',
  );
  const [error, setError] = useState('');
  return (
    <form
      className="duo-power-editor"
      aria-label={c.name + ' 전투력 수정'}
      onSubmit={async (e) => {
        e.preventDefault();
        if (Number(maximum) < Number(current)) {
          setError('최대 전투력은 현재 전투력 이상이어야 합니다.');
          return;
        }
        setError('');
        if (
          await act('combatPower', {
            id: c.id,
            current: Number(current),
            maximum: Number(maximum),
          })
        )
          close();
      }}
    >
      <div className="duo-section-heading">
        <span>전투력 수정</span>
      </div>
      <label>
        현재 전투력
        <input
          autoFocus
          type="number"
          min="0"
          max="1000000000"
          step="any"
          required
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </label>
      <label>
        최대 전투력
        <input
          type="number"
          min="0"
          max="1000000000"
          step="any"
          required
          value={maximum}
          onChange={(e) => setMaximum(e.target.value)}
        />
      </label>
      <small>
        화면에는 최대 전투력이 표시됩니다. 정보 갱신 시 현재값은 API 값으로
        바뀌며 최대값은 더 높은 기록일 때 갱신됩니다.
      </small>
      {error && <p role="alert">{error}</p>}
      <div className="duo-controls">
        <button type="submit">저장</button>
        <button type="button" onClick={close}>
          취소
        </button>
      </div>
    </form>
  );
}
function Settings({ c, d, act }) {
  const [extra, setExtra] = useState(false);
  const [editingPower, setEditingPower] = useState(false);
  const defaults = ['belgardin', 'serka', 'horizon'];
  const groups = d.gates.reduce((m, g) => {
    (m[g.raid] ??= []).push(g);
    return m;
  }, {});
  const visible = Object.entries(groups).filter(
    ([raid]) =>
      defaults.includes(raid) ||
      extra ||
      d.plans.some((p) => p.character === c.id && p.raid === raid),
  );
  const difficultyOrder = [
    '노말',
    '하드',
    '나이트메어',
    '1단계',
    '2단계',
    '3단계',
  ];
  const difficultiesFor = (gates) =>
    [...new Set(gates.map((g) => g.difficulty))].sort(
      (a, b) => difficultyOrder.indexOf(a) - difficultyOrder.indexOf(b),
    );
  const unselected = visible.filter(
    ([raid]) => !d.plans.some((p) => p.character === c.id && p.raid === raid),
  );
  return (
    <article className="duo-settings-row">
      <Identity c={c} />
      <div className="duo-raid-settings">
        <div className="duo-section-heading">
          <span>레이드 설정</span>
          <div className="duo-heading-actions">
            <button
              disabled={!unselected.length}
              onClick={() =>
                act('selectPlans', {
                  id: c.id,
                  plans: unselected.map(([raid, gates]) => ({
                    raid,
                    difficulty: difficultiesFor(gates).slice(-1)[0],
                  })),
                })
              }
            >
              일괄 선택
            </button>
            {!extra && (
              <button onClick={() => setExtra(true)}>＋ 레이드 추가</button>
            )}
          </div>
        </div>
        {visible.map(([raid, gates]) => {
          const p = d.plans.find(
            (x) => x.character === c.id && x.raid === raid,
          );
          const difficulties = difficultiesFor(gates);
          const set = (fields) =>
            act('plan', {
              id: c.id,
              raid,
              difficulty:
                p?.difficulty || difficulties[difficulties.length - 1],
              gold: true,
              ...fields,
            });
          return (
            <div className="duo-setting" key={raid}>
              <label>
                <input
                  type="checkbox"
                  checked={!!p}
                  onChange={(e) => set({ remove: !e.target.checked })}
                />
                {gates[0].name}
              </label>
              <div
                className="duo-difficulty-badges"
                role="group"
                aria-label={gates[0].name + ' 난이도'}
              >
                {difficulties.map((difficulty, index) => (
                  <button
                    type="button"
                    key={difficulty}
                    className={'duo-difficulty tier-' + index}
                    aria-pressed={p?.difficulty === difficulty}
                    disabled={!p}
                    onClick={() => set({ difficulty })}
                  >
                    {difficulty}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <Memo c={c} act={act} />
      {editingPower && (
        <PowerEditor c={c} act={act} close={() => setEditingPower(false)} />
      )}
      <div className="duo-controls">
        <button onClick={() => act('refresh', { id: c.id, name: c.name })}>
          정보 갱신
        </button>
        <button onClick={() => setEditingPower(true)}>전투력 수정</button>
        <button
          onClick={() => {
            if (
              window.confirm(
                c.name + ' 관리를 해제할까요? 과거 수익은 보존됩니다.',
              )
            )
              act('archive', { id: c.id });
          }}
        >
          관리 해제
        </button>
      </div>
    </article>
  );
}
export default function Management({ d, act, tab }) {
  const [owner, setOwner] = useState('left');
  return (
    <>
      {tab !== '캐릭터 매칭' && (
        <div
          className="duo-controls duo-owner-switch"
          aria-label="원정대 소유자"
        >
          {['left', 'right'].map((side) => (
            <button
              key={side}
              aria-pressed={owner === side}
              onClick={() => setOwner(side)}
            >
              {side === 'left' ? '푸룬 원정대' : '벳포 원정대'} ·{' '}
              {d.rosters.filter((r) => r.side === side).length}
            </button>
          ))}
        </div>
      )}
      {tab === '원정대 등록' && (
        <section>
          <h2>원정대 등록</h2>
          <div className="duo-management-list">
            {[owner].map((side) => (
              <Register
                key={side}
                side={side}
                rosters={d.rosters.filter((r) => r.side === side)}
                act={act}
              />
            ))}
          </div>
        </section>
      )}
      {tab === '캐릭터 매칭' && <PairBoard d={d} act={act} />}
      {tab === '캐릭터 설정' && (
        <section>
          <h2>캐릭터 설정</h2>
          <div className="duo-management-list">
            {[owner].map((side) => (
              <div key={side}>
                <h3>{side === 'left' ? '푸룬 원정대' : '벳포 원정대'}</h3>
                {d.rosters
                  .filter((r) => r.side === side)
                  .map((r) => (
                    <section key={r.id}>
                      <h4>
                        {r.representative} · {r.server}
                      </h4>
                      <div className="duo-settings-grid">
                        {d.characters
                          .filter((c) => c.active && c.roster_id === r.id)
                          .map((c) => (
                            <Settings key={c.id} c={c} d={d} act={act} />
                          ))}
                      </div>
                    </section>
                  ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
