import { DEALER_COUNTS, GRADE_THRESHOLDS } from '../data/raids';

/** MM:SS 또는 분·초 숫자를 초 단위로 변환 */
export function parseBattleSeconds(minutes, seconds) {
  const m = Number(minutes);
  const s = Number(seconds);
  if (!Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0) return null;
  if (s >= 60) return null;
  const total = m * 60 + s;
  return total > 0 ? total : null;
}

/** 입력 딜량을 억 단위로 변환 (unit: 'eok' | 'jo') */
export function toEok(amount, unit) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n < 0) return null;
  if (unit === 'jo') return n * 10000;
  return n;
}

/** 억 단위 딜량을 읽기 쉬운 문자열로 */
export function formatEok(eok) {
  if (eok == null || !Number.isFinite(eok)) return '-';
  if (eok >= 10000) {
    const jo = Math.floor(eok / 10000);
    const rest = Math.round(eok % 10000);
    if (rest === 0) return `${jo}조`;
    return `${jo}조 ${rest.toLocaleString('ko-KR')}억`;
  }
  const rounded = Number.isInteger(eok) ? eok : Math.round(eok * 10) / 10;
  return `${rounded.toLocaleString('ko-KR')}억`;
}

/**
 * 관문 결과 계산
 * 1인분 = 딜러 기준 균등 지분 (8인→딜러6, 4인→딜러3). 서폿은 제외.
 * 전체 딜 ≈ 1인분컷 × 딜러 수
 * CPM은 전투 시간·시전 횟수가 모두 있을 때만 계산
 * @param {{ damageEok: number, battleSeconds: number|null, casts: number|null, partySize: number, oneShare: number }} input
 */
export function calculateGateResult({
  damageEok,
  battleSeconds,
  casts,
  partySize,
  oneShare,
}) {
  const thresholds = GRADE_THRESHOLDS[partySize];
  const dealerCount = DEALER_COUNTS[partySize];
  const estimatedTotal = oneShare * dealerCount;
  const sharePercent = (damageEok / estimatedTotal) * 100;
  const servings = damageEok / oneShare;
  const cpm =
    battleSeconds != null &&
    battleSeconds > 0 &&
    casts != null &&
    Number.isFinite(casts)
      ? casts / (battleSeconds / 60)
      : null;

  let grade = '투사';
  if (sharePercent >= thresholds.janhyul) grade = '잔혈';
  else if (sharePercent >= thresholds.gangtu) grade = '강투';

  return {
    sharePercent,
    servings,
    cpm,
    grade,
    thresholds,
    dealerCount,
  };
}

/** CPM = 시전 횟수 / (전투시간(초) / 60) */
export function calculateCpm(casts, battleSeconds) {
  if (!Number.isFinite(casts) || casts < 0) return null;
  if (!Number.isFinite(battleSeconds) || battleSeconds <= 0) return null;
  return casts / (battleSeconds / 60);
}

/** 초 → MM:SS */
export function formatClearTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return null;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * 제한 시간 기준 요구 DPS (억/초)
 * 투사는 강투 미만이므로 gangtuDps가 상한
 */
export function calculateRequiredDps(gate) {
  const sec = gate.clearTimeSeconds;
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return null;
  const gangtu = gate.gangtu / sec;
  return {
    clearTimeLabel: formatClearTime(sec),
    janhyul: gate.janhyul / sec,
    gangtu,
    oneShare: gate.oneShare / sec,
    tusaCeiling: gangtu,
  };
}

export function formatDps(eokPerSec) {
  if (eokPerSec == null || !Number.isFinite(eokPerSec)) return '—';
  return `${eokPerSec.toFixed(3)}억/초`;
}

function roundSharePercent(pct) {
  return Math.floor(pct * 10 + 1e-8) / 10;
}

/** 상세표에 넣을 딜지분 % 목록 (1% 단위 + 1인분 소수 지분) */
export function getShareDetailPercents(partySize) {
  const dealerCount = DEALER_COUNTS[partySize];
  const thresholds = GRADE_THRESHOLDS[partySize];
  const oneSharePct = roundSharePercent(100 / dealerCount);
  const start = partySize === 8 ? 10 : 20;
  const end = partySize === 8 ? 30 : 50;
  const percents = [];
  for (let p = start; p <= end; p += 1) percents.push(p);
  if (!Number.isInteger(oneSharePct) && oneSharePct > start && oneSharePct < end) {
    percents.push(oneSharePct);
    percents.sort((a, b) => a - b);
  }
  return { percents, oneSharePct, thresholds, dealerCount };
}

/**
 * 관문별 딜지분 상세 표
 * 딜량 = 1인분컷 × 딜러 수 × 지분%
 * DPS = 딜량 ÷ 제한시간(초)
 */
export function calculateShareDetailTable(gates, partySize) {
  const { percents, oneSharePct, thresholds, dealerCount } =
    getShareDetailPercents(partySize);

  const rows = percents.map((pct) => {
    let tone = null;
    if (Math.abs(pct - oneSharePct) < 0.05) tone = 'oneshare';
    else if (pct === thresholds.janhyul) tone = 'janhyul';
    else if (pct === thresholds.gangtu) tone = 'gangtu';

    const cells = gates.map((gate) => {
      const damage = gate.oneShare * dealerCount * (pct / 100);
      const dps =
        gate.clearTimeSeconds != null && gate.clearTimeSeconds > 0
          ? damage / gate.clearTimeSeconds
          : null;
      return { damage, dps };
    });

    return { pct, tone, cells };
  });

  return rows;
}

export function formatSharePercent(pct) {
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export function formatEokInt(eok) {
  if (eok == null || !Number.isFinite(eok)) return '—';
  return Math.round(eok).toLocaleString('ko-KR');
}

export function formatDpsShort(eokPerSec) {
  if (eokPerSec == null || !Number.isFinite(eokPerSec)) return '—';
  return eokPerSec.toFixed(1);
}
