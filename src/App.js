import { Fragment, useEffect, useState } from 'react';
import { raids } from './data/raids';
import { getStoredTheme, storeTheme, themes } from './themes';
import {
  calculateCpm,
  calculateGateResult,
  calculateRequiredDps,
  calculateShareDetailTable,
  formatDps,
  formatDpsShort,
  formatEok,
  formatEokInt,
  formatSharePercent,
  parseBattleSeconds,
  toEok,
} from './utils/calc';
import './App.css';
import CutsOverview from './CutsOverview';

const emptyGateInput = () => ({
  minutes: '',
  seconds: '',
  damage: '',
  unit: 'eok',
  casts: '',
});

function App() {
  const [overviewTools, setOverviewTools] = useState(null);
  const [theme, setTheme] = useState(() => {
    const initial = getStoredTheme();
    document.documentElement.setAttribute('data-theme', initial);
    return initial;
  });
  const [tab, setTab] = useState('overview');
  const [raidId, setRaidId] = useState(raids[0].id);
  const [difficultyId, setDifficultyId] = useState(raids[0].difficulties[0].id);
  const [gateInputs, setGateInputs] = useState({});
  const [showShareDetail, setShowShareDetail] = useState(false);
  const [cpmInput, setCpmInput] = useState({
    minutes: '',
    seconds: '',
    casts: '',
  });

  const raid = raids.find((r) => r.id === raidId) ?? raids[0];
  const difficulty =
    raid.difficulties.find((d) => d.id === difficultyId) ??
    raid.difficulties[0];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    storeTheme(theme);
  }, [theme]);

  useEffect(() => {
    const next = raids.find((r) => r.id === raidId);
    if (!next) return;
    setDifficultyId(next.difficulties[0].id);
    setGateInputs({});
  }, [raidId]);

  useEffect(() => {
    setGateInputs({});
  }, [difficultyId]);

  const updateGateInput = (gateId, field, value) => {
    setGateInputs((prev) => ({
      ...prev,
      [gateId]: {
        ...(prev[gateId] ?? emptyGateInput()),
        [field]: value,
      },
    }));
  };

  const getResult = (gate) => {
    const input = gateInputs[gate.id] ?? emptyGateInput();
    const damageEok = toEok(input.damage, input.unit);

    if (damageEok == null || damageEok <= 0) {
      return null;
    }

    const battleSeconds = parseBattleSeconds(input.minutes, input.seconds);
    const casts =
      input.casts === '' ? null : Number(input.casts);
    const validCasts =
      casts != null && Number.isFinite(casts) && casts >= 0 ? casts : null;

    return calculateGateResult({
      damageEok,
      battleSeconds,
      casts: validCasts,
      partySize: raid.partySize,
      oneShare: gate.oneShare,
    });
  };

  const cpmSeconds = parseBattleSeconds(cpmInput.minutes, cpmInput.seconds);
  const cpmCasts = Number(cpmInput.casts);
  const cpmResult =
    cpmSeconds != null &&
    cpmInput.casts !== '' &&
    Number.isFinite(cpmCasts) &&
    cpmCasts >= 0
      ? calculateCpm(cpmCasts, cpmSeconds)
      : null;

  return (
    <div className={'app' + (tab === 'overview' ? ' app-overview' : '')}>
      <div className="bg-glow" aria-hidden="true" />
      <div className="bg-grid" aria-hidden="true" />

      <div className="topbar">
        <div className="calculator-links">
        <nav className="tabs" aria-label="기능 탭">
          <button type="button" className={tab === 'overview' ? 'active' : ''}
            onClick={() => setTab('overview')}>컷 한눈에 보기</button>
          <button
            type="button"
            className={tab === 'share' ? 'active' : ''}
            onClick={() => setTab('share')}
          >
            딜 지분 계산기
          </button>
          <button
            type="button"
            className={tab === 'cpm' ? 'active' : ''}
            onClick={() => setTab('cpm')}
          >
            CPM 계산기
          </button>
        </nav>
        <a className="duo-entry" href="/loa/duo" aria-label="주간 숙제 관리" title="주간 숙제 관리">
          <img src={process.env.PUBLIC_URL + '/favicon.ico'} alt="" />
        </a>
        </div>

        <div className="theme-picker" role="group" aria-label="테마 선택">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`theme-swatch ${theme === t.id ? 'active' : ''}`}
              style={{ '--swatch': t.swatch }}
              title={t.label}
              aria-label={t.label}
              aria-pressed={theme === t.id}
              onClick={() => setTheme(t.id)}
            >
              <span className="theme-swatch-dot" />
              <span className="theme-swatch-label">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <header className="hero">
        <p className="brand">PURUNE</p>
        <h1 className="headline">
          {tab === 'share' ? '레이드 딜 지분 계산기' : tab === 'overview' ? '컷 한눈에 보기' : 'CPM 계산기'}
        </h1>
        <p className="lede">
          {tab === 'share'
            ? '관문별 컷과 내 딜을 비교해 지분·인분·등급·CPM을 바로 확인하세요.'
            : tab === 'overview' ? '모든 레이드의 난이도·관문별 컷과 요구 DPS를 비교하세요.'
            : '전투 시간과 스킬 시전 횟수만 입력하면 CPM을 계산합니다.'}
        </p>
        {tab === 'overview' && <div className="overview-tools" ref={setOverviewTools} />}
      </header>

      <main className="main">
        {tab === 'share' ? (
          <>
            <section className={'panel select-panel' + (raid.image ? ' has-raid-image' : '')} data-raid={raid.id} aria-label="레이드 선택">
              {raid.image && (
                <div className="calculator-raid-heading">
                  <img src={process.env.PUBLIC_URL + raid.image} alt="" width="1000" height="562" />
                  <div>
                    <h2>{raid.name}</h2>
                    <span>{difficulty.name} · {raid.partySize}인</span>
                  </div>
                </div>
              )}
              <div className="field-row">
                <label className="field">
                  <span className="field-label">레이드</span>
                  <select
                    value={raid.id}
                    onChange={(e) => setRaidId(e.target.value)}
                  >
                    {raids.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.partySize}인)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span className="field-label">난이도</span>
                  <select
                    value={difficulty.id}
                    onChange={(e) => setDifficultyId(e.target.value)}
                  >
                    {raid.difficulties.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

            </section>

            <section className="panel cuts-panel" aria-label="관문별 컷">
              <div className="section-title-row">
                <h2 className="section-title">관문별 컷 · 요구 DPS</h2>
                <button
                  type="button"
                  className={`detail-toggle ${showShareDetail ? 'active' : ''}`}
                  aria-expanded={showShareDetail}
                  onClick={() => setShowShareDetail((open) => !open)}
                >
                  {showShareDetail ? '접기' : '상세보기'}
                </button>
              </div>
              <div className="cuts-grid">
                {difficulty.gates.map((gate) => {
                  const required = calculateRequiredDps(gate);
                  return (
                    <div key={gate.id} className="cut-block">
                      <div className="cut-gate-row">
                        <h3 className="cut-gate">{gate.name}</h3>
                        <span className="cut-time">
                          {required
                            ? `제한 ${required.clearTimeLabel}`
                            : '제한 없음'}
                        </span>
                      </div>
                      <dl className="cut-list">
                        <div>
                          <dt>잔혈컷</dt>
                          <dd className="cut-dmg">{formatEok(gate.janhyul)}</dd>
                          <dd className="cut-dps">
                            {required ? formatDps(required.janhyul) : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt>강투컷</dt>
                          <dd className="cut-dmg">{formatEok(gate.gangtu)}</dd>
                          <dd className="cut-dps">
                            {required ? formatDps(required.gangtu) : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt>1인분컷</dt>
                          <dd className="cut-dmg">{formatEok(gate.oneShare)}</dd>
                          <dd className="cut-dps">
                            {required ? formatDps(required.oneShare) : '—'}
                          </dd>
                        </div>
                      </dl>
                      {!required && (
                        <p className="dps-na">타임 제한 없음 · DPS 계산 제외</p>
                      )}
                    </div>
                  );
                })}
              </div>
              {showShareDetail && (
                <div className="share-detail" aria-label="딜지분 상세">
                  <div className="share-detail-scroll">
                    <table className="share-table">
                      <thead>
                        <tr>
                          <th rowSpan={2} className="share-col">
                            딜지분
                          </th>
                          {difficulty.gates.map((gate) => (
                            <th key={gate.id} colSpan={2}>
                              {gate.name}
                            </th>
                          ))}
                        </tr>
                        <tr>
                          {difficulty.gates.map((gate) => (
                            <Fragment key={gate.id}>
                              <th>딜량/억</th>
                              <th>DPS</th>
                            </Fragment>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {calculateShareDetailTable(
                          difficulty.gates,
                          raid.partySize
                        ).map((row) => (
                          <tr
                            key={row.pct}
                            className={row.tone ? `tone-${row.tone}` : undefined}
                          >
                            <th scope="row">{formatSharePercent(row.pct)}</th>
                            {row.cells.map((cell, i) => (
                              <Fragment key={difficulty.gates[i].id}>
                                <td>{formatEokInt(cell.damage)}</td>
                                <td>{formatDpsShort(cell.dps)}</td>
                              </Fragment>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="share-legend">
                    <span className="legend-swatch gangtu">강투</span>
                    <span className="legend-swatch oneshare">1인분</span>
                    <span className="legend-swatch janhyul">잔혈</span>
                  </p>
                </div>
              )}
              <p className="hint">
                요구 DPS = 컷 ÷ 제한시간(초) · 단위 억/초 · 1인분컷은 딜러{' '}
                {raid.partySize === 8 ? 6 : 3}명 기준 · 강투{' '}
                {raid.partySize === 8 ? '15%' : '30%'} 이상 · 잔혈{' '}
                {raid.partySize === 8 ? '20%' : '40%'} 이상 · 미만은 투사
              </p>
            </section>

            <section className="calc-section" aria-label="관문별 계산">
              <h2 className="section-title">내 딜 계산</h2>
              <div className="gates">
                {difficulty.gates.map((gate) => {
                  const input = gateInputs[gate.id] ?? emptyGateInput();
                  const result = getResult(gate);

                  return (
                    <article key={gate.id} className="gate-card">
                      <header className="gate-card-head">
                        <h3>{gate.name}</h3>
                        <span className="gate-ref">
                          1인분 {formatEok(gate.oneShare)}
                        </span>
                      </header>

                      <div className="input-grid">
                        <fieldset className="time-field">
                          <legend>전투 시간</legend>
                          <div className="time-inputs">
                            <label>
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                placeholder="MM"
                                value={input.minutes}
                                onChange={(e) =>
                                  updateGateInput(
                                    gate.id,
                                    'minutes',
                                    e.target.value
                                  )
                                }
                              />
                              <span>분</span>
                            </label>
                            <label>
                              <input
                                type="number"
                                min="0"
                                max="59"
                                inputMode="numeric"
                                placeholder="SS"
                                value={input.seconds}
                                onChange={(e) =>
                                  updateGateInput(
                                    gate.id,
                                    'seconds',
                                    e.target.value
                                  )
                                }
                              />
                              <span>초</span>
                            </label>
                          </div>
                        </fieldset>

                        <label className="field damage-field">
                          <span className="field-label">딜량</span>
                          <div className="damage-row">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              inputMode="decimal"
                              placeholder="0"
                              value={input.damage}
                              onChange={(e) =>
                                updateGateInput(
                                  gate.id,
                                  'damage',
                                  e.target.value
                                )
                              }
                            />
                            <div
                              className="unit-toggle"
                              role="group"
                              aria-label="딜량 단위"
                            >
                              <button
                                type="button"
                                className={input.unit === 'eok' ? 'active' : ''}
                                onClick={() =>
                                  updateGateInput(gate.id, 'unit', 'eok')
                                }
                              >
                                억
                              </button>
                              <button
                                type="button"
                                className={input.unit === 'jo' ? 'active' : ''}
                                onClick={() =>
                                  updateGateInput(gate.id, 'unit', 'jo')
                                }
                              >
                                조
                              </button>
                            </div>
                          </div>
                        </label>

                        <label className="field">
                          <span className="field-label">스킬 시전 횟수</span>
                          <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            placeholder="0"
                            value={input.casts}
                            onChange={(e) =>
                              updateGateInput(gate.id, 'casts', e.target.value)
                            }
                          />
                        </label>
                      </div>

                      {result ? (
                        <div className={`result grade-${result.grade}`}>
                          <div className="result-grade">
                            <span className="grade-badge">{result.grade}</span>
                            <span className="grade-sub">
                              {result.grade === '잔혈' && '잔혹한 혈투사'}
                              {result.grade === '강투' && '강직한 투사'}
                              {result.grade === '투사' && '투사'}
                            </span>
                          </div>
                          <dl className="result-stats">
                            <div>
                              <dt>딜 지분</dt>
                              <dd>{result.sharePercent.toFixed(2)}%</dd>
                            </div>
                            <div>
                              <dt>인분</dt>
                              <dd>{result.servings.toFixed(2)}인분</dd>
                            </div>
                            <div>
                              <dt>CPM</dt>
                              <dd>
                                {result.cpm != null
                                  ? result.cpm.toFixed(1)
                                  : '—'}
                              </dd>
                            </div>
                          </dl>
                          <div className="result-bars" aria-hidden="true">
                            <div className="bar-track">
                              <div
                                className="bar-fill"
                                style={{
                                  width: `${Math.min(result.sharePercent, 100)}%`,
                                }}
                              />
                              <span
                                className="bar-mark gangtu"
                                style={{
                                  left: `${result.thresholds.gangtu}%`,
                                }}
                                title="강투"
                              />
                              <span
                                className="bar-mark janhyul"
                                style={{
                                  left: `${result.thresholds.janhyul}%`,
                                }}
                                title="잔혈"
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="result-placeholder">
                          딜량을 입력하면 지분·인분·등급이 표시됩니다. 전투
                          시간과 시전 횟수를 넣으면 CPM도 계산됩니다.
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          tab === 'overview' ? <CutsOverview toolbarTarget={overviewTools} /> : <section className="panel cpm-panel" aria-label="CPM 계산">
            <h2 className="section-title">CPM 계산</h2>
            <div className="cpm-grid">
              <div className="field">
                <span className="field-label">전투 시간</span>
                <div className="time-inputs">
                  <label>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      placeholder="MM"
                      value={cpmInput.minutes}
                      onChange={(e) =>
                        setCpmInput((prev) => ({
                          ...prev,
                          minutes: e.target.value,
                        }))
                      }
                    />
                    <span>분</span>
                  </label>
                  <label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      inputMode="numeric"
                      placeholder="SS"
                      value={cpmInput.seconds}
                      onChange={(e) =>
                        setCpmInput((prev) => ({
                          ...prev,
                          seconds: e.target.value,
                        }))
                      }
                    />
                    <span>초</span>
                  </label>
                </div>
              </div>

              <label className="field">
                <span className="field-label">스킬 시전 횟수</span>
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  placeholder="0"
                  value={cpmInput.casts}
                  onChange={(e) =>
                    setCpmInput((prev) => ({
                      ...prev,
                      casts: e.target.value,
                    }))
                  }
                />
              </label>
            </div>

            {cpmResult != null ? (
              <div className="result cpm-result">
                <dl className="result-stats cpm-stats">
                  <div>
                    <dt>CPM</dt>
                    <dd>{cpmResult.toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt>전투 시간</dt>
                    <dd>
                      {Math.floor(cpmSeconds / 60)}분{' '}
                      {String(cpmSeconds % 60).padStart(2, '0')}초
                    </dd>
                  </div>
                  <div>
                    <dt>시전 횟수</dt>
                    <dd>{cpmCasts.toLocaleString('ko-KR')}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <p className="result-placeholder">
                전투 시간과 스킬 시전 횟수를 입력하면 CPM이 표시됩니다.
              </p>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <p>CPM = 스킬 시전 횟수 ÷ (전투 시간(분))</p>
      </footer>
    </div>
  );
}

export default App;
