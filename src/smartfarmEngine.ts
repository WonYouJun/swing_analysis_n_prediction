export type SteeringStage = 'GEN_2' | 'GEN_1' | 'STANDBY' | 'VEG_1' | 'VEG_2';

export interface SmartFarmRow {
  zone_id: string;
  week_no: number;
  dli_daily: number;
  t_mean: number;
  t_day: number;
  t_night: number;
  dif_temp: number;
  vpd_mean: number;
  vpd_max: number;
  rtr: number;
  rh_mean: number;
  dew_point: number;
  cum_pn_8w: number;
  fruit_load: number;
  t_leaf: number;
  cwsi: number;
  stem_diameter: number;
  stem_shrinkage: number;
  vwc: number;
  drainage_rate: number;
  fli: number;
  tr_index: number;
  gdd_8w: number;
  lagged_dli_7w: number;
  lagged_temp_7w: number;
  w_avg: number;
  y_actual: number;
  y_target: number;
  yield_swing_delta: number;
  ma_3week: number | null;
  swing_index: number | null;
  grade_distribution: number;
  brix_variance: number;
  x1_cum_dli_8w: number;
  // 4.2절 작물 생육 조향 연계 필드
  cum_pn_daily: number | null;
  n_supply_daily: number | null;
  cn_ratio: number | null;
  truss_dist_cm: number | null;
  leaf_posture_code: number | null;
  leaf_spad: number | null;
  transpiration_daily: number | null;
  night_dryback_pct: number | null;
  feed_ec: number | null;
  drain_ec: number | null;
  screen1_pct: number | null;
  screen2_pct: number | null;
  gbi_stem_score: number | null;
  gbi_truss_leaf_score: number | null;
  gbi_spad_score: number | null;
  gbi_transp_score: number | null;
  gbi_dryback_score: number | null;
  gbi_score: number | null;
  current_stage: SteeringStage | null;
  steering_stage: SteeringStage | null;
  steering_active: boolean | null;
  steering_gain: number | null;
  steering_guardrail: string | null;
  steering_updated_at: string | null;
}

export const FACTOR_LABELS: Record<string, string> = {
  zone_id: '구역 ID',
  week_no: '주차',
  dli_daily: '일일 누적 광량',
  t_mean: '24시간 평균온도',
  t_day: '주간 온도',
  t_night: '야간 온도',
  dif_temp: '주야간 온도교차 (DIF)',
  vpd_mean: '평균 증기압차',
  vpd_max: '최고 증기압차',
  rtr: '광-온 비',
  rh_mean: '평균 상대습도',
  dew_point: '이슬점 온도',
  fruit_load: '과일 부하량',
  t_leaf: '작물 엽온',
  cwsi: '수분 스트레스 지수',
  stem_diameter: '줄기 직경',
  stem_shrinkage: '줄기 수축량',
  vwc: '슬래브 수분함량',
  drainage_rate: '배액율',
  x1_cum_dli_8w: '누적 광량 8주',
  gdd_8w: '적산 온도 8주',
  fli: '과일 부하 및 체력 지수',
  cum_pn_8w: '순광합성량 8주 적산',
  lagged_dli_7w: '7주 시차 광량',
  lagged_temp_7w: '7주 시차 온도',
  tr_index: 'T/R 균형 지수',
  w_avg: '평균 단과중',
  y_actual: '실제 주간 수확량',
  y_target: '목표 주간 수확량',
  yield_swing_delta: '수확량 편차',
  ma_3week: '3주 이동평균 수확량',
  swing_index: '수확량 스윙 지수',
  grade_distribution: '상품과 분포율',
  brix_variance: '당도 편차',
  cum_pn_daily: '일일 순광합성 적산',
  n_supply_daily: '일일 질소 공급량',
  cn_ratio: 'C/N 균형 지수',
  truss_dist_cm: '개화화방 거리 (cm)',
  leaf_posture_code: '상부 엽자세 코드',
  leaf_spad: '엽색 SPAD',
  transpiration_daily: '일일 증산량',
  night_dryback_pct: '야간 드라이백 (%)',
  feed_ec: '공급 EC (dS/m)',
  drain_ec: '배액 EC (dS/m)',
  screen1_pct: '1차 스크린 개도 (%)',
  screen2_pct: '2차 스크린 개도 (%)',
  gbi_stem_score: 'GBI 줄기점수',
  gbi_truss_leaf_score: 'GBI 화방·엽자세점수',
  gbi_spad_score: 'GBI SPAD점수',
  gbi_transp_score: 'GBI 증산점수',
  gbi_dryback_score: 'GBI 드라이백점수',
  gbi_score: 'GBI 생육밸런스 지수',
  current_stage: '이전 조향 단계',
  steering_stage: '4.2 조향 단계',
  steering_active: '조향 활성 여부',
  steering_gain: '조향 강도 (Gain)',
  steering_guardrail: '안전 인터락 상태',
  steering_updated_at: '조향 판정 시각',
};

export const NUMERIC_CHART_KEYS: string[] = [
  'swing_index',
  'y_actual',
  'y_target',
  'yield_swing_delta',
  'ma_3week',
  'dli_daily',
  't_mean',
  't_day',
  't_night',
  'dif_temp',
  'vpd_mean',
  'vpd_max',
  'rtr',
  'rh_mean',
  'dew_point',
  'cum_pn_8w',
  'fruit_load',
  't_leaf',
  'cwsi',
  'stem_diameter',
  'stem_shrinkage',
  'vwc',
  'drainage_rate',
  'fli',
  'tr_index',
  'gdd_8w',
  'x1_cum_dli_8w',
  'lagged_dli_7w',
  'lagged_temp_7w',
  'w_avg',
  'grade_distribution',
  'brix_variance',
];

