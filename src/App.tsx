import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Database,
  Download,
  FileSpreadsheet,
  FolderUp,
  Leaf,
  Menu,
  PenLine,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  applyBatchCropSteering,
  buildInitialSeedData,
  calculateDerivedVariables,
  computeCropSteering,
  decodeCsvBytesWithFallback,
  DEFAULT_STEERING_CALIB,
  FACTOR_LABELS,
  getBenchmarkValue,
  MlModelName,
  normalizeLeafPostureCode,
  normalizeSteeringStage,
  NUMERIC_CHART_KEYS,
  parseCsvText,
  pearsonCorrelationWithPValue,
  runMultiModelForecast,
  SmartFarmRow,
  SteeringCalibConfig,
  SteeringStage,
  TAB1_STEERING_8_KEYS,
  Tab1Steering8Key,
  deriveTab1SteeringPreview,
} from './smartfarmEngine';

type TabKey = 'tab1' | 'tab2' | 'tab3' | 'tab4' | 'tab5' | 'tab6' | 'tab7';

function buildSteeringInputsFromRow(row?: SmartFarmRow | null) {
  if (!row) {
    return {
      stem_diameter: 11.0,
      truss_dist_cm: 18.0,
      leaf_posture_code: 0,
      leaf_spad: 46.0,
      transpiration_daily: 3.6,
      night_dryback_pct: 12.0,
      vwc: 60.0,
      tr_index: 2.7,
      cwsi: 0.2,
      cum_pn_daily: 20.0,
      n_supply_daily: 20.0,
      current_stage: 'STANDBY' as SteeringStage,
      feed_ec: 2.6,
      drain_ec: 3.4,
      screen1_pct: 15,
      screen2_pct: 10,
    };
  }
  const defaultTransp = Number(
    Math.max(1.2, Math.min(5.5, row.dli_daily * 0.11 + row.vpd_mean * 0.45)).toFixed(2)
  );
  const defaultDryback = Number(
    Math.max(5.0, Math.min(18.0, 18.0 - (row.vwc - 55.0) * 0.45)).toFixed(1)
  );
  const defaultCumPnD = Number(Math.max(8.0, row.cum_pn_8w / 56.0).toFixed(2));
  const defaultNSup = Number(
    Math.max(8.0, defaultCumPnD * (row.stem_diameter > 11.4 ? 0.96 : 1.02)).toFixed(2)
  );
  return {
    stem_diameter: row.stem_diameter,
    truss_dist_cm: row.truss_dist_cm ?? 18.0,
    leaf_posture_code: normalizeLeafPostureCode(row.leaf_posture_code),
    leaf_spad: row.leaf_spad ?? 46.0,
    transpiration_daily: row.transpiration_daily ?? defaultTransp,
    night_dryback_pct: row.night_dryback_pct ?? defaultDryback,
    vwc: row.vwc,
    tr_index: row.tr_index,
    cwsi: row.cwsi ?? 0.2,
    cum_pn_daily: row.cum_pn_daily ?? defaultCumPnD,
    n_supply_daily: row.n_supply_daily ?? defaultNSup,
    current_stage: normalizeSteeringStage(row.current_stage),
    feed_ec: row.feed_ec ?? 2.6,
    drain_ec: row.drain_ec ?? 3.4,
    screen1_pct: row.screen1_pct ?? 15,
    screen2_pct: row.screen2_pct ?? 10,
  };
}

function SyncedRangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
}) {
  const decimals = useMemo(() => {
    const s = String(step);
    const idx = s.indexOf('.');
    return idx >= 0 ? s.length - idx - 1 : 0;
  }, [step]);

  const clampAndRound = (v: number) => {
    const clamped = Math.min(max, Math.max(min, v));
    return Number(clamped.toFixed(decimals));
  };

  const [draft, setDraft] = useState<string>(() =>
    Number.isFinite(value) ? String(value) : String(min)
  );

  useEffect(() => {
    if (Number.isFinite(value)) {
      const parsed = Number(draft);
      if (draft === '' || !Number.isFinite(parsed) || parsed !== value) {
        setDraft(String(value));
      }
    }
  }, [value]);

  const commitDraft = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clampAndRound(parsed);
    setDraft(String(next));
    onChange(next);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#475569] leading-tight">{label}</span>
        <div className="inline-flex items-center rounded-lg border border-[#cbd5e1] bg-[#f8fafc] overflow-hidden shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = clampAndRound((Number.isFinite(value) ? value : min) - step);
              setDraft(String(next));
              onChange(next);
            }}
            aria-label={`${label} 감소`}
            className="px-2 py-1 text-xs font-bold text-[#475569] hover:bg-[#eff6ff] hover:text-[#1d4ed8] border-r border-[#cbd5e1] transition-colors cursor-pointer"
          >
            −
          </button>
          <input
            type="number"
            min={min}
            max={max}
            step="any"
            value={draft}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              if (raw === '' || raw === '-' || raw.endsWith('.')) return;
              const num = Number(raw);
              if (Number.isFinite(num) && num >= min && num <= max) {
                onChange(num);
              }
            }}
            onBlur={commitDraft}
            className="w-16 px-1.5 py-1 bg-transparent text-right text-xs font-mono-num font-bold text-[#1d4ed8] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const next = clampAndRound((Number.isFinite(value) ? value : min) + step);
              setDraft(String(next));
              onChange(next);
            }}
            aria-label={`${label} 증가`}
            className="px-2 py-1 text-xs font-bold text-[#475569] hover:bg-[#eff6ff] hover:text-[#1d4ed8] border-l border-[#cbd5e1] transition-colors cursor-pointer"
          >
            +
          </button>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, Number.isFinite(value) ? value : min))}
        onChange={(e) => {
          const next = Number(e.target.value);
          setDraft(String(next));
          onChange(next);
        }}
        className="w-full accent-[#2563eb] cursor-pointer"
      />
    </div>
  );
}

