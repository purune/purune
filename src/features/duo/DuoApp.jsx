import { useCallback, useEffect, useRef, useState } from 'react';
import { Homework, Stats } from './Homework';
import Management from './Management';
import './duo.css';
import { applyRecordPatch, previewChecks } from './records';

const endpoint = '/.netlify/functions/duo';
async function request(body, query = '') {
  const res = await fetch(
    endpoint + query,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  );
  const value = await res
    .json()
    .catch(() => ({ error: 'Netlify Function 연결을 확인해 주세요.' }));
  if (!res.ok || value.error)
    throw Object.assign(new Error(value.error || '연결 실패'), {
      status: res.status,
    });
  return value;
}
let invitation;
function connect() {
  const token = new URLSearchParams(window.location.hash.slice(1)).get(
    'invite',
  );
  if (token) {
    window.history.replaceState(null, '', window.location.pathname);
    invitation = request({ action: 'invite', token }).finally(() => {
      invitation = null;
    });
  }
  return invitation;
}
export default function DuoApp() {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(0);
  const [historyState, setHistoryState] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [tab, setTab] = useState('숙제 관리');
  const current = useRef(null),
    sequence = useRef(0),
    writing = useRef(false);
  const queue = useRef([]);
  const mounted = useRef(true);
  const publish = useCallback((value) => {
    current.current = value;
    setData(previewChecks(value, queue.current));
  }, []);
  const report = useCallback(
    (e) => {
      setError(e.message);
      if (e.status === 401) publish(null);
    },
    [publish],
  );
  const load = useCallback(
    async (force = false) => {
      if (writing.current) return;
      const seq = ++sequence.current;
      try {
        await connect();
        const d = current.current;
        const value = await request(
          null,
          d && !force
            ? '?' + new URLSearchParams({ revision: d.revision, week: d.week })
            : '',
        );
        if (seq === sequence.current && value.rosters) publish(value);
      } catch (e) {
        if (seq === sequence.current) report(e);
      }
    },
    [publish, report],
  );
  useEffect(() => {
    mounted.current = true;
    document.title = '주간 숙제 · PURUNE';
    load();
    const poll = () => {
      if (!document.hidden && current.current) load();
    };
    const timer = setInterval(poll, 15000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [load]);
  async function drainChecks() {
    if (writing.current) return;
    writing.current = true;
    sequence.current++;
    try {
      while (queue.current.length) {
        const operation = queue.current[0];
        let saved = false;
        for (let attempt = 0; attempt < 3 && !saved; attempt++) {
          try {
            if (current.current.week !== operation.week)
              throw Object.assign(
                new Error(
                  '주차가 변경되어 이전 주차의 미저장 체크를 취소했습니다.',
                ),
                { weekChanged: true },
              );
            const result = await request({
              ...operation,
              action: 'checkRaid',
              revision: current.current.revision,
            });
            current.current = applyRecordPatch(current.current, result);
            saved = true;
          } catch (caught) {
            let failure = caught;
            if (failure.status === 409 && attempt < 2) {
              try {
                const latest = await request();
                current.current = latest;
                if (latest.week === operation.week) continue;
                throw Object.assign(
                  new Error(
                    '주차가 변경되어 이전 주차의 미저장 체크를 취소했습니다.',
                  ),
                  { weekChanged: true },
                );
              } catch (refreshError) {
                failure = refreshError;
              }
            } else if (failure.status !== 401 && !failure.weekChanged) {
              // A lost response may follow a successful commit. Reconcile first.
              try {
                current.current = await request();
              } catch {}
            }
            if (failure.status === 401) {
              queue.current = [];
              current.current = null;
            }
            if (failure.weekChanged) queue.current = [];
            if (mounted.current) report(failure);
            break;
          }
        }
        if (queue.current[0] === operation) queue.current.shift();
        if (mounted.current) {
          setSaving(queue.current.length);
          publish(current.current);
        }
      }
    } finally {
      writing.current = false;
      if (mounted.current) setSaving(0);
    }
  }
  async function act(action, fields = {}) {
    if (action === 'checkRaid') {
      if (!current.current || (writing.current && !queue.current.length))
        return;
      const operation = { ...fields, week: current.current.week };
      // Keep the in-flight request and coalesce queued clicks on the same raid.
      const match = queue.current.findIndex(
        (item, index) =>
          index > 0 &&
          item.raid === fields.raid &&
          item.ids.length === fields.ids.length &&
          item.ids.every((id) => fields.ids.includes(id)),
      );
      if (match >= 0) queue.current.splice(match, 1);
      queue.current.push(operation);
      setError('');
      setSaving(queue.current.length);
      setData(previewChecks(current.current, queue.current));
      drainChecks();
      return true;
    }
    if (writing.current) return;
    writing.current = true;
    sequence.current++;
    setBusy(true);
    setError('');
    try {
      const { week, revision } = current.current;
      const result = await request({ ...fields, action, week, revision });
      if (result.rosters) publish(result);
      return result;
    } catch (e) {
      report(e);
      if (e.status === 409) {
        try {
          publish(await request());
        } catch (next) {
          report(next);
        }
      }
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  const dataRevision = data?.revision;
  const dataWeek = data?.week;
  useEffect(() => {
    if (tab !== '골드 통계' || !dataRevision || saving || busy) return;
    let cancelled = false;
    setHistoryError('');
    request(null, '?history=1')
      .then((result) => {
        if (cancelled) return;
        if (
          result.week !== current.current?.week ||
          result.revision !== current.current?.revision
        ) {
          load(true);
          return;
        }
        setHistoryState(result);
      })
      .catch((e) => {
        if (!cancelled) setHistoryError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, dataRevision, dataWeek, saving, busy, historyAttempt, load]);
  useEffect(() => {
    const warn = (e) => {
      if (queue.current.length) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('duo-theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('duo-theme', next);
    } catch {}
  };
  return (
    <main className="duo" data-duo-theme={theme}>
      <div className="duo-shell">
        <header>
          <a
            className="duo-home-link"
            href="/"
            aria-label="메인 계산기로 이동"
            title="메인 계산기로 이동"
          >
            <img src={process.env.PUBLIC_URL + '/favicon.ico'} alt="" />
          </a>
          <div>
            <small>PURUNE</small>
            <h1>주간 숙제</h1>
          </div>
          <div className="duo-controls">
            {data && <span>{data.week} 시작 주차</span>}
            <button onClick={toggleTheme}>
              {theme === 'dark' ? '라이트 모드' : '다크 모드'}
            </button>
          </div>
        </header>
        {error && (
          <p role="alert" className="duo-error">
            {error}{' '}
            <button
              onClick={() => {
                setError('');
                load(true);
              }}
            >
              다시 조회
            </button>
          </p>
        )}
        {data ? (
          <>
            <nav aria-label="숙제 관리 메뉴">
              {[
                '숙제 관리',
                '캐릭터 설정',
                '캐릭터 매칭',
                '골드 통계',
                '원정대 등록',
              ].map((t) => (
                <button
                  key={t}
                  aria-current={tab === t ? 'page' : undefined}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </nav>
            <div role="status" className="duo-save-status">
              {saving > 0 ? '저장 중 · ' + saving + '건' : ''}
            </div>
            <fieldset
              disabled={busy || (saving > 0 && tab !== '숙제 관리')}
              aria-busy={busy || saving > 0}
            >
              {['원정대 등록', '캐릭터 매칭', '캐릭터 설정'].includes(tab) ? (
                <Management d={data} act={act} tab={tab} />
              ) : tab === '골드 통계' ? (
                <>
                  {historyError && (
                    <p role="alert">
                      {historyError}{' '}
                      <button onClick={() => setHistoryAttempt((n) => n + 1)}>
                        통계 다시 조회
                      </button>
                    </p>
                  )}
                  {historyState?.revision !== data.revision ||
                  historyState?.week !== data.week ? (
                    <p role="status">수익 통계를 불러오는 중…</p>
                  ) : (
                    <Stats d={{ ...data, history: historyState.history }} />
                  )}
                </>
              ) : (
                <Homework
                  d={data}
                  act={act}
                  manage={() => setTab('원정대 등록')}
                />
              )}
            </fieldset>
          </>
        ) : (
          !error && <p role="status">원정대를 불러오는 중…</p>
        )}
      </div>
    </main>
  );
}