function clip(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function toFiniteNumber(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Exact 4.8.1절 파생 변수 자동 연산 로직 (input_app.py 동일 공식)
 */
export function calculateDerivedVariables(rows: Partial<SmartFarmRow>[]): SmartFarmRow[] {
  const grouped = new Map<string, SmartFarmRow[]>();

  const normalized: SmartFarmRow[] = rows.map((r) => {
    const dli = toFiniteNumber(r.dli_daily, 25);
    const tMean = toFiniteNumber(r.t_mean, 20);
    const tDay = toFiniteNumber(r.t_day, tMean + 3);
    const tNight = toFiniteNumber(r.t_night, tMean - 3);
    const rhMean = toFiniteNumber(r.rh_mean, 75);
    const rawZone = String(r.zone_id ?? 'Zone_A').trim();
    return {
      zone_id: rawZone && rawZone !== 'nan' && rawZone !== 'undefined' ? rawZone : 'Zone_A',
      week_no: Math.round(toFiniteNumber(r.week_no, 1)),
      dli_daily: dli,
      t_mean: tMean,
      t_day: tDay,
      t_night: tNight,
      dif_temp: Number(toFiniteNumber(r.dif_temp, tDay - tNight).toFixed(2)),
      vpd_mean: toFiniteNumber(r.vpd_mean, 1.3),
      vpd_max: toFiniteNumber(r.vpd_max, 1.8),
      rtr: toFiniteNumber(r.rtr, (dli * 10) / Math.max(tMean, 1)),
      rh_mean: rhMean,
      dew_point: toFiniteNumber(r.dew_point, tMean - (100 - rhMean) / 5),
      cum_pn_8w: 0,
      fruit_load: toFiniteNumber(r.fruit_load, 70),
      t_leaf: toFiniteNumber(r.t_leaf, tMean - 1),
      cwsi: toFiniteNumber(r.cwsi, 0.2),
      stem_diameter: toFiniteNumber(r.stem_diameter, 11.0),
      stem_shrinkage: toFiniteNumber(r.stem_shrinkage, 0.4),
      vwc: toFiniteNumber(r.vwc, 60),
      drainage_rate: toFiniteNumber(r.drainage_rate, 30),
      fli: 0,
      tr_index: 0,
      gdd_8w: 0,
      lagged_dli_7w: 0,
      lagged_temp_7w: 0,
      w_avg: 0,
      y_actual: toFiniteNumber(r.y_actual, 3.5),
      y_target: toFiniteNumber(r.y_target, 3.0),
      yield_swing_delta: 0,
      ma_3week: null,
      swing_index: null,
      grade_distribution: 0,
      brix_variance: 0,
      x1_cum_dli_8w: 0,
      cum_pn_daily: r.cum_pn_daily !== undefined && r.cum_pn_daily !== null ? toFiniteNumber(r.cum_pn_daily, 20) : null,
      n_supply_daily: r.n_supply_daily !== undefined && r.n_supply_daily !== null ? toFiniteNumber(r.n_supply_daily, 20) : null,
      cn_ratio: r.cn_ratio !== undefined && r.cn_ratio !== null ? toFiniteNumber(r.cn_ratio, 1.0) : null,
      truss_dist_cm: r.truss_dist_cm !== undefined && r.truss_dist_cm !== null ? toFiniteNumber(r.truss_dist_cm, 18.0) : null,
      leaf_posture_code:
        r.leaf_posture_code !== undefined && r.leaf_posture_code !== null
          ? normalizeLeafPostureCode(r.leaf_posture_code)
          : null,
      leaf_spad: r.leaf_spad !== undefined && r.leaf_spad !== null ? toFiniteNumber(r.leaf_spad, 46.0) : null,
      transpiration_daily:
        r.transpiration_daily !== undefined && r.transpiration_daily !== null
          ? toFiniteNumber(r.transpiration_daily, 3.6)
          : null,
      night_dryback_pct:
        r.night_dryback_pct !== undefined && r.night_dryback_pct !== null
          ? toFiniteNumber(r.night_dryback_pct, 12.0)
          : null,
      feed_ec: r.feed_ec !== undefined && r.feed_ec !== null ? toFiniteNumber(r.feed_ec, 2.6) : null,
      drain_ec: r.drain_ec !== undefined && r.drain_ec !== null ? toFiniteNumber(r.drain_ec, 3.4) : null,
      screen1_pct: r.screen1_pct !== undefined && r.screen1_pct !== null ? toFiniteNumber(r.screen1_pct, 15) : null,
      screen2_pct: r.screen2_pct !== undefined && r.screen2_pct !== null ? toFiniteNumber(r.screen2_pct, 10) : null,
      gbi_stem_score: r.gbi_stem_score ?? null,
      gbi_truss_leaf_score: r.gbi_truss_leaf_score ?? null,
      gbi_spad_score: r.gbi_spad_score ?? null,
      gbi_transp_score: r.gbi_transp_score ?? null,
      gbi_dryback_score: r.gbi_dryback_score ?? null,
      gbi_score: r.gbi_score ?? null,
      current_stage: r.current_stage !== undefined && r.current_stage !== null ? normalizeSteeringStage(r.current_stage) : null,
      steering_stage:
        r.steering_stage !== undefined && r.steering_stage !== null && String(r.steering_stage).trim() !== ''
          ? normalizeSteeringStage(r.steering_stage)
          : null,
      steering_active: r.steering_active ?? null,
      steering_gain: r.steering_gain ?? null,
      steering_guardrail: r.steering_guardrail !== undefined && r.steering_guardrail !== null ? String(r.steering_guardrail) : null,
      steering_updated_at: r.steering_updated_at !== undefined && r.steering_updated_at !== null ? String(r.steering_updated_at) : null,
    };
  });

  normalized.sort((a, b) => {
    if (a.zone_id !== b.zone_id) return a.zone_id.localeCompare(b.zone_id);
    return a.week_no - b.week_no;
  });

  for (const row of normalized) {
    const list = grouped.get(row.zone_id) ?? [];
    list.push(row);
    grouped.set(row.zone_id, list);
  }

  const firstDli = normalized[0]?.dli_daily ?? 22.5;
  const firstTemp = normalized[0]?.t_mean ?? 19.2;

  const result: SmartFarmRow[] = [];

  for (const [, zoneRows] of grouped.entries()) {
    zoneRows.sort((a, b) => a.week_no - b.week_no);

    for (let i = 0; i < zoneRows.length; i++) {
      const row = zoneRows[i];
      const start8 = Math.max(0, i - 7);

      let sumDli8 = 0;
      let sumTemp8 = 0;
      let sumPn8 = 0;

      for (let j = start8; j <= i; j++) {
        sumDli8 += zoneRows[j].dli_daily;
        sumTemp8 += zoneRows[j].t_mean;
        sumPn8 += zoneRows[j].dli_daily * 0.85 - zoneRows[j].vpd_mean * 1.2;
      }

      row.x1_cum_dli_8w = Number(sumDli8.toFixed(2));
      row.gdd_8w = Number(sumTemp8.toFixed(2));
      row.cum_pn_8w = Number(clip(sumPn8 * 10 + 500, 300, 1200).toFixed(2));

      row.lagged_dli_7w = i >= 7 ? zoneRows[i - 7].dli_daily : firstDli;
      row.lagged_temp_7w = i >= 7 ? zoneRows[i - 7].t_mean : firstTemp;

      row.fli = Number(((row.fruit_load / (row.dli_daily + 1)) * 10).toFixed(2));
      row.tr_index = Number((3.5 - 0.02 * row.fruit_load + 0.001 * row.cum_pn_8w).toFixed(3));
      row.w_avg = Number((clip(row.cum_pn_8w / (row.fruit_load === 0 ? 1 : row.fruit_load), 110, 180) * 12).toFixed(1));
      row.yield_swing_delta = Number((row.y_actual - row.y_target).toFixed(3));

      if (i >= 1) {
        const prevStart = Math.max(0, i - 3);
        let prevSum = 0;
        let prevCount = 0;
        for (let j = prevStart; j < i; j++) {
          prevSum += zoneRows[j].y_actual;
          prevCount++;
        }
        const ma3 = prevSum / prevCount;
        row.ma_3week = Number(ma3.toFixed(3));
        const denom = ma3 === 0 ? 1 : ma3;
        const swing = ((row.y_actual - ma3) / denom) * 100;
        row.swing_index = Number(swing.toFixed(4));
        row.grade_distribution = Number(clip(92 - 0.3 * Math.abs(swing), 70, 98).toFixed(2));
        row.brix_variance = Number((0.2 + 0.005 * Math.abs(swing)).toFixed(4));
      } else {
        row.ma_3week = null;
        row.swing_index = null;
        row.grade_distribution = 92;
        row.brix_variance = 0.2;
      }

      // 4.2 조향 실측 8개 변수: 업로드 값 우선 보존, 누락 시 파생 공식·기본값으로 자동 채움
      const rawTransp = row.transpiration_daily;
      row.transpiration_daily =
        rawTransp !== null && Number.isFinite(Number(rawTransp))
          ? Number(rawTransp)
          : Number(clip(row.dli_daily * 0.11 + row.vpd_mean * 0.45, 1.2, 5.5).toFixed(2));
      const rawDryback = row.night_dryback_pct;
      row.night_dryback_pct =
        rawDryback !== null && Number.isFinite(Number(rawDryback))
          ? Number(rawDryback)
          : Number(clip(18.0 - (row.vwc - 55.0) * 0.45, 5.0, 18.0).toFixed(1));
      row.truss_dist_cm =
        row.truss_dist_cm !== null && Number.isFinite(Number(row.truss_dist_cm))
          ? Number(row.truss_dist_cm)
          : 18.0;
      row.leaf_posture_code =
        row.leaf_posture_code !== null && row.leaf_posture_code !== undefined
          ? normalizeLeafPostureCode(row.leaf_posture_code)
          : 0;
      row.leaf_spad =
        row.leaf_spad !== null && Number.isFinite(Number(row.leaf_spad))
          ? Number(row.leaf_spad)
          : 46.0;
      const rawCumPnD = row.cum_pn_daily;
      row.cum_pn_daily =
        rawCumPnD !== null && Number.isFinite(Number(rawCumPnD))
          ? Number(rawCumPnD)
          : Number(Math.max(8.0, row.cum_pn_8w / 56.0).toFixed(2));
      const rawNSup = row.n_supply_daily;
      row.n_supply_daily =
        rawNSup !== null && Number.isFinite(Number(rawNSup))
          ? Number(rawNSup)
          : Number(Math.max(8.0, row.cum_pn_daily * (row.stem_diameter > 11.4 ? 0.96 : 1.02)).toFixed(2));
      row.current_stage = row.current_stage ? normalizeSteeringStage(row.current_stage) : 'STANDBY';
      row.feed_ec = row.feed_ec !== null && Number.isFinite(Number(row.feed_ec)) ? Number(row.feed_ec) : 2.6;
      row.drain_ec = row.drain_ec !== null && Number.isFinite(Number(row.drain_ec)) ? Number(row.drain_ec) : 3.4;
      row.screen1_pct = row.screen1_pct !== null && Number.isFinite(Number(row.screen1_pct)) ? Number(row.screen1_pct) : 15;
      row.screen2_pct = row.screen2_pct !== null && Number.isFinite(Number(row.screen2_pct)) ? Number(row.screen2_pct) : 10;

      result.push(row);
    }
  }

  return result;
}

export function normalizeLeafPostureCode(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  const num = Number(val);
  if (Number.isFinite(num)) {
    if (num < -0.5) return -1;
    if (num > 0.5) return 1;
    return 0;
  }
  const s = String(val).trim().toUpperCase();
  if (s.includes('UP') || s.includes('상향') || s.includes('직립') || s.includes('생식')) return -1;
  if (s.includes('DOWN') || s.includes('하향') || s.includes('처짐') || s.includes('영양')) return 1;
  return 0;
}

export function normalizeSteeringStage(val: unknown): SteeringStage {
  const s = String(val ?? 'STANDBY').trim().toUpperCase();
  if (s === 'VEG_1' || s === 'VEG_2' || s === 'GEN_1' || s === 'GEN_2' || s === 'STANDBY') {
    return s;
  }
  return 'STANDBY';
}

/**
 * 9S-9P 관리기준표 표준 기준선 생성 (52주 x Zone)
 */
export function getBenchmarkValue(_zoneId: string, weekNo: number, metricKey: string): number | null {
  const phase = ((weekNo - 1) / 51) * Math.PI * 2;
  const seasonal = Math.sin(phase - 0.4); // peak around week 14-16, trough around week 40

  switch (metricKey) {
    case 'swing_index':
    case 'yield_swing_delta':
      return 0;
    case 'dli_daily':
      return Number((21.0 + 6.0 * ((seasonal + 1) / 2)).toFixed(2));
    case 't_mean':
      return Number((18.4 + 3.2 * ((seasonal + 1) / 2)).toFixed(2));
    case 't_day':
      return Number((21.2 + 3.4 * ((seasonal + 1) / 2)).toFixed(2));
    case 't_night':
      return Number((15.6 + 3.0 * ((seasonal + 1) / 2)).toFixed(2));
    case 'dif_temp':
      return Number((5.6 + 0.4 * ((seasonal + 1) / 2)).toFixed(2));
    case 'vpd_mean':
      return Number((1.1 + 0.4 * ((seasonal + 1) / 2)).toFixed(2));
    case 'vpd_max':
      return Number((1.5 + 0.6 * ((seasonal + 1) / 2)).toFixed(2));
    case 'rtr':
      return Number((11.2 + 1.3 * ((seasonal + 1) / 2)).toFixed(2));
    case 'rh_mean':
      return Number((76.0 - 6.0 * ((seasonal + 1) / 2)).toFixed(1));
    case 'dew_point':
      return Number((13.6 + 2.0 * ((seasonal + 1) / 2)).toFixed(2));
    case 'cum_pn_8w':
      return Number((635 + 140 * ((seasonal + 1) / 2)).toFixed(1));
    case 'fruit_load':
      return Number((66 + 16 * ((seasonal + 1) / 2)).toFixed(1));
    case 't_leaf':
      return Number((17.8 + 2.6 * ((seasonal + 1) / 2)).toFixed(2));
    case 'cwsi':
      return Number((0.17 + 0.06 * ((seasonal + 1) / 2)).toFixed(2));
    case 'stem_diameter':
      return Number((10.6 + 1.3 * ((seasonal + 1) / 2)).toFixed(2));
    case 'stem_shrinkage':
      return Number((0.32 + 0.11 * ((seasonal + 1) / 2)).toFixed(2));
    case 'vwc':
      return Number((63.5 - 5.5 * ((seasonal + 1) / 2)).toFixed(1));
    case 'drainage_rate':
      return Number((33.0 - 4.0 * ((seasonal + 1) / 2)).toFixed(1));
    case 'fli':
      return Number((3.0 + 0.6 * ((seasonal + 1) / 2)).toFixed(2));
    case 'tr_index':
      return Number((2.9 - 0.4 * ((seasonal + 1) / 2)).toFixed(2));
    case 'gdd_8w':
      return Number((149 + 31 * ((seasonal + 1) / 2)).toFixed(1));
    case 'lagged_dli_7w':
      return Number((21.0 + 5.8 * ((Math.sin(((Math.max(1, weekNo - 7) - 1) / 51) * Math.PI * 2 - 0.4) + 1) / 2)).toFixed(2));
    case 'lagged_temp_7w':
      return Number((18.4 + 3.0 * ((Math.sin(((Math.max(1, weekNo - 7) - 1) / 51) * Math.PI * 2 - 0.4) + 1) / 2)).toFixed(2));
    case 'w_avg':
      return Number((141 + 7 * ((seasonal + 1) / 2)).toFixed(1));
    case 'y_actual':
    case 'y_target':
    case 'ma_3week':
      return Number((3.0 + 1.0 * ((seasonal + 1) / 2)).toFixed(2));
    case 'grade_distribution':
      return Number((90.5 + 1.7 * ((seasonal + 1) / 2)).toFixed(1));
    case 'brix_variance':
      return Number((0.23 - 0.03 * ((seasonal + 1) / 2)).toFixed(2));
    default:
      return null;
  }
}

/**
 * 초기 미리보기용 52주 x 2구역(Zone_A, Zone_B) 리얼한 시계열 데이터 생성
 */
export function buildInitialSeedData(): SmartFarmRow[] {
  const rawRows: Partial<SmartFarmRow>[] = [];
  const zones = ['Zone_A', 'Zone_B'];

  // Deterministically generate realistic 52-week smartfarm patterns matching screenshots
  const swingWaves = [
    0.0, -0.12, 0.08, 0.06, 0.05, 0.03, -0.01, -0.05, -0.14, 0.16,
    0.02, 0.02, 0.25, 0.28, -0.13, 0.21, 0.11, 0.10, 0.26, 0.06,
    0.08, 0.10, 0.10, -0.03, -0.02, 0.01, -0.35, -0.01, -0.07, 0.31,
    -0.10, -0.19, 0.16, -0.15, 0.10, -0.03, 0.20, -0.30, 0.22, 0.17,
    0.19, 0.05, -0.04, -0.17, -0.06, 0.09, -0.10, -0.25, -0.22, -0.36,
    -0.21, 0.04,
  ];

  for (const z of zones) {
    const zShift = z === 'Zone_B' ? 0.55 : 0;
    for (let w = 1; w <= 52; w++) {
      const phase = ((w - 1) / 51) * Math.PI * 2;
      const season = (Math.sin(phase - 0.4) + 1) / 2;
      const noise = Math.sin(w * 1.7 + (z === 'Zone_B' ? 2.1 : 0.3));

      const dli_daily = Number((20.5 + 6.5 * season + noise * 1.8 + zShift).toFixed(2));
      const t_mean = Number((18.2 + 3.4 * season + noise * 0.6 + zShift * 0.4).toFixed(2));
      const t_day = Number((t_mean + 2.9 + noise * 0.3).toFixed(2));
      const t_night = Number((t_mean - 2.9 - noise * 0.2).toFixed(2));
      const vpd_mean = Number((1.05 + 0.45 * season + Math.abs(noise) * 0.15).toFixed(2));
      const vpd_max = Number((vpd_mean + 0.48).toFixed(2));
      const rh_mean = Number((77 - 6.5 * season - noise * 1.8).toFixed(1));
      const fruit_load = Number((63 + 18 * season + noise * 3.5).toFixed(1));
      const y_target = Number((2.9 + 1.05 * season).toFixed(2));

      const swingMod = z === 'Zone_A' ? swingWaves[w - 1] : swingWaves[(w + 5) % 52] * 0.72;
      const y_actual = Number(Math.max(1.5, y_target * (1 + swingMod * 0.68)).toFixed(2));

      rawRows.push({
        zone_id: z,
        week_no: w,
        dli_daily,
        t_mean,
        t_day,
        t_night,
        vpd_mean,
        vpd_max,
        rh_mean,
        fruit_load,
        t_leaf: Number((t_mean - 0.8 + noise * 0.2).toFixed(2)),
        cwsi: Number((0.18 + 0.07 * season + Math.abs(noise) * 0.03).toFixed(2)),
        stem_diameter: Number((10.5 + 1.4 * season + noise * 0.2).toFixed(2)),
        stem_shrinkage: Number((0.33 + 0.1 * season + Math.abs(noise) * 0.04).toFixed(2)),
        vwc: Number((63 - 5.2 * season - noise * 1.1).toFixed(1)),
        drainage_rate: Number((33 - 4.2 * season + noise * 1.4).toFixed(1)),
        y_actual,
        y_target,
      });
    }
  }

  const computed = calculateDerivedVariables(rawRows);

  // Seed realistic 4.2 Crop Steering history for key Zone_A weeks (demonstrating Tab 4 & Tab 6 lag traceability)
  const seedSteeringSpecs: Record<
    number,
    {
      trussDist: number;
      posture: number;
      spad: number;
      transp: number;
      dryback: number;
      nSupplyBias: number;
      feedEc: number;
      drainEc: number;
      sc1: number;
      sc2: number;
      updatedAt: string;
    }
  > = {
    13: { trussDist: 18.0, posture: 1, spad: 49.0, transp: 3.6, dryback: 8.5, nSupplyBias: 0.88, feedEc: 2.4, drainEc: 3.0, sc1: 25, sc2: 15, updatedAt: '2026-03-30T09:15:00' },
    14: { trussDist: 17.5, posture: 1, spad: 48.0, transp: 3.4, dryback: 9.2, nSupplyBias: 0.92, feedEc: 2.5, drainEc: 3.2, sc1: 20, sc2: 12, updatedAt: '2026-04-06T09:15:00' },
    22: { trussDist: 16.5, posture: 0, spad: 46.5, transp: 3.3, dryback: 11.0, nSupplyBias: 0.98, feedEc: 2.6, drainEc: 3.4, sc1: 15, sc2: 10, updatedAt: '2026-06-01T09:15:00' },
    23: { trussDist: 17.8, posture: 1, spad: 48.5, transp: 3.7, dryback: 8.8, nSupplyBias: 0.89, feedEc: 2.45, drainEc: 3.1, sc1: 20, sc2: 10, updatedAt: '2026-06-08T09:15:00' },
    24: { trussDist: 16.2, posture: 0, spad: 46.0, transp: 3.2, dryback: 11.4, nSupplyBias: 1.00, feedEc: 2.65, drainEc: 3.45, sc1: 12, sc2: 8, updatedAt: '2026-06-15T09:15:00' },
    30: { trussDist: 14.2, posture: -1, spad: 43.0, transp: 2.6, dryback: 14.5, nSupplyBias: 1.15, feedEc: 2.9, drainEc: 3.9, sc1: 10, sc2: 5, updatedAt: '2026-07-27T09:15:00' },
  };

  return computed.map((row) => {
    const spec = row.zone_id === 'Zone_A' ? seedSteeringSpecs[row.week_no] : undefined;
    if (!spec) return row;
    const cumPnDaily = Number(Math.max(8.0, row.cum_pn_8w / 56.0).toFixed(2));
    const nSupplyDaily = Number((cumPnDaily * spec.nSupplyBias).toFixed(2));
    const refStem = getBenchmarkValue(row.zone_id, row.week_no, 'stem_diameter');
    const sRes = computeCropSteering(
      {
        stem_diameter: row.stem_diameter,
        ref_stem_diameter: refStem,
        truss_dist_cm: spec.trussDist,
        leaf_posture_code: spec.posture,
        leaf_spad: spec.spad,
        transpiration_daily: spec.transp,
        night_dryback_pct: spec.dryback,
        cum_pn_daily: cumPnDaily,
        n_supply_daily: nSupplyDaily,
        tr_index: row.tr_index,
        cwsi: row.cwsi,
        vwc: row.vwc,
        t_mean: row.t_mean,
        t_day: row.t_day,
        t_night: row.t_night,
        dli_daily: row.dli_daily,
        feed_ec: spec.feedEc,
        drain_ec: spec.drainEc,
        screen1_pct: spec.sc1,
        screen2_pct: spec.sc2,
      },
      DEFAULT_STEERING_CALIB
    );
    return {
      ...row,
      cum_pn_daily: cumPnDaily,
      n_supply_daily: nSupplyDaily,
      cn_ratio: sRes.cn_ratio,
      truss_dist_cm: spec.trussDist,
      leaf_posture_code: spec.posture,
      leaf_spad: spec.spad,
      transpiration_daily: spec.transp,
      night_dryback_pct: spec.dryback,
      feed_ec: spec.feedEc,
      drain_ec: spec.drainEc,
      screen1_pct: spec.sc1,
      screen2_pct: spec.sc2,
      gbi_stem_score: sRes.gbi_stem_score,
      gbi_truss_leaf_score: sRes.gbi_truss_leaf_score,
      gbi_spad_score: sRes.gbi_spad_score,
      gbi_transp_score: sRes.gbi_transp_score,
      gbi_dryback_score: sRes.gbi_dryback_score,
      gbi_score: sRes.gbi_score,
      steering_stage: sRes.steering_stage,
      steering_active: sRes.steering_active,
      steering_gain: sRes.steering_gain,
      steering_guardrail: sRes.steering_guardrail,
      steering_updated_at: spec.updatedAt,
    };
  });
}

export interface SteeringCalibConfig {
  schema_version: string;
  weights: {
    stem: number;
    transpiration: number;
    dryback: number;
    truss_leaf: number;
    spad: number;
  };
  references: {
    stem_diameter: number;
    truss_dist_cm: number;
    leaf_spad: number;
    transpiration_daily: number;
    night_dryback_pct: number;
  };
  cn_band: {
    target: number;
    min: number;
    max: number;
  };
  guardrails: {
    tr_index_min: number;
    cwsi_max: number;
    vwc_min: number;
  };
}

export const DEFAULT_STEERING_CALIB: SteeringCalibConfig = {
  schema_version: '4.8.1',
  weights: {
    stem: 0.3,
    transpiration: 0.25,
    dryback: 0.25,
    truss_leaf: 0.1,
    spad: 0.1,
  },
  references: {
    stem_diameter: 11.0,
    truss_dist_cm: 16.0,
    leaf_spad: 46.0,
    transpiration_daily: 3.2,
    night_dryback_pct: 11.5,
  },
  cn_band: {
    target: 1.0,
    min: 0.9,
    max: 1.1,
  },
  guardrails: {
    tr_index_min: 2.2,
    cwsi_max: 0.35,
    vwc_min: 50.0,
  },
};

export interface SteeringInput {
  stem_diameter: number;
  ref_stem_diameter?: number | null;
  truss_dist_cm: number;
  leaf_posture_code: number;
  leaf_spad: number;
  transpiration_daily: number;
  night_dryback_pct: number;
  cum_pn_daily: number;
  n_supply_daily: number;
  tr_index: number;
  cwsi: number;
  vwc: number;
  t_mean: number;
  t_day: number;
  t_night: number;
  dli_daily: number;
  feed_ec: number;
  drain_ec: number;
  screen1_pct: number;
  screen2_pct: number;
  current_stage?: SteeringStage;
}

export interface SteeringResult {
  gbi_stem_score: number;
  gbi_truss_leaf_score: number;
  gbi_spad_score: number;
  gbi_transp_score: number;
  gbi_dryback_score: number;
  gbi_score: number;
  tendency_label: string;
  current_stage: SteeringStage;
  raw_stage: SteeringStage;
  steering_stage: SteeringStage;
  steering_active: boolean;
  steering_gain: number;
  cn_ratio: number;
  cn_status: string;
  guardrail_triggered: boolean;
  steering_guardrail: string;
  target_dif_temp: number;
  target_t_day: number;
  target_t_night: number;
  target_vwc: number;
  target_night_dryback_pct: number;
  target_feed_ec: number;
  target_drain_ec: number;
  target_screen1_pct: number;
  target_screen2_pct: number;
  target_rtr: number;
}

export function computeCropSteering(
  params: SteeringInput,
  calib: SteeringCalibConfig = DEFAULT_STEERING_CALIB
): SteeringResult {
  const { weights: wCfg, references: refCfg, cn_band: cnCfg, guardrails: grCfg } = calib;

  const refStem = params.ref_stem_diameter ?? refCfg.stem_diameter;
  const dScore = clip((params.stem_diameter - refStem) / 2.5, -0.5, 0.5);
  const aScore = clip(
    ((params.truss_dist_cm - refCfg.truss_dist_cm) / 6.0) * 0.65 + params.leaf_posture_code * 0.25,
    -0.5,
    0.5
  );
  const cScore = clip((params.leaf_spad - refCfg.leaf_spad) / 12.0, -0.5, 0.5);
  const tScore = clip((params.transpiration_daily - refCfg.transpiration_daily) / 1.6, -0.5, 0.5);
  const wScore = clip((refCfg.night_dryback_pct - params.night_dryback_pct) / 8.0, -0.5, 0.5);

  const gbiScore =
    wCfg.stem * dScore +
    wCfg.transpiration * tScore +
    wCfg.dryback * wScore +
    wCfg.truss_leaf * aScore +
    wCfg.spad * cScore;

  let rawStage: SteeringStage;
  let tendencyLabel: string;
  if (gbiScore >= 0.22) {
    rawStage = 'GEN_2';
    tendencyLabel = '강한 영양생장 성향 (+) → 생식 조향 2단계 필요';
  } else if (gbiScore >= 0.08) {
    rawStage = 'GEN_1';
    tendencyLabel = '완만한 영양생장 성향 (+) → 생식 조향 1단계 필요';
  } else if (gbiScore <= -0.22) {
    rawStage = 'VEG_2';
    tendencyLabel = '강한 생식생장 성향 (-) → 영양 조향 2단계 필요';
  } else if (gbiScore <= -0.08) {
    rawStage = 'VEG_1';
    tendencyLabel = '완만한 생식생장 성향 (-) → 영양 조향 1단계 필요';
  } else {
    rawStage = 'STANDBY';
    tendencyLabel = '영양·생식 균형 유지 (±0.08 이내)';
  }

  const cnRatio = params.cum_pn_daily / Math.max(0.1, params.n_supply_daily);
  const cnMin = cnCfg.min;
  const cnMax = cnCfg.max;

  let finalStage: SteeringStage = rawStage;
  let gain = 0;
  let steeringActive = false;
  let cnStatus = '';

  if (rawStage === 'STANDBY') {
    gain = 0;
    steeringActive = false;
    cnStatus = '생육 밸런스(GBI)가 균형 구간 안에 있어 조향 개입 없이 대기(STANDBY) 유지';
  } else if (cnRatio >= cnMin && cnRatio <= cnMax && Math.abs(gbiScore) < 0.12) {
    finalStage = 'STANDBY';
    gain = 0;
    steeringActive = false;
    cnStatus = `광합성-질소 수지(${cnRatio.toFixed(2)})가 정상 범위(${cnMin.toFixed(2)}~${cnMax.toFixed(2)})로 복귀하고 생육 밸런스도 안정되어 표준 복귀(조향 종료)`;
  } else {
    steeringActive = true;
    gain = rawStage === 'GEN_2' || rawStage === 'VEG_2' ? 1.25 : 1.0;
    if (cnRatio < cnMin) {
      if (rawStage.startsWith('GEN')) {
        gain *= 1.2;
        cnStatus = `광합성-질소 수지(${cnRatio.toFixed(2)} < ${cnMin.toFixed(2)})가 질소 과다 쪽이므로 생식 조향 처방 세기 강화 (${gain.toFixed(2)}배)`;
      } else {
        gain *= 0.7;
        cnStatus = `광합성-질소 수지(${cnRatio.toFixed(2)} < ${cnMin.toFixed(2)})가 질소 여유 상태이므로 영양 조향 처방 세기 완화 (${gain.toFixed(2)}배)`;
      }
    } else if (cnRatio > cnMax) {
      if (rawStage.startsWith('GEN')) {
        gain *= 0.7;
        cnStatus = `광합성-질소 수지(${cnRatio.toFixed(2)} > ${cnMax.toFixed(2)})가 탄수화물 과다·질소 부족 쪽이므로 생식 조향 처방 세기 완화 (${gain.toFixed(2)}배)`;
      } else {
        gain *= 1.2;
        cnStatus = `광합성-질소 수지(${cnRatio.toFixed(2)} > ${cnMax.toFixed(2)})가 생식 과부하 우려 구간이므로 영양 조향 처방 세기 강화 (${gain.toFixed(2)}배)`;
      }
    } else {
      const gainTxt = Math.abs(gain - 1.0) < 1e-6 ? '1.0' : gain.toFixed(2);
      cnStatus = `광합성(탄소) 대비 질소 수지(${cnRatio.toFixed(2)})가 정상 범위(${cnMin.toFixed(2)}~${cnMax.toFixed(2)}) 안이므로 기본 세기(${gainTxt}배)로 처방 유지`;
    }
  }

  const guardrailMsgs: string[] = [];
  if (finalStage.startsWith('GEN') && params.tr_index < grCfg.tr_index_min) {
    if (finalStage === 'GEN_2') finalStage = 'GEN_1';
    gain = Math.min(gain, 0.6);
    guardrailMsgs.push('지상부 대비 뿌리 부담 증가 · 오후 관수 조기 차단 및 야간 드라이백 강화');
  }
  if (finalStage.startsWith('GEN') && (params.cwsi >= grCfg.cwsi_max || params.vwc <= grCfg.vwc_min)) {
    gain = Math.min(gain, 0.65);
    guardrailMsgs.push(
      `뿌리 수분 흡수 부담 감지(CWSI ${params.cwsi.toFixed(2)}, VWC ${params.vwc.toFixed(1)}%) · 과도한 건조 조향 제한`
    );
  }
  const guardrailText =
    guardrailMsgs.length > 0
      ? `보호 작동 (${guardrailMsgs.join(' / ')})`
      : '정상 (뿌리 흡수 여력 양호 · 관수 제한 미작동)';

  const intensityMap: Record<SteeringStage, number> = {
    GEN_2: 1.6,
    GEN_1: 1.0,
    STANDBY: 0.0,
    VEG_1: -1.0,
    VEG_2: -1.6,
  };
  const genIntensity = intensityMap[finalStage];
  const baseDif = params.t_day - params.t_night;

  const targetDif = clip(baseDif + 1.8 * genIntensity * gain, 2.5, 11.0);
  const targetTDay = Number((params.t_mean + targetDif / 2.0).toFixed(2));
  const targetTNight = Number((params.t_mean - targetDif / 2.0).toFixed(2));
  const targetVwc = clip(params.vwc - 2.5 * genIntensity * gain, 52.0, 68.0);
  const targetDryback = clip(params.night_dryback_pct + 2.2 * genIntensity * gain, 6.0, 17.5);
  const targetFeedEc = clip(params.feed_ec + 0.25 * genIntensity * gain, 2.0, 3.6);
  const targetDrainEc = clip(params.drain_ec + 0.35 * genIntensity * gain, 2.5, 4.8);
  const targetSc1 = clip(params.screen1_pct - 8.0 * genIntensity * gain, 0.0, 80.0);
  const targetSc2 = clip(params.screen2_pct - 5.0 * genIntensity * gain, 0.0, 80.0);
  const targetRtr = Number(
    ((params.dli_daily * 10.0) / Math.max(params.t_mean - 0.35 * genIntensity * gain, 12.0)).toFixed(2)
  );

  return {
    gbi_stem_score: Number(dScore.toFixed(3)),
    gbi_truss_leaf_score: Number(aScore.toFixed(3)),
    gbi_spad_score: Number(cScore.toFixed(3)),
    gbi_transp_score: Number(tScore.toFixed(3)),
    gbi_dryback_score: Number(wScore.toFixed(3)),
    gbi_score: Number(gbiScore.toFixed(4)),
    tendency_label: tendencyLabel,
    current_stage: normalizeSteeringStage(params.current_stage),
    raw_stage: rawStage,
    steering_stage: finalStage,
    steering_active: steeringActive,
    steering_gain: Number(gain.toFixed(2)),
    cn_ratio: Number(cnRatio.toFixed(3)),
    cn_status: cnStatus,
    guardrail_triggered: guardrailMsgs.length > 0,
    steering_guardrail: guardrailText,
    target_dif_temp: Number(targetDif.toFixed(2)),
    target_t_day: targetTDay,
    target_t_night: targetTNight,
    target_vwc: Number(targetVwc.toFixed(1)),
    target_night_dryback_pct: Number(targetDryback.toFixed(1)),
    target_feed_ec: Number(targetFeedEc.toFixed(2)),
    target_drain_ec: Number(targetDrainEc.toFixed(2)),
    target_screen1_pct: Number(targetSc1.toFixed(1)),
    target_screen2_pct: Number(targetSc2.toFixed(1)),
    target_rtr: targetRtr,
  };
}

export function applyBatchCropSteering(
  rows: SmartFarmRow[],
  calib: SteeringCalibConfig = DEFAULT_STEERING_CALIB,
  targetFilter?: { zone_id: string; week_no: number }
): SmartFarmRow[] {
  const nowIso = new Date().toISOString().slice(0, 19);
  return rows.map((row) => {
    if (targetFilter && (row.zone_id !== targetFilter.zone_id || row.week_no !== targetFilter.week_no)) {
      return row;
    }
    const refStem = getBenchmarkValue(row.zone_id, row.week_no, 'stem_diameter');
    const sRes = computeCropSteering(
      {
        stem_diameter: toFiniteNumber(row.stem_diameter, 11.0),
        ref_stem_diameter: toFiniteNumber(refStem, 11.0),
        truss_dist_cm: toFiniteNumber(row.truss_dist_cm, 18.0),
        leaf_posture_code: normalizeLeafPostureCode(row.leaf_posture_code),
        leaf_spad: toFiniteNumber(row.leaf_spad, 46.0),
        transpiration_daily: toFiniteNumber(row.transpiration_daily, 3.6),
        night_dryback_pct: toFiniteNumber(row.night_dryback_pct, 12.0),
        cum_pn_daily: toFiniteNumber(row.cum_pn_daily, Math.max(8.0, toFiniteNumber(row.cum_pn_8w, 1120) / 56.0)),
        n_supply_daily: toFiniteNumber(row.n_supply_daily, 20.0),
        tr_index: toFiniteNumber(row.tr_index, 1.0),
        cwsi: toFiniteNumber(row.cwsi, 0.2),
        vwc: toFiniteNumber(row.vwc, 60.0),
        t_mean: toFiniteNumber(row.t_mean, 20.0),
        t_day: toFiniteNumber(row.t_day, 23.0),
        t_night: toFiniteNumber(row.t_night, 17.0),
        dli_daily: toFiniteNumber(row.dli_daily, 25.0),
        feed_ec: toFiniteNumber(row.feed_ec, 2.6),
        drain_ec: toFiniteNumber(row.drain_ec, 3.4),
        screen1_pct: toFiniteNumber(row.screen1_pct, 15),
        screen2_pct: toFiniteNumber(row.screen2_pct, 10),
        current_stage: normalizeSteeringStage(row.current_stage),
      },
      calib
    );
    return {
      ...row,
      current_stage: normalizeSteeringStage(row.current_stage),
      cn_ratio: sRes.cn_ratio,
      gbi_stem_score: sRes.gbi_stem_score,
      gbi_truss_leaf_score: sRes.gbi_truss_leaf_score,
      gbi_spad_score: sRes.gbi_spad_score,
      gbi_transp_score: sRes.gbi_transp_score,
      gbi_dryback_score: sRes.gbi_dryback_score,
      gbi_score: sRes.gbi_score,
      steering_stage: sRes.steering_stage,
      steering_active: sRes.steering_active,
      steering_gain: sRes.steering_gain,
      steering_guardrail: sRes.steering_guardrail,
      steering_updated_at: nowIso,
    };
  });
}

export const TAB1_STEERING_8_KEYS = [
  'transpiration_daily',
  'night_dryback_pct',
  'truss_dist_cm',
  'leaf_spad',
  'cum_pn_daily',
  'n_supply_daily',
  'leaf_posture_code',
  'current_stage',
] as const;

export type Tab1Steering8Key = (typeof TAB1_STEERING_8_KEYS)[number];

export interface Tab1Steering8Preview {
  transpiration_daily: number;
  night_dryback_pct: number;
  truss_dist_cm: number;
  leaf_spad: number;
  cum_pn_daily: number;
  n_supply_daily: number;
  leaf_posture_code: number;
  current_stage: SteeringStage;
}

export function deriveTab1SteeringPreview(params: {
  dli_daily: number;
  t_mean: number;
  t_day: number;
  t_night: number;
  vpd_mean: number;
  vwc: number;
  drainage_rate: number;
  fruit_load: number;
  stem_diameter: number;
  cwsi: number;
  prev_stage?: SteeringStage | string | null;
}): Tab1Steering8Preview {
  const dli = toFiniteNumber(params.dli_daily, 25.0);
  const tMean = toFiniteNumber(params.t_mean, 20.0);
  const tDay = toFiniteNumber(params.t_day, tMean + 3.0);
  const tNight = toFiniteNumber(params.t_night, tMean - 3.0);
  const vpd = toFiniteNumber(params.vpd_mean, 1.3);
  const vwc = toFiniteNumber(params.vwc, 60.0);
  const drain = toFiniteNumber(params.drainage_rate, 30.0);
  const fruit = toFiniteNumber(params.fruit_load, 70.0);
  const stem = toFiniteNumber(params.stem_diameter, 11.0);
  const cwsi = toFiniteNumber(params.cwsi, 0.2);
  const dif = tDay - tNight;

  const stressFactor = Math.max(0.45, 1.0 - Math.max(0.0, cwsi - 0.2) * 0.45);
  const transpiration_daily = Number(
    clip((dli * 0.11 + vpd * 0.45 + Math.max(0.0, tDay - 18.0) * 0.05) * stressFactor, 0.5, 10.0).toFixed(2)
  );

  const night_dryback_pct = Number(
    clip(
      14.0 - (vwc - 55.0) * 0.4 + (drain - 30.0) * 0.08 + (tNight - 17.0) * 0.15 + (fruit - 70.0) * 0.02,
      2.0,
      30.0
    ).toFixed(1)
  );

  const tempFactor = Math.max(0.65, 1.0 - Math.abs(tMean - 21.0) * 0.015);
  const pnStress = Math.max(0.5, 1.0 - Math.max(0.0, cwsi - 0.2) * 0.5);
  const cum_pn_daily = Number(
    clip((dli * 0.85 - vpd * 1.2) * tempFactor * pnStress + dif * 0.08, 2.0, 50.0).toFixed(1)
  );

  const nDemandFactor =
    1.01 - (stem - 11.0) * 0.025 + (fruit - 70.0) * 0.0015 + (drain - 30.0) * 0.001;
  const n_supply_daily = Number(
    clip(cum_pn_daily * Math.max(0.7, nDemandFactor), 2.0, 50.0).toFixed(1)
  );

  const truss_dist_cm = Number(
    clip(18.0 + (tMean - 20.0) * 0.25 + (dif - 6.0) * 0.15 - (dli - 25.0) * 0.06, 8.0, 32.0).toFixed(1)
  );

  const leaf_spad = Number(
    clip(46.0 + (dli - 25.0) * 0.12 - Math.max(0.0, cwsi - 0.25) * 8.0 + (stem - 11.0) * 0.6, 25.0, 65.0).toFixed(1)
  );

  let leaf_posture_code = 0;
  if (cwsi >= 0.45 || vpd >= 2.2) {
    leaf_posture_code = 1;
  } else if (stem <= 9.2 && dli >= 28.0) {
    leaf_posture_code = -1;
  }

  return {
    transpiration_daily,
    night_dryback_pct,
    truss_dist_cm,
    leaf_spad,
    cum_pn_daily,
    n_supply_daily,
    leaf_posture_code,
    current_stage: normalizeSteeringStage(params.prev_stage),
  };
}

function logGamma(z: number): number {
  const c = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) {
    y += 1;
    ser += c[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betaCf(a: number, b: number, x: number): number {
  const MAXIT = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < EPS) break;
  }
  return h;
}

function betaInc(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaCf(a, b, x)) / a;
  }
  return 1 - (bt * betaCf(b, a, 1 - x)) / b;
}

