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
