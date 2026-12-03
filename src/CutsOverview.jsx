import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { raids } from './data/raids';
import {
  calculateRequiredDps,
  calculateShareDetailTable,
  formatEok,
  formatDps,
  formatEokInt,
  formatDpsShort,
  formatSharePercent,
} from './utils/calc';

const storageKey = 'purune-cuts-visible';
const defaults = () =>
  Object.fromEntries(raids.map((r) => [r.id, r.difficulties.map((d) => d.id)]));
function loadSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || typeof saved !== 'object' || Array.isArray(saved))
      return defaults();
    return Object.fromEntries(
      raids.map((r) => [
        r.id,
        Array.isArray(saved[r.id])
          ? r.difficulties
              .filter((d) => saved[r.id].includes(d.id))
              .map((d) => d.id)
          : r.difficulties.map((d) => d.id),
      ]),
    );
  } catch {
    return defaults();
  }
}
function RaidSettings({ value, apply, close }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const toggle = (raid, ids) =>
    setDraft((current) => ({ ...current, [raid.id]: ids }));
  return (
    <dialog
      ref={dialog}
      className="overview-dialog"
      aria-labelledby="overview-settings-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="overview-dialog-heading">
        <h2 id="overview-settings-title">레이드 설정</h2>
        <button type="button" onClick={close} aria-label="닫기">
          ✕
        </button>
      </div>
      <p>표시할 레이드와 난이도를 선택하세요.</p>
      <div className="overview-dialog-list">
        {raids.map((raid) => (
          <fieldset key={raid.id}>
            <legend>
              <label>
                <input
                  type="checkbox"
                  checked={draft[raid.id].length > 0}
                  onChange={(e) =>
                    toggle(
                      raid,
                      e.target.checked
                        ? raid.difficulties.map((d) => d.id)
                        : [],
                    )
                  }
                />
                {raid.name}
              </label>
            </legend>
            <div className="overview-difficulty-options">
              {raid.difficulties.map((d) => (
                <label key={d.id}>
                  <input
                    type="checkbox"
                    checked={draft[raid.id].includes(d.id)}
                    onChange={(e) =>
                      toggle(
                        raid,
                        e.target.checked
                          ? [...draft[raid.id], d.id]
                          : draft[raid.id].filter((id) => id !== d.id),
                      )
                    }
                  />
                  {d.name}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="overview-dialog-actions">
        <button type="button" onClick={() => setDraft(defaults())}>
          전체 선택
        </button>
        <button type="button" onClick={close}>
          취소
        </button>
        <button
          type="button"
          className="overview-apply"
          onClick={() => apply(draft)}
        >
          적용
        </button>
      </div>
    </dialog>
  );
}
export default function CutsOverview({ toolbarTarget }) {
  const [selection, setSelection] = useState(loadSelection);
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(false);
  const enabled = raids.filter((r) => selection[r.id].length);
  const activeFilter = enabled.some((r) => r.id === filter) ? filter : 'all';
  const toolbar = (
    <div className="overview-toolbar">
      <div
        className="overview-raid-filters"
        role="group"
        aria-label="레이드 필터"
      >
        <button
          type="button"
          aria-pressed={activeFilter === 'all'}
          onClick={() => setFilter('all')}
        >
          전체
        </button>
        {enabled.map((r) => (
          <button
            type="button"
            key={r.id}
            aria-pressed={activeFilter === r.id}
            onClick={() => setFilter(r.id)}
          >
            {r.name}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="overview-settings-button"
        onClick={() => setEditing(true)}
      >
        레이드 설정
      </button>
    </div>
  );
  return (
    <div className="cuts-overview">
      {toolbarTarget ? createPortal(toolbar, toolbarTarget) : toolbar}
      {editing && (
        <RaidSettings
          value={selection}
          close={() => setEditing(false)}
          apply={(next) => {
            setSelection(next);
            setFilter('all');
            setEditing(false);
            try {
              localStorage.setItem(storageKey, JSON.stringify(next));
            } catch {}
          }}
        />
      )}
      {!enabled.length && (
        <section className="panel">
          <p>표시할 레이드가 없습니다. 레이드 설정에서 선택하세요.</p>
        </section>
      )}
      {enabled
        .filter((r) => activeFilter === 'all' || r.id === activeFilter)
        .map((raid) => (
          <section className={'panel overview-raid overview-count-' + selection[raid.id].length} data-raid={raid.id} key={raid.id}>
            <div className="overview-raid-heading">
            {raid.image && <img src={process.env.PUBLIC_URL + raid.image} alt="" loading="lazy" width="1000" height="562" />}
            <h2 className="section-title">
              {raid.name} <small>{raid.partySize}인</small>
            </h2>
            </div>
            <div className="overview-difficulties">
              {raid.difficulties
                .filter((d) => selection[raid.id].includes(d.id))
                .map((difficulty) => (
                  <section key={difficulty.id} className="overview-difficulty">
                    <h3>{difficulty.name}</h3>
                    <div className="overview-table-scroll">
                      <table className="overview-cut-table">
                        <thead>
                          <tr>
                            <th>관문</th>
                            <th>제한시간</th>
                            <th>1인분컷</th>
                            <th>강투컷</th>
                            <th>잔혈컷</th>
                          </tr>
                        </thead>
                        <tbody>
                          {difficulty.gates.map((gate) => {
                            const dps = calculateRequiredDps(gate);
                            return (
                              <tr key={gate.id}>
                                <th scope="row">{gate.name}</th>
                                <td>{dps?.clearTimeLabel || '제한 없음'}</td>
                                {[
                                  ['oneShare', 'oneshare'],
                                  ['gangtu', 'gangtu'],
                                  ['janhyul', 'janhyul'],
                                ].map(([key, tone]) => (
                                  <td key={key} className={'overview-' + tone}>
                                    <strong>{formatEok(gate[key])}</strong>
                                    <small>
                                      {dps
                                        ? formatDps(dps[key])
                                        : 'DPS 계산 제외'}
                                    </small>
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="overview-table-scroll">
                      <table className="share-table">
                        <caption>딜지분별 딜량 · DPS</caption>
                        <thead>
                          <tr>
                            <th rowSpan={2}>딜지분</th>
                            {difficulty.gates.map((g) => (
                              <th key={g.id} colSpan={2}>
                                {g.name}
                              </th>
                            ))}
                          </tr>
                          <tr>
                            {difficulty.gates.map((g) => (
                              <Fragment key={g.id}>
                                <th>딜량/억</th>
                                <th>DPS</th>
                              </Fragment>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {calculateShareDetailTable(
                            difficulty.gates,
                            raid.partySize,
                          ).map((row) => (
                            <tr
                              key={row.pct}
                              className={
                                row.tone ? 'tone-' + row.tone : undefined
                              }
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
                  </section>
                ))}
            </div>
            <p className="hint">
              요구 DPS = 컷 ÷ 제한시간(초) · DPS 단위 억/초 · 딜러{' '}
              {raid.partySize === 8 ? 6 : 3}명 기준 · 강투{' '}
              {raid.partySize === 8 ? 15 : 30}% · 잔혈{' '}
              {raid.partySize === 8 ? 20 : 40}%
            </p>
          </section>
        ))}
    </div>
  );
}