/**
 * 피어슨 상관계수(Pearson r) 및 양측 검정 p-value 계산
 */
export function pearsonCorrelationWithPValue(
  xs: Array<number | null | undefined>,
  ys: Array<number | null | undefined>
): { r: number; pValue: number; n: number } {
  const pairs: [number, number][] = [];
  const len = Math.min(xs.length, ys.length);
  for (let i = 0; i < len; i++) {
    const x = xs[i];
    const y = ys[i];
    if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) {
      pairs.push([x, y]);
    }
  }
  const n = pairs.length;
  if (n < 3) return { r: 0, pValue: 1, n };

  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of pairs) {
    sumX += x;
    sumY += y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (const [x, y] of pairs) {
    const dx = x - meanX;
    const dy = y - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return { r: 0, pValue: 1, n };
  const r = Math.max(-1, Math.min(1, num / denom));
  if (Math.abs(r) >= 1 - 1e-15) return { r, pValue: 0, n };

  const df = n - 2;
  const tSq = (r * r * df) / (1 - r * r);
  const pValue = betaInc(df / 2, 0.5, df / (df + tSq));
  return { r, pValue, n };
}

/**
 * 피어슨 상관계수(Pearson r) 계산
 */
export function pearsonCorrelation(xs: number[], ys: number[]): number {
  return pearsonCorrelationWithPValue(xs, ys).r;
}

/**
 * CSV 텍스트 파서 (UTF-8 BOM 제거 포함)
 */
const CSV_COL_ALIASES: Record<string, string> = {
  cum_p_n_8w: 'cum_pn_8w',
  st_cum_p_n_8w: 'st_cum_pn_8w',
  cum_p_n_daily: 'cum_pn_daily',
  st_cum_p_n_daily: 'st_cum_pn_daily',
  tr_ratio: 'tr_index',
  st_tr_ratio: 'st_tr_index',
  t_avg: 't_mean',
  temp_mean: 't_mean',
  st_t_avg: 'st_t_mean',
  st_temp_mean: 'st_t_mean',
  fruit_weight_avg: 'w_avg',
  avg_fruit_weight: 'w_avg',
  st_fruit_weight_avg: 'st_w_avg',
  st_avg_fruit_weight: 'st_w_avg',
};

const STRING_CSV_COLS = new Set([
  'zone_id',
  'current_stage',
  'steering_stage',
  'steering_guardrail',
  'steering_updated_at',
  'steering_active',
  'leaf_posture_code',
]);

/**
 * CSV 바이트 배열을 utf-8-sig -> utf-8 -> cp949 -> euc-kr 순서로 안전 디코딩
 */
export function decodeCsvBytesWithFallback(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const hasUtf8Bom =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  if (hasUtf8Bom) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(3));
    } catch {
      // Fall through to encoding fallback chain
    }
  }
  for (const enc of ['utf-8', 'cp949', 'euc-kr']) {
    try {
      const decoded = new TextDecoder(enc, { fatal: true }).decode(bytes);
      return decoded.replace(/^\uFEFF/, '');
    } catch {
      continue;
    }
  }
  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
}