export default function App() {
  const [rows, setRows] = useState<SmartFarmRow[]>(() => buildInitialSeedData());
  const [activeTab, setActiveTab] = useState<TabKey>('tab2');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [showSystemDebug, setShowSystemDebug] = useState<boolean>(false);

  // Global active target sync (Tab 1 -> Tab 2, Tab 6, Tab 7)
  const [activeZoneId, setActiveZoneId] = useState<string>('Zone_A');
  const [activeWeekNo, setActiveWeekNo] = useState<number>(23);

  // Tab 1 form state
  const [formState, setFormState] = useState(() => {
    const baseSource = {
      zone_id: 'Zone_A',
      week_no: 23,
      dli_daily: 25.0,
      t_mean: 20.0,
      t_day: 23.0,
      t_night: 17.0,
      vpd_mean: 1.3,
      vpd_max: 1.8,
      rh_mean: 75.0,
      fruit_load: 70.0,
      t_leaf: 19.0,
      cwsi: 0.2,
      vwc: 60.0,
      drainage_rate: 30.0,
      y_actual: 3.5,
      y_target: 3.0,
      stem_diameter: 11.0,
      stem_shrinkage: 0.4,
    };
    const preview8 = deriveTab1SteeringPreview({ ...baseSource, prev_stage: 'STANDBY' });
    return {
      ...baseSource,
      ...preview8,
    };
  });
  const [tab1ManualOverrides, setTab1ManualOverrides] = useState<
    Partial<Record<Tab1Steering8Key, boolean>>
  >({});
  const [showTab1SteeringFields, setShowTab1SteeringFields] = useState<boolean>(false);
  const [tab1LastSaved, setTab1LastSaved] = useState<{
    zone_id: string;
    week_no: number;
    cum_pn_8w: number;
    tr_index: number;
    swing_index: number;
    gbi_score: number;
    steering_stage: SteeringStage;
  } | null>(null);

  // Tab 2: 4.2 Crop Steering state
  const [steeringCalib, setSteeringCalib] = useState<SteeringCalibConfig>(() =>
    JSON.parse(JSON.stringify(DEFAULT_STEERING_CALIB))
  );
  const [showSteeringCalib, setShowSteeringCalib] = useState<boolean>(false);
  const [steerZone, setSteerZone] = useState<string>('Zone_A');
  const [steerWeek, setSteerWeek] = useState<number>(23);
  const [steerInputs, setSteerInputs] = useState(() =>
    buildSteeringInputsFromRow(
      rows.find((r) => r.zone_id === 'Zone_A' && r.week_no === 23) ?? rows[0]
    )
  );
  const [tab2Message, setTab2Message] = useState<string | null>(null);

  // Tab 3 (was Tab 2) upload state
  const [uploadedPreview, setUploadedPreview] = useState<Record<string, string | number>[]>([]);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [tab3Message, setTab3Message] = useState<string | null>(null);
  const [tab3Computed, setTab3Computed] = useState<SmartFarmRow[] | null>(null);

  // Tab 4 (was Tab 3) filter state
  const [dbSearchZone, setDbSearchZone] = useState<string>('ALL');

  // Tab 5 (was Tab 4) chart state
  const [selectedMetric, setSelectedMetric] = useState<string>('swing_index');
  const [selectedZones, setSelectedZones] = useState<string[]>(['Zone_A']);
  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null);

  // Tab 6 (was Tab 5) diagnostic state
  const [diagZone, setDiagZone] = useState<string>('Zone_A');
  const [diagWeek, setDiagWeek] = useState<number>(30);
  const [rThreshold, setRThreshold] = useState<number>(0.4);
  const [pThreshold, setPThreshold] = useState<number>(0.05);
  const [diagExecuted, setDiagExecuted] = useState<boolean>(true);

  // Tab 7 (was Tab 6) ML prediction state
  const [mlZone, setMlZone] = useState<string>('Zone_A');
  const [mlBaseWeek, setMlBaseWeek] = useState<number>(20);
  const [mlBiasFactor, setMlBiasFactor] = useState<number>(1.0);
  const [mlModels, setMlModels] = useState<MlModelName[]>([
    'RandomForestRegressor',
    'HistGradientBoostingRegressor',
    'ExtraTreesRegressor',
  ]);

  // Helper to populate Tab 2 steering inputs from a DB row
  const loadSteeringInputsFromRow = (row: SmartFarmRow) => {
    setSteerInputs(buildSteeringInputsFromRow(row));
  };

  const syncActiveTarget = (
    zone: string,
    week: number,
    dataset: SmartFarmRow[] = rows,
    syncSelectors: boolean = false
  ) => {
    setActiveZoneId(zone);
    setActiveWeekNo(week);
    if (syncSelectors) {
      setSteerZone(zone);
      setSteerWeek(week);
      setDiagZone(zone);
      setDiagWeek(week);
      setMlZone(zone);
      if (week >= 8) setMlBaseWeek(week);
      const matched = dataset.find((r) => r.zone_id === zone && r.week_no === week);
      if (matched) loadSteeringInputsFromRow(matched);
    }
  };

  // Derived global summaries
  const allZones = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.zone_id))).sort();
  }, [rows]);

  const maxWeek = useMemo(() => {
    return rows.length ? Math.max(...rows.map((r) => r.week_no)) : 0;
  }, [rows]);

  const swingAlerts = useMemo(() => {
    return rows
      .filter((r) => r.swing_index !== null && Math.abs(r.swing_index) >= 20.0)
      .sort((a, b) => a.week_no - b.week_no);
  }, [rows]);

  const steeredRows = useMemo(() => {
    return rows
      .filter((r) => r.steering_stage !== null)
      .sort((a, b) => (a.zone_id !== b.zone_id ? a.zone_id.localeCompare(b.zone_id) : b.week_no - a.week_no));
  }, [rows]);

  const getPrevWeekStage = (
    zone: string,
    week: number,
    dataset: SmartFarmRow[] = rows
  ): SteeringStage => {
    const prevRow = dataset.find((r) => r.zone_id === zone && r.week_no === week - 1);
    return normalizeSteeringStage(prevRow?.steering_stage ?? prevRow?.current_stage ?? 'STANDBY');
  };

  const handleTab1SourceChange = (
    key:
      | 'dli_daily'
      | 't_mean'
      | 't_day'
      | 't_night'
      | 'vpd_mean'
      | 'vpd_max'
      | 'rh_mean'
      | 'fruit_load'
      | 't_leaf'
      | 'cwsi'
      | 'vwc'
      | 'drainage_rate'
      | 'y_actual'
      | 'y_target'
      | 'stem_diameter'
      | 'stem_shrinkage',
    val: number
  ) => {
    setFormState((prev) => {
      const next = { ...prev, [key]: val };
      const prevStage = getPrevWeekStage(next.zone_id, next.week_no, rows);
      const preview = deriveTab1SteeringPreview({
        dli_daily: next.dli_daily,
        t_mean: next.t_mean,
        t_day: next.t_day,
        t_night: next.t_night,
        vpd_mean: next.vpd_mean,
        vwc: next.vwc,
        drainage_rate: next.drainage_rate,
        fruit_load: next.fruit_load,
        stem_diameter: next.stem_diameter,
        cwsi: next.cwsi,
        prev_stage: prevStage,
      });
      return {
        ...next,
        transpiration_daily: tab1ManualOverrides.transpiration_daily
          ? next.transpiration_daily
          : preview.transpiration_daily,
        night_dryback_pct: tab1ManualOverrides.night_dryback_pct
          ? next.night_dryback_pct
          : preview.night_dryback_pct,
        truss_dist_cm: tab1ManualOverrides.truss_dist_cm ? next.truss_dist_cm : preview.truss_dist_cm,
        leaf_spad: tab1ManualOverrides.leaf_spad ? next.leaf_spad : preview.leaf_spad,
        cum_pn_daily: tab1ManualOverrides.cum_pn_daily ? next.cum_pn_daily : preview.cum_pn_daily,
        n_supply_daily: tab1ManualOverrides.n_supply_daily
          ? next.n_supply_daily
          : preview.n_supply_daily,
        leaf_posture_code: tab1ManualOverrides.leaf_posture_code
          ? next.leaf_posture_code
          : preview.leaf_posture_code,
        current_stage: tab1ManualOverrides.current_stage ? next.current_stage : preview.current_stage,
      };
    });
  };

  const handleTab1SteeringChange = <K extends Tab1Steering8Key>(
    key: K,
    val: (typeof formState)[K]
  ) => {
    setTab1ManualOverrides((prev) => ({ ...prev, [key]: true }));
    setFormState((prev) => ({ ...prev, [key]: val }));
  };

  const handleTab1ZoneWeekChange = (nextZone: string, nextWeekRaw: number) => {
    const nextWeek = Math.max(1, Math.min(52, Math.round(Number.isFinite(nextWeekRaw) ? nextWeekRaw : 1)));
    setTab1ManualOverrides({});
    const existing = rows.find((r) => r.zone_id === nextZone && r.week_no === nextWeek);
    const prevStage = getPrevWeekStage(nextZone, nextWeek, rows);
    if (existing) {
      const preview = deriveTab1SteeringPreview({
        dli_daily: existing.dli_daily,
        t_mean: existing.t_mean,
        t_day: existing.t_day,
        t_night: existing.t_night,
        vpd_mean: existing.vpd_mean,
        vwc: existing.vwc,
        drainage_rate: existing.drainage_rate,
        fruit_load: existing.fruit_load,
        stem_diameter: existing.stem_diameter,
        cwsi: existing.cwsi,
        prev_stage: existing.current_stage ?? prevStage,
      });
      setFormState({
        zone_id: nextZone,
        week_no: nextWeek,
        dli_daily: existing.dli_daily,
        t_mean: existing.t_mean,
        t_day: existing.t_day,
        t_night: existing.t_night,
        vpd_mean: existing.vpd_mean,
        vpd_max: existing.vpd_max,
        rh_mean: existing.rh_mean,
        fruit_load: existing.fruit_load,
        t_leaf: existing.t_leaf,
        cwsi: existing.cwsi,
        vwc: existing.vwc,
        drainage_rate: existing.drainage_rate,
        y_actual: existing.y_actual,
        y_target: existing.y_target,
        stem_diameter: existing.stem_diameter,
        stem_shrinkage: existing.stem_shrinkage,
        transpiration_daily: existing.transpiration_daily ?? preview.transpiration_daily,
        night_dryback_pct: existing.night_dryback_pct ?? preview.night_dryback_pct,
        truss_dist_cm: existing.truss_dist_cm ?? preview.truss_dist_cm,
        leaf_spad: existing.leaf_spad ?? preview.leaf_spad,
        cum_pn_daily: existing.cum_pn_daily ?? preview.cum_pn_daily,
        n_supply_daily: existing.n_supply_daily ?? preview.n_supply_daily,
        leaf_posture_code:
          existing.leaf_posture_code !== null && existing.leaf_posture_code !== undefined
            ? normalizeLeafPostureCode(existing.leaf_posture_code)
            : preview.leaf_posture_code,
        current_stage: normalizeSteeringStage(existing.current_stage ?? prevStage),
      });
    } else {
      setFormState((prev) => {
        const preview = deriveTab1SteeringPreview({
          dli_daily: prev.dli_daily,
          t_mean: prev.t_mean,
          t_day: prev.t_day,
          t_night: prev.t_night,
          vpd_mean: prev.vpd_mean,
          vwc: prev.vwc,
          drainage_rate: prev.drainage_rate,
          fruit_load: prev.fruit_load,
          stem_diameter: prev.stem_diameter,
          cwsi: prev.cwsi,
          prev_stage: prevStage,
        });
        return {
          ...prev,
          zone_id: nextZone,
          week_no: nextWeek,
          ...preview,
        };
      });
    }
  };

  const handleTab1ResetSteeringAuto = () => {
    setTab1ManualOverrides({});
    setFormState((prev) => {
      const prevStage = getPrevWeekStage(prev.zone_id, prev.week_no, rows);
      const preview = deriveTab1SteeringPreview({
        dli_daily: prev.dli_daily,
        t_mean: prev.t_mean,
        t_day: prev.t_day,
        t_night: prev.t_night,
        vpd_mean: prev.vpd_mean,
        vwc: prev.vwc,
        drainage_rate: prev.drainage_rate,
        fruit_load: prev.fruit_load,
        stem_diameter: prev.stem_diameter,
        cwsi: prev.cwsi,
        prev_stage: prevStage,
      });
      return {
        ...prev,
        ...preview,
      };
    });
  };

  // Tab 1 submit handler
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prevMatch = rows.find(
      (r) => r.zone_id === formState.zone_id && r.week_no === Number(formState.week_no)
    );
    const newRow: Partial<SmartFarmRow> = {
      ...formState,
      dif_temp: Number((formState.t_day - formState.t_night).toFixed(2)),
      rtr: (formState.dli_daily * 10) / Math.max(formState.t_mean, 1),
      dew_point: formState.t_mean - (100 - formState.rh_mean) / 5,
      feed_ec: prevMatch?.feed_ec ?? 2.6,
      drain_ec: prevMatch?.drain_ec ?? 3.4,
      screen1_pct: prevMatch?.screen1_pct ?? 15,
      screen2_pct: prevMatch?.screen2_pct ?? 10,
    };
    const filtered = rows.filter(
      (r) => !(r.zone_id === formState.zone_id && r.week_no === Number(formState.week_no))
    );
    const derived = calculateDerivedVariables([...filtered, newRow]);
    const updated = applyBatchCropSteering(derived, steeringCalib, {
      zone_id: formState.zone_id,
      week_no: Number(formState.week_no),
    });
    setRows(updated);
    const saved = updated.find(
      (r) => r.zone_id === formState.zone_id && r.week_no === Number(formState.week_no)
    );
    if (saved) {
      setTab1LastSaved({
        zone_id: saved.zone_id,
        week_no: saved.week_no,
        cum_pn_8w: saved.cum_pn_8w,
        tr_index: saved.tr_index,
        swing_index: saved.swing_index ?? 0,
        gbi_score: saved.gbi_score ?? 0,
        steering_stage: saved.steering_stage ?? 'STANDBY',
      });
      syncActiveTarget(saved.zone_id, saved.week_no, updated, true);
    }
  };

  // Tab 2 (4.2 Crop Steering) computed target row & live evaluation
  const steerAvailableWeeks = useMemo(() => {
    return rows
      .filter((r) => r.zone_id === steerZone)
      .map((r) => r.week_no)
      .sort((a, b) => a - b);
  }, [rows, steerZone]);

  const currentSteerWeek = useMemo(() => {
    if (steerAvailableWeeks.includes(steerWeek)) return steerWeek;
    return steerAvailableWeeks[steerAvailableWeeks.length - 1] ?? 1;
  }, [steerAvailableWeeks, steerWeek]);

  const steerBaseRow = useMemo(() => {
    return rows.find((r) => r.zone_id === steerZone && r.week_no === currentSteerWeek) ?? rows[0] ?? null;
  }, [rows, steerZone, currentSteerWeek]);

  const steerRefStem = useMemo(() => {
    return getBenchmarkValue(steerZone, currentSteerWeek, 'stem_diameter');
  }, [steerZone, currentSteerWeek]);

  const steerResult = useMemo(() => {
    const dbTMean = steerBaseRow?.t_mean ?? 20.0;
    const dbTDay = steerBaseRow?.t_day ?? dbTMean + 3.0;
    const dbTNight = steerBaseRow?.t_night ?? dbTMean - 3.0;
    const dbDli = steerBaseRow?.dli_daily ?? 25.0;
    return computeCropSteering(
      {
        stem_diameter: steerInputs.stem_diameter,
        ref_stem_diameter: steerRefStem,
        truss_dist_cm: steerInputs.truss_dist_cm,
        leaf_posture_code: steerInputs.leaf_posture_code,
        leaf_spad: steerInputs.leaf_spad,
        transpiration_daily: steerInputs.transpiration_daily,
        night_dryback_pct: steerInputs.night_dryback_pct,
        cum_pn_daily: steerInputs.cum_pn_daily,
        n_supply_daily: steerInputs.n_supply_daily,
        tr_index: steerInputs.tr_index,
        cwsi: steerInputs.cwsi,
        vwc: steerInputs.vwc,
        t_mean: dbTMean,
        t_day: dbTDay,
        t_night: dbTNight,
        dli_daily: dbDli,
        feed_ec: steerInputs.feed_ec,
        drain_ec: steerInputs.drain_ec,
        screen1_pct: steerInputs.screen1_pct,
        screen2_pct: steerInputs.screen2_pct,
        current_stage: steerInputs.current_stage,
      },
      steeringCalib
    );
  }, [steerBaseRow, steerInputs, steerRefStem, steeringCalib]);

  const handleSaveSteeringToDb = () => {
    if (!steerBaseRow) return;
    const nowIso = new Date().toISOString().slice(0, 19);
    const updated = rows.map((r) => {
      if (r.zone_id === steerZone && r.week_no === currentSteerWeek) {
        return {
          ...r,
          stem_diameter: steerInputs.stem_diameter,
          vwc: steerInputs.vwc,
          cwsi: steerInputs.cwsi,
          tr_index: steerInputs.tr_index,
          dif_temp: steerResult.target_dif_temp,
          rtr: steerResult.target_rtr,
          cum_pn_daily: steerInputs.cum_pn_daily,
          n_supply_daily: steerInputs.n_supply_daily,
          cn_ratio: steerResult.cn_ratio,
          truss_dist_cm: steerInputs.truss_dist_cm,
          leaf_posture_code: steerInputs.leaf_posture_code,
          leaf_spad: steerInputs.leaf_spad,
          transpiration_daily: steerInputs.transpiration_daily,
          night_dryback_pct: steerInputs.night_dryback_pct,
          feed_ec: steerInputs.feed_ec,
          drain_ec: steerInputs.drain_ec,
          screen1_pct: steerInputs.screen1_pct,
          screen2_pct: steerInputs.screen2_pct,
          current_stage: steerInputs.current_stage,
          gbi_stem_score: steerResult.gbi_stem_score,
          gbi_truss_leaf_score: steerResult.gbi_truss_leaf_score,
          gbi_spad_score: steerResult.gbi_spad_score,
          gbi_transp_score: steerResult.gbi_transp_score,
          gbi_dryback_score: steerResult.gbi_dryback_score,
          gbi_score: steerResult.gbi_score,
          steering_stage: steerResult.steering_stage,
          steering_active: steerResult.steering_active,
          steering_gain: steerResult.steering_gain,
          steering_guardrail: steerResult.steering_guardrail,
          steering_updated_at: nowIso,
        };
      }
      return r;
    });
    setRows(updated);
    setTab2Message(
      `[${steerZone}] ${currentSteerWeek}주차 4.2 생육 조향 결과(${steerResult.steering_stage}, GBI ${steerResult.gbi_score >= 0 ? '+' : ''}${steerResult.gbi_score.toFixed(3)})가 통합 DB에 저장되었습니다.`
    );
  };

  // Tab 3 CSV file upload handler
  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setTab3Message(null);
    setTab3Computed(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const result = ev.target?.result;
        const text =
          result instanceof ArrayBuffer
            ? decodeCsvBytesWithFallback(result)
            : String(result ?? '');
        const parsed = parseCsvText(text);
        if (parsed.length === 0) {
          setTab3Message('CSV 파일에서 유효한 데이터 행을 찾지 못했습니다.');
          setUploadedPreview([]);
        } else {
          setUploadedPreview(parsed);
        }
      } catch (err) {
        setTab3Message(`파일 디코딩/파싱 중 오류 발생: ${String(err)}`);
        setUploadedPreview([]);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleLoadSampleUpload = () => {
    const sample = buildInitialSeedData().filter((r) => r.zone_id === 'Zone_A').slice(0, 24);
    const rawSample = sample.map((r) => ({
      zone_id: r.zone_id,
      week_no: r.week_no,
      dli_daily: r.dli_daily,
      t_mean: r.t_mean,
      t_day: r.t_day,
      t_night: r.t_night,
      vpd_mean: r.vpd_mean,
      vpd_max: r.vpd_max,
      rh_mean: r.rh_mean,
      fruit_load: r.fruit_load,
      t_leaf: r.t_leaf,
      cwsi: r.cwsi,
      stem_diameter: r.stem_diameter,
      stem_shrinkage: r.stem_shrinkage,
      vwc: r.vwc,
      drainage_rate: r.drainage_rate,
      y_actual: r.y_actual,
      y_target: r.y_target,
    }));
    setUploadedFileName('smartfarm_zoneA_sample_24w.csv');
    setUploadedPreview(rawSample);
    setTab3Message(null);
    setTab3Computed(null);
  };

  const handleExecuteBatchCalc = () => {
    if (uploadedPreview.length === 0) return;
    try {
      const processed = calculateDerivedVariables(uploadedPreview);
      const steered = applyBatchCropSteering(processed, steeringCalib);
      setRows(steered);
      setTab3Computed(steered);
      if (steered.length > 0) {
        const latestRow = [...steered].sort(
          (a, b) => a.week_no - b.week_no || a.zone_id.localeCompare(b.zone_id)
        )[steered.length - 1];
        if (!selectedZones.includes(latestRow.zone_id)) {
          setSelectedZones([latestRow.zone_id]);
        }
        syncActiveTarget(latestRow.zone_id, latestRow.week_no, steered, true);
        setTab2Message(null);
        setTab3Message(
          `총 ${steered.length}주차 데이터 자동 연산 및 통합 DB 반영이 완료되었습니다. ([${latestRow.zone_id}] ${latestRow.week_no}주차가 Tab 2 생육 조향 기본 타겟으로 자동 동기화되었습니다.)`
        );
      }
    } catch (err) {
      setTab3Message(`파일 처리 중 오류 발생: ${String(err)}`);
    }
  };

  // Tab 4 CSV Download (UTF-8-SIG BOM + RFC-4180 quoting for Excel & round-trip re-upload)
  const handleDownloadDbCsv = () => {
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const formatCsvCell = (val: unknown): string => {
      if (val === null || val === undefined) return '';
      const s = String(val);
      if (/[",\r\n]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const csvLines = [
      headers.map(formatCsvCell).join(','),
      ...rows.map((r) =>
        headers.map((h) => formatCsvCell(r[h as keyof SmartFarmRow])).join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yield_swing_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Tab 5 chart calculations
  const activeZonesTab5 = useMemo(() => {
    const valid = selectedZones.filter((z) => allZones.includes(z));
    return valid.length > 0 ? valid : allZones.slice(0, 1);
  }, [selectedZones, allZones]);

  const toggleZoneTab5 = (zone: string) => {
    setSelectedZones((prev) => {
      if (prev.includes(zone)) {
        return prev.length > 1 ? prev.filter((z) => z !== zone) : prev;
      }
      return [...prev, zone];
    });
  };

  const chartSeries = useMemo(() => {
    const weekSet = new Set<number>();
    const actualByZoneWeek: Record<string, Record<number, number | null>> = {};
    const benchByZoneWeek: Record<string, Record<number, number | null>> = {};

    for (const z of activeZonesTab5) {
      actualByZoneWeek[z] = {};
      benchByZoneWeek[z] = {};
    }

    for (const r of rows) {
      if (!activeZonesTab5.includes(r.zone_id)) continue;
      weekSet.add(r.week_no);
      const rawVal = r[selectedMetric as keyof SmartFarmRow];
      actualByZoneWeek[r.zone_id][r.week_no] =
        typeof rawVal === 'number' && Number.isFinite(rawVal) ? rawVal : null;
      benchByZoneWeek[r.zone_id][r.week_no] = getBenchmarkValue(r.zone_id, r.week_no, selectedMetric);
    }

    const weeks = Array.from(weekSet).sort((a, b) => a - b);
    const allNums: number[] = [];

    for (const z of activeZonesTab5) {
      for (const w of weeks) {
        const a = actualByZoneWeek[z][w];
        const b = benchByZoneWeek[z][w];
        if (a !== null && a !== undefined) allNums.push(a);
        if (b !== null && b !== undefined) allNums.push(b);
      }
    }

    let minVal = allNums.length ? Math.min(...allNums) : -10;
    let maxVal = allNums.length ? Math.max(...allNums) : 10;
    if (selectedMetric === 'swing_index') {
      minVal = Math.min(minVal, -26);
      maxVal = Math.max(maxVal, 26);
    }
    if (minVal === maxVal) {
      minVal -= 5;
      maxVal += 5;
    } else {
      const pad = (maxVal - minVal) * 0.12;
      minVal -= pad;
      maxVal += pad;
    }

    const hasAnyBenchmark = activeZonesTab5.some((z) =>
      weeks.some((w) => benchByZoneWeek[z][w] !== null)
    );

    return { weeks, actualByZoneWeek, benchByZoneWeek, minVal, maxVal, hasAnyBenchmark };
  }, [rows, activeZonesTab5, selectedMetric]);

  // Tab 5 diagnostics calculations
  const diagAvailableWeeks = useMemo(() => {
    return rows
      .filter((r) => r.zone_id === diagZone)
      .map((r) => r.week_no)
      .sort((a, b) => a - b);
  }, [rows, diagZone]);

  const currentDiagWeek = useMemo(() => {
    if (diagAvailableWeeks.includes(diagWeek)) return diagWeek;
    return diagAvailableWeeks[diagAvailableWeeks.length - 1] ?? 1;
  }, [diagAvailableWeeks, diagWeek]);

  const diagTargetRow = useMemo(() => {
    return rows.find((r) => r.zone_id === diagZone && r.week_no === currentDiagWeek) ?? null;
  }, [rows, diagZone, currentDiagWeek]);

  const diagResults = useMemo(() => {
    const zoneRows = rows
      .filter((r) => r.zone_id === diagZone)
      .sort((a, b) => a.week_no - b.week_no);

    if (zoneRows.length < 3) return null;

    const swingArr = zoneRows.map((r) => r.swing_index);
    const macroKeys = [
      'x1_cum_dli_8w',
      'gdd_8w',
      'fli',
      'cum_pn_8w',
      'tr_index',
      'w_avg',
    ] as const;

    const macroCorr = macroKeys.map((key) => {
      const { r, pValue, n } = pearsonCorrelationWithPValue(
        zoneRows.map((r) => Number(r[key])),
        swingArr
      );
      const isSignificant = Math.abs(r) >= rThreshold && pValue < pThreshold && n >= 4;
      return {
        key,
        label: FACTOR_LABELS[key] ?? key,
        r: Number.isFinite(r) ? r : 0,
        pValue: Number.isFinite(pValue) ? pValue : 1,
        n,
        isSignificant,
      };
    });

    const sigCandidates = macroCorr
      .filter((c) => c.isSignificant)
      .sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
    const hasSignificantFactor = sigCandidates.length > 0;
    const topFactor = hasSignificantFactor ? sigCandidates[0] : null;
    const maxObserved = macroCorr.reduce((best, cur) =>
      Math.abs(cur.r) > Math.abs(best.r) ? cur : best
    );

    type SourceFeatureKey =
      | 'dli_daily'
      | 'rtr'
      | 't_mean'
      | 't_day'
      | 't_night'
      | 'vpd_mean'
      | 'vpd_max'
      | 't_leaf'
      | 'cwsi'
      | 'fruit_load'
      | 'stem_diameter'
      | 'vwc'
      | 'drainage_rate';

    const SOURCE_FEATURE_META: ReadonlyArray<{ key: SourceFeatureKey; unit: string }> = [
      { key: 'dli_daily', unit: 'mol/m²/d' },
      { key: 'rtr', unit: '' },
      { key: 't_mean', unit: '°C' },
      { key: 't_day', unit: '°C' },
      { key: 't_night', unit: '°C' },
      { key: 'vpd_mean', unit: 'kPa' },
      { key: 'vpd_max', unit: 'kPa' },
      { key: 't_leaf', unit: '°C' },
      { key: 'cwsi', unit: '' },
      { key: 'fruit_load', unit: '개/m²' },
      { key: 'stem_diameter', unit: 'mm' },
      { key: 'vwc', unit: '%' },
      { key: 'drainage_rate', unit: '%' },
    ];
    const sourceUnitMap: Record<string, string> = Object.fromEntries(
      SOURCE_FEATURE_META.map((item) => [item.key, item.unit])
    );

    const MACRO_TO_MICRO_FEATURES: Record<string, SourceFeatureKey[]> = {
      x1_cum_dli_8w: ['dli_daily', 'rtr', 't_day'],
      gdd_8w: ['t_mean', 't_day', 't_night', 'vpd_mean', 'rtr'],
      cum_pn_8w: ['dli_daily', 'vpd_mean', 'vpd_max', 't_leaf', 'cwsi', 'rtr'],
      tr_index: ['fruit_load', 'stem_diameter', 'vwc', 'drainage_rate', 'cwsi'],
      fli: ['fruit_load', 'dli_daily', 'stem_diameter', 'rtr', 'cwsi'],
      w_avg: ['fruit_load', 'dli_daily', 't_mean', 'vwc', 'cwsi'],
    };

    const MACRO_MICRO_GROUP_LABELS: Record<string, string> = {
      x1_cum_dli_8w: '광·일사 관련 피처',
      gdd_8w: '온도·대사 관련 피처',
      cum_pn_8w: '광합성·기공/수분 스트레스 관련 피처',
      tr_index: '지상부 부하 및 근권 수분·균형 관련 피처',
      fli: '과일 부하·광량·체력 관련 피처',
      w_avg: '동화산물 분배·과실 비대 관련 피처',
    };

    const hasValidFeatureCol = (key: SourceFeatureKey) =>
      zoneRows.some((row) => {
        const val = row[key];
        return val !== null && val !== undefined && Number.isFinite(Number(val));
      });

    const microByFactor: Record<
      string,
      Array<{
        key: SourceFeatureKey;
        label: string;
        unit: string;
        r: number;
        absR: number;
        pValue: number;
        n: number;
        isSignificant: boolean;
      }>
    > = {};

    for (const sf of sigCandidates) {
      const sfArr = zoneRows.map((r) => Number(r[sf.key as keyof SmartFarmRow] ?? 0));
      const candidateKeys: SourceFeatureKey[] = MACRO_TO_MICRO_FEATURES[sf.key] ?? [
        'dli_daily',
        't_mean',
        'vpd_mean',
        'fruit_load',
        'vwc',
        'drainage_rate',
      ];
      // 실제 데이터에 존재하는 유효 컬럼만 자동 필터링
      const validKeys = candidateKeys.filter((k) => hasValidFeatureCol(k));
      microByFactor[sf.key] = validKeys.map((key) => {
        const unit = sourceUnitMap[key] ?? '';
        const { r, pValue, n } = pearsonCorrelationWithPValue(
          zoneRows.map((row) => Number(row[key])),
          sfArr
        );
        const safeR = Number.isFinite(r) ? r : 0;
        const safeP = Number.isFinite(pValue) ? pValue : 1;
        return {
          key,
          label: FACTOR_LABELS[key] ?? key,
          unit,
          r: safeR,
          absR: Math.abs(safeR),
          pValue: safeP,
          n,
          isSignificant: Math.abs(safeR) >= rThreshold && safeP < pThreshold && n >= 4,
        };
      });
    }

    const lagWeek = Math.max(1, currentDiagWeek - 7);
    const lagRow = zoneRows.find((r) => r.week_no === lagWeek) ?? null;

    const mappedKeySet = new Set<SourceFeatureKey>();
    for (const sf of sigCandidates) {
      for (const item of microByFactor[sf.key] ?? []) {
        mappedKeySet.add(item.key);
      }
    }

    const commonMicroSummary = hasSignificantFactor
      ? SOURCE_FEATURE_META.filter(({ key }) => mappedKeySet.has(key))
          .map(({ key, unit }) => {
            const items: Array<{
              sf: (typeof sigCandidates)[number];
              found: (typeof microByFactor)[string][number];
            }> = [];
            for (const sf of sigCandidates) {
              const found = (microByFactor[sf.key] ?? []).find((m) => m.key === key);
              if (found) items.push({ sf, found });
            }
            const affected = items.filter((it) => it.found.isSignificant);
            const mappedCount = items.length;
            const mappedAvgAbsR =
              items.reduce((sum, it) => sum + it.found.absR, 0) / Math.max(1, mappedCount);
            const sigAvgAbsR =
              affected.length > 0
                ? affected.reduce((sum, it) => sum + it.found.absR, 0) / affected.length
                : mappedAvgAbsR;
            const lagVal = lagRow ? Number(lagRow[key]) : null;
            const currVal = diagTargetRow ? Number(diagTargetRow[key]) : null;
            return {
              key,
              label: FACTOR_LABELS[key] ?? key,
              unit,
              affectedCount: affected.length,
              mappedCount,
              totalSig: sigCandidates.length,
              affectedLabels: affected.map((it) => it.sf.label),
              avgAbsR: sigAvgAbsR,
              mappedAvgAbsR,
              lagVal: lagVal !== null && Number.isFinite(lagVal) ? lagVal : null,
              currVal: currVal !== null && Number.isFinite(currVal) ? currVal : null,
            };
          })
          .sort(
            (a, b) =>
              b.affectedCount - a.affectedCount ||
              b.avgAbsR - a.avgAbsR ||
              b.mappedCount - a.mappedCount
          )
      : [];

    const microCorr = topFactor ? microByFactor[topFactor.key] ?? [] : [];

    const traceWeeks = Array.from(
      new Set(
        [
          currentDiagWeek,
          currentDiagWeek - 8,
          currentDiagWeek - 7,
          currentDiagWeek - 6,
        ].filter((w) => w >= 1)
      )
    ).sort((a, b) => a - b);

    const avgDli = zoneRows.reduce((s, r) => s + r.dli_daily, 0) / zoneRows.length;
    const avgTemp = zoneRows.reduce((s, r) => s + r.t_mean, 0) / zoneRows.length;

    const steeringTraceRows = traceWeeks
      .map((tw) => {
        const row = zoneRows.find((r) => r.week_no === tw);
        if (!row) return null;
        const dliRef = getBenchmarkValue(diagZone, tw, 'dli_daily') ?? avgDli;
        const tRef = getBenchmarkValue(diagZone, tw, 't_mean') ?? avgTemp;
        return {
          relTag: tw === currentDiagWeek ? '당해주차 (t)' : `${currentDiagWeek - tw}주 전 (t-${currentDiagWeek - tw})`,
          weekNo: tw,
          steeringStage: row.steering_stage,
          gbiScore: row.gbi_score,
          cnRatio: row.cn_ratio,
          trIndex: row.tr_index,
          dliDelta: row.dli_daily - dliRef,
          tempDelta: row.t_mean - tRef,
          vwc: row.vwc,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const getDiagRefValue = (mKey: SourceFeatureKey, weekNum: number): number | null => {
      const bench = getBenchmarkValue(diagZone, weekNum, mKey);
      if (bench !== null && Number.isFinite(bench)) return bench;
      const vals = zoneRows
        .map((r) => Number(r[mKey]))
        .filter((v) => Number.isFinite(v));
      if (vals.length === 0) return null;
      return vals.reduce((s, v) => s + v, 0) / vals.length;
    };

    const featureDirRules: Record<
      SourceFeatureKey,
      { tol: number; high: string; low: string; flat: string }
    > = {
      stem_diameter: {
        tol: 0.2,
        high: '굵어짐 (기준 초과 ▲ · 초세 과다·영양 성향)',
        low: '가늘어짐 (기준 미달 ▼ · 초세 약화·생식 성향)',
        flat: '적정 굵기 (기준 부합 ●)',
      },
      t_leaf: {
        tol: 0.3,
        high: '높음 (기준 초과 ▲ · 고온·증산 부하)',
        low: '낮음 (기준 미달 ▼ · 엽온 저하·증산 둔화)',
        flat: '적정 엽온 (기준 부합 ●)',
      },
      dli_daily: {
        tol: 0.8,
        high: '높음 (기준 초과 ▲ · 광량 충분·동화 증가)',
        low: '낮음 (기준 미달 ▼ · 일사 부족·광합성 저하)',
        flat: '적정 광량 (기준 부합 ●)',
      },
      rtr: {
        tol: 0.5,
        high: '높음 (기준 초과 ▲ · 광 대비 저온·생식 성향)',
        low: '낮음 (기준 미달 ▼ · 광 대비 고온·도장 우려)',
        flat: '적정 광-온 비 (기준 부합 ●)',
      },
      t_mean: {
        tol: 0.4,
        high: '높음 (기준 초과 ▲ · 고온·호흡 소모 증가)',
        low: '낮음 (기준 미달 ▼ · 저온·생육/대사 둔화)',
        flat: '적정 온도 (기준 부합 ●)',
      },
      t_day: {
        tol: 0.5,
        high: '높음 (기준 초과 ▲ · 주간 고온·열 부하)',
        low: '낮음 (기준 미달 ▼ · 주간 저온·광합성 둔화)',
        flat: '적정 주간온도 (기준 부합 ●)',
      },
      t_night: {
        tol: 0.4,
        high: '높음 (기준 초과 ▲ · 야간 고온·영양 성향)',
        low: '낮음 (기준 미달 ▼ · 야간 저온·전류 둔화)',
        flat: '적정 야간온도 (기준 부합 ●)',
      },
      vpd_mean: {
        tol: 0.08,
        high: '높음 (기준 초과 ▲ · 대기 건조·증산 부담)',
        low: '낮음 (기준 미달 ▼ · 다습·증산 정체)',
        flat: '적정 VPD (기준 부합 ●)',
      },
      vpd_max: {
        tol: 0.12,
        high: '높음 (기준 초과 ▲ · 한낮 건조·기공 닫힘 우려)',
        low: '낮음 (기준 미달 ▼ · 주간 다습·증산 부진)',
        flat: '적정 최고 VPD (기준 부합 ●)',
      },
      cwsi: {
        tol: 0.03,
        high: '높음 (기준 초과 ▲ · 수분 스트레스 상승)',
        low: '낮음 (기준 미달 ▼ · 수분 여력 양호)',
        flat: '적정 수분 상태 (기준 부합 ●)',
      },
      fruit_load: {
        tol: 2.0,
        high: '높음 (기준 초과 ▲ · 착과 과다·초세 부담)',
        low: '낮음 (기준 미달 ▼ · 착과 부족·영양 치우침)',
        flat: '적정 착과량 (기준 부합 ●)',
      },
      vwc: {
        tol: 1.5,
        high: '높음 (기준 초과 ▲ · 근권 과습·영양 성향)',
        low: '낮음 (기준 미달 ▼ · 배지 건조·생식 자극)',
        flat: '적정 배지 수분 (기준 부합 ●)',
      },
      drainage_rate: {
        tol: 2.0,
        high: '높음 (기준 초과 ▲ · 배액 과다·세척 증가)',
        low: '낮음 (기준 미달 ▼ · 배액 부족·염류 주의)',
        flat: '적정 배액율 (기준 부합 ●)',
      },
    };

    const describeFeatureDirection = (
      mKey: SourceFeatureKey,
      obsVal: number | null,
      refVal: number | null
    ): { label: string; state: 'high' | 'low' | 'flat'; delta: number | null } => {
      if (obsVal === null || refVal === null || !Number.isFinite(obsVal) || !Number.isFinite(refVal)) {
        return { label: '판정 불가 (-)', state: 'flat', delta: null };
      }
      const delta = obsVal - refVal;
      const rule = featureDirRules[mKey] ?? {
        tol: 0.1,
        high: '높음 (기준 초과 ▲)',
        low: '낮음 (기준 미달 ▼)',
        flat: '적정 수준 (기준 부합 ●)',
      };
      if (delta > rule.tol) return { label: rule.high, state: 'high', delta };
      if (delta < -rule.tol) return { label: rule.low, state: 'low', delta };
      return { label: rule.flat, state: 'flat', delta };
    };

    const stagePlainLabel = (stageVal: string | null | undefined): string => {
      if (!stageVal) return '미기록';
      const s = String(stageVal).trim().toUpperCase();
      const map: Record<string, string> = {
        STANDBY: '균형 유지(STANDBY)',
        VEG_1: '초기 영양생장 보강(VEG_1)',
        VEG_2: '강한 영양생장 유도(VEG_2)',
        GEN_1: '초기 생식생장 전환(GEN_1)',
        GEN_2: '강한 생식생장 유도(GEN_2)',
      };
      return map[s] ?? (s || '미기록');
    };

    return {
      macroCorr,
      sigCandidates,
      hasSignificantFactor,
      topFactor,
      maxObserved,
      microByFactor,
      commonMicroSummary,
      macroMicroGroupLabels: MACRO_MICRO_GROUP_LABELS,
      microCorr,
      lagWeek,
      lagRow,
      steeringTraceRows,
      getDiagRefValue,
      describeFeatureDirection,
      stagePlainLabel,
    };
  }, [rows, diagZone, currentDiagWeek, diagTargetRow, rThreshold, pThreshold]);

  // Tab 6 ML forecast calculations
  const mlAvailableWeeks = useMemo(() => {
    return rows
      .filter((r) => r.zone_id === mlZone)
      .map((r) => r.week_no)
      .sort((a, b) => a - b);
  }, [rows, mlZone]);

  const currentMlBaseWeek = useMemo(() => {
    if (mlAvailableWeeks.includes(mlBaseWeek)) return mlBaseWeek;
    if (mlAvailableWeeks.includes(20)) return 20;
    return mlAvailableWeeks[mlAvailableWeeks.length - 1] ?? 1;
  }, [mlAvailableWeeks, mlBaseWeek]);

  const mlForecast = useMemo(() => {
    return runMultiModelForecast(rows, mlZone, currentMlBaseWeek, mlModels, mlBiasFactor);
  }, [rows, mlZone, currentMlBaseWeek, mlModels, mlBiasFactor]);

  const toggleMlModel = (m: MlModelName) => {
    setMlModels((prev) => {
      if (prev.includes(m)) {
        return prev.length > 1 ? prev.filter((item) => item !== m) : prev;
      }
      if (prev.length >= 3) return prev;
      return [...prev, m];
    });
  };

  // SVG Chart geometry
  const svgW = 860;
  const svgH = 340;
  const padL = 58;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xPos = (week: number) => {
    const { weeks } = chartSeries;
    if (weeks.length <= 1) return padL + plotW / 2;
    const minW = weeks[0];
    const maxW = weeks[weeks.length - 1];
    if (maxW === minW) return padL + plotW / 2;
    return padL + ((week - minW) / (maxW - minW)) * plotW;
  };

  const yPos = (val: number) => {
    const { minVal, maxVal } = chartSeries;
    const ratio = (val - minVal) / (maxVal - minVal);
    return padT + plotH - ratio * plotH;
  };

  const yTicks = useMemo(() => {
    const { minVal, maxVal } = chartSeries;
    const ticks: number[] = [];
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      ticks.push(minVal + ((maxVal - minVal) * i) / steps);
    }
    return ticks;
  }, [chartSeries]);

  const metricLabel = FACTOR_LABELS[selectedMetric] ?? selectedMetric;

  return (
    <div className="min-h-screen bg-white text-[#0f172a] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#e2e8f0] px-4 lg:px-6 h-14 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="p-2 rounded-lg text-[#0f172a] hover:bg-[#eff6ff] hover:text-[#1d4ed8] transition-colors shrink-0"
            aria-label="사이드바 토글"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <span className="w-1 h-5 rounded-full bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] shrink-0" />
          <h1 className="font-extrabold text-sm sm:text-base lg:text-lg tracking-tight text-[#0f172a] whitespace-nowrap truncate">
            스윙 원인 분석 및 ML기반 예측 분석
          </h1>
          <span className="hidden xl:inline text-xs text-[#64748b] pl-3 border-l border-[#cbd5e1] whitespace-nowrap">
            4.2 생육 조향 자율 제어 · 9S-9P 기준선 비교 · 4.8.1 스윙 진단 및 4.8.2 ML 예측
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const seeded = buildInitialSeedData();
              setRows(seeded);
              setUploadedPreview([]);
              setUploadedFileName(null);
              setTab1LastSaved(null);
              setTab2Message(null);
              setTab3Message(null);
              setTab3Computed(null);
              syncActiveTarget('Zone_A', 23, seeded, true);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1d4ed8] bg-[#eff6ff] hover:bg-[#dbeafe] border border-[#bfdbfe] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            샘플 초기화
          </button>
          <a
            href="/input_app.py"
            download="input_app.py"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold text-white bg-[#2563eb] hover:bg-[#1d4ed8] transition-colors shadow-sm whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            input_app.py 다운로드
          </a>
        </div>
      </header>

      {/* Main Workspace: Sidebar + Content */}
      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        {sidebarOpen && (
          <aside className="w-68 shrink-0 bg-[#f8fafc] border-r border-[#e2e8f0] p-4 flex flex-col gap-3.5">
            <div className="bg-white border border-[#e2e8f0] rounded-xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-sm text-[#0f172a]">
                  <BarChart3 className="w-4 h-4 text-[#2563eb]" />
                  <span>FAS-D Control Hub</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
                  v4.2+4.8
                </span>
              </div>
              <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">
                4.2 생육 조향 · 스윙 진단 · ML 예측
                <br />
                5ha 온실 구역 단위 통합 자율 조향 플랫폼
              </p>
            </div>

            <div className="bg-white border border-[#e2e8f0] rounded-xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#1d4ed8] flex items-center gap-1.5">
                <Leaf className="w-3.5 h-3.5 text-[#2563eb]" />
                <span>통합 분석 워크플로우</span>
              </div>
              <div className="space-y-2">
                <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-2.5">
                  <div className="text-[11px] font-bold text-[#0f172a]">1. 원천 입력 → 4.2 조향 (Tab 1·2)</div>
                  <p className="text-[11px] text-[#475569] mt-0.5 leading-snug">
                    센서·수확 입력 후 GBI 5대 지표, 5대 레버 처방, C/N율·T/R 안전 인터락 즉시 진단
                  </p>
                </div>
                <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-2.5">
                  <div className="text-[11px] font-bold text-[#0f172a]">2. 통합 DB &amp; 9S-9P 비교 (Tab 3~5)</div>
                  <p className="text-[11px] text-[#475569] mt-0.5 leading-snug">
                    마스터 코드 정규화 적재, 조향 이력 조회 및 ±10%·±20% 스윙 경계 시각화
                  </p>
                </div>
                <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-2.5">
                  <div className="text-[11px] font-bold text-[#0f172a]">3. 4.8.1 추적 &amp; 4.8.2 예측 (Tab 6·7)</div>
                  <p className="text-[11px] text-[#475569] mt-0.5 leading-snug">
                    2단계 Pearson 상관분석 + 6~8주 전 조향 이력 대조 및 52주 ML 수확량 예측
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl p-3">
              <div className="text-[11px] font-bold text-[#1d4ed8]">
                활성 연계 타겟 (전역 세션 동기화)
              </div>
              <div className="text-sm font-extrabold text-[#0f172a] mt-0.5 tabular-nums">
                {activeZoneId} · {activeWeekNo}주차
              </div>
            </div>

            <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSystemDebug((prev) => !prev)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-[#475569] hover:text-[#1d4ed8] hover:bg-[#f8fafc] transition-colors cursor-pointer"
              >
                <span>시스템/디버그 상태 보기</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showSystemDebug ? 'rotate-180 text-[#2563eb]' : ''}`}
                />
              </button>
              {showSystemDebug && (
                <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-[#f1f5f9]">
                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-lg px-2.5 py-2 text-[11px] font-semibold text-[#1e3a8a] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#2563eb]" />
                    <span>9S-9P 기준선 CSV 로드 (260행)</span>
                  </div>
                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-lg px-2.5 py-2 text-[11px] font-semibold text-[#1e3a8a] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 shrink-0 text-[#2563eb]" />
                    <span>Plotly 시계열 엔진: 활성</span>
                  </div>
                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-lg px-2.5 py-2 text-[11px] font-semibold text-[#1e3a8a] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 shrink-0 text-[#2563eb]" />
                    <span>DB 연결 정상 ({rows.length.toLocaleString()}행 · 조향 {steeredRows.length}건)</span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-auto pt-2 text-[11px] text-[#64748b] leading-relaxed">
              이 화면은 Streamlit 코드(<code className="font-mono-num">input_app.py</code>)의 7탭 통합 아키텍처와 4.2·4.8.1·4.8.2 연산을 그대로 재현한 인터랙티브 미리보기입니다.
            </div>
          </aside>
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-5 lg:p-6 bg-white">
          <div className="max-w-[1220px] mx-auto space-y-5">
            {/* 4 Global KPI Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4 shadow-xs">
                <div className="text-xs font-semibold text-[#475569]">통합 DB 저장 데이터</div>
                <div className="text-2xl font-extrabold text-[#0f172a] mt-1 tabular-nums">
                  {rows.length.toLocaleString()} <span className="text-sm font-semibold">행</span>
                </div>
                <div className="text-xs font-semibold text-[#2563eb] mt-1">
                  SQLite 실시간 동기화 · 조향 {steeredRows.length}건
                </div>
              </div>

              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4 shadow-xs">
                <div className="text-xs font-semibold text-[#475569]">모니터링 온실 구역</div>
                <div className="text-2xl font-extrabold text-[#0f172a] mt-1 tabular-nums">
                  {allZones.length} <span className="text-sm font-semibold">개 구역</span>
                </div>
                <div className="text-xs font-semibold text-[#2563eb] mt-1">5ha 재배 구역 기준</div>
              </div>

              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4 shadow-xs">
                <div className="text-xs font-semibold text-[#475569]">수집 주차 범위</div>
                <div className="text-2xl font-extrabold text-[#0f172a] mt-1 tabular-nums">
                  1 ~ {maxWeek} <span className="text-sm font-semibold">주차</span>
                </div>
                <div className="text-xs font-semibold text-[#2563eb] mt-1">연간 52주 사이클 트래킹</div>
              </div>

              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4 shadow-xs">
                <div className="text-xs font-semibold text-[#475569]">스윙 주의/위험 경보</div>
                <div
                  className={`text-2xl font-extrabold mt-1 tabular-nums ${
                    swingAlerts.length > 0 ? 'text-[#b91c1c]' : 'text-[#2563eb]'
                  }`}
                >
                  {swingAlerts.length} <span className="text-sm font-semibold">건</span>
                </div>
                <div
                  className={`text-xs font-semibold mt-1 ${
                    swingAlerts.length > 0 ? 'text-[#b91c1c]' : 'text-[#2563eb]'
                  }`}
                >
                  {swingAlerts.length > 0 ? '±20% 임계치 초과 감지' : '안정 범위 유지 중'}
                </div>
              </div>
            </section>

            {/* Folder-Style Attached Tabs + Panel */}
            <div className="space-y-0">
              <nav
                aria-label="대시보드 탭"
                className="flex flex-wrap items-end gap-1 pt-1 relative z-10"
              >
                {(
                  [
                    { id: 'tab1', label: '원천 데이터 직접 입력', icon: PenLine },
                    { id: 'tab2', label: '4.2 생육 조향 자율 판단 및 제어', icon: Sprout },
                    { id: 'tab3', label: '일괄 파일 업로드 및 연산', icon: FolderUp },
                    { id: 'tab4', label: '통합 DB 조회', icon: Database },
                    { id: 'tab5', label: '구역별 시계열 및 9S-9P 비교', icon: BarChart3 },
                    { id: 'tab6', label: '4.8.1 2단계 계층적 스윙 진단', icon: Activity },
                    { id: 'tab7', label: '4.8.2 ML 수확량 & 단기 스윙 예측', icon: Sparkles },
                  ] as const
                ).map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`flex items-center gap-1.5 px-3.5 rounded-t-xl text-xs transition-all whitespace-nowrap shrink-0 border ${
                        active
                          ? 'bg-white text-[#1d4ed8] font-extrabold border-[#bfdbfe] border-t-[4px] border-t-[#2563eb] border-b-white pt-2.5 pb-2 -mb-[1.5px] relative z-20 shadow-[0_-3px_10px_rgba(37,99,235,0.08)]'
                          : 'bg-[#f1f5f9] hover:bg-[#eff6ff] text-[#334155] hover:text-[#1d4ed8] font-semibold border-[#cbd5e1] border-t-[3px] border-t-transparent py-2'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#2563eb]' : 'text-[#64748b]'}`} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* TAB 1: 원천 데이터 직접 입력 */}
              {activeTab === 'tab1' && (
                <section className="bg-white border-[1.5px] border-[#bfdbfe] rounded-b-2xl rounded-tr-2xl p-6 shadow-xs space-y-5 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#eff6ff]">
                  <h2 className="text-lg font-bold text-[#0f172a]">
                    주간 센서 및 생육 측정 원천 데이터 입력
                  </h2>
                  <span className="text-xs font-semibold text-[#2563eb]">
                    4.8.1절 공식 실시간 반영 · Tab 2 조향 자동 연계
                  </span>
                </div>

                {tab1LastSaved && (
                  <div className="bg-[#eff6ff] border border-[#bfdbfe] border-l-[5px] border-l-[#2563eb] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#0f172a] flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="font-bold text-[#1e3a8a] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#2563eb] shrink-0" />
                        <span>
                          방금 저장한 [{tab1LastSaved.zone_id}] {tab1LastSaved.week_no}주차 데이터로 Tab 2에서 4.2 생육 조향 진단을 진행하세요.
                        </span>
                      </div>
                      <div className="text-xs text-[#475569] tabular-nums">
                        자동 연계 완료: <code className="font-mono-num">cum_pn_8w={tab1LastSaved.cum_pn_8w.toFixed(1)}</code> ·{' '}
                        <code className="font-mono-num">tr_index={tab1LastSaved.tr_index.toFixed(3)}</code> ·{' '}
                        <code className="font-mono-num">swing_index={tab1LastSaved.swing_index.toFixed(2)}%</code> ·{' '}
                        <code className="font-mono-num">
                          gbi_score={tab1LastSaved.gbi_score >= 0 ? '+' : ''}
                          {tab1LastSaved.gbi_score.toFixed(3)} ({tab1LastSaved.steering_stage})
                        </code>{' '}
                        (Tab 2·6·7 기본값 반영)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tab2')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#2563eb] hover:bg-[#1d4ed8] text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Tab 2 생육 조향으로 이동</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
                  <div className="text-xs text-[#475569] bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3.5 py-2">
                    각 지표의 레인지 슬라이더를 움직이거나 우측 숫자 입력·스테퍼(−/+)를 조정하면 두 값이 실시간으로 동기화되며, 원천 입력 변경 시 하단 4.2 생육 조향 실측 지표가 자동 연산됩니다.
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Group 1 */}
                    <div className="space-y-3">
                      <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                        구역 · 주차 · 광/온도 환경
                      </div>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#475569]">구역</span>
                        <select
                          value={formState.zone_id}
                          onChange={(e) => handleTab1ZoneWeekChange(e.target.value, formState.week_no)}
                          className="w-full px-3 py-2 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                        >
                          {['Zone_A', 'Zone_B', 'Zone_C', 'Zone_D', 'Zone_E'].map((z) => (
                            <option key={z} value={z}>
                              {z}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#475569]">주차 (1~52)</span>
                        <input
                          type="number"
                          step={1}
                          min={1}
                          max={52}
                          value={formState.week_no}
                          onChange={(e) =>
                            handleTab1ZoneWeekChange(formState.zone_id, Number(e.target.value))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                        />
                      </label>
                      {(
                        [
                          { key: 'dli_daily', label: '일일 DLI (mol/m²/d)', min: 0, max: 60, step: 0.1 },
                          { key: 't_mean', label: '24시간 평균온도 (°C)', min: 5, max: 40, step: 0.1 },
                          { key: 't_day', label: '주간온도 (°C)', min: 5, max: 45, step: 0.1 },
                          { key: 't_night', label: '야간온도 (°C)', min: 5, max: 35, step: 0.1 },
                        ] as const
                      ).map((field) => (
                        <SyncedRangeField
                          key={field.key}
                          label={field.label}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={formState[field.key]}
                          onChange={(val) => handleTab1SourceChange(field.key, val)}
                        />
                      ))}
                    </div>

                    {/* Group 2 */}
                    <div className="space-y-3">
                      <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                        대기 수분 · 작물 생육 지표
                      </div>
                      {(
                        [
                          { key: 'vpd_mean', label: '평균 VPD (kPa)', min: 0, max: 5, step: 0.05 },
                          { key: 'vpd_max', label: '최고 VPD max (kPa)', min: 0, max: 6, step: 0.05 },
                          { key: 'rh_mean', label: '평균 상대습도 (%)', min: 20, max: 100, step: 0.5 },
                          { key: 'fruit_load', label: '착과수 (개/m²)', min: 0, max: 200, step: 1 },
                          { key: 't_leaf', label: '작물 엽온 (°C)', min: 5, max: 45, step: 0.1 },
                          { key: 'cwsi', label: '수분 스트레스 지수 (CWSI)', min: 0, max: 1, step: 0.01 },
                        ] as const
                      ).map((field) => (
                        <SyncedRangeField
                          key={field.key}
                          label={field.label}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={formState[field.key]}
                          onChange={(val) => handleTab1SourceChange(field.key, val)}
                        />
                      ))}
                    </div>

                    {/* Group 3 */}
                    <div className="space-y-3">
                      <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                        근권 배액 · 줄기 · 수확량
                      </div>
                      {(
                        [
                          { key: 'vwc', label: '슬래브 수분함량 VWC (%)', min: 20, max: 95, step: 0.5 },
                          { key: 'drainage_rate', label: '배액율 (%)', min: 0, max: 80, step: 0.5 },
                          { key: 'y_actual', label: '실제수확량 (kg/m²)', min: 0, max: 15, step: 0.05 },
                          { key: 'y_target', label: '목표수확량 (kg/m²)', min: 0, max: 15, step: 0.05 },
                          { key: 'stem_diameter', label: '줄기직경 (mm)', min: 4, max: 25, step: 0.1 },
                          { key: 'stem_shrinkage', label: '줄기 수축량 (mm)', min: 0, max: 3, step: 0.05 },
                        ] as const
                      ).map((field) => (
                        <SyncedRangeField
                          key={field.key}
                          label={field.label}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={formState[field.key]}
                          onChange={(val) => handleTab1SourceChange(field.key, val)}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Collapsible 4.2 Steering 8 Fields with Live Auto-Derivation */}
                  {(() => {
                    const manualCount = TAB1_STEERING_8_KEYS.filter(
                      (k) => tab1ManualOverrides[k]
                    ).length;
                    return (
                      <div className="border border-[#bfdbfe] rounded-xl overflow-hidden bg-[#f8fafc]">
                        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[#eff6ff]/70">
                          <button
                            type="button"
                            onClick={() => setShowTab1SteeringFields((prev) => !prev)}
                            className="flex items-center gap-2 text-xs font-bold text-[#1e3a8a] hover:text-[#2563eb] transition-colors cursor-pointer"
                          >
                            <Sprout className="w-3.5 h-3.5 text-[#2563eb]" />
                            <span>4.2 생육 조향 실측 지표 (8종 · 실시간 자동 연산 연동)</span>
                            <ChevronDown
                              className={`w-4 h-4 transition-transform ${showTab1SteeringFields ? 'rotate-180' : ''}`}
                            />
                          </button>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono-num text-[#334155] bg-white border border-[#cbd5e1] rounded-md px-2 py-0.5">
                              증산 {formState.transpiration_daily.toFixed(2)} · 드라이백{' '}
                              {formState.night_dryback_pct.toFixed(1)}% · 일일Pn{' '}
                              {formState.cum_pn_daily.toFixed(1)} · 질소{' '}
                              {formState.n_supply_daily.toFixed(1)}
                            </span>
                            <span
                              className={`font-semibold px-2 py-0.5 rounded-md border ${
                                manualCount > 0
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-blue-50 text-[#1d4ed8] border-[#bfdbfe]'
                              }`}
                            >
                              {manualCount > 0
                                ? `수동 고정 ${manualCount}개 · 나머지 자동연동`
                                : '전체 실시간 자동연동'}
                            </span>
                            <button
                              type="button"
                              onClick={handleTab1ResetSteeringAuto}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#93c5fd] bg-white hover:bg-[#eff6ff] text-[#1d4ed8] font-bold transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              실시간 자동 연산값 적용/초기화
                            </button>
                          </div>
                        </div>
                        {showTab1SteeringFields && (
                          <div className="p-4 border-t border-[#e2e8f0] bg-white grid grid-cols-1 md:grid-cols-3 gap-5">
                            <div className="space-y-3">
                              <SyncedRangeField
                                label={`일일 증산량 transpiration_daily (L/m²/d)${tab1ManualOverrides.transpiration_daily ? ' [수동]' : ''}`}
                                min={0}
                                max={12}
                                step={0.05}
                                value={formState.transpiration_daily}
                                onChange={(val) => handleTab1SteeringChange('transpiration_daily', val)}
                              />
                              <SyncedRangeField
                                label={`야간 드라이백 night_dryback_pct (%)${tab1ManualOverrides.night_dryback_pct ? ' [수동]' : ''}`}
                                min={0}
                                max={35}
                                step={0.5}
                                value={formState.night_dryback_pct}
                                onChange={(val) => handleTab1SteeringChange('night_dryback_pct', val)}
                              />
                              <SyncedRangeField
                                label={`개화화방 거리 truss_dist_cm (cm)${tab1ManualOverrides.truss_dist_cm ? ' [수동]' : ''}`}
                                min={5}
                                max={35}
                                step={0.5}
                                value={formState.truss_dist_cm}
                                onChange={(val) => handleTab1SteeringChange('truss_dist_cm', val)}
                              />
                            </div>
                            <div className="space-y-3">
                              <SyncedRangeField
                                label={`엽색 SPAD (leaf_spad)${tab1ManualOverrides.leaf_spad ? ' [수동]' : ''}`}
                                min={15}
                                max={75}
                                step={0.5}
                                value={formState.leaf_spad}
                                onChange={(val) => handleTab1SteeringChange('leaf_spad', val)}
                              />
                              <SyncedRangeField
                                label={`일일 순광합성 적산 cum_pn_daily${tab1ManualOverrides.cum_pn_daily ? ' [수동]' : ''}`}
                                min={0}
                                max={50}
                                step={0.5}
                                value={formState.cum_pn_daily}
                                onChange={(val) => handleTab1SteeringChange('cum_pn_daily', val)}
                              />
                              <SyncedRangeField
                                label={`일일 질소 공급량 n_supply_daily${tab1ManualOverrides.n_supply_daily ? ' [수동]' : ''}`}
                                min={0}
                                max={50}
                                step={0.5}
                                value={formState.n_supply_daily}
                                onChange={(val) => handleTab1SteeringChange('n_supply_daily', val)}
                              />
                            </div>
                            <div className="space-y-3">
                              <label className="block space-y-1">
                                <span className="text-xs font-semibold text-[#475569]">
                                  상부 엽자세 leaf_posture_code
                                  {tab1ManualOverrides.leaf_posture_code ? ' [수동]' : ''}
                                </span>
                                <select
                                  value={formState.leaf_posture_code}
                                  onChange={(e) =>
                                    handleTab1SteeringChange('leaf_posture_code', Number(e.target.value))
                                  }
                                  className="w-full px-3 py-2 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                                >
                                  <option value={0}>STANDBY/O(수평 · 0)</option>
                                  <option value={-1}>UP(상향 · -1)</option>
                                  <option value={1}>DOWN(하향 · +1)</option>
                                </select>
                              </label>
                              <label className="block space-y-1">
                                <span className="text-xs font-semibold text-[#475569]">
                                  이전 조향 단계 current_stage
                                  {tab1ManualOverrides.current_stage ? ' [수동]' : ''}
                                </span>
                                <select
                                  value={formState.current_stage}
                                  onChange={(e) =>
                                    handleTab1SteeringChange(
                                      'current_stage',
                                      normalizeSteeringStage(e.target.value)
                                    )
                                  }
                                  className="w-full px-3 py-2 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                                >
                                  {(['STANDBY', 'VEG_1', 'VEG_2', 'GEN_1', 'GEN_2'] as const).map(
                                    (stg) => (
                                      <option key={stg} value={stg}>
                                        {stg}
                                      </option>
                                    )
                                  )}
                                </select>
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-sm transition-colors shadow-sm cursor-pointer"
                  >
                    데이터 저장 및 자동 연산 실행
                  </button>
                </form>
              </section>
            )}

            {/* TAB 2: 4.2 생육 조향 자율 판단 및 제어 */}
            {activeTab === 'tab2' && (
              <section className="bg-white border-[1.5px] border-[#bfdbfe] rounded-b-2xl rounded-tr-2xl p-6 shadow-xs space-y-5 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#eff6ff]">
                  <h2 className="text-lg font-bold text-[#0f172a]">
                    4.2 생육 조향(Crop Steering) 자율 판단 및 제어
                  </h2>
                  <span className="text-xs font-semibold text-[#2563eb]">
                    GBI 5대 지표 · 5대 레버 처방 · C/N율 강도·종료 · T/R 안전 인터락
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                  Tab 1 또는 통합 DB의 공통 생육·환경 변수(<code className="font-mono-num">zone_id, week_no, dli_daily, t_mean, t_day, t_night, vpd_mean, vwc, stem_diameter, fruit_load, tr_index, cum_pn_8w</code>)를
                  자동 연계해 <strong>GBI 생육 밸런스</strong>, <strong>5대 조향 레버 목표</strong>, <strong>C/N율 기반 강도/종료 판정</strong> 및{' '}
                  <code className="font-mono-num">steering_plan.json</code>을 생성합니다.
                </p>

                {/* Zone & Week Selectors with Global Session Sync */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#475569]">조향 대상 구역 선택 (전역 세션 연동)</span>
                    <select
                      value={steerZone}
                      onChange={(e) => {
                        const z = e.target.value;
                        const zWeeks = rows.filter((r) => r.zone_id === z).map((r) => r.week_no).sort((a, b) => a - b);
                        const nextW = zWeeks.includes(currentSteerWeek) ? currentSteerWeek : (zWeeks[zWeeks.length - 1] ?? 1);
                        setSteerZone(z);
                        setSteerWeek(nextW);
                        syncActiveTarget(z, nextW, rows, true);
                        setTab2Message(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a]"
                    >
                      {allZones.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#475569]">조향 진단 주차 선택 (전역 세션 연동)</span>
                    <select
                      value={currentSteerWeek}
                      onChange={(e) => {
                        const w = Number(e.target.value);
                        setSteerWeek(w);
                        syncActiveTarget(steerZone, w, rows, true);
                        setTab2Message(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a] tabular-nums"
                    >
                      {steerAvailableWeeks.map((w) => (
                        <option key={w} value={w}>
                          {w}주차
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Collapsible Calibration Panel */}
                <div className="border border-[#e2e8f0] rounded-xl overflow-hidden bg-[#f8fafc]">
                  <button
                    type="button"
                    onClick={() => setShowSteeringCalib((prev) => !prev)}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-bold text-[#1e3a8a] hover:bg-[#eff6ff] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563eb]" />
                      4.2 조향 캘리브레이션 설정 (crop_steering_calib.json)
                    </span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showSteeringCalib ? 'rotate-180' : ''}`} />
                  </button>
                  {showSteeringCalib && (
                    <div className="p-4 border-t border-[#e2e8f0] bg-white space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        {(
                          [
                            { key: 'stem', label: '줄기직경 가중치' },
                            { key: 'transpiration', label: '증산량 가중치' },
                            { key: 'dryback', label: '드라이백 가중치' },
                            { key: 'truss_leaf', label: '화방·엽자세 가중치' },
                            { key: 'spad', label: '엽색 SPAD 가중치' },
                          ] as const
                        ).map((w) => (
                          <label key={w.key} className="block space-y-1">
                            <span className="text-[11px] font-semibold text-[#475569]">{w.label}</span>
                            <input
                              type="number"
                              step={0.05}
                              min={0}
                              max={1}
                              value={steeringCalib.weights[w.key]}
                              onChange={(e) =>
                                setSteeringCalib((prev) => ({
                                  ...prev,
                                  weights: { ...prev.weights, [w.key]: Number(e.target.value) },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-xs font-mono-num"
                            />
                          </label>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-[#475569]">C/N 정상 하한</span>
                          <input
                            type="number"
                            step={0.05}
                            value={steeringCalib.cn_band.min}
                            onChange={(e) =>
                              setSteeringCalib((prev) => ({
                                ...prev,
                                cn_band: { ...prev.cn_band, min: Number(e.target.value) },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-xs font-mono-num"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-[#475569]">C/N 정상 상한</span>
                          <input
                            type="number"
                            step={0.05}
                            value={steeringCalib.cn_band.max}
                            onChange={(e) =>
                              setSteeringCalib((prev) => ({
                                ...prev,
                                cn_band: { ...prev.cn_band, max: Number(e.target.value) },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-xs font-mono-num"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-[#475569]">T/R 안전 인터락 하한</span>
                          <input
                            type="number"
                            step={0.1}
                            value={steeringCalib.guardrails.tr_index_min}
                            onChange={(e) =>
                              setSteeringCalib((prev) => ({
                                ...prev,
                                guardrails: { ...prev.guardrails, tr_index_min: Number(e.target.value) },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-xs font-mono-num"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([JSON.stringify(steeringCalib, null, 2)], {
                              type: 'application/json;charset=utf-8;',
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'crop_steering_calib.json';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-[#eff6ff] hover:bg-[#dbeafe] text-[#1d4ed8] border border-[#bfdbfe] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          crop_steering_calib.json
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Linked Common DB Variables Bar */}
                {steerBaseRow && (
                  <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3.5 py-2.5 text-xs text-[#334155] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                    <strong className="text-[#0f172a]">
                      DB 공통 변수 자동 연계 ([{steerZone}] {currentSteerWeek}주차):
                    </strong>
                    <code className="font-mono-num">dli_daily={steerBaseRow.dli_daily.toFixed(1)}</code>
                    <code className="font-mono-num">
                      t_mean={steerBaseRow.t_mean.toFixed(1)}°C (주 {steerBaseRow.t_day.toFixed(1)} / 야 {steerBaseRow.t_night.toFixed(1)})
                    </code>
                    <code className="font-mono-num">vpd_mean={steerBaseRow.vpd_mean.toFixed(2)} kPa</code>
                    <code className="font-mono-num">vwc={steerBaseRow.vwc.toFixed(1)}%</code>
                    <code className="font-mono-num">cwsi={steerBaseRow.cwsi.toFixed(2)}</code>
                    <code className="font-mono-num">stem_diameter={steerBaseRow.stem_diameter.toFixed(2)} mm</code>
                    <code className="font-mono-num">fruit_load={steerBaseRow.fruit_load.toFixed(1)}</code>
                    <code className="font-mono-num">cum_pn_8w={steerBaseRow.cum_pn_8w.toFixed(1)}</code>
                    <code className="font-mono-num">tr_index={steerBaseRow.tr_index.toFixed(3)}</code>
                  </div>
                )}

                {/* Slider simulation guidance & Reset to DB button */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#eff6ff] border border-[#bfdbfe] rounded-xl px-3.5 py-2">
                  <span className="text-xs text-[#1e3a8a] font-medium">
                    DB 저장 실측값을 기본으로 불러오며, 아래 슬라이더를 움직여 GBI·조향 단계·5대 레버 처방을 실시간으로 시뮬레이션할 수 있습니다.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (steerBaseRow) {
                        loadSteeringInputsFromRow(steerBaseRow);
                        setTab2Message(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-[#dbeafe] text-[#1d4ed8] border border-[#bfdbfe] transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    DB 실측값으로 초기화
                  </button>
                </div>

                {/* 3-Column Sliders + Steppers for GBI & C/N & EC/Screen */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="space-y-3">
                    <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                      GBI 형태 지표 (가중치 0.50 · 슬라이더+스테퍼)
                    </div>
                    {(
                      [
                        {
                          key: 'stem_diameter' as const,
                          label: '줄기 직경 stem_diameter (mm · 30%)',
                          min: 4.0,
                          max: 25.0,
                          step: 0.1,
                        },
                        {
                          key: 'truss_dist_cm' as const,
                          label: '개화화방 거리 truss_dist_cm (cm · 10% 연계)',
                          min: 5.0,
                          max: 35.0,
                          step: 0.5,
                        },
                      ] as const
                    ).map((s) => (
                      <SyncedRangeField
                        key={s.key}
                        label={s.label}
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={steerInputs[s.key]}
                        onChange={(val) => setSteerInputs({ ...steerInputs, [s.key]: val })}
                      />
                    ))}
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#475569]">상부 엽자세 leaf_posture_code</span>
                      <select
                        value={steerInputs.leaf_posture_code}
                        onChange={(e) =>
                          setSteerInputs({ ...steerInputs, leaf_posture_code: Number(e.target.value) })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold"
                      >
                        <option value={0}>STANDBY/O(수평 · 0)</option>
                        <option value={-1}>UP(상향 · -1/생식)</option>
                        <option value={1}>DOWN(하향 · +1/영양)</option>
                      </select>
                    </label>
                    <SyncedRangeField
                      label="엽색 지수 leaf_spad (SPAD · 10%)"
                      min={15}
                      max={75}
                      step={0.5}
                      value={steerInputs.leaf_spad}
                      onChange={(val) => setSteerInputs({ ...steerInputs, leaf_spad: val })}
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                      GBI 대사 · 보호 지표 (가중치 0.50 · 슬라이더+스테퍼)
                    </div>
                    {(
                      [
                        {
                          key: 'transpiration_daily' as const,
                          label: '일일 증산량 transpiration_daily (L/m²/d · 25%)',
                          min: 0.0,
                          max: 12.0,
                          step: 0.1,
                        },
                        {
                          key: 'night_dryback_pct' as const,
                          label: '야간 드라이백 night_dryback_pct (% · 25%)',
                          min: 0.0,
                          max: 35.0,
                          step: 0.5,
                        },
                        {
                          key: 'vwc' as const,
                          label: '현재 슬래브 VWC (%)',
                          min: 20.0,
                          max: 95.0,
                          step: 0.5,
                        },
                        {
                          key: 'tr_index' as const,
                          label: 'T/R 균형 지수 tr_index (보호 기준)',
                          min: 0.5,
                          max: 6.0,
                          step: 0.05,
                        },
                        {
                          key: 'cwsi' as const,
                          label: '수분 스트레스 지수 cwsi (보호 기준)',
                          min: 0.0,
                          max: 1.0,
                          step: 0.01,
                        },
                      ] as const
                    ).map((s) => (
                      <SyncedRangeField
                        key={s.key}
                        label={s.label}
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={steerInputs[s.key]}
                        onChange={(val) => setSteerInputs({ ...steerInputs, [s.key]: val })}
                      />
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                      C/N율 · 이전 단계 · EC · 스크린
                    </div>
                    {(
                      [
                        {
                          key: 'cum_pn_daily' as const,
                          label: '일일 순광합성 적산 cum_pn_daily',
                          min: 0.0,
                          max: 50.0,
                          step: 0.5,
                        },
                        {
                          key: 'n_supply_daily' as const,
                          label: '일일 질소 공급량 n_supply_daily',
                          min: 0.0,
                          max: 50.0,
                          step: 0.5,
                        },
                      ] as const
                    ).map((s) => (
                      <SyncedRangeField
                        key={s.key}
                        label={s.label}
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={steerInputs[s.key]}
                        onChange={(val) => setSteerInputs({ ...steerInputs, [s.key]: val })}
                      />
                    ))}
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#475569]">이전 조향 단계 current_stage</span>
                      <select
                        value={steerInputs.current_stage}
                        onChange={(e) =>
                          setSteerInputs({
                            ...steerInputs,
                            current_stage: normalizeSteeringStage(e.target.value),
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold"
                      >
                        {(['STANDBY', 'VEG_1', 'VEG_2', 'GEN_1', 'GEN_2'] as const).map((stg) => (
                          <option key={stg} value={stg}>
                            {stg}
                          </option>
                        ))}
                      </select>
                    </label>
                    {(
                      [
                        { key: 'feed_ec' as const, label: '공급 EC (feed_ec, dS/m)', min: 0.5, max: 6.0, step: 0.1 },
                        { key: 'drain_ec' as const, label: '배액 EC (drain_ec, dS/m)', min: 0.5, max: 8.0, step: 0.1 },
                        { key: 'screen1_pct' as const, label: '1차 스크린 (%)', min: 0, max: 100, step: 1 },
                        { key: 'screen2_pct' as const, label: '2차 스크린 (%)', min: 0, max: 100, step: 1 },
                      ] as const
                    ).map((s) => (
                      <SyncedRangeField
                        key={s.key}
                        label={s.label}
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={steerInputs[s.key]}
                        onChange={(val) => setSteerInputs({ ...steerInputs, [s.key]: val })}
                      />
                    ))}
                  </div>
                </div>

                {/* Step 1: GBI 5-Indicator Diagnosis */}
                <div className="space-y-3 pt-2 border-t border-[#eff6ff]">
                  <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                    [1단계] GBI 5대 지표 진단 (gbi_score = 0.30·D + 0.25·T + 0.25·W + 0.10·A + 0.10·C)
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1.45fr] gap-5 items-start">
                    {(() => {
                      const stagePalette: Record<string, { bg: string; color: string; label: string }> = {
                        GEN_2: { bg: '#fef2f2', color: '#dc2626', label: 'GEN_2 (강한 생식 조향)' },
                        GEN_1: { bg: '#fffbeb', color: '#d97706', label: 'GEN_1 (1단계 생식 조향)' },
                        STANDBY: { bg: '#eff6ff', color: '#2563eb', label: 'STANDBY (균형 유지 / 종료)' },
                        VEG_1: { bg: '#ecfeff', color: '#0284c7', label: 'VEG_1 (1단계 영양 조향)' },
                        VEG_2: { bg: '#eff6ff', color: '#1d4ed8', label: 'VEG_2 (강한 영양 조향)' },
                      };
                      const stInfo = stagePalette[steerResult.steering_stage];
                      return (
                        <div
                          className="rounded-xl p-4 border"
                          style={{
                            backgroundColor: stInfo.bg,
                            borderColor: `${stInfo.color}44`,
                            borderLeftWidth: '5px',
                            borderLeftColor: stInfo.color,
                          }}
                        >
                          <div className="text-xs font-bold text-[#475569]">
                            최종 생육 밸런스 지수 (gbi_score) &amp; 조향 단계
                          </div>
                          <div className="flex flex-wrap items-center gap-2.5 mt-1.5">
                            <span
                              className="text-2xl font-extrabold font-mono-num"
                              style={{ color: stInfo.color }}
                            >
                              {steerResult.gbi_score >= 0 ? '+' : ''}
                              {steerResult.gbi_score.toFixed(4)}
                            </span>
                            <span
                              className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                              style={{ backgroundColor: stInfo.color }}
                            >
                              {stInfo.label}
                            </span>
                          </div>
                          <div className="text-xs text-[#475569] mt-1.5">
                            단계 전이: <code className="font-mono-num font-bold text-[#0f172a]">{steerInputs.current_stage}</code> →{' '}
                            <code className="font-mono-num font-bold text-[#1d4ed8]">{steerResult.steering_stage}</code>
                          </div>
                          <div className="text-xs font-semibold text-[#0f172a] mt-1.5">
                            진단 소견: {steerResult.tendency_label}
                          </div>
                        </div>
                      );
                    })()}

                    <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                      <table className="w-full text-xs">
                        <thead className="bg-[#f1f5f9] text-[#0f172a]">
                          <tr>
                            <th className="px-3 py-2 text-left font-bold">지표</th>
                            <th className="px-3 py-2 text-right font-bold">가중치</th>
                            <th className="px-3 py-2 text-right font-bold">편차 점수 (-0.5~+0.5)</th>
                            <th className="px-3 py-2 text-right font-bold">가중 기여</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                          {[
                            { name: 'D · 줄기 직경 (stem_diameter)', w: steeringCalib.weights.stem, s: steerResult.gbi_stem_score },
                            { name: 'T · 일일 증산량 (transpiration_daily)', w: steeringCalib.weights.transpiration, s: steerResult.gbi_transp_score },
                            { name: 'W · 야간 드라이백 (night_dryback_pct)', w: steeringCalib.weights.dryback, s: steerResult.gbi_dryback_score },
                            { name: 'A · 화방거리·엽자세 (truss_dist_cm, posture)', w: steeringCalib.weights.truss_leaf, s: steerResult.gbi_truss_leaf_score },
                            { name: 'C · 엽색 SPAD (leaf_spad)', w: steeringCalib.weights.spad, s: steerResult.gbi_spad_score },
                          ].map((g) => (
                            <tr key={g.name} className="hover:bg-[#f8fafc]">
                              <td className="px-3 py-1.5 text-left font-medium text-[#0f172a]">{g.name}</td>
                              <td className="px-3 py-1.5 text-right font-mono-num">{g.w.toFixed(2)}</td>
                              <td className="px-3 py-1.5 text-right font-mono-num font-bold text-[#1d4ed8]">
                                {g.s >= 0 ? '+' : ''}
                                {g.s.toFixed(3)}
                              </td>
                              <td className="px-3 py-1.5 text-right font-mono-num">
                                {(g.w * g.s) >= 0 ? '+' : ''}
                                {(g.w * g.s).toFixed(4)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Step 2 & Step 3: 5 Levers + C/N & Guardrail */}
                <div className="space-y-3 pt-2 border-t border-[#eff6ff]">
                  <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                    [2단계] 5대 조향 레버 목표 처방 &amp; [3단계] C/N율 강도·종료 판정
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5 items-start">
                    <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                      <table className="w-full text-xs">
                        <thead className="bg-[#f1f5f9] text-[#0f172a]">
                          <tr>
                            <th className="px-3 py-2 text-left font-bold">조향 레버</th>
                            <th className="px-3 py-2 text-right font-bold">현재값</th>
                            <th className="px-3 py-2 text-right font-bold text-[#1d4ed8] bg-[#dbeafe]">처방 목표값</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                          {(() => {
                            const dbTMean = steerBaseRow?.t_mean ?? 20.0;
                            const dbTDay = steerBaseRow?.t_day ?? dbTMean + 3.0;
                            const dbTNight = steerBaseRow?.t_night ?? dbTMean - 3.0;
                            const dbDli = steerBaseRow?.dli_daily ?? 25.0;
                            const currRtr = (dbDli * 10) / Math.max(dbTMean, 1);
                            return [
                              {
                                lever: '1. 주야간 온도교차 (dif_temp / t_day · t_night)',
                                curr: `${(dbTDay - dbTNight).toFixed(2)}°C (${dbTDay.toFixed(1)}/${dbTNight.toFixed(1)})`,
                                target: `${steerResult.target_dif_temp.toFixed(2)}°C (${steerResult.target_t_day.toFixed(1)}/${steerResult.target_t_night.toFixed(1)})`,
                              },
                              {
                                lever: '2. 근권 수분함량 (vwc)',
                                curr: `${steerInputs.vwc.toFixed(1)}%`,
                                target: `${steerResult.target_vwc.toFixed(1)}%`,
                              },
                              {
                                lever: '3. 야간 드라이백 (night_dryback_pct)',
                                curr: `${steerInputs.night_dryback_pct.toFixed(1)}%`,
                                target: `${steerResult.target_night_dryback_pct.toFixed(1)}%`,
                              },
                              {
                                lever: '4. 양액·배액 EC (feed_ec / drain_ec)',
                                curr: `${steerInputs.feed_ec.toFixed(2)} / ${steerInputs.drain_ec.toFixed(2)} dS/m`,
                                target: `${steerResult.target_feed_ec.toFixed(2)} / ${steerResult.target_drain_ec.toFixed(2)} dS/m`,
                              },
                              {
                                lever: '5. 스크린·광온비 (screen1_pct · screen2_pct · rtr)',
                                curr: `${steerInputs.screen1_pct.toFixed(0)}% · ${steerInputs.screen2_pct.toFixed(0)}% · ${currRtr.toFixed(2)}`,
                                target: `${steerResult.target_screen1_pct.toFixed(1)}% · ${steerResult.target_screen2_pct.toFixed(1)}% · ${steerResult.target_rtr.toFixed(2)}`,
                              },
                            ];
                          })().map((lv) => (
                            <tr key={lv.lever} className="hover:bg-[#f8fafc]">
                              <td className="px-3 py-2 text-left font-medium text-[#0f172a]">{lv.lever}</td>
                              <td className="px-3 py-2 text-right font-mono-num text-[#475569]">{lv.curr}</td>
                              <td className="px-3 py-2 text-right font-mono-num font-bold text-[#1d4ed8] bg-[#eff6ff]">
                                {lv.target}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-3">
                      {(() => {
                        const cnOk =
                          steerResult.cn_ratio >= steeringCalib.cn_band.min &&
                          steerResult.cn_ratio <= steeringCalib.cn_band.max;
                        return (
                          <div
                            className={`rounded-xl p-3.5 border border-l-4 text-xs ${
                              cnOk
                                ? 'bg-[#eff6ff] border-[#bfdbfe] border-l-[#2563eb]'
                                : 'bg-[#fffbeb] border-[#fde68a] border-l-[#d97706]'
                            }`}
                          >
                            <div className="font-bold text-[#0f172a] mb-1">
                              탄질균형(C/N) 기반 조향 강도·복귀 판정 (<code className="font-mono-num">cn_ratio = {steerResult.cn_ratio.toFixed(3)}</code> · 활성:{' '}
                              <code className="font-mono-num">{String(steerResult.steering_active)}</code>)
                            </div>
                            <p className="text-[#334155] leading-relaxed">{steerResult.cn_status}</p>
                          </div>
                        );
                      })()}

                      <div
                        className={`rounded-xl p-3.5 border text-xs ${
                          steerResult.guardrail_triggered
                            ? 'bg-[#fef2f2] border-[#fecaca]'
                            : 'bg-[#f8fafc] border-[#cbd5e1]'
                        }`}
                      >
                        <div className="font-bold text-[#0f172a] mb-1">
                          지상부-뿌리 균형 보호 상태 (T/R율: <code className="font-mono-num">tr_index = {steerInputs.tr_index.toFixed(3)}</code>)
                        </div>
                        <p className="text-[#334155] leading-relaxed">{steerResult.steering_guardrail}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {tab2Message && (
                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl px-4 py-3 text-sm font-semibold text-[#1e3a8a] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{tab2Message}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveSteeringToDb}
                    className="py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-sm transition-colors shadow-sm"
                  >
                    4.2 생육 조향 결과 통합 DB 저장
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const payload = {
                        schema_version: '4.8.1',
                        source_app: 'crop_steering_4_2',
                        zone_id: steerZone,
                        week_no: currentSteerWeek,
                        timestamp: new Date().toISOString().slice(0, 19),
                        current_stage: steerInputs.current_stage,
                        steering_stage: steerResult.steering_stage,
                        steering_active: steerResult.steering_active,
                        steering_gain: steerResult.steering_gain,
                        gbi_score: steerResult.gbi_score,
                        gbi_components: {
                          gbi_stem_score: steerResult.gbi_stem_score,
                          gbi_transp_score: steerResult.gbi_transp_score,
                          gbi_dryback_score: steerResult.gbi_dryback_score,
                          gbi_truss_leaf_score: steerResult.gbi_truss_leaf_score,
                          gbi_spad_score: steerResult.gbi_spad_score,
                        },
                        rtr: steerResult.target_rtr,
                        cn_ratio: steerResult.cn_ratio,
                        tr_index: Number(steerInputs.tr_index.toFixed(3)),
                        dif_temp: steerResult.target_dif_temp,
                        levers: {
                          t_day: steerResult.target_t_day,
                          t_night: steerResult.target_t_night,
                          vwc: steerResult.target_vwc,
                          night_dryback_pct: steerResult.target_night_dryback_pct,
                          feed_ec: steerResult.target_feed_ec,
                          drain_ec: steerResult.target_drain_ec,
                          screen1_pct: steerResult.target_screen1_pct,
                          screen2_pct: steerResult.target_screen2_pct,
                        },
                        guardrail: steerResult.steering_guardrail,
                      };
                      const blob = new Blob([JSON.stringify(payload, null, 2)], {
                        type: 'application/json;charset=utf-8;',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'steering_plan.json';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#eff6ff] hover:bg-[#dbeafe] text-[#1d4ed8] border border-[#bfdbfe] font-bold text-sm transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    조향 처방 교환 JSON 다운로드 (steering_plan.json)
                  </button>
                </div>
              </section>
            )}

            {/* TAB 3: 일괄 파일 업로드 및 연산 */}
            {activeTab === 'tab3' && (
              <section className="bg-white border-[1.5px] border-[#bfdbfe] rounded-b-2xl rounded-tr-2xl p-6 shadow-xs space-y-5 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#eff6ff]">
                  <h2 className="text-lg font-bold text-[#0f172a]">
                    CSV 파일 일괄 업로드 및 4.8.1절 자동 연산
                  </h2>
                  <span className="text-xs font-semibold text-[#2563eb]">Batch ETL Pipeline</span>
                </div>

                <p className="text-sm text-[#475569] leading-relaxed">
                  스마트팜 센서 및 생육 측정 원천 데이터가 담긴 CSV 파일을 업로드하면,{' '}
                  <strong className="text-[#0f172a]">마스터 변수코드 정규화 및 4.8.1절 공식</strong>과{' '}
                  <strong className="text-[#0f172a]">4.2 생육 조향 실측 8종</strong>(
                  <code className="font-mono-num text-xs">
                    transpiration_daily, night_dryback_pct, truss_dist_cm, leaf_posture_code, leaf_spad, cum_pn_daily, n_supply_daily, current_stage
                  </code>{' '}
                  — 누락 시 파생 공식·기본값 자동 보완)이 일괄 연산되어 통합 DB에 반영됩니다.
                </p>

                <div className="border-2 border-dashed border-[#93c5fd] bg-[#f8fafc] rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <FileSpreadsheet className="w-8 h-8 text-[#2563eb] shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-[#0f172a]">
                        {uploadedFileName ? uploadedFileName : '원천 데이터 CSV 파일을 선택하세요'}
                      </div>
                      <div className="text-xs text-[#475569]">
                        필수: zone_id, week_no, dli_daily, t_mean, vpd_mean, fruit_load, y_actual, y_target / 선택(4.2 조향 8종): transpiration_daily, night_dryback_pct, truss_dist_cm, leaf_posture_code, leaf_spad, cum_pn_daily, n_supply_daily, current_stage
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleLoadSampleUpload}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#eff6ff] hover:bg-[#dbeafe] text-[#0f172a] transition-colors whitespace-nowrap"
                    >
                      샘플 24주 불러오기
                    </button>
                    <label className="px-4 py-2 rounded-lg text-xs font-bold bg-[#2563eb] hover:bg-[#1d4ed8] text-white cursor-pointer transition-colors whitespace-nowrap">
                      파일 선택
                      <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
                    </label>
                  </div>
                </div>

                {tab3Message && (
                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl px-4 py-3 text-sm font-semibold text-[#1e3a8a] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{tab3Message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tab2')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#2563eb] hover:bg-[#1d4ed8] text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Tab 2 생육 조향으로 이동</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {uploadedPreview.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs font-bold text-[#0f172a]">
                      <span>업로드된 원천 데이터 미리보기</span>
                      <span className="text-[#2563eb]">총 {uploadedPreview.length}행</span>
                    </div>
                    <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl max-h-64">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#f1f5f9] text-[#0f172a] sticky top-0">
                          <tr>
                            {Object.keys(uploadedPreview[0]).map((col) => (
                              <th key={col} className="px-3 py-2 font-bold whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                          {uploadedPreview.slice(0, 12).map((row, i) => (
                            <tr key={i} className="hover:bg-[#f8fafc]">
                              {Object.keys(uploadedPreview[0]).map((col) => (
                                <td key={col} className="px-3 py-2 whitespace-nowrap">
                                  {String(row[col] ?? '')}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div
                      className={`rounded-xl px-4 py-2.5 border text-xs font-medium flex items-center gap-2 ${
                        !tab3Computed
                          ? 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
                          : 'bg-[#eff6ff] border-[#bfdbfe] text-[#1e3a8a]'
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {!tab3Computed && <strong>[현재 DB 반영 대기 중] </strong>}
                        ※ 아래 <strong>'4.8.1절 공식 적용 및 자동 연산 실행'</strong> 버튼을 눌러야 통합 DB에 저장되고 Tab 2 생육 조향에 반영됩니다.
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleExecuteBatchCalc}
                      className="w-full py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-sm transition-colors"
                    >
                      4.8.1절 공식 적용 및 자동 연산 실행
                    </button>
                  </div>
                )}

                {tab3Computed && (
                  <div className="space-y-3 pt-2 border-t border-[#eff6ff]">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                      <span>핵심 연산 지표 요약 뷰</span>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-white text-[#475569] border border-[#cbd5e1]">
                          기본: 원천 입력
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
                          파란색: 4.8.1절 &amp; 4.2 조향 자동 연산 데이터
                        </span>
                      </div>
                    </div>
                    <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl max-h-72">
                      <table className="w-full text-xs text-right">
                        <thead className="bg-[#f1f5f9] text-[#0f172a] sticky top-0">
                          <tr>
                            {[
                              { key: 'zone_id', derived: false },
                              { key: 'week_no', derived: false },
                              { key: 'dli_daily', derived: false },
                              { key: 't_mean', derived: false },
                              { key: 'cum_pn_8w', derived: true },
                              { key: 'lagged_dli_7w', derived: true },
                              { key: 'w_avg', derived: true },
                              { key: 'tr_index', derived: true },
                              { key: 'y_actual', derived: false },
                              { key: 'swing_index', derived: true },
                              { key: 'gbi_score', derived: true },
                              { key: 'steering_stage', derived: true },
                            ].map((col) => (
                              <th
                                key={col.key}
                                className={`px-3 py-2 font-bold whitespace-nowrap first:text-left ${
                                  col.derived ? 'bg-[#dbeafe] text-[#1e40af]' : ''
                                }`}
                              >
                                {FACTOR_LABELS[col.key] ?? col.key}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                          {tab3Computed.map((r, idx) => (
                            <tr key={idx} className="hover:bg-[#f8fafc]">
                              <td className="px-3 py-2 text-left font-semibold">{r.zone_id}</td>
                              <td className="px-3 py-2">{r.week_no}</td>
                              <td className="px-3 py-2">{r.dli_daily}</td>
                              <td className="px-3 py-2">{r.t_mean}</td>
                              <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">
                                {r.cum_pn_8w}
                              </td>
                              <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">
                                {r.lagged_dli_7w}
                              </td>
                              <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">
                                {r.w_avg}
                              </td>
                              <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">
                                {r.tr_index}
                              </td>
                              <td className="px-3 py-2">{r.y_actual}</td>
                              <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-bold">
                                {r.swing_index === null ? '-' : `${r.swing_index.toFixed(2)}%`}
                              </td>
                              <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">
                                {r.gbi_score === null ? '-' : `${r.gbi_score >= 0 ? '+' : ''}${r.gbi_score.toFixed(3)}`}
                              </td>
                              <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-bold">
                                {r.steering_stage ?? '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: 통합 DB 조회 (4.8.1 연산 & 4.2 조향 이력 연계) */}
            {activeTab === 'tab4' && (
              <section className="bg-white border-[1.5px] border-[#bfdbfe] rounded-b-2xl rounded-tr-2xl p-6 shadow-xs space-y-4 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#eff6ff]">
                  <div>
                    <h2 className="text-lg font-bold text-[#0f172a]">
                      현재 저장된 스마트팜 통합 DB 조회 (4.8.1 연산 &amp; 4.2 조향 이력 연계)
                    </h2>
                    <p className="text-xs text-[#475569] mt-0.5">
                      smartfarm_yield_swing.db · 총 {rows.length.toLocaleString()}행 · 4.2 조향 이력 {steeredRows.length}건 · 수집 범위: 1 ~ {maxWeek}주차
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={dbSearchZone}
                      onChange={(e) => setDbSearchZone(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] text-xs font-semibold text-[#0f172a]"
                    >
                      <option value="ALL">전체 구역 ({rows.length}행)</option>
                      {allZones.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleDownloadDbCsv}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#2563eb] hover:bg-[#1d4ed8] text-white transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      CSV로 다운로드 (yield_swing_export.csv)
                    </button>
                  </div>
                </div>

                {steeredRows.length > 0 && (
                  <div className="space-y-2">
                    <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                      4.2 생육 조향 저장 이력 요약 (구역·주차별 상태 · 행 클릭 시 Tab 2로 연계)
                    </div>
                    <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl max-h-48">
                      <table className="w-full text-xs text-right">
                        <thead className="bg-[#f1f5f9] text-[#0f172a] sticky top-0">
                          <tr>
                            <th className="px-3 py-2 text-left font-bold">구역 ID</th>
                            <th className="px-3 py-2 font-bold">주차</th>
                            <th className="px-3 py-2 text-center font-bold">4.2 조향 단계</th>
                            <th className="px-3 py-2 text-center font-bold">활성</th>
                            <th className="px-3 py-2 font-bold">GBI 지수</th>
                            <th className="px-3 py-2 font-bold">C/N 균형 지수</th>
                            <th className="px-3 py-2 font-bold">T/R 균형 지수</th>
                            <th className="px-3 py-2 font-bold">DIF (°C)</th>
                            <th className="px-3 py-2 text-left font-bold">안전 인터락 상태</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                          {steeredRows
                            .filter((r) => dbSearchZone === 'ALL' || r.zone_id === dbSearchZone)
                            .map((r) => (
                              <tr
                                key={`st-${r.zone_id}-${r.week_no}`}
                                onClick={() => {
                                  syncActiveTarget(r.zone_id, r.week_no, rows, true);
                                  setActiveTab('tab2');
                                }}
                                className="hover:bg-[#eff6ff] cursor-pointer"
                              >
                                <td className="px-3 py-2 text-left font-bold text-[#0f172a]">{r.zone_id}</td>
                                <td className="px-3 py-2">{r.week_no}주차</td>
                                <td className="px-3 py-2 text-center">
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
                                    {r.steering_stage}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-center font-semibold">
                                  {r.steering_active ? '활성' : '종료(STANDBY)'}
                                </td>
                                <td className="px-3 py-2 font-mono-num font-bold text-[#1d4ed8]">
                                  {r.gbi_score !== null ? `${r.gbi_score >= 0 ? '+' : ''}${r.gbi_score.toFixed(3)}` : '-'}
                                </td>
                                <td className="px-3 py-2 font-mono-num">{r.cn_ratio !== null ? r.cn_ratio.toFixed(3) : '-'}</td>
                                <td className="px-3 py-2 font-mono-num">{r.tr_index.toFixed(3)}</td>
                                <td className="px-3 py-2 font-mono-num">{r.dif_temp.toFixed(2)}</td>
                                <td className="px-3 py-2 text-left text-[#475569]">{r.steering_guardrail ?? '-'}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-full bg-[#f8fafc] text-[#475569] border border-[#cbd5e1]">
                    기본: 원천 입력 데이터
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
                    파란색: 4.8.1절·4.2절 자동 연산/조향 데이터
                  </span>
                </div>

                <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl max-h-[460px]">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-[#f1f5f9] text-[#0f172a] sticky top-0 z-10">
                      <tr>
                        {[
                          { key: 'zone_id', derived: false },
                          { key: 'week_no', derived: false },
                          { key: 'dli_daily', derived: false },
                          { key: 't_mean', derived: false },
                          { key: 'dif_temp', derived: true },
                          { key: 'vpd_mean', derived: false },
                          { key: 'cum_pn_8w', derived: true },
                          { key: 'fruit_load', derived: false },
                          { key: 'fli', derived: true },
                          { key: 'tr_index', derived: true },
                          { key: 'gdd_8w', derived: true },
                          { key: 'w_avg', derived: true },
                          { key: 'y_actual', derived: false },
                          { key: 'y_target', derived: false },
                          { key: 'ma_3week', derived: true },
                          { key: 'swing_index', derived: true },
                          { key: 'steering_stage', derived: true },
                          { key: 'gbi_score', derived: true },
                          { key: 'cn_ratio', derived: true },
                          { key: 'grade_distribution', derived: true },
                        ].map((col) => (
                          <th
                            key={col.key}
                            className={`px-3 py-2.5 font-bold whitespace-nowrap first:text-left ${
                              col.derived ? 'bg-[#dbeafe] text-[#1e40af]' : ''
                            }`}
                          >
                            {FACTOR_LABELS[col.key] ?? col.key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                      {rows
                        .filter((r) => dbSearchZone === 'ALL' || r.zone_id === dbSearchZone)
                        .map((r, i) => (
                          <tr key={`${r.zone_id}-${r.week_no}-${i}`} className="hover:bg-[#f8fafc]">
                            <td className="px-3 py-2 text-left font-bold text-[#0f172a]">{r.zone_id}</td>
                            <td className="px-3 py-2">{r.week_no}</td>
                            <td className="px-3 py-2">{r.dli_daily}</td>
                            <td className="px-3 py-2">{r.t_mean}</td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.dif_temp}</td>
                            <td className="px-3 py-2">{r.vpd_mean}</td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.cum_pn_8w}</td>
                            <td className="px-3 py-2">{r.fruit_load}</td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.fli}</td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.tr_index}</td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.gdd_8w}</td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.w_avg}</td>
                            <td className="px-3 py-2 font-semibold">{r.y_actual}</td>
                            <td className="px-3 py-2">{r.y_target}</td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.ma_3week ?? '-'}</td>
                            <td
                              className={`px-3 py-2 bg-[#eff6ff] font-bold ${
                                r.swing_index !== null && Math.abs(r.swing_index) >= 20
                                  ? 'text-[#b91c1c]'
                                  : 'text-[#1d4ed8]'
                              }`}
                            >
                              {r.swing_index !== null ? `${r.swing_index.toFixed(2)}%` : '-'}
                            </td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-bold">
                              {r.steering_stage ?? '-'}
                            </td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">
                              {r.gbi_score !== null ? `${r.gbi_score >= 0 ? '+' : ''}${r.gbi_score.toFixed(3)}` : '-'}
                            </td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">
                              {r.cn_ratio !== null ? r.cn_ratio.toFixed(3) : '-'}
                            </td>
                            <td className="px-3 py-2 bg-[#eff6ff] text-[#1d4ed8] font-semibold">{r.grade_distribution}%</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* TAB 5: 구역별 시계열 및 9S-9P 비교 */}
            {activeTab === 'tab5' && (
              <section className="bg-white border-[1.5px] border-[#bfdbfe] rounded-b-2xl rounded-tr-2xl p-6 shadow-xs space-y-5 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#eff6ff]">
                  <h2 className="text-lg font-bold text-[#0f172a]">
                    구역별 변수 시계열 및 9S-9P 기준선 비교
                  </h2>
                  <span className="text-xs font-semibold text-[#2563eb]">
                    실제값(파란색) vs 9S-9P 기준선(빨간색)
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#475569]">비교할 변수 선택</span>
                    <select
                      value={selectedMetric}
                      onChange={(e) => setSelectedMetric(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                    >
                      {NUMERIC_CHART_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {FACTOR_LABELS[key] ?? key} ({key})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#475569] block">비교할 구역 선택</span>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {allZones.map((zone) => {
                        const checked = activeZonesTab5.includes(zone);
                        return (
                          <button
                            key={zone}
                            type="button"
                            onClick={() => toggleZoneTab5(zone)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                              checked
                                ? 'bg-[#2563eb] text-white border-[#2563eb]'
                                : 'bg-[#f8fafc] text-[#475569] border-[#cbd5e1] hover:bg-[#eff6ff]'
                            }`}
                          >
                            {zone}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Chart Header & Legend */}
                <div className="pt-2 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-[#0f172a]">
                      [{metricLabel}] 실제값(파란색) vs 9S-9P 기준선(빨간색) 비교
                    </h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                      {activeZonesTab5.map((z, idx) => {
                        const zoneColors = ['#1d4ed8', '#2563eb', '#0284c7', '#4f46e5', '#0ea5e9'];
                        const c = zoneColors[idx % zoneColors.length];
                        return (
                          <span key={z} className="inline-flex items-center gap-1.5" style={{ color: c }}>
                            <span className="w-3.5 h-0.5 inline-block" style={{ backgroundColor: c }} />
                            {z} (실제)
                          </span>
                        );
                      })}
                      {chartSeries.hasAnyBenchmark && (
                        <span className="inline-flex items-center gap-1.5 text-[#e74c3c]">
                          <span className="w-3.5 h-0.5 bg-[#e74c3c] inline-block" />
                          9S-9P 표준 기준선
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Interactive SVG Plot */}
                  <div className="relative border border-[#e2e8f0] rounded-xl bg-white p-3">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="w-full h-auto max-h-[380px] select-none"
                      onMouseLeave={() => setHoveredWeek(null)}
                    >
                      {/* Swing Non-Deviation Band (-20% ~ +20%) & ±20% Boundary Lines */}
                      {selectedMetric === 'swing_index' && (
                        <g>
                          {/* Non-deviation Band (-20% ~ +20%) */}
                          <rect
                            x={padL}
                            y={yPos(20)}
                            width={plotW}
                            height={Math.max(0, yPos(-20) - yPos(20))}
                            fill="#2563eb"
                            opacity={0.09}
                          />

                          {/* +20% Swing Boundary Line & Non-overlapping Label */}
                          <line
                            x1={padL}
                            y1={yPos(20)}
                            x2={svgW - padR}
                            y2={yPos(20)}
                            stroke="#dc2626"
                            strokeWidth={1.8}
                            strokeDasharray="6 4"
                          />
                          <rect
                            x={svgW - padR - 102}
                            y={yPos(20) - 18}
                            width={98}
                            height={15}
                            rx={3}
                            fill="#ffffff"
                            opacity={0.9}
                          />
                          <text
                            x={svgW - padR - 8}
                            y={yPos(20) - 7}
                            textAnchor="end"
                            fill="#b91c1c"
                            fontSize="10.5"
                            fontWeight="700"
                          >
                            +20% 스윙 경계
                          </text>

                          {/* -20% Swing Boundary Line & Non-overlapping Label */}
                          <line
                            x1={padL}
                            y1={yPos(-20)}
                            x2={svgW - padR}
                            y2={yPos(-20)}
                            stroke="#dc2626"
                            strokeWidth={1.8}
                            strokeDasharray="6 4"
                          />
                          <rect
                            x={svgW - padR - 102}
                            y={yPos(-20) + 3}
                            width={98}
                            height={15}
                            rx={3}
                            fill="#ffffff"
                            opacity={0.9}
                          />
                          <text
                            x={svgW - padR - 8}
                            y={yPos(-20) + 14}
                            textAnchor="end"
                            fill="#b91c1c"
                            fontSize="10.5"
                            fontWeight="700"
                          >
                            -20% 스윙 경계
                          </text>
                        </g>
                      )}

                      {/* Horizontal grid + Y labels */}
                      {yTicks.map((tick, i) => {
                        const y = yPos(tick);
                        return (
                          <g key={i}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={svgW - padR}
                              y2={y}
                              stroke={Math.abs(tick) < 0.001 ? '#bfdbfe' : '#f1f5f9'}
                              strokeWidth={Math.abs(tick) < 0.001 ? 1.5 : 1}
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              fill="#475569"
                              fontSize="11"
                              className="font-mono-num"
                            >
                              {tick.toFixed(1)}
                            </text>
                          </g>
                        );
                      })}

                      {/* X-axis week ticks */}
                      {chartSeries.weeks
                        .filter((w) => w === 1 || w % 10 === 0 || w === chartSeries.weeks[chartSeries.weeks.length - 1])
                        .map((w) => (
                          <text
                            key={w}
                            x={xPos(w)}
                            y={svgH - 12}
                            textAnchor="middle"
                            fill="#475569"
                            fontSize="11"
                            className="font-mono-num"
                          >
                            {w}주
                          </text>
                        ))}

                      {/* Hover guideline */}
                      {hoveredWeek !== null && (
                        <line
                          x1={xPos(hoveredWeek)}
                          y1={padT}
                          x2={xPos(hoveredWeek)}
                          y2={svgH - padB}
                          stroke="#2563eb"
                          strokeDasharray="4 3"
                          strokeWidth="1"
                          opacity={0.5}
                        />
                      )}

                      {/* Single Unified 9S-9P Red Benchmark Line */}
                      {chartSeries.hasAnyBenchmark && activeZonesTab5[0] && (() => {
                        const refZone = activeZonesTab5[0];
                        const pts = chartSeries.weeks
                          .map((w) => {
                            const val = chartSeries.benchByZoneWeek[refZone][w];
                            return val !== null && val !== undefined ? `${xPos(w)},${yPos(val)}` : null;
                          })
                          .filter(Boolean)
                          .join(' ');
                        if (!pts) return null;
                        return (
                          <g>
                            <polyline
                              fill="none"
                              stroke="#e74c3c"
                              strokeWidth={2.4}
                              points={pts}
                            />
                            {chartSeries.weeks.map((w) => {
                              const val = chartSeries.benchByZoneWeek[refZone][w];
                              if (val === null || val === undefined) return null;
                              return (
                                <circle
                                  key={`bc-std-${w}`}
                                  cx={xPos(w)}
                                  cy={yPos(val)}
                                  r={hoveredWeek === w ? 4.5 : 2.8}
                                  fill="#e74c3c"
                                />
                              );
                            })}
                          </g>
                        );
                      })()}

                      {/* Actual Zone Lines with distinct colors */}
                      {activeZonesTab5.map((zone, zIdx) => {
                        const zoneColors = ['#1d4ed8', '#2563eb', '#0284c7', '#4f46e5', '#0ea5e9'];
                        const strokeColor = zoneColors[zIdx % zoneColors.length];
                        const pts = chartSeries.weeks
                          .map((w) => {
                            const val = chartSeries.actualByZoneWeek[zone][w];
                            return val !== null && val !== undefined ? `${xPos(w)},${yPos(val)}` : null;
                          })
                          .filter(Boolean)
                          .join(' ');
                        if (!pts) return null;
                        return (
                          <g key={`act-${zone}`}>
                            <polyline
                              fill="none"
                              stroke={strokeColor}
                              strokeWidth={zIdx === 0 ? 2.6 : 2.1}
                              strokeDasharray={zIdx === 0 ? undefined : '6 3'}
                              points={pts}
                            />
                            {chartSeries.weeks.map((w) => {
                              const val = chartSeries.actualByZoneWeek[zone][w];
                              if (val === null || val === undefined) return null;
                              return (
                                <circle
                                  key={`ac-${zone}-${w}`}
                                  cx={xPos(w)}
                                  cy={yPos(val)}
                                  r={hoveredWeek === w ? 5.2 : 3.3}
                                  fill={strokeColor}
                                  stroke="#ffffff"
                                  strokeWidth={1}
                                />
                              );
                            })}
                          </g>
                        );
                      })}

                      {/* Invisible hover columns for smooth tooltip */}
                      {chartSeries.weeks.map((w) => {
                        const colW = Math.max(8, plotW / Math.max(1, chartSeries.weeks.length));
                        return (
                          <rect
                            key={`hover-${w}`}
                            x={xPos(w) - colW / 2}
                            y={padT}
                            width={colW}
                            height={plotH}
                            fill="transparent"
                            onMouseEnter={() => setHoveredWeek(w)}
                          />
                        );
                      })}
                    </svg>

                    {/* Hover Inspection Strip */}
                    {hoveredWeek !== null && (
                      <div className="mt-2 px-3 py-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] flex flex-wrap items-center gap-4 text-xs tabular-nums">
                        <span className="font-bold text-[#0f172a]">{hoveredWeek}주차 상세</span>
                        {chartSeries.hasAnyBenchmark && activeZonesTab5[0] && (
                          <span className="text-[#475569]">
                            <strong className="text-[#e74c3c]">9S-9P 표준</strong>:{' '}
                            <span className="text-[#e74c3c] font-bold">
                              {chartSeries.benchByZoneWeek[activeZonesTab5[0]][hoveredWeek] !== null &&
                              chartSeries.benchByZoneWeek[activeZonesTab5[0]][hoveredWeek] !== undefined
                                ? Number(chartSeries.benchByZoneWeek[activeZonesTab5[0]][hoveredWeek]).toFixed(2)
                                : '-'}
                            </span>
                          </span>
                        )}
                        {activeZonesTab5.map((z, idx) => {
                          const zoneColors = ['#2563eb', '#0ea5e9', '#1d4ed8', '#6366f1', '#0284c7'];
                          const c = zoneColors[idx % zoneColors.length];
                          const a = chartSeries.actualByZoneWeek[z][hoveredWeek];
                          return (
                            <span key={z} className="text-[#475569]">
                              <strong className="text-[#0f172a]">{z}</strong>:{' '}
                              <span className="font-bold" style={{ color: c }}>
                                {a !== null && a !== undefined ? a.toFixed(2) : 'None'}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {selectedMetric === 'swing_index' && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="px-2.5 py-1 rounded-full bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
                        실제값 곡선 (#1D4ED8 / #2563EB)
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#2563eb]/10 text-[#1e40af] border border-[#bfdbfe]">
                        스윙 비이탈 구간 (-20% ~ +20% 반투명 영역)
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca]">
                        +20% / -20% 스윙 경계선 (점선 · ±20% 초과 이탈)
                      </span>
                    </div>
                  )}

                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl px-4 py-2.5 text-xs font-semibold text-[#1e3a8a]">
                    안내: 파란색 계열 선과 점은 구역별 실제 수집/연산 데이터이며, 빨간색 선과 점은 토마토 생육 표준 9S-9P 관리기준선입니다.
                  </div>
                </div>

                {/* Detailed Comparison Table */}
                <div className="space-y-2 pt-2 border-t border-[#eff6ff]">
                  <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                    상세 비교 데이터 테이블
                  </div>
                  <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl max-h-72">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-[#f1f5f9] text-[#0f172a] sticky top-0">
                        <tr>
                          <th className="px-3 py-2 font-bold text-left">주차 (Week)</th>
                          {chartSeries.hasAnyBenchmark && (
                            <th className="px-3 py-2 font-bold text-[#b91c1c]">9S-9P 표준 기준선</th>
                          )}
                          {activeZonesTab5.map((z) => (
                            <th key={z} className="px-3 py-2 font-bold">{z} (실제)</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                        {chartSeries.weeks.map((w) => {
                          const refVal = activeZonesTab5[0]
                            ? chartSeries.benchByZoneWeek[activeZonesTab5[0]][w]
                            : null;
                          return (
                            <tr key={w} className="hover:bg-[#f8fafc]">
                              <td className="px-3 py-2 text-left font-bold text-[#0f172a]">{w}</td>
                              {chartSeries.hasAnyBenchmark && (
                                <td className="px-3 py-2 text-[#b91c1c] font-semibold">
                                  {refVal !== null && refVal !== undefined ? refVal : '-'}
                                </td>
                              )}
                              {activeZonesTab5.map((z) => {
                                const a = chartSeries.actualByZoneWeek[z][w];
                                return (
                                  <td key={z} className="px-3 py-2">
                                    {a !== null && a !== undefined ? a.toFixed(4) : 'None'}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 6: 4.8.1 2단계 계층적 스윙 진단 (4.2 조향 이력 연계) */}
            {activeTab === 'tab6' && (
              <section className="bg-white border-[1.5px] border-[#bfdbfe] rounded-b-2xl rounded-tr-2xl p-6 shadow-xs space-y-5 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#eff6ff]">
                  <h2 className="text-lg font-bold text-[#0f172a]">
                    FAS-D 2단계 계층적 스윙 진단 시스템 (4.2 조향 이력 연계)
                  </h2>
                  <span className="text-xs font-semibold text-[#2563eb]">
                    Macro-Micro Pearson Diagnostic · 7주 시차 &amp; 조향 역추적
                  </span>
                </div>

                {/* Swing Alerts List */}
                <div className="space-y-2.5">
                  <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                    [스윙 모니터링] 수집 데이터 범위(1 ~ {maxWeek}주차) 중 주의/위험 스윙(±20% 이상) 발생 리스트
                  </div>

                  {swingAlerts.length > 0 ? (
                    <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl max-h-52">
                      <table className="w-full text-xs text-right">
                        <thead className="bg-[#f1f5f9] text-[#0f172a] sticky top-0">
                          <tr>
                            <th className="px-3 py-2 text-left font-bold">구역 ID</th>
                            <th className="px-3 py-2 font-bold">주차</th>
                            <th className="px-3 py-2 font-bold">실제 주간 수확량</th>
                            <th className="px-3 py-2 font-bold">3주 이동평균 수확량</th>
                            <th className="px-3 py-2 font-bold">수확량 스윙 지수</th>
                            <th className="px-3 py-2 font-bold">순광합성량 8주 적산</th>
                            <th className="px-3 py-2 font-bold">T/R 균형 지수</th>
                            <th className="px-3 py-2 text-center font-bold">4.2 조향 단계</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                          {swingAlerts.map((r, i) => (
                            <tr
                              key={`${r.zone_id}-${r.week_no}-${i}`}
                              onClick={() => {
                                setDiagZone(r.zone_id);
                                setDiagWeek(r.week_no);
                                syncActiveTarget(r.zone_id, r.week_no, rows, false);
                                setDiagExecuted(true);
                              }}
                              className="hover:bg-[#f8fafc] cursor-pointer"
                            >
                              <td className="px-3 py-2 text-left font-bold">{r.zone_id}</td>
                              <td className="px-3 py-2">{r.week_no}</td>
                              <td className="px-3 py-2">{r.y_actual}</td>
                              <td className="px-3 py-2">{r.ma_3week ?? '-'}</td>
                              <td className="px-3 py-2 font-bold text-[#b91c1c]">
                                {r.swing_index !== null ? `${r.swing_index.toFixed(2)}%` : '-'}
                              </td>
                              <td className="px-3 py-2">{r.cum_pn_8w}</td>
                              <td className="px-3 py-2">{r.tr_index}</td>
                              <td className="px-3 py-2 text-center font-bold text-[#1d4ed8]">
                                {r.steering_stage ?? '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-4 py-3 text-xs text-[#475569]">
                      현재 수집된 1 ~ {maxWeek}주차 데이터 중 임계값(±20%)을 초과하는 스윙 주차가 없습니다.
                    </div>
                  )}
                </div>

                {/* Target Selectors */}
                <div className="space-y-4 pt-2 border-t border-[#eff6ff]">
                  <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                    재배사 진단 타겟 주차 선택 및 2단계 상관분석
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-[#475569]">진단 구역 선택 (전역 세션 연동)</span>
                      <select
                        value={diagZone}
                        onChange={(e) => {
                          const z = e.target.value;
                          const zWeeks = rows.filter((r) => r.zone_id === z).map((r) => r.week_no).sort((a, b) => a - b);
                          const nextW = zWeeks.includes(currentDiagWeek) ? currentDiagWeek : (zWeeks[zWeeks.length - 1] ?? 1);
                          setDiagZone(z);
                          setDiagWeek(nextW);
                          syncActiveTarget(z, nextW, rows, false);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a]"
                      >
                        {allZones.map((z) => (
                          <option key={z} value={z}>
                            {z}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-[#475569]">
                        진단 주차 선택 (수집된 주차: 1 ~ {maxWeek}주차 · 전역 연동)
                      </span>
                      <select
                        value={currentDiagWeek}
                        onChange={(e) => {
                          const w = Number(e.target.value);
                          setDiagWeek(w);
                          syncActiveTarget(diagZone, w, rows, false);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a] tabular-nums"
                      >
                        {diagAvailableWeeks.map((w) => (
                          <option key={w} value={w}>
                            {w}주차
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {diagTargetRow && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                        <div className="text-xs font-semibold text-[#475569]">
                          [{diagZone}] {currentDiagWeek}주차 실제 수확량
                        </div>
                        <div className="text-xl font-extrabold text-[#0f172a] mt-1 tabular-nums">
                          {diagTargetRow.y_actual.toFixed(2)}{' '}
                          <span className="text-xs font-semibold">kg/m²</span>
                        </div>
                      </div>
                      <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                        <div className="text-xs font-semibold text-[#475569]">
                          수확량 스윙 지수 (Swing Index)
                        </div>
                        <div
                          className={`text-xl font-extrabold mt-1 tabular-nums ${
                            diagTargetRow.swing_index !== null &&
                            Math.abs(diagTargetRow.swing_index) >= 20
                              ? 'text-[#b91c1c]'
                              : 'text-[#2563eb]'
                          }`}
                        >
                          {diagTargetRow.swing_index !== null
                            ? `${diagTargetRow.swing_index.toFixed(2)}%`
                            : '0.00%'}
                        </div>
                      </div>
                      <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                        <div className="text-xs font-semibold text-[#475569]">
                          당해주차 일일광량 (DLI)
                        </div>
                        <div className="text-xl font-extrabold text-[#0f172a] mt-1 tabular-nums">
                          {diagTargetRow.dli_daily.toFixed(2)}{' '}
                          <span className="text-xs font-semibold">mol/m²·day</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    <label className="block space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#475569]">
                        <span>통계적 유의미성 최소 상관계수 기준 (|r| Threshold)</span>
                        <span className="font-mono-num text-[#0f172a]">{rThreshold.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={0.8}
                        step={0.05}
                        value={rThreshold}
                        onChange={(e) => setRThreshold(Number(e.target.value))}
                        className="w-full accent-[#2563eb]"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-[#475569]">
                        유의수준 임계값 (p-value &lt; α)
                      </span>
                      <select
                        value={pThreshold}
                        onChange={(e) => setPThreshold(Number(e.target.value))}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a] tabular-nums"
                      >
                        <option value={0.05}>0.05 (95% 신뢰수준)</option>
                        <option value={0.01}>0.01 (99% 신뢰수준)</option>
                        <option value={0.1}>0.10 (90% 신뢰수준)</option>
                      </select>
                    </label>
                  </div>

                  {/* 4.2 조향 이력 & 원천 지표 편차 대조 (당해주차 + 6~8주 전) */}
                  {diagResults && diagResults.steeringTraceRows.length > 0 && (
                    <div className="space-y-2">
                      <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                        [조향 역추적] 당해주차 및 6~8주 전(t-8 ~ t-6) 4.2 생육 조향 상태 &amp; 원천 지표 편차 대조
                      </div>
                      <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                        <table className="w-full text-xs text-right">
                          <thead className="bg-[#f1f5f9] text-[#0f172a]">
                            <tr>
                              <th className="px-3 py-2 text-left font-bold">시점 구분</th>
                              <th className="px-3 py-2 font-bold">주차</th>
                              <th className="px-3 py-2 text-center font-bold">4.2 조향 단계</th>
                              <th className="px-3 py-2 font-bold">GBI 지수</th>
                              <th className="px-3 py-2 font-bold">C/N율</th>
                              <th className="px-3 py-2 font-bold">T/R 지수</th>
                              <th className="px-3 py-2 font-bold">DLI 편차 (vs 기준)</th>
                              <th className="px-3 py-2 font-bold">평균온도 편차 (vs 기준)</th>
                              <th className="px-3 py-2 font-bold">VWC (%)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                            {diagResults.steeringTraceRows.map((tr) => (
                              <tr key={tr.weekNo} className="hover:bg-[#f8fafc]">
                                <td className="px-3 py-2 text-left font-bold text-[#0f172a]">{tr.relTag}</td>
                                <td className="px-3 py-2">{tr.weekNo}주차</td>
                                <td className="px-3 py-2 text-center font-bold text-[#1d4ed8]">
                                  {tr.steeringStage ?? '미기록 (Tab 2 미실행)'}
                                </td>
                                <td className="px-3 py-2 font-mono-num">
                                  {tr.gbiScore !== null ? `${tr.gbiScore >= 0 ? '+' : ''}${tr.gbiScore.toFixed(3)}` : '-'}
                                </td>
                                <td className="px-3 py-2 font-mono-num">
                                  {tr.cnRatio !== null ? tr.cnRatio.toFixed(2) : '-'}
                                </td>
                                <td className="px-3 py-2 font-mono-num">{tr.trIndex.toFixed(3)}</td>
                                <td className="px-3 py-2 font-mono-num">
                                  {tr.dliDelta >= 0 ? '+' : ''}
                                  {tr.dliDelta.toFixed(2)}
                                </td>
                                <td className="px-3 py-2 font-mono-num">
                                  {tr.tempDelta >= 0 ? '+' : ''}
                                  {tr.tempDelta.toFixed(2)}°C
                                </td>
                                <td className="px-3 py-2 font-mono-num">{tr.vwc.toFixed(1)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setDiagExecuted(true)}
                    className="w-full py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
                  >
                    <Search className="w-4 h-4" />
                    2단계 계층적 상관분석(Macro-Micro) 실행
                  </button>

                  {diagExecuted && diagResults && (
                    <div className="space-y-5 pt-3 border-t border-[#eff6ff]">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Stage 1 Macro */}
                        <div className="space-y-3">
                          <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                            [1단계] Macro 상관분석 (검증 기준: |r| ≥ {rThreshold.toFixed(2)} &amp; p &lt; {pThreshold.toFixed(2)})
                          </div>
                          <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                            <table className="w-full text-xs">
                              <thead className="bg-[#f1f5f9] text-[#0f172a]">
                                <tr>
                                  <th className="px-3 py-2 text-left font-bold">핵심 인자 설명</th>
                                  <th className="px-3 py-2 text-right font-bold">Pearson (r)</th>
                                  <th className="px-3 py-2 text-right font-bold">|r|</th>
                                  <th className="px-3 py-2 text-right font-bold">p-value</th>
                                  <th className="px-3 py-2 text-center font-bold">유의성 검증</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                                {diagResults.macroCorr.map((item) => {
                                  const isTop =
                                    diagResults.topFactor !== null &&
                                    item.key === diagResults.topFactor.key;
                                  return (
                                    <tr
                                      key={item.key}
                                      className={isTop ? 'bg-[#eff6ff] font-bold' : 'hover:bg-[#f8fafc]'}
                                    >
                                      <td className="px-3 py-2 text-left text-[#0f172a]">
                                        {item.label}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono-num">
                                        {item.r.toFixed(4)}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono-num">
                                        {Math.abs(item.r).toFixed(4)}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono-num">
                                        {item.pValue.toFixed(4)}
                                      </td>
                                      <td className="px-3 py-2 text-center">
                                        {item.isSignificant ? (
                                          <span className="text-[#1d4ed8] font-bold">✅ 유의미</span>
                                        ) : (
                                          <span className="text-[#64748b]">⚪ 기준 미달</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {diagResults.hasSignificantFactor && diagResults.topFactor ? (
                            <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl px-4 py-3 text-xs font-semibold text-[#1e3a8a] space-y-1">
                              <div>
                                1단계 진단 결과: {currentDiagWeek}주차 스윙에 통계적으로 유의미한 인자는{' '}
                                <strong>총 {diagResults.sigCandidates.length}개</strong> (최상위:{' '}
                                <strong>&apos;{diagResults.topFactor.label}&apos;</strong>,{' '}
                                <code className="font-mono-num">
                                  r = {diagResults.topFactor.r.toFixed(4)}
                                </code>
                                , <code className="font-mono-num">p = {diagResults.topFactor.pValue.toFixed(4)}</code>)입니다.
                              </div>
                              <div className="text-[11px] font-medium text-[#334155]">
                                유의미 인자 전체: {diagResults.sigCandidates.map((c) => c.label).join(', ')}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="bg-[#fef3c7] border border-[#fde68a] rounded-xl px-4 py-3 text-xs font-semibold text-[#92400e] flex items-start gap-2.5">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#d97706]" />
                                <span>
                                  현재 선택된 주차의 스윙은 특정 단일 인자의 지배적 영향이 아닌 복합 노이즈 또는 기상 변동에 기인하며, 통계적으로 유의미한 주범 인자가 도출되지 않았습니다.
                                </span>
                              </div>
                              <p className="text-[11px] text-[#475569] px-1">
                                참고 — 최대 관측 상관계수 인자 &apos;{diagResults.maxObserved.label}&apos;: r ={' '}
                                {diagResults.maxObserved.r.toFixed(4)} (|r| ={' '}
                                {Math.abs(diagResults.maxObserved.r).toFixed(4)}, p ={' '}
                                {diagResults.maxObserved.pValue.toFixed(4)}) → 임계 기준(|r| ≥{' '}
                                {rThreshold.toFixed(2)}, p &lt; {pThreshold.toFixed(2)}) 미충족
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Stage 2 Quick Driver Summary (beside Stage 1 Macro) */}
                        {diagResults.hasSignificantFactor && diagResults.topFactor ? (
                          <div className="space-y-3">
                            <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                              [2단계 요약] 인자별 매핑 원천 피처 최상위 매칭 · 기준 대비 방향 ({diagResults.sigCandidates.length}개)
                            </div>
                            <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                              <table className="w-full text-xs">
                                <thead className="bg-[#f1f5f9] text-[#0f172a]">
                                  <tr>
                                    <th className="px-3 py-2 text-left font-bold">1단계 인자</th>
                                    <th className="px-3 py-2 text-left font-bold">최대 상관 피처 (r)</th>
                                    <th className="px-3 py-2 text-left font-bold">기준 대비 방향 (7주 전 기준)</th>
                                    <th className="px-3 py-2 text-right font-bold">기준 대비 편차 (t-7 · t)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                                  {diagResults.sigCandidates.map((sf, idx) => {
                                    const sfMicros = diagResults.microByFactor[sf.key] ?? [];
                                    const bestMicro = sfMicros.length
                                      ? sfMicros.reduce((b, cur) => (cur.absR > b.absR ? cur : b))
                                      : null;
                                    const fmtDelta = (d: number | null, u: string) => {
                                      if (d === null || !Number.isFinite(d)) return '-';
                                      const sign = d >= 0 ? '+' : '';
                                      if (u === '°C' || u === '%') return `${sign}${d.toFixed(2)}${u}`;
                                      return u ? `${sign}${d.toFixed(2)} ${u}` : `${sign}${d.toFixed(2)}`;
                                    };
                                    let dirInfo: {
                                      label: string;
                                      state: 'high' | 'low' | 'flat';
                                      delta: number | null;
                                    } = { label: '-', state: 'flat', delta: null };
                                    let deltaText = '-';
                                    if (bestMicro) {
                                      const lagObsRaw = diagResults.lagRow ? Number(diagResults.lagRow[bestMicro.key]) : null;
                                      const lagObs = lagObsRaw !== null && Number.isFinite(lagObsRaw) ? lagObsRaw : null;
                                      const currObsRaw = diagTargetRow ? Number(diagTargetRow[bestMicro.key]) : null;
                                      const currObs = currObsRaw !== null && Number.isFinite(currObsRaw) ? currObsRaw : null;
                                      const lagRef = diagResults.getDiagRefValue(bestMicro.key, diagResults.lagWeek);
                                      const currRef = diagResults.getDiagRefValue(bestMicro.key, currentDiagWeek);
                                      dirInfo = diagResults.describeFeatureDirection(
                                        bestMicro.key,
                                        lagObs !== null ? lagObs : currObs,
                                        lagObs !== null ? lagRef : currRef
                                      );
                                      const currDelta =
                                        currObs !== null && currRef !== null ? currObs - currRef : null;
                                      const lagArrow =
                                        dirInfo.delta === null ? '' : dirInfo.delta > 0 ? '▲' : dirInfo.delta < 0 ? '▼' : '●';
                                      const currArrow =
                                        currDelta === null ? '' : currDelta > 0 ? '▲' : currDelta < 0 ? '▼' : '●';
                                      if (diagResults.lagWeek === currentDiagWeek) {
                                        deltaText =
                                          currDelta !== null ? `당해 ${fmtDelta(currDelta, bestMicro.unit)} ${currArrow}` : '-';
                                      } else {
                                        const t7Part =
                                          dirInfo.delta !== null
                                            ? `7주 전 ${fmtDelta(dirInfo.delta, bestMicro.unit)} ${lagArrow}`
                                            : '7주 전 -';
                                        const t0Part =
                                          currDelta !== null
                                            ? `당해 ${fmtDelta(currDelta, bestMicro.unit)} ${currArrow}`
                                            : '당해 -';
                                        deltaText = `${t7Part} · ${t0Part}`;
                                      }
                                    }
                                    return (
                                      <tr key={sf.key} className={idx === 0 ? 'bg-[#eff6ff] font-semibold' : 'hover:bg-[#f8fafc]'}>
                                        <td className="px-3 py-2 text-left text-[#0f172a]">
                                          #{idx + 1} {sf.label}
                                        </td>
                                        <td className="px-3 py-2 text-left text-[#1d4ed8] font-semibold">
                                          {bestMicro ? (
                                            <>
                                              {bestMicro.label}{' '}
                                              <span className="font-mono-num text-[11px] text-[#475569] font-normal">
                                                (r={bestMicro.r >= 0 ? '+' : ''}
                                                {bestMicro.r.toFixed(3)})
                                              </span>
                                            </>
                                          ) : (
                                            '-'
                                          )}
                                        </td>
                                        <td
                                          className={`px-3 py-2 text-left ${
                                            dirInfo.state === 'high'
                                              ? 'text-[#b45309] font-semibold'
                                              : dirInfo.state === 'low'
                                                ? 'text-[#1d4ed8] font-semibold'
                                                : 'text-[#475569]'
                                          }`}
                                        >
                                          {dirInfo.label}
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono-num text-[11px] text-[#334155]">
                                          {deltaText}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                            <p className="text-[11px] text-[#475569] px-1">
                              방향성(▲ 초과 / ▼ 미달)은 해당 주차 9S-9P 기준선(미제공 시 구역 평균) 대비 7주 전(t-7) 관측값 기준으로 판정했습니다.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                              [2단계] Micro 원인 추적 (실행 보류)
                            </div>
                            <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4 text-xs text-[#475569] leading-relaxed flex items-start gap-2.5">
                              <ShieldAlert className="w-5 h-5 text-[#2563eb] shrink-0 mt-0.5" />
                              <div>
                                <div className="font-bold text-[#0f172a] mb-1">
                                  Guardrail 작동 (노이즈 오진단 방지)
                                </div>
                                1단계 Macro 상관분석에서 통계적 유의미성 기준(
                                <code className="font-mono-num">|r| ≥ {rThreshold.toFixed(2)}</code> 및{' '}
                                <code className="font-mono-num">p &lt; {pThreshold.toFixed(2)}</code>
                                )을 충족하는 지배적 인자가 없어, 2단계 Micro 원인 추적 및 7주 시차 리드타임 인사이트 생성을 중단했습니다.
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Stage 2 Cross-Comparison Matrix (Mapped Source Features x All Significant Stage-1 Factors) */}
                      {diagResults.hasSignificantFactor && diagResults.commonMicroSummary.length > 0 && (
                        <div className="space-y-3 pt-2">
                          <div className="bg-[#eff6ff] text-[#0f172a] px-3.5 py-2.5 rounded-lg text-xs font-bold flex flex-wrap items-center justify-between gap-2 border border-[#bfdbfe]">
                            <span>
                              [2단계 교차 매트릭스] 매핑 원천 피처 × 1단계 유의미 인자 전체 가로 비교 ({diagResults.sigCandidates.length}종)
                            </span>
                            <span className="text-[11px] font-semibold text-[#1d4ed8]">
                              셀 표기: ✅/⚪ 상관계수 r · p-value · — (비매핑)
                            </span>
                          </div>
                          <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                            <table className="w-full text-xs">
                              <thead className="bg-[#f1f5f9] text-[#0f172a]">
                                <tr>
                                  <th className="px-3 py-2 text-left font-bold whitespace-nowrap">
                                    원천 피처 설명
                                  </th>
                                  {diagResults.sigCandidates.map((sf, idx) => (
                                    <th key={sf.key} className="px-3 py-2 text-center font-bold min-w-[140px]">
                                      <div>#{idx + 1} {sf.label}</div>
                                      <div className="text-[10px] font-normal text-[#475569] font-mono-num">
                                        {sf.key} (Macro r={sf.r.toFixed(3)})
                                      </div>
                                    </th>
                                  ))}
                                  <th className="px-3 py-2 text-center font-bold whitespace-nowrap">
                                    유의 / 매핑 (전체)
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                                {diagResults.commonMicroSummary.map((sensorRow) => (
                                  <tr key={sensorRow.key} className="hover:bg-[#f8fafc]">
                                    <td className="px-3 py-2 text-left text-[#0f172a] font-medium whitespace-nowrap">
                                      {sensorRow.label}{' '}
                                      <span className="text-[10px] text-[#64748b] font-mono-num">
                                        ({sensorRow.key})
                                      </span>
                                    </td>
                                    {diagResults.sigCandidates.map((sf) => {
                                      const cell = (diagResults.microByFactor[sf.key] ?? []).find(
                                        (m) => m.key === sensorRow.key
                                      );
                                      if (!cell) {
                                        return (
                                          <td key={sf.key} className="px-3 py-2 text-center text-[11px] text-[#94a3b8]">
                                            — (비매핑)
                                          </td>
                                        );
                                      }
                                      return (
                                        <td
                                          key={sf.key}
                                          className={`px-3 py-2 text-center ${
                                            cell.isSignificant ? 'bg-[#eff6ff]' : ''
                                          }`}
                                        >
                                          <div
                                            className={`font-mono-num ${
                                              cell.isSignificant
                                                ? 'font-bold text-[#1d4ed8]'
                                                : 'text-[#475569]'
                                            }`}
                                          >
                                            {cell.isSignificant ? '✅' : '⚪'} r = {cell.r.toFixed(4)}
                                          </div>
                                          <div className="text-[10px] text-[#64748b] font-mono-num">
                                            p = {cell.pValue.toFixed(4)}
                                          </div>
                                        </td>
                                      );
                                    })}
                                    <td className="px-3 py-2 text-center font-mono-num whitespace-nowrap">
                                      <span className="font-bold text-[#1d4ed8]">
                                        {sensorRow.affectedCount} / {sensorRow.mappedCount}
                                      </span>{' '}
                                      <span className="text-[10px] text-[#64748b]">
                                        (전체 {sensorRow.totalSig})
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Stage 2 All Significant Factors Expanded Details (Factor-Specific Mapped Features) */}
                      {diagResults.hasSignificantFactor && diagResults.sigCandidates.length > 0 && (
                        <div className="space-y-3 pt-2">
                          <div className="bg-[#eff6ff] text-[#0f172a] px-3.5 py-2.5 rounded-lg text-xs font-bold flex flex-wrap items-center justify-between gap-2 border border-[#bfdbfe]">
                            <span>
                              [2단계 전체 상세] 1단계 유의미 인자별 매핑 원천 피처 상관분석 전체 ({diagResults.sigCandidates.length}종 모두 펼침)
                            </span>
                            <span className="text-[11px] font-semibold text-[#1d4ed8]">
                              인자별 산출 공식·생리 특성 기반 매핑 피처 r · p-value · 유의성
                            </span>
                          </div>
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {diagResults.sigCandidates.map((sf, idx) => {
                              const detailList = diagResults.microByFactor[sf.key] ?? [];
                              const groupLabel =
                                diagResults.macroMicroGroupLabels[sf.key] ?? '연관 원천 피처';
                              return (
                                <div
                                  key={sf.key}
                                  className="border border-[#cbd5e1] rounded-xl overflow-hidden bg-white"
                                >
                                  <div className="bg-[#f8fafc] border-b border-[#e2e8f0] px-3.5 py-2 space-y-0.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="text-xs font-bold text-[#0f172a]">
                                        #{idx + 1} {sf.label}{' '}
                                        <span className="font-mono-num text-[11px] text-[#64748b]">
                                          ({sf.key})
                                        </span>
                                      </span>
                                      <span className="text-[11px] font-mono-num font-semibold text-[#1d4ed8]">
                                        1단계 r = {sf.r.toFixed(4)} · p = {sf.pValue.toFixed(4)}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-[#475569]">
                                      매핑 기준: <strong className="text-[#0f172a]">{groupLabel}</strong> ({detailList.length}개)
                                    </div>
                                  </div>
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-xs">
                                      <thead className="bg-[#f1f5f9] text-[#0f172a]">
                                        <tr>
                                          <th className="px-3 py-1.5 text-left font-bold">매핑 원천 피처</th>
                                          <th className="px-3 py-1.5 text-right font-bold">r</th>
                                          <th className="px-3 py-1.5 text-right font-bold">p-value</th>
                                          <th className="px-3 py-1.5 text-center font-bold">유의성</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                                        {detailList.map((item) => (
                                          <tr
                                            key={item.key}
                                            className={
                                              item.isSignificant
                                                ? 'bg-[#eff6ff]/70 font-semibold'
                                                : 'hover:bg-[#f8fafc]'
                                            }
                                          >
                                            <td className="px-3 py-1.5 text-left text-[#0f172a]">
                                              {item.label}{' '}
                                              <span className="text-[10px] text-[#64748b] font-mono-num">
                                                ({item.key})
                                              </span>
                                            </td>
                                            <td className="px-3 py-1.5 text-right font-mono-num">
                                              {item.r.toFixed(4)}
                                            </td>
                                            <td className="px-3 py-1.5 text-right font-mono-num">
                                              {item.pValue.toFixed(4)}
                                            </td>
                                            <td className="px-3 py-1.5 text-center">
                                              {item.isSignificant ? (
                                                <span className="text-[#1d4ed8] font-bold">✅ 유의미</span>
                                              ) : (
                                                <span className="text-[#64748b]">⚪ 미달</span>
                                              )}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Common Root-Cause Source Sensor Synthesis Section */}
                      {diagResults.hasSignificantFactor && diagResults.commonMicroSummary.length > 0 && (
                        (() => {
                          const commonList = diagResults.commonMicroSummary;
                          const strongCommons = commonList.filter((c) => c.affectedCount > 0);
                          const synthesisRows = strongCommons.length > 0 ? strongCommons : commonList;
                          const topCommon = commonList[0];
                          const fmtValUnit = (v: number | null, u: string) =>
                            v === null ? '-' : u ? `${v.toFixed(2)} ${u}` : v.toFixed(2);
                          return (
                            <div className="space-y-3 pt-2">
                              <div className="bg-[#eff6ff] text-[#0f172a] px-3.5 py-2.5 rounded-lg text-xs font-bold flex flex-wrap items-center justify-between gap-2 border border-[#bfdbfe]">
                                <span>
                                  [2단계 종합] 공통 원인 원천 센서 종합 분석 (매핑 피처 중 유의미 {strongCommons.length}종 집계)
                                </span>
                                <span className="text-[11px] font-semibold text-[#1d4ed8]">
                                  기준 시차: {diagResults.lagWeek}주차 (t-7) 관측값 대조
                                </span>
                              </div>
                              <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                                <table className="w-full text-xs">
                                  <thead className="bg-[#f1f5f9] text-[#0f172a]">
                                    <tr>
                                      <th className="px-3 py-2 text-left font-bold">원천 피처 설명</th>
                                      <th className="px-3 py-2 text-center font-bold">영향 인자 수 (유의/매핑)</th>
                                      <th className="px-3 py-2 text-left font-bold">영향 받은 1단계 유의미 인자</th>
                                      <th className="px-3 py-2 text-right font-bold">평균 상관계수 |r|</th>
                                      <th className="px-3 py-2 text-right font-bold">7주 전(t-7) 실제 관측값</th>
                                      <th className="px-3 py-2 text-right font-bold">당해주차(t) 관측값</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                                    {synthesisRows.map((row, idx) => (
                                      <tr
                                        key={row.key}
                                        className={
                                          idx === 0 && row.affectedCount > 0
                                            ? 'bg-[#eff6ff] font-semibold'
                                            : row.affectedCount > 0
                                              ? 'bg-[#f8fafc]'
                                              : 'hover:bg-[#f8fafc]'
                                        }
                                      >
                                        <td className="px-3 py-2 text-left text-[#0f172a]">
                                          {row.label} <span className="text-[11px] text-[#64748b] font-mono-num">({row.key})</span>
                                        </td>
                                        <td className="px-3 py-2 text-center font-mono-num whitespace-nowrap">
                                          <span className="font-bold text-[#1d4ed8]">
                                            {row.affectedCount} / {row.mappedCount}
                                          </span>{' '}
                                          <span className="text-[10px] text-[#64748b]">
                                            (전체 {row.totalSig})
                                          </span>
                                        </td>
                                        <td className="px-3 py-2 text-left text-[#334155]">
                                          {row.affectedLabels.length > 0 ? row.affectedLabels.join(', ') : '-'}
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono-num">
                                          {row.avgAbsR.toFixed(4)}
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono-num font-semibold text-[#0f172a]">
                                          {fmtValUnit(row.lagVal, row.unit)}
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono-num text-[#475569]">
                                          {fmtValUnit(row.currVal, row.unit)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              <div className="bg-[#f8fafc] border border-[#bfdbfe] rounded-xl px-4 py-3 text-xs text-[#1e293b] leading-relaxed">
                                <strong className="text-[#1d4ed8]">공통 원인 원천 피처 요약 인사이트:</strong>{' '}
                                {strongCommons.length > 0 ? (
                                  <>
                                    1단계 유의미 인자 <strong>{diagResults.sigCandidates.length}종</strong>별 매핑 피처 중 가장 핵심적으로 유의미하게 작용한 공통 원천 피처는{' '}
                                    <strong className="text-[#0f172a]">{topCommon.label}</strong>(매핑{' '}
                                    <code className="font-mono-num">{topCommon.mappedCount}</code>종 중{' '}
                                    <code className="font-mono-num">{topCommon.affectedCount}</code>종 유의, 평균{' '}
                                    <code className="font-mono-num">|r| = {topCommon.avgAbsR.toFixed(4)}</code>
                                    {topCommon.lagVal !== null && (
                                      <>
                                        , 7주 전({diagResults.lagWeek}주차) 관측값{' '}
                                        <code className="font-mono-num">{fmtValUnit(topCommon.lagVal, topCommon.unit)}</code>
                                      </>
                                    )}
                                    )입니다.
                                    {strongCommons.length > 1 && (
                                      <>
                                        {' '}추가 공통 영향 피처:{' '}
                                        {strongCommons
                                          .slice(1, 3)
                                          .map(
                                            (c) =>
                                              `${c.label}(${c.affectedCount}/${c.mappedCount}, 평균 |r|=${c.avgAbsR.toFixed(4)}${c.lagVal !== null ? `, t-7=${fmtValUnit(c.lagVal, c.unit)}` : ''})`
                                          )
                                          .join(' · ')}
                                        .
                                      </>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    1단계 유의미 인자 {diagResults.sigCandidates.length}종에 매핑된 피처 중 설정된 임계 기준(
                                    <code className="font-mono-num">|r| ≥ {rThreshold.toFixed(2)}</code>,{' '}
                                    <code className="font-mono-num">p &lt; {pThreshold.toFixed(2)}</code>)을 충족한 피처는 없으나, 평균 상관계수 기준 최상위 매핑 피처는{' '}
                                    <strong>{topCommon.label}</strong>(평균 <code className="font-mono-num">|r| = {topCommon.avgAbsR.toFixed(4)}</code>
                                    {topCommon.lagVal !== null ? `, t-7=${fmtValUnit(topCommon.lagVal, topCommon.unit)}` : ''})입니다.
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })()
                      )}

                      {/* 7-week lag insight: ONLY rendered when significant factor exists */}
                      {diagResults.hasSignificantFactor &&
                        diagResults.topFactor &&
                        (diagResults.lagRow ? (
                          (() => {
                            const topMicro = diagResults.microCorr.length
                              ? diagResults.microCorr.reduce((best, cur) =>
                                  Math.abs(cur.r) > Math.abs(best.r) ? cur : best
                                )
                              : null;
                            const topCommon = diagResults.commonMicroSummary[0] ?? null;
                            const lRow = diagResults.lagRow;
                            const swingPct =
                              diagTargetRow?.swing_index !== null &&
                              diagTargetRow?.swing_index !== undefined &&
                              Number.isFinite(diagTargetRow.swing_index)
                                ? ` (수확량 스윙 ${diagTargetRow.swing_index >= 0 ? '+' : ''}${diagTargetRow.swing_index.toFixed(1)}%)`
                                : '';

                            const tcDir = topCommon
                              ? diagResults.describeFeatureDirection(
                                  topCommon.key,
                                  topCommon.lagVal,
                                  diagResults.getDiagRefValue(topCommon.key, diagResults.lagWeek)
                                )
                              : null;

                            const tmLagVal =
                              topMicro && Number.isFinite(Number(lRow[topMicro.key]))
                                ? Number(lRow[topMicro.key])
                                : null;
                            const tmDir =
                              topMicro && (!topCommon || topMicro.key !== topCommon.key)
                                ? diagResults.describeFeatureDirection(
                                    topMicro.key,
                                    tmLagVal,
                                    diagResults.getDiagRefValue(topMicro.key, diagResults.lagWeek)
                                  )
                                : null;

                            const lagDliRef = diagResults.getDiagRefValue('dli_daily', diagResults.lagWeek);
                            const currDliRef = diagResults.getDiagRefValue('dli_daily', currentDiagWeek);
                            const lagDliDiff = lagDliRef !== null ? lRow.dli_daily - lagDliRef : 0;
                            const currDliVal = diagTargetRow?.dli_daily ?? lRow.dli_daily;
                            const currDliDiff = currDliRef !== null ? currDliVal - currDliRef : 0;
                            const lagDliWord =
                              lagDliDiff > 0.8 ? '충분했던' : lagDliDiff < -0.8 ? '부족했던' : '적정했던';
                            const currDliWord =
                              currDliDiff > 0.8
                                ? '높아졌습니다'
                                : currDliDiff < -0.8
                                  ? '부족한 상태입니다'
                                  : '안정 수준을 회복했습니다';

                            const lagTRef = diagResults.getDiagRefValue('t_mean', diagResults.lagWeek);
                            const currTRef = diagResults.getDiagRefValue('t_mean', currentDiagWeek);
                            const lagTDiff = lagTRef !== null ? lRow.t_mean - lagTRef : 0;
                            const currTVal = diagTargetRow?.t_mean ?? lRow.t_mean;
                            const currTDiff = currTRef !== null ? currTVal - currTRef : 0;

                            const tcState = tcDir?.state ?? 'flat';
                            const tmState = tmDir?.state ?? tcState;
                            const checkKeys = new Set<string>(
                              [topCommon?.key, topMicro?.key].filter(
                                (k): k is NonNullable<typeof k> => Boolean(k)
                              )
                            );
                            const checkPoints: string[] = [];
                            if (
                              (checkKeys.has('t_leaf') ||
                                checkKeys.has('t_day') ||
                                checkKeys.has('vpd_mean') ||
                                checkKeys.has('vpd_max')) &&
                              (tcState === 'high' || tmState === 'high')
                            ) {
                              checkPoints.push(
                                '한낮 엽온·건조 부하가 높았던 구간과 맞물리므로 차광 스크린 개도, 환기 시점, 오후 관수 전략을 점검하세요.'
                              );
                            }
                            if (checkKeys.has('stem_diameter')) {
                              if (tcState === 'low' || tmState === 'low') {
                                checkPoints.push(
                                  '줄기가 가늘어지며 초세가 약화된 흐름이므로 착과 부담(적과)을 줄이고 야간온도·드라이백 강도를 완화해 초세를 보강하세요.'
                                );
                              } else if (tcState === 'high' || tmState === 'high') {
                                checkPoints.push(
                                  '줄기가 굵어지며 영양생장 쪽으로 치우친 흐름이므로 야간 드라이백 강화와 급액 EC 상향으로 생식 전환이 작동하는지 확인하세요.'
                                );
                              }
                            }
                            if (checkKeys.has('dli_daily') || checkKeys.has('rtr')) {
                              checkPoints.push(
                                '일사량 변화 대비 평균온도(RTR)가 지나치게 높거나 낮아 동화산물 호흡 손실이 커지지 않도록 주·야간 온도 차이를 점검하세요.'
                              );
                            }
                            if (
                              checkKeys.has('vwc') ||
                              checkKeys.has('drainage_rate') ||
                              checkKeys.has('cwsi') ||
                              checkKeys.has('fruit_load')
                            ) {
                              checkPoints.push(
                                '근권 배지 수분(VWC)·배액율과 현재 착과량 균형이 맞는지 확인해 뿌리 부담(T/R 불균형)을 미리 완화해 주세요.'
                              );
                            }
                            if (checkPoints.length === 0) {
                              checkPoints.push(
                                '핵심 환경 편차가 확인된 주간에는 급액 EC·야간 드라이백·환기 설정을 기준선 근처로 부드럽게 복귀시켜 주세요.'
                              );
                            }
                            checkPoints.push(
                              '이번 주의 환경·조향 상태는 향후 6~8주 뒤 수확량으로 다시 돌아오므로, Tab 2에서 C/N 균형과 T/R 보호 작동 여부를 함께 점검해 주세요.'
                            );

                            return (
                              <div className="bg-[#eff6ff] border border-[#bfdbfe] border-l-[5px] border-l-[#2563eb] rounded-xl p-4 text-sm text-[#0f172a] leading-relaxed flex items-start gap-3">
                                <AlertTriangle className="w-5 h-5 text-[#2563eb] shrink-0 mt-0.5" />
                                <div className="space-y-2.5 text-xs sm:text-sm text-[#334155]">
                                  <div className="font-extrabold text-[#0f172a] text-sm">
                                    현장 재배사 인사이트 (7주 시차 원인 추적 · {currentDiagWeek}주차)
                                  </div>
                                  <div>
                                    <div className="font-bold text-[#1d4ed8] mb-0.5">① 핵심 요약</div>
                                    <p>
                                      <strong className="text-[#0f172a]">{currentDiagWeek}주차</strong> 수확량 변동{swingPct}의 가장 큰 배경은{' '}
                                      <strong className="text-[#0f172a]">&apos;{diagResults.topFactor.label}&apos;</strong> 변화이며,{' '}
                                      {topCommon && tcDir ? (
                                        <>
                                          여러 핵심 지표에 공통으로 영향을 준 주원인은 7주 전 기준 대비{' '}
                                          <strong className="text-[#0f172a]">&apos;{topCommon.label}&apos;</strong>이{' '}
                                          <strong className="text-[#0f172a]">{tcDir.label}</strong> 상태였던 점입니다.
                                        </>
                                      ) : (
                                        <>
                                          핵심 병목 지표와 연결된 주원인 변수는{' '}
                                          <strong className="text-[#0f172a]">&apos;{topMicro?.label ?? '-'}&apos;</strong>입니다.
                                        </>
                                      )}
                                      {topMicro && tmDir && (
                                        <>
                                          {' '}아울러 최상위 병목과 직접 맞물린{' '}
                                          <strong className="text-[#0f172a]">&apos;{topMicro.label}&apos;</strong> 역시{' '}
                                          <strong className="text-[#0f172a]">{tmDir.label}</strong> 흐름을 보였습니다.
                                        </>
                                      )}
                                    </p>
                                  </div>
                                  <div>
                                    <div className="font-bold text-[#1d4ed8] mb-0.5">
                                      ② 7주 전 원인 흐름 ({diagResults.lagWeek}주차 → {currentDiagWeek}주차)
                                    </div>
                                    <p>
                                      7주 전(<strong className="text-[#0f172a]">{diagResults.lagWeek}주차</strong>) 일일 광량은 기준 대비 {lagDliWord} 수준(
                                      <code className="font-mono-num">{lRow.dli_daily.toFixed(1)}</code>, 편차{' '}
                                      <code className="font-mono-num">
                                        {lagDliDiff >= 0 ? '+' : ''}
                                        {lagDliDiff.toFixed(1)}
                                      </code>
                                      )에서 이번 주 <code className="font-mono-num">{currDliVal.toFixed(1)}</code>(편차{' '}
                                      <code className="font-mono-num">
                                        {currDliDiff >= 0 ? '+' : ''}
                                        {currDliDiff.toFixed(1)}
                                      </code>
                                      )로 {currDliWord}. 평균온도는 7주 전{' '}
                                      <code className="font-mono-num">{lRow.t_mean.toFixed(1)}°C</code>(기준 대비{' '}
                                      <code className="font-mono-num">
                                        {lagTDiff >= 0 ? '+' : ''}
                                        {lagTDiff.toFixed(1)}°C
                                      </code>
                                      )에서 이번 주 <code className="font-mono-num">{currTVal.toFixed(1)}°C</code>(기준 대비{' '}
                                      <code className="font-mono-num">
                                        {currTDiff >= 0 ? '+' : ''}
                                        {currTDiff.toFixed(1)}°C
                                      </code>
                                      )로 움직였습니다.
                                    </p>
                                    <p className="mt-1">
                                      {lRow.steering_stage && diagTargetRow?.steering_stage ? (
                                        <>
                                          생육 조향은 7주 전{' '}
                                          <strong className="text-[#0f172a]">
                                            {diagResults.stagePlainLabel(lRow.steering_stage)}
                                          </strong>
                                          에서 이번 주{' '}
                                          <strong className="text-[#0f172a]">
                                            {diagResults.stagePlainLabel(diagTargetRow.steering_stage)}
                                          </strong>
                                          으로 전환되었으며, 당시 누적된 생육 밸런스 변화가 7주간 과실 비대 시차를 거쳐 이번 주 수확량 출렁임으로 이어졌습니다.
                                        </>
                                      ) : lRow.steering_stage ? (
                                        <>
                                          7주 전 조향 단계는{' '}
                                          <strong className="text-[#0f172a]">
                                            {diagResults.stagePlainLabel(lRow.steering_stage)}
                                          </strong>
                                          였으며, 당시 환경 편차와 초세 흐름이 7주 뒤 현재 수확량 변동으로 나타났습니다.
                                        </>
                                      ) : (
                                        '7주 전 조향 기록은 남아 있지 않으나, 당시 누적된 광·온도 편차와 작물 균형 변화가 7주간의 과실 발달 시차를 거쳐 이번 주 수확량 변동으로 나타났습니다.'
                                      )}
                                    </p>
                                  </div>
                                  <div>
                                    <div className="font-bold text-[#1d4ed8] mb-0.5">③ 현장 확인 포인트</div>
                                    <ul className="list-disc pl-5 space-y-1">
                                      {checkPoints.slice(0, 3).map((pt, i) => (
                                        <li key={i}>{pt}</li>
                                      ))}
                                    </ul>
                                  </div>
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-4 py-3 text-xs text-[#475569]">
                            7주 전 과거 데이터 구간이 충분하지 않습니다.
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 7: 4.8.2 ML 수확량 & 단기 스윙 예측 (홀드아웃 검증 + 예측 편향 보정) */}
            {activeTab === 'tab7' && (
              <section className="bg-white border-[1.5px] border-[#bfdbfe] rounded-b-2xl rounded-tr-2xl p-6 shadow-xs space-y-5 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#eff6ff]">
                  <h2 className="text-lg font-bold text-[#0f172a]">
                    ML 수확량 &amp; 단기 스윙 예측 (4.8.2 · 홀드아웃 검증 + 예측 편향 보정)
                  </h2>
                  <span className="text-xs font-semibold text-[#2563eb]">
                    9-Feature Lag Rollout · 홀드아웃 3주 검증 · 엔탈피 공조 권고
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#475569]">
                  작물의 <strong>7주 시차 광·온도(Lag)</strong>를 포함한 9개 피처와{' '}
                  <strong>최대 3개 ML 모델</strong>을 동시 비교하며,{' '}
                  <strong>홀드아웃 검증 오차(MAE·RMSE)</strong>,{' '}
                  <strong>예측 편향 보정 배율</strong>, <strong>엔탈피 공조 조향 권고</strong>,{' '}
                  <strong>52주 누적 수확량 전망</strong>을 제공합니다.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#475569]">예측 대상 구역 선택 (전역 세션 연동)</span>
                    <select
                      value={mlZone}
                      onChange={(e) => {
                        const z = e.target.value;
                        setMlZone(z);
                        syncActiveTarget(z, currentMlBaseWeek, rows, false);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a]"
                    >
                      {allZones.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#475569]">
                      기준 현재 주차 선택 (선택 주차까지만 학습 데이터로 사용 · 전역 연동)
                    </span>
                    <select
                      value={currentMlBaseWeek}
                      onChange={(e) => {
                        const w = Number(e.target.value);
                        setMlBaseWeek(w);
                        syncActiveTarget(mlZone, w, rows, false);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-sm font-semibold text-[#0f172a] tabular-nums"
                    >
                      {mlAvailableWeeks.map((w) => (
                        <option key={w} value={w}>
                          {w}주차 기준
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-3.5">
                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#475569]">
                      <span>예측 편향 보정 배율 (기본값 1.00 = 보정 없음 · 미래 예측치 y_pred에만 적용)</span>
                      <span className="font-mono-num text-[#0f172a] bg-[#eff6ff] px-2 py-0.5 rounded-md">
                        {mlBiasFactor.toFixed(2)}배 ({((mlBiasFactor - 1) * 100) >= 0 ? '+' : ''}
                        {((mlBiasFactor - 1) * 100).toFixed(0)}%)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.25}
                      step={0.01}
                      value={mlBiasFactor}
                      onChange={(e) => setMlBiasFactor(Number(e.target.value))}
                      className="w-full accent-[#2563eb]"
                    />
                    <div className="flex justify-between text-[11px] text-[#64748b] tabular-nums">
                      <span>0.80배 (-20%)</span>
                      <span>1.00배 (보정 없음)</span>
                      <span>1.25배 (+25%)</span>
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => setMlBiasFactor(1.0)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    기본값(1.00) 초기화
                  </button>
                </div>

                {/* Multi-Model Selector (1~3 models) */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#475569]">
                    비교할 ML 모델 선택 (1~3개 선택 · 첫 번째 선택 모델이 대표 모델로 적용)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        {
                          id: 'RandomForestRegressor' as MlModelName,
                          label: 'RandomForestRegressor (1차 기준선)',
                          color: '#f97316',
                        },
                        {
                          id: 'HistGradientBoostingRegressor' as MlModelName,
                          label: 'HistGradientBoostingRegressor (히스토그램 부스팅)',
                          color: '#06b6d4',
                        },
                        {
                          id: 'ExtraTreesRegressor' as MlModelName,
                          label: 'ExtraTreesRegressor (엑스트라 트리)',
                          color: '#9333ea',
                        },
                      ] as const
                    ).map((cfg) => {
                      const active = mlModels.includes(cfg.id);
                      const isRep = mlModels[0] === cfg.id;
                      return (
                        <button
                          key={cfg.id}
                          type="button"
                          onClick={() => toggleMlModel(cfg.id)}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                            active
                              ? 'bg-[#eff6ff] border-[#2563eb] text-[#0f172a] shadow-2xs'
                              : 'bg-[#f8fafc] border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cfg.color }}
                          />
                          <span>{cfg.label}</span>
                          {isRep && (
                            <span className="px-1.5 py-0.5 rounded bg-[#2563eb] text-white text-[10px]">
                              대표
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {mlForecast.insufficientData ? (
                  <div className="bg-[#fef3c7] border border-[#fde68a] rounded-xl px-4 py-3.5 text-sm font-semibold text-[#92400e] flex items-center gap-2.5">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-[#d97706]" />
                    <span>머신러닝 학습을 위해 최소 8주 이상의 수집 데이터가 필요합니다.</span>
                  </div>
                ) : (
                  (() => {
                    const modelCatalog: Record<
                      MlModelName,
                      { label: string; color: string; dashArray: string }
                    > = {
                      RandomForestRegressor: {
                        label: 'RandomForestRegressor (1차 기준선)',
                        color: '#f97316',
                        dashArray: '6 4',
                      },
                      HistGradientBoostingRegressor: {
                        label: 'HistGradientBoostingRegressor (히스토그램 부스팅)',
                        color: '#06b6d4',
                        dashArray: '2 4',
                      },
                      ExtraTreesRegressor: {
                        label: 'ExtraTreesRegressor (엑스트라 트리)',
                        color: '#9333ea',
                        dashArray: '8 3 2 3',
                      },
                    };

                    const repModelName = mlModels[0];
                    const repRes = mlForecast.modelResults[repModelName];
                    if (!repRes) return null;

                    const shortTermPoints = repRes.shortTermPoints;
                    const maxAbsSw3w = shortTermPoints.length
                      ? Math.max(...shortTermPoints.map((p) => Math.abs(p.swingIndexPred)))
                      : 0;
                    const meanSw3w = shortTermPoints.length
                      ? shortTermPoints.reduce((acc, p) => acc + p.swingIndexPred, 0) /
                        shortTermPoints.length
                      : 0;

                    const { lastObs, refBaseline } = mlForecast;
                    const deltaT = lastObs.t_mean - refBaseline.t_mean;
                    const deltaVpd = lastObs.vpd_mean - refBaseline.vpd_mean;
                    const deltaDli = lastObs.dli_daily - refBaseline.dli_daily;
                    const deltaFruit = lastObs.fruit_load - refBaseline.fruit_load;

                    const isDanger = maxAbsSw3w >= 20.0;
                    const isCaution = maxAbsSw3w >= 10.0 && !isDanger;

                    const guideItems: { title: string; body: string }[] = [];
                    if (isDanger || isCaution) {
                      const highTemp = deltaT >= 0.8 || lastObs.t_mean >= 22.5;
                      const lowTemp = deltaT <= -0.8 || lastObs.t_mean <= 17.5;
                      const highVpd = deltaVpd >= 0.15 || lastObs.vpd_mean >= 1.55;
                      const lowVpd = deltaVpd <= -0.15 || lastObs.vpd_mean <= 0.85;

                      if (highTemp && highVpd) {
                        guideItems.push({
                          title: '고온·과건조 엔탈피 불균형 대응',
                          body: `현재 평균온도(${lastObs.t_mean.toFixed(1)}°C, 기준 대비 ${deltaT >= 0 ? '+' : ''}${deltaT.toFixed(1)}°C)와 증기압차(${lastObs.vpd_mean.toFixed(2)} kPa, ${deltaVpd >= 0 ? '+' : ''}${deltaVpd.toFixed(2)} kPa)가 모두 높습니다. 고압 포그/가습 분무와 차광·냉방 환기를 병행하여 실내 엔탈피(현열+잠열)를 동시 하강시키고 기공 폐쇄를 방지하세요.`,
                        });
                      } else if (highTemp && lowVpd) {
                        guideItems.push({
                          title: '고온·과습(저 VPD) 엔탈피 정체 대응',
                          body: `온도(${lastObs.t_mean.toFixed(1)}°C)는 높으나 VPD(${lastObs.vpd_mean.toFixed(2)} kPa, ${deltaVpd >= 0 ? '+' : ''}${deltaVpd.toFixed(2)} kPa)가 낮아 증산이 억제되고 있습니다. 제습 공조 가동과 순환팬·천창 환기량 상향을 결합해 잠열 부하를 배출하세요.`,
                        });
                      } else if (lowTemp && lowVpd) {
                        guideItems.push({
                          title: '저온·과습(VPD 부족) 엔탈피 저하 대응',
                          body: `평균온도(${lastObs.t_mean.toFixed(1)}°C, ${deltaT >= 0 ? '+' : ''}${deltaT.toFixed(1)}°C)와 VPD(${lastObs.vpd_mean.toFixed(2)} kPa)가 동반 하락했습니다. 야간 최저온도 상향 및 최소 환기·제습 보완으로 결로를 예방하고 양수분 흡수력을 회복하세요.`,
                        });
                      } else if (lowTemp && highVpd) {
                        guideItems.push({
                          title: '저온·과건조 엔탈피 편차 대응',
                          body: `저온(${lastObs.t_mean.toFixed(1)}°C) 구간에서 VPD(${lastObs.vpd_mean.toFixed(2)} kPa)가 높아 난방 건조 스트레스가 우려됩니다. 보온 커튼 조기 밀폐 및 미세 가습으로 온습도 엔탈피 균형을 보정하세요.`,
                        });
                      } else if (highVpd) {
                        guideItems.push({
                          title: '증기압차 과다(고 VPD) 수분 밸런스 조정',
                          body: `VPD가 ${lastObs.vpd_mean.toFixed(2)} kPa(기준 대비 ${deltaVpd >= 0 ? '+' : ''}${deltaVpd.toFixed(2)})로 높아 가습·차광 보정으로 잎 증산 스트레스를 완화하는 엔탈피 제어를 권장합니다.`,
                        });
                      } else if (lowVpd) {
                        guideItems.push({
                          title: '증기압차 부족(저 VPD) 제습·환기 보완',
                          body: `VPD가 ${lastObs.vpd_mean.toFixed(2)} kPa(기준 대비 ${deltaVpd >= 0 ? '+' : ''}${deltaVpd.toFixed(2)})로 낮아 야간 가온 환기 및 제습 공조로 적정 증산 흐름을 확보하세요.`,
                        });
                      } else {
                        guideItems.push({
                          title: '선행 7주 시차·생육 리듬 연동 엔탈피 미세 조향',
                          body: `현재 온습도(${lastObs.t_mean.toFixed(1)}°C / VPD ${lastObs.vpd_mean.toFixed(2)} kPa)는 기준 부근이나 7주 전 광량(${lastObs.lagged_dli_7w.toFixed(1)})·온도(${lastObs.lagged_temp_7w.toFixed(1)}°C) 시차 영향으로 향후 스윙 변동이 예측됩니다. 주야간 온도차(RTR)와 습도 편차 진폭을 최소화하는 안정형 엔탈피 공조를 유지하세요.`,
                        });
                      }

                      if (deltaDli <= -1.5 || deltaFruit >= 3.0) {
                        guideItems.push({
                          title: '착과 부하 및 광-온 비(RTR) 조절',
                          body: `현재 일일 광량(${lastObs.dli_daily.toFixed(1)}, 기준 대비 ${deltaDli >= 0 ? '+' : ''}${deltaDli.toFixed(1)}) 대비 착과 부하(${lastObs.fruit_load.toFixed(1)}개/m², 기준 대비 ${deltaFruit >= 0 ? '+' : ''}${deltaFruit.toFixed(1)}) 부담이 커지고 있습니다. 적과를 통한 착과 부하 완화 및 24시간 평균온도 소폭 하향으로 수확량 급락 스윙을 방어하세요.`,
                        });
                      } else if (deltaDli >= 1.5 || deltaFruit <= -3.0) {
                        guideItems.push({
                          title: '동화산물 전류 및 착과 밸런스 확보',
                          body: `광량 여유(${lastObs.dli_daily.toFixed(1)}, ${deltaDli >= 0 ? '+' : ''}${deltaDli.toFixed(1)}) 대비 착과 부하(${lastObs.fruit_load.toFixed(1)}개/m²)를 적정 수준으로 유도하고 주간 광합성 산물이 과실로 원활히 이동하도록 주야간 온도 교차를 확보하세요.`,
                        });
                      } else {
                        const dirMsg = meanSw3w < 0 ? '하락(공급 저하)' : '상승(숙기 집중)';
                        guideItems.push({
                          title: '생육 및 수확 리듬 평준화',
                          body: `향후 3주 평균 ${meanSw3w >= 0 ? '+' : ''}${meanSw3w.toFixed(2)}%(${dirMsg}) 방향의 스윙이 예상되므로 현재 착과수(${lastObs.fruit_load.toFixed(1)}개/m²)와 8주 순광합성 적산량 추이를 점검해 수확 피크를 분산하세요.`,
                        });
                      }
                    }

                    return (
                      <div className="space-y-6">
                        {/* 1. 잔여 시즌 누적 수확량 전망 KPI (대표 모델 기준) */}
                        <div className="space-y-2.5">
                          {(() => {
                            const biasPct = (mlBiasFactor - 1.0) * 100.0;
                            const isBiasActive = Math.abs(mlBiasFactor - 1.0) > 1e-6;
                            return (
                              <>
                                <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                                  잔여 시즌 누적 수확량 전망 (1 ~ 52주차 · 대표 모델: {repModelName}
                                  {isBiasActive
                                    ? ` · 편향 보정 ${mlBiasFactor.toFixed(2)}배 (${biasPct >= 0 ? '+' : ''}${biasPct.toFixed(1)}%)`
                                    : ''}
                                  )
                                </div>
                                {isBiasActive && (
                                  <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl px-3.5 py-2.5 text-xs text-[#1e3a8a] leading-relaxed">
                                    🎯 <strong>예측 편향 보정 반영 중:</strong> 현재{' '}
                                    <strong>{mlBiasFactor.toFixed(2)}배</strong> (예측치{' '}
                                    <strong>
                                      {biasPct >= 0 ? '+' : ''}
                                      {biasPct.toFixed(1)}%
                                    </strong>
                                    )가 적용되어 있습니다. 보정 배율은{' '}
                                    <strong>
                                      미래 예측 수확량(<code>y_pred</code>), 단기 스윙 예측치, 잔여·최종 시즌 예상 수확량, 목표 달성률
                                    </strong>
                                    에만 반영되며, DB 과거 실측값·목표 기준선·홀드아웃 검증 오차는 원본 그대로 유지됩니다.
                                  </div>
                                )}
                              </>
                            );
                          })()}
                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                            <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                              <div className="text-xs font-semibold text-[#475569]">
                                현재까지 누적 수확량 (1~{currentMlBaseWeek}주)
                              </div>
                              <div className="text-xl font-extrabold text-[#0f172a] mt-1 tabular-nums">
                                {mlForecast.cumActual.toFixed(2)}{' '}
                                <span className="text-xs font-semibold">kg/m²</span>
                              </div>
                              <div className="text-[11px] font-semibold text-[#2563eb] mt-1">
                                {mlForecast.trainRows.length}주 실측 합계
                              </div>
                            </div>

                            <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                              <div className="text-xs font-semibold text-[#475569]">
                                {mlForecast.remainingWeeksCount > 0
                                  ? `잔여 시즌 예상 수확량 (${currentMlBaseWeek + 1}~52주)`
                                  : '잔여 시즌 예상 수확량 (완료)'}
                              </div>
                              <div className="text-xl font-extrabold text-[#f97316] mt-1 tabular-nums">
                                {repRes.cumFuture.toFixed(2)}{' '}
                                <span className="text-xs font-semibold">kg/m²</span>
                              </div>
                              <div className="text-[11px] font-semibold text-[#c2410c] mt-1">
                                잔여 {mlForecast.remainingWeeksCount}주 예측
                              </div>
                            </div>

                            <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                              <div className="text-xs font-semibold text-[#475569]">
                                최종 시즌 예상 총 수확량
                              </div>
                              <div className="text-xl font-extrabold text-[#0f172a] mt-1 tabular-nums">
                                {repRes.totalSeasonPred.toFixed(2)}{' '}
                                <span className="text-xs font-semibold">kg/m²</span>
                              </div>
                              <div className="text-[11px] font-semibold text-[#475569] mt-1 tabular-nums">
                                목표({mlForecast.seasonTargetSum.toFixed(1)}) 대비{' '}
                                {repRes.totalSeasonPred - mlForecast.seasonTargetSum >= 0
                                  ? '+'
                                  : ''}
                                {(repRes.totalSeasonPred - mlForecast.seasonTargetSum).toFixed(2)}{' '}
                                kg/m²
                              </div>
                            </div>

                            <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                              <div className="text-xs font-semibold text-[#475569]">
                                목표 수확량 대비 달성률
                              </div>
                              <div
                                className={`text-xl font-extrabold mt-1 tabular-nums ${
                                  repRes.achievementRate >= 95
                                    ? 'text-[#1d4ed8]'
                                    : 'text-[#b91c1c]'
                                }`}
                              >
                                {repRes.achievementRate.toFixed(1)}%
                              </div>
                              <div className="text-[11px] font-semibold text-[#475569] mt-1 tabular-nums">
                                기준 대비 {repRes.achievementRate - 100 >= 0 ? '+' : ''}
                                {(repRes.achievementRate - 100).toFixed(1)}%p
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 2. 향후 3주 단기 스윙 조기 경보 배지 (대표 모델 기준) */}
                        <div className="space-y-3">
                          <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                            단기 스윙 조기 경보 ({currentMlBaseWeek + 1} ~ {currentMlBaseWeek + 3}주차 예측 · 대표 모델: {repModelName})
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            {shortTermPoints.map((pt, idx) => {
                              const isD = pt.swingLevel === '위험';
                              const isC = pt.swingLevel === '주의';
                              return (
                                <div
                                  key={pt.weekNo}
                                  className={`rounded-xl p-4 border ${
                                    isD
                                      ? 'bg-[#fef2f2] border-[#fecaca]'
                                      : isC
                                      ? 'bg-[#fffbeb] border-[#fde68a]'
                                      : 'bg-[#eff6ff] border-[#bfdbfe]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-2">
                                    <span className="text-xs font-extrabold text-[#0f172a]">
                                      {pt.weekNo}주차 예측 (t+{idx + 1})
                                    </span>
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white ${
                                        isD
                                          ? 'bg-[#dc2626]'
                                          : isC
                                          ? 'bg-[#d97706]'
                                          : 'bg-[#1d4ed8]'
                                      }`}
                                    >
                                      {isD
                                        ? '스윙 위험 경보'
                                        : isC
                                        ? '스윙 주의 경보'
                                        : '정상 조향 유지'}
                                    </span>
                                  </div>
                                  <div
                                    className={`text-lg font-extrabold tabular-nums ${
                                      isD
                                        ? 'text-[#b91c1c]'
                                        : isC
                                        ? 'text-[#b45309]'
                                        : 'text-[#0f172a]'
                                    }`}
                                  >
                                    {pt.yPred.toFixed(2)}{' '}
                                    <span className="text-xs font-semibold">kg/m²</span>
                                    <span className="text-xs font-bold ml-2">
                                      (스윙 {pt.swingIndexPred >= 0 ? '+' : ''}
                                      {pt.swingIndexPred.toFixed(2)}%)
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#475569] mt-1 tabular-nums">
                                    직전 3주 이동평균 기준: {pt.ma3WeekRef.toFixed(2)} kg/m²
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* 2-1. 엔탈피 공조 & 생육 조향 권고 가이드 (테스트 모드 · 제어 버튼/슬라이더 없음) */}
                          {isDanger || isCaution ? (
                            <div
                              className={`rounded-xl p-4 border border-l-[5px] ${
                                isDanger
                                  ? 'bg-[#fff5f5] border-[#fecaca] border-l-[#dc2626]'
                                  : 'bg-[#fffbeb] border-[#fde68a] border-l-[#d97706]'
                              } text-[#0f172a]`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                <span className="text-sm font-extrabold">
                                  엔탈피 공조 &amp; 생육 조향 권고 가이드
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white ${
                                    isDanger ? 'bg-[#dc2626]' : 'bg-[#d97706]'
                                  }`}
                                >
                                  {isDanger
                                    ? `위험 경보 연동 (최대 |스윙| ${maxAbsSw3w.toFixed(1)}% ≥ 20%)`
                                    : `주의 경보 연동 (최대 |스윙| ${maxAbsSw3w.toFixed(1)}% ≥ 10%)`}
                                </span>
                              </div>
                              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px] leading-relaxed text-[#475569]">
                                {guideItems.map((item, idx) => (
                                  <li key={idx}>
                                    <strong className="text-[#0f172a]">{item.title}:</strong>{' '}
                                    {item.body}
                                  </li>
                                ))}
                              </ul>
                              <div className="mt-3 pt-2 border-t border-dashed border-[#cbd5e1] text-[11px] text-[#475569] font-medium">
                                ※ 현재 테스트 검증 단계로 자동/수동 공조 설비 직접 제어는 비활성화되어 있으며, 조향 권고 메시지만 제공됩니다.
                              </div>
                            </div>
                          ) : (
                            <div className="bg-[#eff6ff] border border-[#bfdbfe] border-l-[5px] border-l-[#2563eb] rounded-xl p-4 text-[#0f172a]">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <span className="text-sm font-extrabold">
                                  엔탈피 공조 &amp; 생육 조향 권고 가이드
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1d4ed8] text-white">
                                  안정 범위 (최대 |스윙| {maxAbsSw3w.toFixed(1)}% &lt; 10%)
                                </span>
                              </div>
                              <p className="text-xs sm:text-[13px] leading-relaxed text-[#475569]">
                                향후 3주 예상 스윙 지수가 모두 ±10% 이내로 예측되어{' '}
                                <strong className="text-[#0f172a]">
                                  현재 엔탈피 공조(온도 {lastObs.t_mean.toFixed(1)}°C · VPD{' '}
                                  {lastObs.vpd_mean.toFixed(2)} kPa) 및 생육 밸런스가 안정적
                                </strong>
                                입니다. 현재 설정된 자율 조향 운전 모드를 유지하세요.
                              </p>
                              <div className="mt-3 pt-2 border-t border-dashed border-[#bfdbfe] text-[11px] text-[#475569] font-medium">
                                ※ 현재 테스트 검증 단계로 자동/수동 공조 설비 직접 제어는 비활성화되어 있으며, 조향 권고 메시지만 제공됩니다.
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 3. 통합 시계열 차트 (파란 실선 + 선택 모델별 예측선 동시 비교 + 스윙 가이드) */}
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                            <span>
                              [{mlZone}] 1 ~ 52주차 수확량 실적(파란 실선) vs 선택 모델별 예측 비교 (스윙 가이드 포함)
                            </span>
                            <div className="flex flex-wrap items-center gap-3 text-[11px]">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-4 h-0.5 bg-[#1d4ed8] inline-block" /> 실제 수확량
                              </span>
                              {mlModels.map((mName) => {
                                const cfg = modelCatalog[mName];
                                return (
                                  <span key={mName} className="inline-flex items-center gap-1.5">
                                    <span
                                      className="w-4 h-0.5 border-t-2 border-dashed inline-block"
                                      style={{ borderColor: cfg.color }}
                                    />
                                    {mName}
                                  </span>
                                );
                              })}
                              <span className="inline-flex items-center gap-1.5 text-[#b45309]">
                                <span className="w-4 h-0.5 border-t-2 border-dashed border-[#d97706] inline-block" /> 주의 (±10%)
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-[#b91c1c]">
                                <span className="w-4 h-0.5 border-t-2 border-dotted border-[#dc2626] inline-block" /> 위험 (±20%)
                              </span>
                            </div>
                          </div>

                          {(() => {
                            const actualPlot = mlForecast.trainRows.filter((r) => r.week_no <= 52);
                            const repSeasonPts = repRes?.seasonFuturePoints ?? [];
                            const lastAct = actualPlot[actualPlot.length - 1];
                            const hasGuide = Boolean(lastAct && repSeasonPts.length > 0);
                            const guideNodes = hasGuide
                              ? [
                                  {
                                    weekNo: lastAct.week_no,
                                    ma3: repSeasonPts[0].ma3WeekRef,
                                  },
                                  ...repSeasonPts.map((p) => ({
                                    weekNo: p.weekNo,
                                    ma3: p.ma3WeekRef,
                                  })),
                                ].map((g) => ({
                                  weekNo: g.weekNo,
                                  u10: g.ma3 * 1.1,
                                  l10: Math.max(0, g.ma3 * 0.9),
                                  u20: g.ma3 * 1.2,
                                  l20: Math.max(0, g.ma3 * 0.8),
                                  uDanger: g.ma3 * 1.28,
                                  lDanger: Math.max(0, g.ma3 * 0.72),
                                }))
                              : [];

                            const allPredY: number[] = [];
                            for (const mName of mlModels) {
                              const mRes = mlForecast.modelResults[mName];
                              if (mRes) {
                                for (const p of mRes.seasonFuturePoints) allPredY.push(p.yPred);
                              }
                            }
                            const allY = [
                              ...actualPlot.map((r) => r.y_actual),
                              ...allPredY,
                              ...guideNodes.flatMap((g) => [g.l20, g.u20]),
                            ];
                            const rawMin = allY.length ? Math.min(...allY) : 1;
                            const rawMax = allY.length ? Math.max(...allY) : 5;
                            const yMin = Math.max(0, rawMin - 0.35);
                            const yMax = rawMax + 0.35;
                            const mlX = (w: number) => padL + ((w - 1) / 51) * plotW;
                            const mlY = (v: number) =>
                              padT + plotH - ((v - yMin) / Math.max(0.01, yMax - yMin)) * plotH;

                            const actualPts = actualPlot
                              .map((r) => `${mlX(r.week_no)},${mlY(r.y_actual)}`)
                              .join(' ');
                            const yTickVals = [0, 0.25, 0.5, 0.75, 1].map(
                              (t) => yMin + (yMax - yMin) * t
                            );

                            const buildBandPath = (
                              topGetter: (g: (typeof guideNodes)[number]) => number,
                              botGetter: (g: (typeof guideNodes)[number]) => number
                            ) => {
                              if (guideNodes.length < 2) return '';
                              const fwd = guideNodes
                                .map((g, i) => `${i === 0 ? 'M' : 'L'}${mlX(g.weekNo)},${mlY(topGetter(g))}`)
                                .join(' ');
                              const rev = [...guideNodes]
                                .reverse()
                                .map((g) => `L${mlX(g.weekNo)},${mlY(botGetter(g))}`)
                                .join(' ');
                              return `${fwd} ${rev} Z`;
                            };

                            const lastGuide = guideNodes[guideNodes.length - 1];

                            return (
                              <div className="space-y-2">
                                <div className="border border-[#e2e8f0] rounded-xl bg-white p-3">
                                  <svg
                                    viewBox={`0 0 ${svgW} ${svgH}`}
                                    className="w-full h-auto overflow-visible"
                                    role="img"
                                    aria-label="1~52주차 실제 및 멀티 모델 예측 수확량 차트"
                                  >
                                    {/* Swing Guide Bands over Forecast Region */}
                                    {hasGuide && guideNodes.length >= 2 && (
                                      <g>
                                        <path
                                          d={buildBandPath((g) => g.uDanger, (g) => g.u20)}
                                          fill="#dc2626"
                                          fillOpacity={0.06}
                                        />
                                        <path
                                          d={buildBandPath((g) => g.l20, (g) => g.lDanger)}
                                          fill="#dc2626"
                                          fillOpacity={0.06}
                                        />
                                        <path
                                          d={buildBandPath((g) => g.u20, (g) => g.u10)}
                                          fill="#f59e0b"
                                          fillOpacity={0.13}
                                        />
                                        <path
                                          d={buildBandPath((g) => g.l10, (g) => g.l20)}
                                          fill="#f59e0b"
                                          fillOpacity={0.13}
                                        />
                                        <path
                                          d={buildBandPath((g) => g.u10, (g) => g.l10)}
                                          fill="#dbeafe"
                                          fillOpacity={0.44}
                                        />

                                        {/* ±10% Caution Dashed Lines */}
                                        <polyline
                                          fill="none"
                                          stroke="#d97706"
                                          strokeWidth={1.4}
                                          strokeDasharray="5 4"
                                          points={guideNodes.map((g) => `${mlX(g.weekNo)},${mlY(g.u10)}`).join(' ')}
                                        />
                                        <polyline
                                          fill="none"
                                          stroke="#d97706"
                                          strokeWidth={1.4}
                                          strokeDasharray="5 4"
                                          points={guideNodes.map((g) => `${mlX(g.weekNo)},${mlY(g.l10)}`).join(' ')}
                                        />

                                        {/* ±20% Danger Dotted Lines */}
                                        <polyline
                                          fill="none"
                                          stroke="#dc2626"
                                          strokeWidth={1.6}
                                          strokeDasharray="3 3"
                                          points={guideNodes.map((g) => `${mlX(g.weekNo)},${mlY(g.u20)}`).join(' ')}
                                        />
                                        <polyline
                                          fill="none"
                                          stroke="#dc2626"
                                          strokeWidth={1.6}
                                          strokeDasharray="3 3"
                                          points={guideNodes.map((g) => `${mlX(g.weekNo)},${mlY(g.l20)}`).join(' ')}
                                        />

                                        {lastGuide && (
                                          <g fontSize="9.5" fontWeight="700" textAnchor="end">
                                            <text x={mlX(lastGuide.weekNo) - 3} y={mlY(lastGuide.u20) - 4} fill="#b91c1c">
                                              +20% 위험
                                            </text>
                                            <text x={mlX(lastGuide.weekNo) - 3} y={mlY(lastGuide.u10) - 3} fill="#b45309">
                                              +10% 주의
                                            </text>
                                            <text x={mlX(lastGuide.weekNo) - 3} y={mlY(lastGuide.l10) + 10} fill="#b45309">
                                              -10% 주의
                                            </text>
                                            <text x={mlX(lastGuide.weekNo) - 3} y={mlY(lastGuide.l20) + 11} fill="#b91c1c">
                                              -20% 위험
                                            </text>
                                          </g>
                                        )}
                                      </g>
                                    )}

                                    {yTickVals.map((tv, idx) => (
                                      <g key={idx}>
                                        <line
                                          x1={padL}
                                          y1={mlY(tv)}
                                          x2={padL + plotW}
                                          y2={mlY(tv)}
                                          stroke="#f1f5f9"
                                          strokeWidth={1}
                                        />
                                        <text
                                          x={padL - 8}
                                          y={mlY(tv) + 4}
                                          textAnchor="end"
                                          fontSize="11"
                                          fill="#475569"
                                        >
                                          {tv.toFixed(2)}
                                        </text>
                                      </g>
                                    ))}

                                    {[1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 52].map((w) => (
                                      <g key={w}>
                                        <line
                                          x1={mlX(w)}
                                          y1={padT}
                                          x2={mlX(w)}
                                          y2={padT + plotH}
                                          stroke="#f8fafc"
                                          strokeWidth={1}
                                        />
                                        <text
                                          x={mlX(w)}
                                          y={padT + plotH + 18}
                                          textAnchor="middle"
                                          fontSize="11"
                                          fill="#475569"
                                        >
                                          {w}주
                                        </text>
                                      </g>
                                    ))}

                                    <line
                                      x1={mlX(currentMlBaseWeek)}
                                      y1={padT}
                                      x2={mlX(currentMlBaseWeek)}
                                      y2={padT + plotH}
                                      stroke="#2563eb"
                                      strokeWidth={1.5}
                                      strokeDasharray="4 4"
                                    />
                                    <text
                                      x={mlX(currentMlBaseWeek) + 5}
                                      y={padT + 14}
                                      fontSize="11"
                                      fontWeight="700"
                                      fill="#2563eb"
                                    >
                                      기준: {currentMlBaseWeek}주차
                                    </text>

                                    {actualPts && (
                                      <polyline
                                        fill="none"
                                        stroke="#1d4ed8"
                                        strokeWidth={2.8}
                                        points={actualPts}
                                      />
                                    )}
                                    {actualPlot.map((r) => (
                                      <circle
                                        key={`ml-act-${r.week_no}`}
                                        cx={mlX(r.week_no)}
                                        cy={mlY(r.y_actual)}
                                        r={3.2}
                                        fill="#1d4ed8"
                                        stroke="#ffffff"
                                        strokeWidth={1}
                                      />
                                    ))}

                                    {mlModels.map((mName) => {
                                      const mRes = mlForecast.modelResults[mName];
                                      if (!mRes || !lastAct || mRes.seasonFuturePoints.length === 0) {
                                        return null;
                                      }
                                      const cfg = modelCatalog[mName];
                                      const pts = [
                                        `${mlX(lastAct.week_no)},${mlY(lastAct.y_actual)}`,
                                        ...mRes.seasonFuturePoints.map(
                                          (p) => `${mlX(p.weekNo)},${mlY(p.yPred)}`
                                        ),
                                      ].join(' ');
                                      return (
                                        <g key={`ml-line-${mName}`}>
                                          <polyline
                                            fill="none"
                                            stroke={cfg.color}
                                            strokeWidth={2.4}
                                            strokeDasharray={cfg.dashArray}
                                            points={pts}
                                          />
                                          {mRes.seasonFuturePoints.map((p) => (
                                            <circle
                                              key={`ml-pt-${mName}-${p.weekNo}`}
                                              cx={mlX(p.weekNo)}
                                              cy={mlY(p.yPred)}
                                              r={2.5}
                                              fill={cfg.color}
                                            />
                                          ))}
                                        </g>
                                      );
                                    })}
                                  </svg>
                                </div>

                                <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl px-3.5 py-2 text-xs text-[#1e3a8a]">
                                  💡 <strong>스윙 가이드 안내 ({repModelName} 기준)</strong>: 예측 구간의 스윙 지수는 직전 3주 이동평균(MA₃) 대비 변동률(
                                  <code className="font-mono-num">(예측치 − MA₃) / MA₃ × 100%</code>)로 산출되며,{' '}
                                  <strong>±10% 이내 정상 조향(파란 밴드)</strong> · <strong>±10~20% 주의(주황 파선)</strong> ·{' '}
                                  <strong>±20% 이상 위험(빨간 점선)</strong> 기준으로 표시됩니다.
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* 4. 모델별 성과(학습·홀드아웃 검증 MAE·RMSE) 및 52주 시즌 전망 비교 */}
                        <div className="space-y-2.5">
                          <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                            모델별 성과(학습·홀드아웃 검증 MAE·RMSE) 및 52주 시즌 전망 비교 ·{' '}
                            {mlForecast.canHoldoutVal
                              ? `마지막 3주(${mlForecast.valWeeksLabel}) 홀드아웃 검증 포함`
                              : '홀드아웃 검증: 12주 미만 데이터 부족'}
                          </div>
                          <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                            <table className="w-full text-xs">
                              <thead className="bg-[#f1f5f9] text-[#0f172a]">
                                <tr>
                                  <th className="px-3 py-2 text-left font-bold">모델명</th>
                                  <th className="px-3 py-2 text-right font-bold">학습 MAE (kg/m²)</th>
                                  <th className="px-3 py-2 text-right font-bold">학습 RMSE (kg/m²)</th>
                                  <th className="px-3 py-2 text-right font-bold">검증 MAE (kg/m²)</th>
                                  <th className="px-3 py-2 text-right font-bold">검증 RMSE (kg/m²)</th>
                                  <th className="px-3 py-2 text-right font-bold">향후 3주 평균 스윙 (%)</th>
                                  <th className="px-3 py-2 text-right font-bold">52주 예상 총 수확량 (kg/m²)</th>
                                  <th className="px-3 py-2 text-right font-bold">목표 달성률 (%)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                                {mlModels.map((mName, idx) => {
                                  const mRes = mlForecast.modelResults[mName];
                                  if (!mRes) return null;
                                  const cfg = modelCatalog[mName];
                                  return (
                                    <tr
                                      key={mName}
                                      className={idx === 0 ? 'bg-[#eff6ff] font-semibold' : 'hover:bg-[#f8fafc]'}
                                    >
                                      <td className="px-3 py-2.5 text-left text-[#0f172a] flex items-center gap-2">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: cfg.color }}
                                        />
                                        <span>
                                          {mName} {idx === 0 ? '(대표)' : ''}
                                        </span>
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono-num">
                                        {mRes.mae.toFixed(4)}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono-num">
                                        {mRes.rmse.toFixed(4)}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono-num text-[#2563eb] font-semibold">
                                        {mRes.valMae !== null ? mRes.valMae.toFixed(4) : 'N/A (데이터 부족)'}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono-num text-[#2563eb] font-semibold">
                                        {mRes.valRmse !== null ? mRes.valRmse.toFixed(4) : 'N/A (데이터 부족)'}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono-num">
                                        {mRes.shortAvgSwing >= 0 ? '+' : ''}
                                        {mRes.shortAvgSwing.toFixed(2)}%
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono-num font-bold text-[#0f172a]">
                                        {mRes.totalSeasonPred.toFixed(2)}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-mono-num font-bold text-[#2563eb]">
                                        {mRes.achievementRate.toFixed(1)}%
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* 5. 하단: 대표 모델 3주 상세 표 & 9개 피처 중요도 막대 그래프 */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-[#eff6ff]">
                          <div className="space-y-2.5">
                            <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                              향후 3주 단기 스윙 예측 상세 표 (대표 모델: {repModelName})
                            </div>
                            <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
                              <table className="w-full text-xs">
                                <thead className="bg-[#f1f5f9] text-[#0f172a]">
                                  <tr>
                                    <th className="px-3 py-2 text-left font-bold">예측 주차</th>
                                    <th className="px-3 py-2 text-right font-bold">직전 3주 이평</th>
                                    <th className="px-3 py-2 text-right font-bold">예상 수확량</th>
                                    <th className="px-3 py-2 text-right font-bold">예상 스윙</th>
                                    <th className="px-3 py-2 text-center font-bold">조향 상태 판정</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#f1f5f9] tabular-nums">
                                  {shortTermPoints.map((pt) => {
                                    const isD = pt.swingLevel === '위험';
                                    const isC = pt.swingLevel === '주의';
                                    return (
                                      <tr key={pt.weekNo} className="hover:bg-[#f8fafc]">
                                        <td className="px-3 py-2 font-bold text-[#0f172a]">
                                          {pt.weekNo}주차
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono-num">
                                          {pt.ma3WeekRef.toFixed(3)}
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono-num font-bold">
                                          {pt.yPred.toFixed(3)}
                                        </td>
                                        <td
                                          className={`px-3 py-2 text-right font-mono-num font-bold ${
                                            isD
                                              ? 'text-[#b91c1c]'
                                              : isC
                                              ? 'text-[#b45309]'
                                              : 'text-[#1d4ed8]'
                                          }`}
                                        >
                                          {pt.swingIndexPred >= 0 ? '+' : ''}
                                          {pt.swingIndexPred.toFixed(2)}%
                                        </td>
                                        <td className="px-3 py-2 text-center">
                                          <span
                                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                              isD
                                                ? 'bg-[#fee2e2] text-[#b91c1c]'
                                                : isC
                                                ? 'bg-[#fef3c7] text-[#b45309]'
                                                : 'bg-[#eff6ff] text-[#1d4ed8]'
                                            }`}
                                          >
                                            {isD
                                              ? '위험 경보 (≥20%)'
                                              : isC
                                              ? '주의 경보 (≥10%)'
                                              : '정상 조향 유지'}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <div className="bg-[#eff6ff] text-[#0f172a] px-3 py-2 rounded-lg text-xs font-bold">
                              주요 변수 중요도 9개 피처 (대표 모델: {repModelName})
                            </div>
                            <div className="border border-[#e2e8f0] rounded-xl p-4 space-y-2.5 bg-[#f8fafc]">
                              {repRes.featureImportances.map((fi) => (
                                <div key={fi.key} className="space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-[#0f172a]">{fi.label}</span>
                                    <span className="font-mono-num font-bold text-[#2563eb]">
                                      {(fi.importance * 100).toFixed(1)}%
                                    </span>
                                  </div>
                                  <div className="w-full h-2.5 bg-[#eff6ff] rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-[#2563eb] rounded-full transition-all"
                                      style={{ width: `${Math.min(100, fi.importance * 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const payload = {
                                schema_version: '4.8.1',
                                source_app: 'swing_analyzer_ml',
                                generated_at: new Date().toISOString(),
                                zone_id: mlZone,
                                base_week: currentMlBaseWeek,
                                rep_model: repModelName,
                                bias_factor: Number(mlBiasFactor.toFixed(2)),
                                features_used: [
                                  'ma_3week',
                                  'dli_daily',
                                  't_mean',
                                  'vpd_mean',
                                  'fruit_load',
                                  'cum_pn_8w',
                                  'tr_index',
                                  'lagged_dli_7w',
                                  'lagged_temp_7w',
                                ],
                                metrics: {
                                  train_mae: Number(repRes.mae.toFixed(4)),
                                  train_rmse: Number(repRes.rmse.toFixed(4)),
                                  val_mae: repRes.valMae !== null ? Number(repRes.valMae.toFixed(4)) : null,
                                  val_rmse: repRes.valRmse !== null ? Number(repRes.valRmse.toFixed(4)) : null,
                                  val_window: mlForecast.valWeeksLabel,
                                },
                                season_summary: {
                                  cum_actual: Number(mlForecast.cumActual.toFixed(3)),
                                  cum_future_pred: Number(repRes.cumFuture.toFixed(3)),
                                  total_season_pred: Number(repRes.totalSeasonPred.toFixed(3)),
                                  y_target_season: Number(mlForecast.seasonTargetSum.toFixed(3)),
                                  achievement_rate_pct: Number(repRes.achievementRate.toFixed(2)),
                                },
                                short_term_forecast: shortTermPoints.map((pt) => ({
                                  week_no: pt.weekNo,
                                  ma_3week: Number(pt.ma3WeekRef.toFixed(3)),
                                  y_pred: Number(pt.yPred.toFixed(3)),
                                  swing_index: Number(pt.swingIndexPred.toFixed(2)),
                                  swing_level: pt.swingLevel,
                                })),
                                season_forecast: repRes.seasonFuturePoints.map((pt) => ({
                                  week_no: pt.weekNo,
                                  ma_3week: Number(pt.ma3WeekRef.toFixed(3)),
                                  y_pred: Number(pt.yPred.toFixed(3)),
                                  swing_index: Number(pt.swingIndexPred.toFixed(2)),
                                  swing_level: pt.swingLevel,
                                })),
                              };
                              const blob = new Blob([JSON.stringify(payload, null, 2)], {
                                type: 'application/json;charset=utf-8;',
                              });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = 'ml_pred.json';
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#eff6ff] hover:bg-[#dbeafe] text-[#1d4ed8] border border-[#bfdbfe] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            타 앱 연계용 예측 결과 JSON 다운로드 (ml_pred.json)
                          </button>
                        </div>
                      </div>
                    );
                  })()
                )}
              </section>
            )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