function splitCsvRecords(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (csvText[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

export function parseCsvText(csvText: string): Record<string, string | number>[] {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const parsedLines = splitCsvRecords(cleaned);
  if (parsedLines.length < 2) return [];

  const headers = parsedLines[0].map((h) => {
    const rawH = h.trim().replace(/^"|"$/g, '');
    return CSV_COL_ALIASES[rawH] ?? rawH;
  });
  const rows: Record<string, string | number>[] = [];

  for (let i = 1; i < parsedLines.length; i++) {
    const cols = parsedLines[i];
    if (cols.length < 2) continue;
    const obj: Record<string, string | number> = {};
    headers.forEach((h, idx) => {
      const raw = cols[idx] ?? '';
      if (STRING_CSV_COLS.has(h) || raw === '') {
        obj[h] = raw;
        return;
      }
      const num = Number(raw);
      obj[h] = Number.isFinite(num) ? num : raw;
    });
    rows.push(obj);
  }
  return rows;
}

export type MlModelName =
  | 'RandomForestRegressor'
  | 'HistGradientBoostingRegressor'
  | 'ExtraTreesRegressor';

export interface MlForecastPoint {
  weekNo: number;
  ma3WeekRef: number;
  yPred: number;
  swingIndexPred: number;
  swingLevel: '안정' | '주의' | '위험';
  isAlert: boolean;
}

export interface MlFeatureImportance {
  key: string;
  label: string;
  importance: number;
}

export interface SingleModelForecast {
  modelName: MlModelName;
  mae: number;
  rmse: number;
  valMae: number | null;
  valRmse: number | null;
  futurePoints: MlForecastPoint[];
  shortTermPoints: MlForecastPoint[];
  seasonFuturePoints: MlForecastPoint[];
  cumFuture: number;
  totalSeasonPred: number;
  achievementRate: number;
  shortAvgSwing: number;
  featureImportances: MlFeatureImportance[];
}

export interface MlEnvObs {
  t_mean: number;
  vpd_mean: number;
  dli_daily: number;
  fruit_load: number;
  lagged_dli_7w: number;
  lagged_temp_7w: number;
}

export interface MlEnvRef {
  t_mean: number;
  vpd_mean: number;
  dli_daily: number;
  fruit_load: number;
}

export interface MlForecastResult {
  insufficientData: boolean;
  canHoldoutVal: boolean;
  valWeeksLabel: string;
  trainRows: SmartFarmRow[];
  cumActual: number;
  seasonTargetSum: number;
  remainingWeeksCount: number;
  modelResults: Partial<Record<MlModelName, SingleModelForecast>>;
  lastObs: MlEnvObs;
  refBaseline: MlEnvRef;
}

interface TreeNode {
  leafValue?: number;
  featureIdx?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function meanArr(vals: number[]): number {
  if (vals.length === 0) return 0;
  let s = 0;
  for (const v of vals) s += v;
  return s / vals.length;
}

function sseArr(vals: number[]): number {
  if (vals.length === 0) return 0;
  const m = meanArr(vals);
  let sse = 0;
  for (const v of vals) {
    const d = v - m;
    sse += d * d;
  }
  return sse;
}

function buildCartTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  maxFeatures: number,
  nFeatures: number,
  rng: () => number,
  importances: number[],
  extraRandomSplits: boolean = false
): TreeNode {
  const leafVals = indices.map((i) => y[i]);
  const nodeMean = meanArr(leafVals);
  if (depth >= maxDepth || indices.length < minSamplesLeaf * 2) {
    return { leafValue: nodeMean };
  }

  const parentSse = sseArr(leafVals);
  if (parentSse <= 1e-12) {
    return { leafValue: nodeMean };
  }

  const featPool = Array.from({ length: nFeatures }, (_, idx) => idx);
  for (let i = featPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = featPool[i];
    featPool[i] = featPool[j];
    featPool[j] = tmp;
  }
  const chosenFeatures = featPool.slice(0, maxFeatures);

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const fIdx of chosenFeatures) {
    const uniqueVals = Array.from(new Set(indices.map((i) => X[i][fIdx]))).sort((a, b) => a - b);
    if (uniqueVals.length < 2) continue;

    if (extraRandomSplits) {
      const minV = uniqueVals[0];
      const maxV = uniqueVals[uniqueVals.length - 1];
      for (let t = 0; t < 3; t++) {
        const thresh = minV + rng() * (maxV - minV);
        const leftIdx: number[] = [];
        const rightIdx: number[] = [];
        for (const i of indices) {
          if (X[i][fIdx] <= thresh) leftIdx.push(i);
          else rightIdx.push(i);
        }
        if (leftIdx.length < minSamplesLeaf || rightIdx.length < minSamplesLeaf) continue;

        const leftSse = sseArr(leftIdx.map((i) => y[i]));
        const rightSse = sseArr(rightIdx.map((i) => y[i]));
        const gain = parentSse - (leftSse + rightSse);
        if (gain > bestGain) {
          bestGain = gain;
          bestFeature = fIdx;
          bestThreshold = thresh;
          bestLeft = leftIdx;
          bestRight = rightIdx;
        }
      }
    } else {
      for (let k = 0; k < uniqueVals.length - 1; k++) {
        const thresh = (uniqueVals[k] + uniqueVals[k + 1]) / 2;
        const leftIdx: number[] = [];
        const rightIdx: number[] = [];
        for (const i of indices) {
          if (X[i][fIdx] <= thresh) leftIdx.push(i);
          else rightIdx.push(i);
        }
        if (leftIdx.length < minSamplesLeaf || rightIdx.length < minSamplesLeaf) continue;

        const leftSse = sseArr(leftIdx.map((i) => y[i]));
        const rightSse = sseArr(rightIdx.map((i) => y[i]));
        const gain = parentSse - (leftSse + rightSse);
        if (gain > bestGain) {
          bestGain = gain;
          bestFeature = fIdx;
          bestThreshold = thresh;
          bestLeft = leftIdx;
          bestRight = rightIdx;
        }
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-12) {
    return { leafValue: nodeMean };
  }

  importances[bestFeature] += bestGain;

  return {
    featureIdx: bestFeature,
    threshold: bestThreshold,
    left: buildCartTree(
      X,
      y,
      bestLeft,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      maxFeatures,
      nFeatures,
      rng,
      importances,
      extraRandomSplits
    ),
    right: buildCartTree(
      X,
      y,
      bestRight,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      maxFeatures,
      nFeatures,
      rng,
      importances,
      extraRandomSplits
    ),
  };
}

function predictTree(node: TreeNode, x: number[]): number {
  if (node.leafValue !== undefined) return node.leafValue;
  const fIdx = node.featureIdx ?? 0;
  const thresh = node.threshold ?? 0;
  if (x[fIdx] <= thresh && node.left) return predictTree(node.left, x);
  if (node.right) return predictTree(node.right, x);
  return 0;
}

function fitPredictRegressor(
  modelName: MlModelName,
  X: number[][],
  y: number[],
  featureKeys: readonly string[]
): {
  predict: (vec: number[]) => number;
  featureImportances: MlFeatureImportance[];
} {
  const nSamples = X.length;
  const nFeatures = featureKeys.length;
  const importances = new Array<number>(nFeatures).fill(0);

  if (modelName === 'RandomForestRegressor') {
    const nTrees = 60;
    const rng = mulberry32(42);
    const trees: TreeNode[] = [];
    for (let t = 0; t < nTrees; t++) {
      const bootIdx: number[] = [];
      for (let i = 0; i < nSamples; i++) {
        bootIdx.push(Math.floor(rng() * nSamples));
      }
      trees.push(buildCartTree(X, y, bootIdx, 0, 6, 2, 5, nFeatures, rng, importances, false));
    }
    const impSum = importances.reduce((a, b) => a + b, 0);
    return {
      predict: (vec: number[]) => {
        let s = 0;
        for (const tr of trees) s += predictTree(tr, vec);
        return Math.max(0.05, s / trees.length);
      },
      featureImportances: featureKeys
        .map((k, idx) => ({
          key: k,
          label: FACTOR_LABELS[k] ?? k,
          importance: impSum > 0 ? importances[idx] / impSum : 1 / nFeatures,
        }))
        .sort((a, b) => b.importance - a.importance),
    };
  }

  if (modelName === 'ExtraTreesRegressor') {
    const nTrees = 60;
    const rng = mulberry32(137);
    const allIdx = Array.from({ length: nSamples }, (_, i) => i);
    const trees: TreeNode[] = [];
    for (let t = 0; t < nTrees; t++) {
      trees.push(buildCartTree(X, y, allIdx, 0, 6, 2, 5, nFeatures, rng, importances, true));
    }
    const impSum = importances.reduce((a, b) => a + b, 0);
    return {
      predict: (vec: number[]) => {
        let s = 0;
        for (const tr of trees) s += predictTree(tr, vec);
        return Math.max(0.05, s / trees.length);
      },
      featureImportances: featureKeys
        .map((k, idx) => ({
          key: k,
          label: FACTOR_LABELS[k] ?? k,
          importance: impSum > 0 ? importances[idx] / impSum : 1 / nFeatures,
        }))
        .sort((a, b) => b.importance - a.importance),
    };
  }

  // HistGradientBoostingRegressor (gradient boosted residual trees with minSamplesLeaf=3)
  const rng = mulberry32(77);
  const baseMean = meanArr(y);
  const learningRate = 0.08;
  const nIter = 60;
  const allIdx = Array.from({ length: nSamples }, (_, i) => i);
  const preds = new Array<number>(nSamples).fill(baseMean);
  const trees: TreeNode[] = [];

  for (let m = 0; m < nIter; m++) {
    const residuals = y.map((yi, i) => yi - preds[i]);
    const tr = buildCartTree(X, residuals, allIdx, 0, 4, 3, nFeatures, nFeatures, rng, importances, false);
    trees.push(tr);
    for (let i = 0; i < nSamples; i++) {
      preds[i] += learningRate * predictTree(tr, X[i]);
    }
  }

  const predictHgb = (vec: number[]) => {
    let s = baseMean;
    for (const tr of trees) s += learningRate * predictTree(tr, vec);
    return Math.max(0.05, s);
  };

  // Permutation-style importance check blended with split gain for HistGB stability
  const baseMse = meanArr(y.map((yi, i) => (yi - predictHgb(X[i])) ** 2));
  const permImp = new Array<number>(nFeatures).fill(0);
  for (let f = 0; f < nFeatures; f++) {
    const colVals = X.map((row) => row[f]);
    const permOrder = [...colVals];
    for (let i = permOrder.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = permOrder[i];
      permOrder[i] = permOrder[j];
      permOrder[j] = tmp;
    }
    let msePerm = 0;
    for (let i = 0; i < nSamples; i++) {
      const vec = [...X[i]];
      vec[f] = permOrder[i];
      const d = y[i] - predictHgb(vec);
      msePerm += d * d;
    }
    msePerm /= nSamples;
    permImp[f] = Math.max(0, msePerm - baseMse);
  }
  const permSum = permImp.reduce((a, b) => a + b, 0);
  const gainSum = importances.reduce((a, b) => a + b, 0);
  const finalImp =
    permSum > 1e-12
      ? permImp.map((v) => v / permSum)
      : gainSum > 0
      ? importances.map((v) => v / gainSum)
      : new Array<number>(nFeatures).fill(1 / nFeatures);

  return {
    predict: predictHgb,
    featureImportances: featureKeys
      .map((k, idx) => ({
        key: k,
        label: FACTOR_LABELS[k] ?? k,
        importance: finalImp[idx],
      }))
      .sort((a, b) => b.importance - a.importance),
  };
}

export function runMultiModelForecast(
  allRows: SmartFarmRow[],
  zoneId: string,
  baseWeek: number,
  selectedModels: MlModelName[],
  biasFactor: number = 1.0
): MlForecastResult {
  const zoneFull = allRows
    .filter((r) => r.zone_id === zoneId)
    .sort((a, b) => a.week_no - b.week_no);

  const trainRows = zoneFull.filter((r) => r.week_no <= baseWeek);

  const fallbackObs: MlEnvObs = {
    t_mean: 20,
    vpd_mean: 1.2,
    dli_daily: 22,
    fruit_load: 70,
    lagged_dli_7w: 22,
    lagged_temp_7w: 20,
  };
  const fallbackRef: MlEnvRef = {
    t_mean: 20,
    vpd_mean: 1.2,
    dli_daily: 22,
    fruit_load: 70,
  };

  if (trainRows.length < 8 || selectedModels.length === 0) {
    return {
      insufficientData: trainRows.length < 8,
      canHoldoutVal: false,
      valWeeksLabel: 'N/A',
      trainRows,
      cumActual: 0,
      seasonTargetSum: 0,
      remainingWeeksCount: Math.max(0, 52 - baseWeek),
      modelResults: {},
      lastObs: fallbackObs,
      refBaseline: fallbackRef,
    };
  }

  const featureKeys = [
    'ma_3week',
    'dli_daily',
    't_mean',
    'vpd_mean',
    'fruit_load',
    'cum_pn_8w',
    'tr_index',
    'lagged_dli_7w',
    'lagged_temp_7w',
  ] as const;

  const X: number[][] = trainRows.map((r) => [
    r.ma_3week ?? r.y_actual,
    r.dli_daily,
    r.t_mean,
    r.vpd_mean,
    r.fruit_load,
    r.cum_pn_8w,
    r.tr_index,
    r.lagged_dli_7w,
    r.lagged_temp_7w,
  ]);
  const y: number[] = trainRows.map((r) => r.y_actual);

  const lastRow = trainRows[trainRows.length - 1];
  const refBaseline: MlEnvRef = {
    t_mean: getBenchmarkValue(zoneId, baseWeek, 't_mean') ?? meanArr(trainRows.map((r) => r.t_mean)),
    vpd_mean: getBenchmarkValue(zoneId, baseWeek, 'vpd_mean') ?? meanArr(trainRows.map((r) => r.vpd_mean)),
    dli_daily: getBenchmarkValue(zoneId, baseWeek, 'dli_daily') ?? meanArr(trainRows.map((r) => r.dli_daily)),
    fruit_load: getBenchmarkValue(zoneId, baseWeek, 'fruit_load') ?? meanArr(trainRows.map((r) => r.fruit_load)),
  };

  const baseOffsets = {
    dli_daily: lastRow.dli_daily - refBaseline.dli_daily,
    t_mean: lastRow.t_mean - refBaseline.t_mean,
    vpd_mean: lastRow.vpd_mean - refBaseline.vpd_mean,
    fruit_load: lastRow.fruit_load - refBaseline.fruit_load,
  };

  const baseEnvByWeek = new Map<number, { dli_daily: number; t_mean: number; vpd_mean: number; fruit_load: number }>();
  for (const r of trainRows) {
    baseEnvByWeek.set(r.week_no, {
      dli_daily: r.dli_daily,
      t_mean: r.t_mean,
      vpd_mean: r.vpd_mean,
      fruit_load: r.fruit_load,
    });
  }

  const firstDli = trainRows[0].dli_daily;
  const firstTemp = trainRows[0].t_mean;

  const envHistory = trainRows.map((r) => ({
    dli_daily: r.dli_daily,
    vpd_mean: r.vpd_mean,
    fruit_load: r.fruit_load,
  }));

  const maxHorizon = Math.max(52, baseWeek + 3);
  interface FutureEnvStep {
    weekNo: number;
    dli_daily: number;
    t_mean: number;
    vpd_mean: number;
    fruit_load: number;
    cum_pn_8w: number;
    tr_index: number;
    lagged_dli_7w: number;
    lagged_temp_7w: number;
  }
  const futureEnvSteps: FutureEnvStep[] = [];

  for (let w = baseWeek + 1; w <= maxHorizon; w++) {
    const stepsAhead = w - baseWeek;
    const decay = Math.exp(-0.3 * stepsAhead);
    const cycleW = ((w - 1) % 52) + 1;

    const dliW = (getBenchmarkValue(zoneId, cycleW, 'dli_daily') ?? lastRow.dli_daily) + baseOffsets.dli_daily * decay;
    const tMeanW = (getBenchmarkValue(zoneId, cycleW, 't_mean') ?? lastRow.t_mean) + baseOffsets.t_mean * decay;
    const vpdW = (getBenchmarkValue(zoneId, cycleW, 'vpd_mean') ?? lastRow.vpd_mean) + baseOffsets.vpd_mean * decay;
    const fruitW = (getBenchmarkValue(zoneId, cycleW, 'fruit_load') ?? lastRow.fruit_load) + baseOffsets.fruit_load * decay;

    baseEnvByWeek.set(w, { dli_daily: dliW, t_mean: tMeanW, vpd_mean: vpdW, fruit_load: fruitW });
    envHistory.push({ dli_daily: dliW, vpd_mean: vpdW, fruit_load: fruitW });

    const recent8 = envHistory.slice(-8);
    const tempPnSum = recent8.reduce((acc, item) => acc + (item.dli_daily * 0.85 - item.vpd_mean * 1.2), 0);
    const cumPnW = clip(tempPnSum * 10 + 500, 300, 1200);
    const trW = 3.5 - 0.02 * fruitW + 0.001 * cumPnW;

    const lagEnv = baseEnvByWeek.get(w - 7);
    const lagDliW = lagEnv ? lagEnv.dli_daily : firstDli;
    const lagTempW = lagEnv ? lagEnv.t_mean : firstTemp;

    futureEnvSteps.push({
      weekNo: w,
      dli_daily: dliW,
      t_mean: tMeanW,
      vpd_mean: vpdW,
      fruit_load: fruitW,
      cum_pn_8w: cumPnW,
      tr_index: trW,
      lagged_dli_7w: lagDliW,
      lagged_temp_7w: lagTempW,
    });
  }

  const targetMap = new Map<number, number>();
  for (const r of zoneFull) targetMap.set(r.week_no, r.y_target);
  const avgTrainTarget = meanArr(trainRows.map((r) => r.y_target));

  let seasonTargetSum = 0;
  for (let w = 1; w <= 52; w++) {
    const benchTarget = getBenchmarkValue(zoneId, w, 'y_target');
    seasonTargetSum +=
      targetMap.get(w) ??
      benchTarget ??
      avgTrainTarget;
  }

  const cumActual = trainRows.reduce((acc, r) => acc + r.y_actual, 0);
  const remainingWeeksCount = Math.max(0, 52 - baseWeek);

  const canHoldoutVal = baseWeek >= 12 && trainRows.length >= 12;
  const valFitRows = canHoldoutVal ? trainRows.slice(0, -3) : [];
  const valEvalRows = canHoldoutVal ? trainRows.slice(-3) : [];
  const valWeeksLabel = canHoldoutVal
    ? `${valEvalRows[0].week_no}~${valEvalRows[valEvalRows.length - 1].week_no}주차`
    : 'N/A';

  const modelResults: Partial<Record<MlModelName, SingleModelForecast>> = {};

  for (const mName of selectedModels) {
    const fitted = fitPredictRegressor(mName, X, y, featureKeys);
    let absErrSum = 0;
    let sqErrSum = 0;
    for (let i = 0; i < X.length; i++) {
      const pIn = fitted.predict(X[i]);
      const err = y[i] - pIn;
      absErrSum += Math.abs(err);
      sqErrSum += err * err;
    }
    const mae = absErrSum / X.length;
    const rmse = Math.sqrt(sqErrSum / X.length);

    let valMae: number | null = null;
    let valRmse: number | null = null;
    if (canHoldoutVal) {
      const XValFit = X.slice(0, -3);
      const yValFit = y.slice(0, -3);
      const valFitted = fitPredictRegressor(mName, XValFit, yValFit, featureKeys);
      const valYieldHist = valFitRows.map((r) => r.y_actual);
      let valAbsErr = 0;
      let valSqErr = 0;
      for (const vRow of valEvalRows) {
        const vMa3 = meanArr(valYieldHist.slice(-3));
        const vPred = valFitted.predict([
          vMa3,
          vRow.dli_daily,
          vRow.t_mean,
          vRow.vpd_mean,
          vRow.fruit_load,
          vRow.cum_pn_8w,
          vRow.tr_index,
          vRow.lagged_dli_7w,
          vRow.lagged_temp_7w,
        ]);
        const vErr = vRow.y_actual - vPred;
        valAbsErr += Math.abs(vErr);
        valSqErr += vErr * vErr;
        valYieldHist.push(vPred);
      }
      valMae = valAbsErr / valEvalRows.length;
      valRmse = Math.sqrt(valSqErr / valEvalRows.length);
    }

    const yieldHistory = trainRows.map((r) => r.y_actual);
    const futurePoints: MlForecastPoint[] = [];

    for (const fStep of futureEnvSteps) {
      const currMa3 = meanArr(yieldHistory.slice(-3));
      const yPredRaw = fitted.predict([
        currMa3,
        fStep.dli_daily,
        fStep.t_mean,
        fStep.vpd_mean,
        fStep.fruit_load,
        fStep.cum_pn_8w,
        fStep.tr_index,
        fStep.lagged_dli_7w,
        fStep.lagged_temp_7w,
      ]);
      const yPred = Math.max(0.05, yPredRaw * biasFactor);
      const denom = currMa3 === 0 ? 1 : currMa3;
      const swingPred = ((yPred - currMa3) / denom) * 100;
      const absSw = Math.abs(swingPred);
      const swingLevel: '안정' | '주의' | '위험' =
        absSw >= 20 ? '위험' : absSw >= 10 ? '주의' : '안정';

      futurePoints.push({
        weekNo: fStep.weekNo,
        ma3WeekRef: currMa3,
        yPred,
        swingIndexPred: swingPred,
        swingLevel,
        isAlert: absSw >= 10.0,
      });
      yieldHistory.push(yPred);
    }

    const shortTermPoints = futurePoints.slice(0, 3);
    const seasonFuturePoints = futurePoints.filter((p) => p.weekNo <= 52);
    const cumFuture = seasonFuturePoints.reduce((acc, p) => acc + p.yPred, 0);
    const totalSeasonPred = cumActual + cumFuture;
    const achievementRate = seasonTargetSum > 0 ? (totalSeasonPred / seasonTargetSum) * 100 : 0;
    const shortAvgSwing = shortTermPoints.length
      ? meanArr(shortTermPoints.map((p) => p.swingIndexPred))
      : 0;

    modelResults[mName] = {
      modelName: mName,
      mae,
      rmse,
      valMae,
      valRmse,
      futurePoints,
      shortTermPoints,
      seasonFuturePoints,
      cumFuture,
      totalSeasonPred,
      achievementRate,
      shortAvgSwing,
      featureImportances: fitted.featureImportances,
    };
  }

  return {
    insufficientData: false,
    canHoldoutVal,
    valWeeksLabel,
    trainRows,
    cumActual,
    seasonTargetSum,
    remainingWeeksCount,
    modelResults,
    lastObs: {
      t_mean: lastRow.t_mean,
      vpd_mean: lastRow.vpd_mean,
      dli_daily: lastRow.dli_daily,
      fruit_load: lastRow.fruit_load,
      lagged_dli_7w: lastRow.lagged_dli_7w,
      lagged_temp_7w: lastRow.lagged_temp_7w,
    },
    refBaseline,
  };
}


