import io
import json
import math
import os
import sqlite3
from datetime import datetime
import numpy as np
import pandas as pd
import streamlit as st

try:
    from scipy import stats as scipy_stats
    SCIPY_AVAILABLE = True
except ImportError:
    SCIPY_AVAILABLE = False

try:
    import plotly.express as px
    import plotly.graph_objects as go
    PLOTLY_AVAILABLE = True
except ImportError:
    PLOTLY_AVAILABLE = False

try:
    from sklearn.ensemble import (
        ExtraTreesRegressor,
        HistGradientBoostingRegressor,
        RandomForestRegressor,
    )
    from sklearn.inspection import permutation_importance
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

# ==========================================
# 1. 페이지 기본 설정 (최상단 배치 필수)
# ==========================================
st.set_page_config(
    page_title="스윙 원인 분석 및 ML기반 예측 분석",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ==========================================
# 2. 스마트팜 전문 대시보드 커스텀 CSS & 웹폰트
# ==========================================
SMARTFARM_CSS = """
<style>
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Noto+Sans+KR:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap');

:root {
    --sf-navy: #0f172a;
    --sf-blue: #2563eb;
    --sf-blue-hover: #1d4ed8;
    --sf-blue-soft: #eff6ff;
    --sf-blue-tint: #dbeafe;
    --sf-bg: #ffffff;
    --sf-surface: #ffffff;
    --sf-surface-subtle: #f8fafc;
    --sf-border: #e2e8f0;
    --sf-border-blue: #bfdbfe;
    --sf-text: #0f172a;
    --sf-text-muted: #475569;
    --sf-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
}

html, body, [class*="css"], .stApp {
    font-family: 'Plus Jakarta Sans', 'Noto Sans KR', -apple-system, BlinkMacSystemFont, sans-serif;
    background-color: var(--sf-bg) !important;
    color: var(--sf-text);
}

[data-testid="stHeader"] {
    background: transparent !important;
    border-bottom: none !important;
    pointer-events: none !important;
}

[data-testid="stHeader"] * {
    pointer-events: auto !important;
}

.block-container {
    padding-top: 0.45rem !important;
    padding-bottom: 3rem !important;
    max-width: 1380px !important;
}

[data-testid="stSidebar"] {
    background-color: #f8fafc !important;
    border-right: 1px solid var(--sf-border) !important;
}

[data-testid="stSidebar"] .stMarkdown h1,
[data-testid="stSidebar"] .stMarkdown h2,
[data-testid="stSidebar"] .stMarkdown h3 {
    color: var(--sf-navy) !important;
}

.sf-top-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: 2.75rem;
    padding: 0.2rem 12.5rem 0.75rem 0;
    margin-bottom: 1.1rem;
    border-bottom: 1px solid var(--sf-border);
}

.sf-top-header-left {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    flex-wrap: wrap;
}

.sf-top-accent-bar {
    width: 4px;
    height: 1.35rem;
    border-radius: 9999px;
    background: linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%);
    flex-shrink: 0;
}

.sf-top-title {
    font-size: 1.35rem;
    font-weight: 800;
    color: var(--sf-navy);
    margin: 0;
    line-height: 1.25;
    letter-spacing: -0.02em;
}

.sf-top-sub {
    font-size: 0.82rem;
    font-weight: 500;
    color: var(--sf-text-muted);
    margin: 0;
    padding-left: 0.65rem;
    border-left: 1px solid #cbd5e1;
    line-height: 1.3;
}

@media (max-width: 768px) {
    .block-container {
        padding-top: 3rem !important;
    }
    .sf-top-header {
        padding-right: 0;
    }
    .sf-top-sub {
        padding-left: 0;
        border-left: none;
    }
}

.sf-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.28rem 0.75rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.02em;
}

.sf-pill-blue {
    background: var(--sf-blue-soft);
    color: var(--sf-blue-hover);
    border: 1px solid var(--sf-border-blue);
}

.sf-pill-blue-solid {
    background: var(--sf-blue);
    color: #ffffff;
}

.sf-kpi-card {
    background: var(--sf-surface-subtle);
    border: 1px solid var(--sf-border);
    border-radius: 14px;
    padding: 1rem 1.2rem;
    box-shadow: var(--sf-shadow);
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.sf-kpi-card:hover {
    transform: translateY(-2px);
    border-color: var(--sf-border-blue);
    box-shadow: 0 10px 24px rgba(37, 99, 235, 0.08);
}

.sf-kpi-label {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--sf-text-muted);
    margin-bottom: 0.3rem;
}

.sf-kpi-value {
    font-size: 1.45rem;
    font-weight: 800;
    color: var(--sf-navy);
    font-family: 'Plus Jakarta Sans', 'Noto Sans KR', sans-serif;
}

.sf-kpi-foot {
    font-size: 0.74rem;
    color: var(--sf-blue);
    font-weight: 600;
    margin-top: 0.25rem;
}

[data-testid="stVerticalBlockBorderWrapper"] {
    background-color: var(--sf-surface) !important;
    border: 1px solid var(--sf-border) !important;
    border-radius: 16px !important;
    box-shadow: var(--sf-shadow) !important;
    padding: 0.85rem 1.15rem !important;
}

[data-testid="stForm"] {
    background-color: var(--sf-surface) !important;
    border: 1px solid var(--sf-border) !important;
    border-radius: 16px !important;
    box-shadow: var(--sf-shadow) !important;
    padding: 1.4rem 1.5rem !important;
}

.sf-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 2px solid var(--sf-blue-tint);
    padding-bottom: 0.6rem;
    margin-bottom: 1rem;
}

.sf-section-title {
    font-size: 1.12rem;
    font-weight: 700;
    color: var(--sf-navy);
    margin: 0;
}

.sf-group-label {
    background: var(--sf-blue-soft);
    color: #1e3a8a;
    padding: 0.42rem 0.8rem;
    border-radius: 8px;
    font-size: 0.85rem;
    font-weight: 700;
    margin-bottom: 0.75rem;
    border-left: 4px solid var(--sf-blue);
}

html body .stApp [data-testid="stTabs"] [data-baseweb="tab-list"],
[data-testid="stTabs"] [data-baseweb="tab-list"],
.stTabs [data-baseweb="tab-list"] {
    gap: 6px !important;
    background-color: transparent !important;
    padding: 6px 0 0 0 !important;
    border-radius: 0 !important;
    border: none !important;
    border-bottom: 2px solid #cbd5e1 !important;
    box-shadow: none !important;
    flex-wrap: wrap !important;
    align-items: flex-end !important;
    margin-bottom: 0 !important;
}

html body .stApp [data-testid="stTabs"] button[role="tab"],
html body .stApp [data-testid="stTabs"] button[data-baseweb="tab"],
[data-testid="stTabs"] button[data-baseweb="tab"],
[data-testid="stTabs"] [data-baseweb="tab"],
.stTabs button[data-baseweb="tab"],
.stTabs [data-baseweb="tab"] {
    min-height: 46px !important;
    height: auto !important;
    border-radius: 10px 10px 0 0 !important;
    padding: 0.62rem 1.3rem !important;
    margin: 0 0 -2px 0 !important;
    font-weight: 600 !important;
    font-size: 0.9rem !important;
    color: #334155 !important;
    background-color: #f1f5f9 !important;
    border: 1.5px solid #cbd5e1 !important;
    border-top: 3px solid transparent !important;
    border-bottom: 2px solid #cbd5e1 !important;
    box-shadow: none !important;
    transition: all 0.15s ease !important;
    position: relative !important;
}

html body .stApp [data-testid="stTabs"] button[role="tab"] p,
html body .stApp [data-testid="stTabs"] button[role="tab"] div,
[data-testid="stTabs"] [data-baseweb="tab"] p,
[data-testid="stTabs"] [data-baseweb="tab"] span,
.stTabs [data-baseweb="tab"] p,
.stTabs [data-baseweb="tab"] span {
    color: inherit !important;
    font-weight: inherit !important;
    font-size: 0.9rem !important;
    margin: 0 !important;
}

html body .stApp [data-testid="stTabs"] button[role="tab"]:hover,
[data-testid="stTabs"] button[data-baseweb="tab"]:hover,
[data-testid="stTabs"] [data-baseweb="tab"]:hover,
.stTabs button[data-baseweb="tab"]:hover,
.stTabs [data-baseweb="tab"]:hover {
    background-color: #eff6ff !important;
    color: #1d4ed8 !important;
    border-color: #bfdbfe !important;
}

html body .stApp [data-testid="stTabs"] button[role="tab"][aria-selected="true"],
html body .stApp [data-testid="stTabs"] button[data-baseweb="tab"][aria-selected="true"],
[data-testid="stTabs"] button[data-baseweb="tab"][aria-selected="true"],
[data-testid="stTabs"] [data-baseweb="tab"][aria-selected="true"],
[data-testid="stTabs"] [aria-selected="true"],
.stTabs button[data-baseweb="tab"][aria-selected="true"],
.stTabs [data-baseweb="tab"][aria-selected="true"],
.stTabs [aria-selected="true"] {
    background: #ffffff !important;
    background-color: #ffffff !important;
    border: 1.5px solid #bfdbfe !important;
    border-top: 4px solid #2563eb !important;
    border-bottom: 2px solid #ffffff !important;
    color: #1d4ed8 !important;
    font-weight: 800 !important;
    padding-top: 0.72rem !important;
    padding-bottom: 0.68rem !important;
    box-shadow: 0 -3px 10px rgba(37, 99, 235, 0.08) !important;
    z-index: 5 !important;
}

html body .stApp [data-testid="stTabs"] [data-baseweb="tab-border"],
html body .stApp [data-testid="stTabs"] [data-baseweb="tab-highlight"],
[data-testid="stTabs"] [data-baseweb="tab-border"],
[data-testid="stTabs"] [data-baseweb="tab-highlight"],
.stTabs [data-baseweb="tab-border"],
.stTabs [data-baseweb="tab-highlight"] {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    height: 0 !important;
    background: transparent !important;
}

[data-testid="stTabs"] [data-baseweb="tab-panel"] {
    padding-top: 0 !important;
    margin-top: -1px !important;
}

[data-testid="stTabs"] [data-baseweb="tab-panel"] > div > [data-testid="stVerticalBlockBorderWrapper"],
[data-testid="stTabs"] [data-baseweb="tab-panel"] > div > [data-testid="stForm"] {
    border-top-left-radius: 0 !important;
    border-color: #bfdbfe !important;
}

.stButton > button,
[data-testid="stFormSubmitButton"] > button,
.stDownloadButton > button {
    background-color: var(--sf-blue) !important;
    color: #ffffff !important;
    border: none !important;
    border-radius: 10px !important;
    padding: 0.58rem 1.25rem !important;
    font-weight: 700 !important;
    font-size: 0.9rem !important;
    box-shadow: 0 4px 12px rgba(37, 99, 235, 0.22) !important;
    transition: all 0.18s ease !important;
}

.stButton > button:hover,
[data-testid="stFormSubmitButton"] > button:hover,
.stDownloadButton > button:hover {
    background-color: var(--sf-blue-hover) !important;
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(29, 78, 216, 0.28) !important;
}

[data-testid="stNumberInput"] input,
[data-baseweb="select"] > div {
    border-radius: 10px !important;
    border-color: #cbd5e1 !important;
    background-color: #f8fafc !important;
}

[data-testid="stFileUploader"] section {
    background-color: #f8fafc !important;
    border: 2px dashed #93c5fd !important;
    border-radius: 14px !important;
}

[data-testid="stDataFrame"] {
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid var(--sf-border);
}

.sf-sidebar-card {
    background: var(--sf-surface);
    border: 1px solid var(--sf-border);
    border-radius: 12px;
    padding: 0.9rem 1rem;
    margin-bottom: 0.75rem;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.sf-sidebar-guide-title {
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--sf-blue-hover);
    margin-bottom: 0.6rem;
    display: flex;
    align-items: center;
    gap: 0.35rem;
}

.sf-sidebar-guide-item {
    padding: 0.45rem 0.6rem;
    border-radius: 8px;
    background: var(--sf-surface-subtle);
    border: 1px solid var(--sf-border);
    margin-bottom: 0.45rem;
}

.sf-sidebar-guide-item:last-child {
    margin-bottom: 0;
}

.sf-sidebar-guide-label {
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--sf-navy);
    margin-bottom: 0.12rem;
}

.sf-sidebar-guide-desc {
    font-size: 0.73rem;
    color: var(--sf-text-muted);
    line-height: 1.42;
}

[data-testid="stSidebar"] [data-testid="stExpander"] {
    background-color: var(--sf-surface) !important;
    border: 1px solid var(--sf-border) !important;
    border-radius: 12px !important;
    overflow: hidden;
}

[data-testid="stSidebar"] [data-testid="stExpander"] summary {
    font-size: 0.8rem !important;
    font-weight: 600 !important;
    color: var(--sf-text-muted) !important;
}

[data-testid="stSidebar"] [data-testid="stExpander"] summary:hover {
    color: var(--sf-blue-hover) !important;
}

.sf-insight-card {
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-left: 5px solid var(--sf-blue);
    border-radius: 12px;
    padding: 1rem 1.2rem;
    color: var(--sf-navy);
    font-size: 0.92rem;
    line-height: 1.6;
}
</style>
"""
st.markdown(SMARTFARM_CSS, unsafe_allow_html=True)

# ==========================================
# 3. 기준선 CSV 로드 및 DB 초기화 / 파생변수 연산
# ==========================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
possible_paths = [
    os.path.join(BASE_DIR, "cold_start_standards.csv"),
    "/mount/src/smartfarm-fasd/cold_start_standards.csv",
    "cold_start_standards.csv",
    "./cold_start_standards.csv",
    os.path.join(os.getcwd(), "cold_start_standards.csv"),
]

MASTER_COL_ALIASES = {
    "cum_p_n_8w": "cum_pn_8w",
    "st_cum_p_n_8w": "st_cum_pn_8w",
    "cum_p_n_daily": "cum_pn_daily",
    "st_cum_p_n_daily": "st_cum_pn_daily",
    "tr_ratio": "tr_index",
    "st_tr_ratio": "st_tr_index",
    "t_avg": "t_mean",
    "temp_mean": "t_mean",
    "st_t_avg": "st_t_mean",
    "st_temp_mean": "st_t_mean",
    "fruit_weight_avg": "w_avg",
    "avg_fruit_weight": "w_avg",
    "st_fruit_weight_avg": "st_w_avg",
    "st_avg_fruit_weight": "st_w_avg",
}

def normalize_master_columns(df: pd.DataFrame) -> pd.DataFrame:
    """레거시 변수코드를 텍사스 실리 토마토 보고서 4.1~4.8 마스터 코드로 자동 정규화"""
    if df is None or df.empty:
        return df
    df = df.copy()
    df.columns = [str(c).strip().replace("\ufeff", "") for c in df.columns]
    for old_col, new_col in MASTER_COL_ALIASES.items():
        if old_col in df.columns:
            if new_col in df.columns:
                df[new_col] = df[new_col].combine_first(df[old_col])
                df = df.drop(columns=[old_col])
            else:
                df = df.rename(columns={old_col: new_col})
    return df

CSV_STRING_COLS = (
    "zone_id",
    "current_stage",
    "steering_stage",
    "steering_guardrail",
    "steering_updated_at",
    "steering_active",
    "leaf_posture_code",
)

def _coerce_uploaded_string_cols(df: pd.DataFrame) -> pd.DataFrame:
    if df is None or df.empty:
        return df
    df = df.copy()
    df.columns = [str(c).lstrip("\ufeff").strip() for c in df.columns]
    for col in CSV_STRING_COLS:
        if col in df.columns:
            df[col] = df[col].apply(lambda v: None if pd.isna(v) else str(v)).astype("object")
    return df

def read_csv_with_fallback(source) -> pd.DataFrame:
    if isinstance(source, (bytes, bytearray)):
        raw_bytes = bytes(source)
    elif isinstance(source, str) and os.path.exists(source):
        with open(source, "rb") as f:
            raw_bytes = f.read()
    else:
        source.seek(0)
        raw_bytes = source.read()
        if isinstance(raw_bytes, str):
            raw_bytes = raw_bytes.encode("utf-8")

    dtype_map = {col: "object" for col in CSV_STRING_COLS}
    for enc in ("utf-8-sig", "utf-8", "cp949", "euc-kr"):
        try:
            df = pd.read_csv(io.BytesIO(raw_bytes), encoding=enc, dtype=dtype_map)
            return _coerce_uploaded_string_cols(df)
        except UnicodeDecodeError:
            continue
        except Exception:
            try:
                df = pd.read_csv(io.BytesIO(raw_bytes), encoding=enc)
                return _coerce_uploaded_string_cols(df)
            except UnicodeDecodeError:
                continue
    text_decoded = raw_bytes.decode("utf-8-sig", errors="replace")
    df = pd.read_csv(io.StringIO(text_decoded))
    return _coerce_uploaded_string_cols(df)

@st.cache_data
def load_benchmark_data():
    for path in possible_paths:
        if os.path.exists(path):
            try:
                df = read_csv_with_fallback(path)
                df = normalize_master_columns(df)
                return df, path
            except Exception:
                continue
    return pd.DataFrame(), None

df_bench, BENCHMARK_CSV = load_benchmark_data()
DB_NAME = os.path.join(BASE_DIR, "smartfarm_yield_swing.db")

def init_db():
    if not os.path.exists(DB_NAME):
        conn = sqlite3.connect(DB_NAME)
        empty_df = pd.DataFrame(columns=[
            "zone_id", "week_no", "dli_daily", "t_mean", "t_day", "t_night",
            "dif_temp", "vpd_mean", "vpd_max", "rtr", "rh_mean", "dew_point", "cum_pn_8w",
            "fruit_load", "t_leaf", "cwsi", "stem_diameter", "stem_shrinkage",
            "vwc", "drainage_rate", "fli", "tr_index", "gdd_8w", "lagged_dli_7w",
            "lagged_temp_7w", "w_avg", "y_actual", "y_target", "yield_swing_delta",
            "ma_3week", "swing_index", "grade_distribution", "brix_variance",
            "cum_pn_daily", "n_supply_daily", "cn_ratio", "truss_dist_cm",
            "leaf_posture_code", "leaf_spad", "transpiration_daily", "night_dryback_pct",
            "feed_ec", "drain_ec", "screen1_pct", "screen2_pct",
            "gbi_stem_score", "gbi_truss_leaf_score", "gbi_spad_score",
            "gbi_transp_score", "gbi_dryback_score", "gbi_score",
            "current_stage", "steering_stage", "steering_active", "steering_gain",
            "steering_guardrail", "steering_updated_at"
        ])
        empty_df.to_sql("yield_swing_data", conn, index=False, if_exists="replace")
        conn.close()

STEERING_COL_DEFAULTS = {
    "cum_pn_daily": np.nan,
    "n_supply_daily": np.nan,
    "cn_ratio": np.nan,
    "truss_dist_cm": np.nan,
    "leaf_posture_code": np.nan,
    "leaf_spad": np.nan,
    "transpiration_daily": np.nan,
    "night_dryback_pct": np.nan,
    "feed_ec": np.nan,
    "drain_ec": np.nan,
    "screen1_pct": np.nan,
    "screen2_pct": np.nan,
    "gbi_stem_score": np.nan,
    "gbi_truss_leaf_score": np.nan,
    "gbi_spad_score": np.nan,
    "gbi_transp_score": np.nan,
    "gbi_dryback_score": np.nan,
    "gbi_score": np.nan,
    "current_stage": "STANDBY",
    "steering_stage": None,
    "steering_active": None,
    "steering_gain": np.nan,
    "steering_guardrail": None,
    "steering_updated_at": None,
}

STRING_STEERING_COLS = (
    "zone_id",
    "current_stage",
    "steering_stage",
    "steering_guardrail",
    "steering_updated_at",
)

NUMERIC_STEERING_COLS = (
    "cum_pn_daily",
    "n_supply_daily",
    "cn_ratio",
    "truss_dist_cm",
    "leaf_spad",
    "transpiration_daily",
    "night_dryback_pct",
    "feed_ec",
    "drain_ec",
    "screen1_pct",
    "screen2_pct",
    "gbi_stem_score",
    "gbi_truss_leaf_score",
    "gbi_spad_score",
    "gbi_transp_score",
    "gbi_dryback_score",
    "gbi_score",
    "steering_gain",
)

def ensure_steering_columns(df: pd.DataFrame) -> pd.DataFrame:
    if df is None:
        return pd.DataFrame()
    df = df.copy()
    for col_k, default_v in STEERING_COL_DEFAULTS.items():
        if col_k not in df.columns:
            df[col_k] = default_v
    for str_col in (*STRING_STEERING_COLS, "steering_active", "leaf_posture_code"):
        if str_col in df.columns:
            df[str_col] = df[str_col].astype("object")
    for num_col in NUMERIC_STEERING_COLS:
        if num_col in df.columns:
            df[num_col] = pd.to_numeric(df[num_col], errors="coerce").astype("float64")
    if "dif_temp" not in df.columns and "t_day" in df.columns and "t_night" in df.columns:
        df["dif_temp"] = pd.to_numeric(df["t_day"], errors="coerce") - pd.to_numeric(df["t_night"], errors="coerce")
    return df

DEFAULT_STEERING_CALIB = {
    "schema_version": "4.8.1",
    "weights": {
        "stem": 0.30,
        "transpiration": 0.25,
        "dryback": 0.25,
        "truss_leaf": 0.10,
        "spad": 0.10,
    },
    "references": {
        "stem_diameter": 11.0,
        "truss_dist_cm": 16.0,
        "leaf_spad": 46.0,
        "transpiration_daily": 3.2,
        "night_dryback_pct": 11.5,
    },
    "cn_band": {
        "target": 1.00,
        "min": 0.90,
        "max": 1.10,
    },
    "guardrails": {
        "tr_index_min": 2.20,
        "cwsi_max": 0.35,
        "vwc_min": 50.0,
    },
}

def load_steering_calib():
    calib_path = os.path.join(BASE_DIR, "crop_steering_calib.json")
    if os.path.exists(calib_path):
        try:
            with open(calib_path, "r", encoding="utf-8") as fp:
                loaded = json.load(fp)
            merged = json.loads(json.dumps(DEFAULT_STEERING_CALIB))
            for sect in ["weights", "references", "cn_band", "guardrails"]:
                if isinstance(loaded.get(sect), dict):
                    merged[sect].update(loaded[sect])
            return merged
        except Exception:
            pass
    return json.loads(json.dumps(DEFAULT_STEERING_CALIB))

def compute_crop_steering(params: dict, calib: dict) -> dict:
    """4.2절 작물 생육 조향 3단계 자율 판단·처방·안전 인터락 연산"""
    w_cfg = calib["weights"]
    ref_cfg = calib["references"]
    cn_cfg = calib["cn_band"]
    gr_cfg = calib["guardrails"]

    stem_diam = float(params["stem_diameter"])
    truss_dist = float(params["truss_dist_cm"])
    posture_code = float(params["leaf_posture_code"])
    spad_val = float(params["leaf_spad"])
    transp_val = float(params["transpiration_daily"])
    dryback_val = float(params["night_dryback_pct"])

    ref_stem = float(params.get("ref_stem_diameter") or ref_cfg["stem_diameter"])
    ref_truss = float(ref_cfg["truss_dist_cm"])
    ref_spad = float(ref_cfg["leaf_spad"])
    ref_transp = float(ref_cfg["transpiration_daily"])
    ref_dryback = float(ref_cfg["night_dryback_pct"])

    # [1단계] GBI 5대 지표 편차 점수 (-0.50 ~ +0.50)
    d_score = float(np.clip((stem_diam - ref_stem) / 2.5, -0.50, 0.50))
    a_score = float(np.clip(((truss_dist - ref_truss) / 6.0) * 0.65 + posture_code * 0.25, -0.50, 0.50))
    c_score = float(np.clip((spad_val - ref_spad) / 12.0, -0.50, 0.50))
    t_score = float(np.clip((transp_val - ref_transp) / 1.6, -0.50, 0.50))
    w_score = float(np.clip((ref_dryback - dryback_val) / 8.0, -0.50, 0.50))

    gbi_score = float(
        w_cfg["stem"] * d_score
        + w_cfg["transpiration"] * t_score
        + w_cfg["dryback"] * w_score
        + w_cfg["truss_leaf"] * a_score
        + w_cfg["spad"] * c_score
    )

    if gbi_score >= 0.22:
        raw_stage = "GEN_2"
        tendency_label = "강한 영양생장 성향 (+) → 생식 조향 2단계 필요"
    elif gbi_score >= 0.08:
        raw_stage = "GEN_1"
        tendency_label = "완만한 영양생장 성향 (+) → 생식 조향 1단계 필요"
    elif gbi_score <= -0.22:
        raw_stage = "VEG_2"
        tendency_label = "강한 생식생장 성향 (-) → 영양 조향 2단계 필요"
    elif gbi_score <= -0.08:
        raw_stage = "VEG_1"
        tendency_label = "완만한 생식생장 성향 (-) → 영양 조향 1단계 필요"
    else:
        raw_stage = "STANDBY"
        tendency_label = "영양·생식 균형 유지 (±0.08 이내)"

    # [3단계] C/N율 기반 강도 조절 · 종료 판정 & T/R 안전 인터락
    cum_pn_daily = float(params["cum_pn_daily"])
    n_supply_daily = max(0.1, float(params["n_supply_daily"]))
    cn_ratio = cum_pn_daily / n_supply_daily
    cn_min = float(cn_cfg["min"])
    cn_max = float(cn_cfg["max"])

    tr_index = float(params["tr_index"])
    cwsi_val = float(params["cwsi"])
    vwc_curr = float(params["vwc"])

    final_stage = raw_stage
    if raw_stage == "STANDBY":
        gain = 0.0
        steering_active = False
        cn_status = "생육 밸런스(GBI)가 균형 구간 안에 있어 조향 개입 없이 대기(STANDBY) 유지"
    elif cn_min <= cn_ratio <= cn_max and abs(gbi_score) < 0.12:
        final_stage = "STANDBY"
        gain = 0.0
        steering_active = False
        cn_status = f"광합성-질소 수지({cn_ratio:.2f})가 정상 범위({cn_min:.2f}~{cn_max:.2f})로 복귀하고 생육 밸런스도 안정되어 표준 복귀(조향 종료)"
    else:
        steering_active = True
        gain = 1.25 if raw_stage in ("GEN_2", "VEG_2") else 1.00
        if cn_ratio < cn_min:
            if raw_stage.startswith("GEN"):
                gain *= 1.20
                cn_status = f"광합성-질소 수지({cn_ratio:.2f} < {cn_min:.2f})가 질소 과다 쪽이므로 생식 조향 처방 세기 강화 ({gain:.2f}배)"
            else:
                gain *= 0.70
                cn_status = f"광합성-질소 수지({cn_ratio:.2f} < {cn_min:.2f})가 질소 여유 상태이므로 영양 조향 처방 세기 완화 ({gain:.2f}배)"
        elif cn_ratio > cn_max:
            if raw_stage.startswith("GEN"):
                gain *= 0.70
                cn_status = f"광합성-질소 수지({cn_ratio:.2f} > {cn_max:.2f})가 탄수화물 과다·질소 부족 쪽이므로 생식 조향 처방 세기 완화 ({gain:.2f}배)"
            else:
                gain *= 1.20
                cn_status = f"광합성-질소 수지({cn_ratio:.2f} > {cn_max:.2f})가 생식 과부하 우려 구간이므로 영양 조향 처방 세기 강화 ({gain:.2f}배)"
        else:
            gain_txt = "1.0" if abs(gain - 1.0) < 1e-6 else f"{gain:.2f}"
            cn_status = f"광합성(탄소) 대비 질소 수지({cn_ratio:.2f})가 정상 범위({cn_min:.2f}~{cn_max:.2f}) 안이므로 기본 세기({gain_txt}배)로 처방 유지"

    guardrail_msgs = []
    tr_min = float(gr_cfg["tr_index_min"])
    cwsi_max = float(gr_cfg["cwsi_max"])
    vwc_min = float(gr_cfg["vwc_min"])

    if final_stage.startswith("GEN") and tr_index < tr_min:
        if final_stage == "GEN_2":
            final_stage = "GEN_1"
        gain = min(gain, 0.60)
        guardrail_msgs.append("지상부 대비 뿌리 부담 증가 · 오후 관수 조기 차단 및 야간 드라이백 강화")

    if final_stage.startswith("GEN") and (cwsi_val >= cwsi_max or vwc_curr <= vwc_min):
        gain = min(gain, 0.65)
        guardrail_msgs.append(f"뿌리 수분 흡수 부담 감지(CWSI {cwsi_val:.2f}, VWC {vwc_curr:.1f}%) · 과도한 건조 조향 제한")

    guardrail_text = (
        f"보호 작동 ({' / '.join(guardrail_msgs)})"
        if guardrail_msgs
        else "정상 (뿌리 흡수 여력 양호 · 관수 제한 미작동)"
    )

    # [2단계] 5대 조향 레버 목표 처방값 산출
    intensity_map = {"GEN_2": 1.6, "GEN_1": 1.0, "STANDBY": 0.0, "VEG_1": -1.0, "VEG_2": -1.6}
    gen_intensity = intensity_map.get(final_stage, 0.0)

    t_mean_curr = float(params["t_mean"])
    t_day_curr = float(params["t_day"])
    t_night_curr = float(params["t_night"])
    base_dif = t_day_curr - t_night_curr
    dli_curr = float(params["dli_daily"])
    feed_ec_curr = float(params["feed_ec"])
    drain_ec_curr = float(params["drain_ec"])
    sc1_curr = float(params["screen1_pct"])
    sc2_curr = float(params["screen2_pct"])

    target_dif = float(np.clip(base_dif + 1.8 * gen_intensity * gain, 2.5, 11.0))
    target_t_day = round(t_mean_curr + target_dif / 2.0, 2)
    target_t_night = round(t_mean_curr - target_dif / 2.0, 2)
    target_vwc = float(np.clip(vwc_curr - 2.5 * gen_intensity * gain, 52.0, 68.0))
    target_dryback = float(np.clip(dryback_val + 2.2 * gen_intensity * gain, 6.0, 17.5))
    target_feed_ec = float(np.clip(feed_ec_curr + 0.25 * gen_intensity * gain, 2.0, 3.6))
    target_drain_ec = float(np.clip(drain_ec_curr + 0.35 * gen_intensity * gain, 2.5, 4.8))
    target_sc1 = float(np.clip(sc1_curr - 8.0 * gen_intensity * gain, 0.0, 80.0))
    target_sc2 = float(np.clip(sc2_curr - 5.0 * gen_intensity * gain, 0.0, 80.0))
    target_rtr = round((dli_curr * 10.0) / max(t_mean_curr - 0.35 * gen_intensity * gain, 12.0), 2)

    return {
        "gbi_stem_score": round(d_score, 3),
        "gbi_truss_leaf_score": round(a_score, 3),
        "gbi_spad_score": round(c_score, 3),
        "gbi_transp_score": round(t_score, 3),
        "gbi_dryback_score": round(w_score, 3),
        "gbi_score": round(gbi_score, 4),
        "tendency_label": tendency_label,
        "current_stage": normalize_steering_stage(params.get("current_stage")),
        "raw_stage": raw_stage,
        "steering_stage": final_stage,
        "steering_active": steering_active,
        "steering_gain": round(gain, 2),
        "cn_ratio": round(cn_ratio, 3),
        "cn_status": cn_status,
        "guardrail_triggered": len(guardrail_msgs) > 0,
        "steering_guardrail": guardrail_text,
        "target_dif_temp": round(target_dif, 2),
        "target_t_day": target_t_day,
        "target_t_night": target_t_night,
        "target_vwc": round(target_vwc, 1),
        "target_night_dryback_pct": round(target_dryback, 1),
        "target_feed_ec": round(target_feed_ec, 2),
        "target_drain_ec": round(target_drain_ec, 2),
        "target_screen1_pct": round(target_sc1, 1),
        "target_screen2_pct": round(target_sc2, 1),
        "target_rtr": target_rtr,
    }

VALID_STEERING_STAGES = ("STANDBY", "VEG_1", "VEG_2", "GEN_1", "GEN_2")

def normalize_leaf_posture_code(val) -> int:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return 0
    try:
        fval = float(val)
        if not np.isnan(fval):
            if fval < -0.5:
                return -1
            if fval > 0.5:
                return 1
            return 0
    except (TypeError, ValueError):
        pass
    s = str(val).strip().upper()
    if any(tok in s for tok in ("UP", "상향", "직립", "생식")):
        return -1
    if any(tok in s for tok in ("DOWN", "하향", "처짐", "영양")):
        return 1
    return 0

def normalize_steering_stage(val) -> str:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return "STANDBY"
    s = str(val).strip().upper()
    return s if s in VALID_STEERING_STAGES else "STANDBY"

def _safe_float(val, fallback: float) -> float:
    if val is None:
        return float(fallback)
    try:
        fval = float(val)
        return float(fallback) if np.isnan(fval) else fval
    except (TypeError, ValueError):
        return float(fallback)

def calculate_derived_variables(df):
    df = normalize_master_columns(df)
    if df is None or df.empty:
        return ensure_steering_columns(df)
    df = df.copy()

    if "zone_id" not in df.columns:
        df["zone_id"] = "Zone_A"
    else:
        df["zone_id"] = (
            df["zone_id"]
            .fillna("Zone_A")
            .astype(str)
            .str.strip()
            .replace({"": "Zone_A", "nan": "Zone_A", "None": "Zone_A"})
        )

    core_numeric_fallbacks = {
        "week_no": 1.0,
        "dli_daily": 25.0,
        "t_mean": 20.0,
        "vpd_mean": 1.3,
        "vpd_max": 1.8,
        "rh_mean": 75.0,
        "fruit_load": 70.0,
        "cwsi": 0.2,
        "stem_diameter": 11.0,
        "stem_shrinkage": 0.4,
        "vwc": 60.0,
        "drainage_rate": 30.0,
        "y_actual": 3.5,
        "y_target": 3.0,
    }
    for ncol, nfallback in core_numeric_fallbacks.items():
        if ncol not in df.columns:
            df[ncol] = float(nfallback)
        else:
            df[ncol] = pd.to_numeric(df[ncol], errors="coerce").fillna(float(nfallback)).astype("float64")
    df["week_no"] = df["week_no"].round().astype(int)

    if "t_day" not in df.columns:
        df["t_day"] = df["t_mean"] + 3.0
    else:
        df["t_day"] = pd.to_numeric(df["t_day"], errors="coerce").fillna(df["t_mean"] + 3.0).astype("float64")
    if "t_night" not in df.columns:
        df["t_night"] = df["t_mean"] - 3.0
    else:
        df["t_night"] = pd.to_numeric(df["t_night"], errors="coerce").fillna(df["t_mean"] - 3.0).astype("float64")
    if "t_leaf" not in df.columns:
        df["t_leaf"] = df["t_mean"] - 1.0
    else:
        df["t_leaf"] = pd.to_numeric(df["t_leaf"], errors="coerce").fillna(df["t_mean"] - 1.0).astype("float64")

    df = df.sort_values(by=["zone_id", "week_no"]).reset_index(drop=True)
    df["dif_temp"] = df["t_day"] - df["t_night"]
    df["rtr"] = (df["dli_daily"] * 10.0) / df["t_mean"].clip(lower=1.0)
    df["dew_point"] = df["t_mean"] - ((100.0 - df["rh_mean"]) / 5.0)
    df["x1_cum_dli_8w"] = df.groupby("zone_id")["dli_daily"].transform(lambda x: x.rolling(window=8, min_periods=1).sum())
    df["gdd_8w"] = df.groupby("zone_id")["t_mean"].transform(lambda x: x.rolling(window=8, min_periods=1).sum())
    df["temp_pn"] = (df["dli_daily"] * 0.85) - (df["vpd_mean"] * 1.2)
    df["cum_pn_8w"] = df.groupby("zone_id")["temp_pn"].transform(lambda x: x.rolling(window=8, min_periods=1).sum() * 10 + 500).clip(lower=300, upper=1200)
    df = df.drop(columns=["temp_pn"])
    df["lagged_dli_7w"] = df.groupby("zone_id")["dli_daily"].shift(7).fillna(df["dli_daily"].iloc[0])
    df["lagged_temp_7w"] = df.groupby("zone_id")["t_mean"].shift(7).fillna(df["t_mean"].iloc[0])
    df["fli"] = (df["fruit_load"] / (df["dli_daily"] + 1)) * 10
    df["tr_index"] = 3.5 - 0.02 * df["fruit_load"] + 0.001 * df["cum_pn_8w"]
    df["w_avg"] = (df["cum_pn_8w"] / df["fruit_load"].replace(0, 1)).clip(lower=110, upper=180) * 12
    df["yield_swing_delta"] = df["y_actual"] - df["y_target"]
    df["ma_3week"] = df.groupby("zone_id")["y_actual"].transform(lambda x: x.shift(1).rolling(window=3, min_periods=1).mean())
    df["swing_index"] = ((df["y_actual"] - df["ma_3week"]) / df["ma_3week"].replace(0, 1)) * 100
    df["grade_distribution"] = (92 - 0.3 * df["swing_index"].abs()).clip(lower=70, upper=98)
    df["brix_variance"] = 0.2 + 0.005 * df["swing_index"].abs()
    df = ensure_steering_columns(df)

    # 4.2 생육 조향 실측 8개 변수: 업로드/입력 값 우선 보존, 누락 시 파생 공식 또는 기본값 자동 채움
    dli_s = pd.to_numeric(df["dli_daily"], errors="coerce").fillna(25.0)
    vpd_s = pd.to_numeric(df["vpd_mean"], errors="coerce").fillna(1.3)
    vwc_s = pd.to_numeric(df["vwc"], errors="coerce").fillna(60.0)
    stem_s = pd.to_numeric(df["stem_diameter"], errors="coerce").fillna(11.0)
    cpn8_s = pd.to_numeric(df["cum_pn_8w"], errors="coerce").fillna(700.0)

    derived_transp = (dli_s * 0.11 + vpd_s * 0.45).clip(lower=1.2, upper=5.5).round(2)
    df["transpiration_daily"] = pd.to_numeric(df["transpiration_daily"], errors="coerce").fillna(derived_transp)

    derived_dryback = (18.0 - (vwc_s - 55.0) * 0.45).clip(lower=5.0, upper=18.0).round(1)
    df["night_dryback_pct"] = pd.to_numeric(df["night_dryback_pct"], errors="coerce").fillna(derived_dryback)

    df["truss_dist_cm"] = pd.to_numeric(df["truss_dist_cm"], errors="coerce").fillna(18.0)
    df["leaf_posture_code"] = df["leaf_posture_code"].apply(normalize_leaf_posture_code).astype(int)
    df["leaf_spad"] = pd.to_numeric(df["leaf_spad"], errors="coerce").fillna(46.0)

    derived_cpn_d = (cpn8_s / 56.0).clip(lower=8.0).round(2)
    df["cum_pn_daily"] = pd.to_numeric(df["cum_pn_daily"], errors="coerce").fillna(derived_cpn_d)

    derived_nsup = (df["cum_pn_daily"] * np.where(stem_s > 11.4, 0.96, 1.02)).clip(lower=8.0).round(2)
    df["n_supply_daily"] = pd.to_numeric(df["n_supply_daily"], errors="coerce").fillna(derived_nsup)

    df["current_stage"] = df["current_stage"].apply(normalize_steering_stage).astype("object")
    df["feed_ec"] = pd.to_numeric(df["feed_ec"], errors="coerce").fillna(2.6)
    df["drain_ec"] = pd.to_numeric(df["drain_ec"], errors="coerce").fillna(3.4)
    df["screen1_pct"] = pd.to_numeric(df["screen1_pct"], errors="coerce").fillna(15.0)
    df["screen2_pct"] = pd.to_numeric(df["screen2_pct"], errors="coerce").fillna(10.0)
    return df

def apply_batch_crop_steering(df: pd.DataFrame, bench_df: pd.DataFrame, calib: dict, target_filter=None) -> pd.DataFrame:
    if df is None or df.empty:
        return df
    df = ensure_steering_columns(df).copy()
    for str_col in (*STRING_STEERING_COLS, "steering_active"):
        df[str_col] = df[str_col].astype("object")

    now_ts = datetime.now().isoformat(timespec="seconds")
    for idx, row in df.iterrows():
        z_val = str(row["zone_id"])
        w_val = int(_safe_float(row.get("week_no"), 1))
        if target_filter is not None and (z_val != target_filter[0] or w_val != int(target_filter[1])):
            continue
        ref_stem = None
        if bench_df is not None and not bench_df.empty and "week_no" in bench_df.columns and "st_stem_diameter" in bench_df.columns:
            b_match = bench_df[(bench_df["week_no"] == w_val) & (bench_df["zone_id"] == z_val)] if "zone_id" in bench_df.columns else bench_df[bench_df["week_no"] == w_val]
            if b_match.empty:
                b_match = bench_df[bench_df["week_no"] == w_val]
            if not b_match.empty and pd.notna(b_match["st_stem_diameter"].iloc[0]):
                ref_stem = _safe_float(b_match["st_stem_diameter"].iloc[0], 11.0)
        t_mean_v = _safe_float(row.get("t_mean"), 20.0)
        t_day_v = _safe_float(row.get("t_day"), t_mean_v + 3.0)
        t_night_v = _safe_float(row.get("t_night"), t_mean_v - 3.0)
        s_res = compute_crop_steering(
            {
                "stem_diameter": _safe_float(row.get("stem_diameter"), 11.0),
                "ref_stem_diameter": ref_stem,
                "truss_dist_cm": _safe_float(row.get("truss_dist_cm"), 18.0),
                "leaf_posture_code": normalize_leaf_posture_code(row.get("leaf_posture_code")),
                "leaf_spad": _safe_float(row.get("leaf_spad"), 46.0),
                "transpiration_daily": _safe_float(row.get("transpiration_daily"), 3.60),
                "night_dryback_pct": _safe_float(row.get("night_dryback_pct"), 12.0),
                "cum_pn_daily": _safe_float(row.get("cum_pn_daily"), 20.0),
                "n_supply_daily": _safe_float(row.get("n_supply_daily"), 20.0),
                "tr_index": _safe_float(row.get("tr_index"), 2.7),
                "cwsi": _safe_float(row.get("cwsi"), 0.2),
                "vwc": _safe_float(row.get("vwc"), 60.0),
                "t_mean": t_mean_v,
                "t_day": t_day_v,
                "t_night": t_night_v,
                "dli_daily": _safe_float(row.get("dli_daily"), 25.0),
                "feed_ec": _safe_float(row.get("feed_ec"), 2.6),
                "drain_ec": _safe_float(row.get("drain_ec"), 3.4),
                "screen1_pct": _safe_float(row.get("screen1_pct"), 15.0),
                "screen2_pct": _safe_float(row.get("screen2_pct"), 10.0),
                "current_stage": normalize_steering_stage(row.get("current_stage")),
            },
            calib,
        )
        df.at[idx, "current_stage"] = str(s_res["current_stage"])
        df.at[idx, "cn_ratio"] = float(s_res["cn_ratio"])
        df.at[idx, "gbi_stem_score"] = float(s_res["gbi_stem_score"])
        df.at[idx, "gbi_truss_leaf_score"] = float(s_res["gbi_truss_leaf_score"])
        df.at[idx, "gbi_spad_score"] = float(s_res["gbi_spad_score"])
        df.at[idx, "gbi_transp_score"] = float(s_res["gbi_transp_score"])
        df.at[idx, "gbi_dryback_score"] = float(s_res["gbi_dryback_score"])
        df.at[idx, "gbi_score"] = float(s_res["gbi_score"])
        df.at[idx, "steering_stage"] = str(s_res["steering_stage"])
        df.at[idx, "steering_active"] = bool(s_res["steering_active"])
        df.at[idx, "steering_gain"] = float(s_res["steering_gain"])
        df.at[idx, "steering_guardrail"] = str(s_res["steering_guardrail"])
        df.at[idx, "steering_updated_at"] = str(now_ts)
    return df

FACTOR_LABELS = {
    "zone_id": "구역 ID", "week_no": "주차", "dli_daily": "일일 누적 광량",
    "t_mean": "24시간 평균온도", "t_day": "주간 온도", "t_night": "야간 온도",
    "dif_temp": "주야간 온도교차 (DIF)",
    "vpd_mean": "평균 증기압차", "vpd_max": "최고 증기압차", "rtr": "광-온 비",
    "rh_mean": "평균 상대습도", "dew_point": "이슬점 온도", "fruit_load": "과일 부하량",
    "t_leaf": "작물 엽온", "cwsi": "수분 스트레스 지수", "stem_diameter": "줄기 직경",
    "stem_shrinkage": "줄기 수축량", "vwc": "슬래브 수분함량", "drainage_rate": "배액율",
    "x1_cum_dli_8w": "누적 광량 8주", "gdd_8w": "적산 온도 8주", "fli": "과일 부하 및 체력 지수",
    "cum_pn_8w": "순광합성량 8주 적산", "lagged_dli_7w": "7주 시차 광량", "lagged_temp_7w": "7주 시차 온도",
    "tr_index": "T/R 균형 지수", "w_avg": "평균 단과중", "y_actual": "실제 주간 수확량",
    "y_target": "목표 주간 수확량", "yield_swing_delta": "수확량 편차", "ma_3week": "3주 이동평균 수확량",
    "swing_index": "수확량 스윙 지수", "grade_distribution": "상품과 분포율", "brix_variance": "당도 편차",
    "cum_pn_daily": "일일 순광합성 적산", "n_supply_daily": "일일 질소 공급량", "cn_ratio": "C/N 균형 지수",
    "truss_dist_cm": "개화화방 거리 (cm)", "leaf_posture_code": "상부 엽자세 코드", "leaf_spad": "엽색 SPAD",
    "transpiration_daily": "일일 증산량", "night_dryback_pct": "야간 드라이백 (%)",
    "feed_ec": "공급 EC (dS/m)", "drain_ec": "배액 EC (dS/m)",
    "screen1_pct": "1차 스크린 개도 (%)", "screen2_pct": "2차 스크린 개도 (%)",
    "gbi_stem_score": "GBI 줄기점수", "gbi_truss_leaf_score": "GBI 화방·엽자세점수",
    "gbi_spad_score": "GBI SPAD점수", "gbi_transp_score": "GBI 증산점수", "gbi_dryback_score": "GBI 드라이백점수",
    "gbi_score": "GBI 생육밸런스 지수", "current_stage": "이전 조향 단계", "steering_stage": "4.2 조향 단계",
    "steering_active": "조향 활성 여부", "steering_gain": "조향 강도 (Gain)",
    "steering_guardrail": "안전 인터락 상태", "steering_updated_at": "조향 판정 시각",
    "st_dli_daily": "[기준] 일일 누적 광량", "st_t_mean": "[기준] 24시간 평균온도",
    "st_t_day": "[기준] 주간 온도", "st_t_night": "[기준] 야간 온도",
    "st_vpd_mean": "[기준] 평균 증기압차", "st_vpd_max": "[기준] 최고 증기압차",
    "st_rtr": "[기준] 광-온 비", "st_rh_mean": "[기준] 평균 상대습도",
    "st_dew_point": "[기준] 이슬점 온도", "st_cum_pn_8w": "[기준] 순광합성량 8주 적산",
    "st_fruit_load": "[기준] 과일 부하량", "st_t_leaf": "[기준] 작물 엽온",
    "st_cwsi": "[기준] 수분 스트레스 지수", "st_stem_diameter": "[기준] 줄기 직경",
    "st_stem_shrinkage": "[기준] 줄기 수축량", "st_vwc": "[기준] 슬래브 수분함량",
    "st_drainage_rate": "[기준] 배액율", "st_fli": "[기준] 과일 부하 및 체력 지수",
    "st_tr_index": "[기준] T/R 균형 지수", "st_gdd_8w": "[기준] 적산 온도 8주",
    "st_lagged_dli_7w": "[기준] 7주 시차 광량", "st_lagged_temp_7w": "[기준] 7주 시차 온도",
    "st_w_avg": "[기준] 평균 단과중", "st_y_actual": "[기준] 실제 주간 수확량",
    "st_y_target": "[기준] 목표 주간 수확량", "st_yield_swing_delta": "[기준] 수확량 편차",
    "st_ma_3week": "[기준] 3주 이동평균 수확량", "st_swing_index": "[기준] 수확량 스윙 지수",
    "st_grade_distribution": "[기준] 상품과 분포율", "st_brix_variance": "[기준] 당도 편차"
}

DERIVED_COL_KEYS = [
    "dif_temp", "x1_cum_dli_8w", "gdd_8w", "cum_pn_8w", "lagged_dli_7w",
    "lagged_temp_7w", "fli", "tr_index", "w_avg", "yield_swing_delta",
    "ma_3week", "swing_index", "grade_distribution", "brix_variance",
    "gbi_score", "cn_ratio", "steering_stage", "steering_active"
]

def style_derived_columns(df_display: pd.DataFrame, derived_keys=None):
    """4.8.1절 자동 연산(파생) 컬럼을 파란색으로 강조 표시"""
    target_keys = derived_keys if derived_keys is not None else DERIVED_COL_KEYS
    derived_labels = [
        FACTOR_LABELS.get(k, k)
        for k in target_keys
        if FACTOR_LABELS.get(k, k) in df_display.columns
    ]
    if not derived_labels:
        return df_display
    try:
        return df_display.style.set_properties(
            subset=derived_labels,
            **{"background-color": "#eff6ff", "color": "#1d4ed8"},
        )
    except Exception:
        return df_display

init_db()

def load_db_snapshot():
    if os.path.exists(DB_NAME):
        conn = sqlite3.connect(DB_NAME)
        try:
            df = pd.read_sql("SELECT * FROM yield_swing_data", conn)
            orig_cols = list(df.columns)
            df = normalize_master_columns(df)
            df = ensure_steering_columns(df)
            if list(df.columns) != orig_cols:
                df.to_sql("yield_swing_data", conn, index=False, if_exists="replace")
        finally:
            conn.close()
        return df
    return pd.DataFrame()

df_snapshot = load_db_snapshot()

def _betacf(a: float, b: float, x: float) -> float:
    maxit, eps, fpmin = 200, 3.0e-12, 1.0e-300
    qab, qap, qam = a + b, a + 1.0, a - 1.0
    c = 1.0
    d = 1.0 - qab * x / qap
    if abs(d) < fpmin:
        d = fpmin
    d = 1.0 / d
    h = d
    for m in range(1, maxit + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        delta = d * c
        h *= delta
        if abs(delta - 1.0) < eps:
            break
    return h

def _betainc(a: float, b: float, x: float) -> float:
    if x <= 0.0:
        return 0.0
    if x >= 1.0:
        return 1.0
    bt = math.exp(
        math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b)
        + a * math.log(x) + b * math.log(1.0 - x)
    )
    if x < (a + 1.0) / (a + b + 2.0):
        return bt * _betacf(a, b, x) / a
    return 1.0 - bt * _betacf(b, a, 1.0 - x) / b

def calc_pearson_stats(series_x: pd.Series, series_y: pd.Series):
    """유효 쌍 기준 Pearson 상관계수(r), 양측 검정 p-value, 유효 표본 수(n) 계산"""
    pair_df = pd.DataFrame({"x": pd.to_numeric(series_x, errors="coerce"), "y": pd.to_numeric(series_y, errors="coerce")}).dropna()
    n = len(pair_df)
    if n < 3:
        return 0.0, 1.0, n
    x_vals = pair_df["x"].to_numpy(dtype=float)
    y_vals = pair_df["y"].to_numpy(dtype=float)
    if np.std(x_vals) == 0.0 or np.std(y_vals) == 0.0:
        return 0.0, 1.0, n
    if SCIPY_AVAILABLE:
        r_val, p_val = scipy_stats.pearsonr(x_vals, y_vals)
        if np.isnan(r_val) or np.isnan(p_val):
            return 0.0, 1.0, n
        return float(r_val), float(p_val), n
    r_val = float(np.corrcoef(x_vals, y_vals)[0, 1])
    if np.isnan(r_val):
        return 0.0, 1.0, n
    r_val = max(-1.0, min(1.0, r_val))
    if abs(r_val) >= 1.0 - 1e-15:
        return r_val, 0.0, n
    df_deg = n - 2
    t_sq = (r_val * r_val * df_deg) / (1.0 - r_val * r_val)
    p_val = _betainc(df_deg / 2.0, 0.5, df_deg / (df_deg + t_sq))
    return float(r_val), float(p_val), n

if "active_zone_id" not in st.session_state:
    if not df_snapshot.empty and "zone_id" in df_snapshot.columns:
        st.session_state["active_zone_id"] = str(sorted(df_snapshot["zone_id"].dropna().unique().tolist())[0])
    else:
        st.session_state["active_zone_id"] = "Zone_A"

if "active_week_no" not in st.session_state:
    if not df_snapshot.empty and "week_no" in df_snapshot.columns:
        z_sub = df_snapshot[df_snapshot["zone_id"] == st.session_state["active_zone_id"]]
        st.session_state["active_week_no"] = int(z_sub["week_no"].max()) if not z_sub.empty else int(df_snapshot["week_no"].max())
    else:
        st.session_state["active_week_no"] = 1

# 페이지 최상단(사이드바 · st.tabs 및 모든 위젯 생성 전)에서 보류된 전역 타겟 동기화 반영
_pending_zone = st.session_state.pop("pending_sync_zone", None)
_pending_week = st.session_state.pop("pending_sync_week", None)
if _pending_zone is not None:
    _p_zone_str = str(_pending_zone)
    st.session_state["active_zone_id"] = _p_zone_str
    for _zk in ["tab2_steer_zone", "tab6_zone_select", "tab7_zone_select"]:
        st.session_state[_zk] = _p_zone_str
if _pending_week is not None:
    _p_week_int = int(_pending_week)
    st.session_state["active_week_no"] = _p_week_int
    for _wk in ["tab2_steer_week", "tab6_week_select", "tab7_base_week_select"]:
        st.session_state[_wk] = _p_week_int

def clear_tab2_widget_cache(zone_val: str | None = None, week_val: int | None = None):
    if zone_val is not None and week_val is not None:
        suffix = f"_{zone_val}_{int(week_val)}"
        stale_keys = [
            k for k in list(st.session_state.keys())
            if k.startswith("t2_") and (
                k.endswith(suffix)
                or k.endswith(f"{suffix}__slider")
                or k.endswith(f"{suffix}__num")
            )
        ]
    else:
        stale_keys = [k for k in list(st.session_state.keys()) if k.startswith("t2_")]
    for k in stale_keys:
        del st.session_state[k]

def sync_active_target(zone_val: str, week_val: int, sync_widgets: bool = False):
    st.session_state["active_zone_id"] = str(zone_val)
    st.session_state["active_week_no"] = int(week_val)
    if sync_widgets:
        # 위젯 인스턴스화 이후 직접 수정 오류 방지를 위해 보류 세션 변수에 저장 후 rerun 최상단에서 반영
        st.session_state["pending_sync_zone"] = str(zone_val)
        st.session_state["pending_sync_week"] = int(week_val)

def render_synced_slider_input(
    label: str,
    min_val: float,
    max_val: float,
    default_val: float,
    step: float,
    base_key: str,
    fmt: str = "%.2f",
    on_user_change=None,
) -> float:
    s_key = f"{base_key}__slider"
    n_key = f"{base_key}__num"
    init_v = float(np.clip(float(default_val), float(min_val), float(max_val)))
    if s_key not in st.session_state:
        st.session_state[s_key] = init_v
    if n_key not in st.session_state:
        st.session_state[n_key] = init_v

    def _sync_from_slider():
        st.session_state[n_key] = float(st.session_state[s_key])
        if on_user_change is not None:
            on_user_change()

    def _sync_from_num():
        st.session_state[s_key] = float(
            np.clip(float(st.session_state[n_key]), float(min_val), float(max_val))
        )
        if on_user_change is not None:
            on_user_change()

    c_lbl, c_num = st.columns([1.42, 1.08], gap="small")
    with c_lbl:
        st.markdown(
            f"<div style='font-size:0.81rem; font-weight:600; color:#334155; padding-top:0.42rem; line-height:1.25;'>{label}</div>",
            unsafe_allow_html=True,
        )
    with c_num:
        st.number_input(
            label,
            min_value=float(min_val),
            max_value=float(max_val),
            step=float(step),
            format=fmt,
            key=n_key,
            on_change=_sync_from_num,
            label_visibility="collapsed",
        )
    st.slider(
        label,
        min_value=float(min_val),
        max_value=float(max_val),
        step=float(step),
        key=s_key,
        on_change=_sync_from_slider,
        label_visibility="collapsed",
    )
    return float(st.session_state[n_key])

with st.sidebar:
    st.markdown(
        """
        <div class="sf-sidebar-card">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:0.4rem; margin-bottom:6px;">
                <span style="font-size:1.05rem; font-weight:800; color:#0f172a;">
                    📊 FAS-D Control Hub
                </span>
                <span class="sf-pill sf-pill-blue" style="padding:0.15rem 0.55rem; font-size:0.68rem;">v4.2+4.8</span>
            </div>
            <div style="font-size:0.78rem; color:#475569; line-height:1.5;">
                4.2 생육 조향 · 스윙 진단 · ML 예측<br/>5ha 온실 구역 단위 통합 자율 조향 플랫폼
            </div>
        </div>
        <div class="sf-sidebar-card">
            <div class="sf-sidebar-guide-title">
                <span>🧭 통합 분석 워크플로우</span>
            </div>
            <div class="sf-sidebar-guide-item">
                <div class="sf-sidebar-guide-label">1. 원천 입력 → 4.2 생육 조향 (Tab 1·2)</div>
                <div class="sf-sidebar-guide-desc">센서·수확 입력 후 GBI 5대 지표, 5대 레버 처방, C/N율·T/R 안전 인터락 즉시 진단</div>
            </div>
            <div class="sf-sidebar-guide-item">
                <div class="sf-sidebar-guide-label">2. 통합 DB &amp; 9S-9P 비교 (Tab 3~5)</div>
                <div class="sf-sidebar-guide-desc">마스터 코드 정규화 적재, 조향 이력 조회 및 ±10%·±20% 스윙 경계 시각화</div>
            </div>
            <div class="sf-sidebar-guide-item">
                <div class="sf-sidebar-guide-label">3. 4.8.1 원인 추적 &amp; 4.8.2 ML 예측 (Tab 6·7)</div>
                <div class="sf-sidebar-guide-desc">2단계 Pearson 상관분석 + 6~8주 전 조향 이력 대조 및 52주 ML 수확량 예측</div>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    st.markdown(
        f"""
        <div class="sf-sidebar-card" style="background:#eff6ff; border-color:#bfdbfe;">
            <div style="font-size:0.74rem; font-weight:700; color:#1d4ed8; margin-bottom:0.2rem;">
                🔗 활성 연계 타겟 (전역 세션 동기화)
            </div>
            <div style="font-size:0.86rem; font-weight:800; color:#0f172a;">
                {st.session_state['active_zone_id']} · {st.session_state['active_week_no']}주차
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    with st.expander("시스템/디버그 상태 보기", expanded=False):
        if not df_bench.empty and BENCHMARK_CSV:
            st.info(f"✅ 9S-9P 기준선 CSV 로드 ({len(df_bench)}행)")
        else:
            st.warning("⚠️ cold_start_standards.csv 미검출")

        if PLOTLY_AVAILABLE:
            st.info("📊 Plotly 시계열 엔진: 활성")
        else:
            st.error("⚠️ Plotly 미설치 (기본 차트 모드)")

        if SKLEARN_AVAILABLE:
            st.info("🤖 scikit-learn ML 엔진: 활성")
        else:
            st.warning("⚠️ scikit-learn 미설치")

        if df_snapshot.empty:
            st.caption("💡 DB에 저장된 데이터가 없습니다. Tab 1 또는 Tab 3에서 데이터를 등록해 주세요.")
        else:
            st.caption(f"🗄️ DB 연결 정상 (`{os.path.basename(DB_NAME)}`)")

st.markdown(
    """
    <div class="sf-top-header">
        <div class="sf-top-header-left">
            <span class="sf-top-accent-bar"></span>
            <h1 class="sf-top-title">스윙 원인 분석 및 ML기반 예측 분석</h1>
            <p class="sf-top-sub">4.2 생육 조향 자율 제어 · 9S-9P 기준선 비교 · 4.8.1 스윙 진단 및 4.8.2 ML 예측</p>
        </div>
    </div>
    """,
    unsafe_allow_html=True,
)

k1, k2, k3, k4 = st.columns(4)
total_rows = len(df_snapshot)
active_zones = df_snapshot["zone_id"].nunique() if not df_snapshot.empty else 0
max_week_val = int(df_snapshot["week_no"].max()) if not df_snapshot.empty else 0
swing_alerts = (
    int((df_snapshot["swing_index"].fillna(0).abs() >= 20.0).sum())
    if not df_snapshot.empty and "swing_index" in df_snapshot.columns
    else 0
)

with k1:
    st.markdown(
        f"""
        <div class="sf-kpi-card">
            <div class="sf-kpi-label">통합 DB 저장 데이터</div>
            <div class="sf-kpi-value">{total_rows:,} <span style="font-size:0.9rem; font-weight:600;">행</span></div>
            <div class="sf-kpi-foot">SQLite 실시간 동기화</div>
        </div>
        """,
        unsafe_allow_html=True,
    )
with k2:
    st.markdown(
        f"""
        <div class="sf-kpi-card">
            <div class="sf-kpi-label">모니터링 온실 구역</div>
            <div class="sf-kpi-value">{active_zones} <span style="font-size:0.9rem; font-weight:600;">개 구역</span></div>
            <div class="sf-kpi-foot">5ha 재배 구역 기준</div>
        </div>
        """,
        unsafe_allow_html=True,
    )
with k3:
    st.markdown(
        f"""
        <div class="sf-kpi-card">
            <div class="sf-kpi-label">수집 주차 범위</div>
            <div class="sf-kpi-value">1 ~ {max_week_val} <span style="font-size:0.9rem; font-weight:600;">주차</span></div>
            <div class="sf-kpi-foot">연간 52주 사이클 트래킹</div>
        </div>
        """,
        unsafe_allow_html=True,
    )
with k4:
    alert_color = "#b91c1c" if swing_alerts > 0 else "#2563eb"
    alert_desc = "±20% 임계치 초과 감지" if swing_alerts > 0 else "안정 범위 유지 중"
    st.markdown(
        f"""
        <div class="sf-kpi-card">
            <div class="sf-kpi-label">스윙 주의/위험 경보</div>
            <div class="sf-kpi-value" style="color:{alert_color};">{swing_alerts} <span style="font-size:0.9rem; font-weight:600;">건</span></div>
            <div class="sf-kpi-foot" style="color:{alert_color};">{alert_desc}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )

st.markdown("<div style='height:0.6rem;'></div>", unsafe_allow_html=True)

tab1, tab2, tab3, tab4, tab5, tab6, tab7 = st.tabs([
    "📝 원천 데이터 직접 입력",
    "🌿 4.2 생육 조향 자율 판단 및 제어",
    "📂 일괄 파일 업로드 및 연산",
    "📊 통합 DB 조회",
    "📈 구역별 시계열 및 9S-9P 비교",
    "🔍 4.8.1 2단계 계층적 스윙 진단",
    "🔮 4.8.2 ML 수확량 & 단기 스윙 예측"
])

with tab1:
    st.markdown(
        """
        <div class="sf-section-header">
            <h3 class="sf-section-title">📝 주간 센서 및 생육 측정 원천 데이터 입력</h3>
            <span class="sf-pill sf-pill-blue">4.8.1절 공식 실시간 반영 · Tab 2 조향 자동 연계</span>
        </div>
        """,
        unsafe_allow_html=True,
    )

    TAB1_SOURCE_SPECS = (
        ("dli_daily", "t1_dli_daily", 0.0, 60.0, 25.0),
        ("t_mean", "t1_t_mean", 5.0, 40.0, 20.0),
        ("t_day", "t1_t_day", 5.0, 45.0, 23.0),
        ("t_night", "t1_t_night", 5.0, 35.0, 17.0),
        ("vpd_mean", "t1_vpd_mean", 0.0, 5.0, 1.3),
        ("vpd_max", "t1_vpd_max", 0.0, 6.0, 1.8),
        ("rh_mean", "t1_rh_mean", 20.0, 100.0, 75.0),
        ("fruit_load", "t1_fruit_load", 0.0, 200.0, 70.0),
        ("t_leaf", "t1_t_leaf", 5.0, 45.0, 19.0),
        ("cwsi", "t1_cwsi", 0.0, 1.0, 0.2),
        ("vwc", "t1_vwc", 20.0, 95.0, 60.0),
        ("drainage_rate", "t1_drainage_rate", 0.0, 80.0, 30.0),
        ("y_actual", "t1_y_actual", 0.0, 15.0, 3.5),
        ("y_target", "t1_y_target", 0.0, 15.0, 3.0),
        ("stem_diameter", "t1_stem_diameter", 4.0, 25.0, 11.0),
        ("stem_shrinkage", "t1_stem_shrinkage", 0.0, 3.0, 0.4),
    )
    TAB1_STEERING_NUM_SPECS = (
        ("transpiration_daily", "t1_transp", 0.0, 12.0, 3.59),
        ("night_dryback_pct", "t1_dryback", 0.0, 35.0, 12.0),
        ("truss_dist_cm", "t1_truss", 5.0, 35.0, 18.0),
        ("leaf_spad", "t1_spad", 15.0, 75.0, 46.0),
        ("cum_pn_daily", "t1_cpn_d", 0.0, 50.0, 19.9),
        ("n_supply_daily", "t1_nsup", 0.0, 50.0, 20.1),
    )
    TAB1_STEERING_8_KEYS = (
        "transpiration_daily",
        "night_dryback_pct",
        "truss_dist_cm",
        "leaf_spad",
        "cum_pn_daily",
        "n_supply_daily",
        "leaf_posture_code",
        "current_stage",
    )

    def _compute_tab1_steering_preview(
        dli_v: float,
        t_mean_v: float,
        t_day_v: float,
        t_night_v: float,
        vpd_mean_v: float,
        vwc_v: float,
        drain_v: float,
        fruit_v: float,
        stem_v: float,
        cwsi_v: float,
        prev_stage: str = "STANDBY",
    ) -> dict:
        dif_v = float(t_day_v) - float(t_night_v)
        stress_f = max(0.45, 1.0 - max(0.0, float(cwsi_v) - 0.20) * 0.45)
        transp_v = round(
            float(np.clip((float(dli_v) * 0.11 + float(vpd_mean_v) * 0.45 + max(0.0, float(t_day_v) - 18.0) * 0.05) * stress_f, 0.5, 10.0)),
            2,
        )
        dryback_v = round(
            float(np.clip(14.0 - (float(vwc_v) - 55.0) * 0.40 + (float(drain_v) - 30.0) * 0.08 + (float(t_night_v) - 17.0) * 0.15 + (float(fruit_v) - 70.0) * 0.02, 2.0, 30.0)),
            1,
        )
        temp_f = max(0.65, 1.0 - abs(float(t_mean_v) - 21.0) * 0.015)
        pn_stress = max(0.50, 1.0 - max(0.0, float(cwsi_v) - 0.20) * 0.50)
        cpn_d_v = round(
            float(np.clip((float(dli_v) * 0.85 - float(vpd_mean_v) * 1.2) * temp_f * pn_stress + dif_v * 0.08, 2.0, 50.0)),
            1,
        )
        n_factor = 1.01 - (float(stem_v) - 11.0) * 0.025 + (float(fruit_v) - 70.0) * 0.0015 + (float(drain_v) - 30.0) * 0.001
        nsup_v = round(float(np.clip(cpn_d_v * max(0.70, n_factor), 2.0, 50.0)), 1)
        truss_v = round(float(np.clip(18.0 + (float(t_mean_v) - 20.0) * 0.25 + (dif_v - 6.0) * 0.15 - (float(dli_v) - 25.0) * 0.06, 8.0, 32.0)), 1)
        spad_v = round(float(np.clip(46.0 + (float(dli_v) - 25.0) * 0.12 - max(0.0, float(cwsi_v) - 0.25) * 8.0 + (float(stem_v) - 11.0) * 0.6, 25.0, 65.0)), 1)
        if float(cwsi_v) >= 0.45 or float(vpd_mean_v) >= 2.2:
            posture_v = 1
        elif float(stem_v) <= 9.2 and float(dli_v) >= 28.0:
            posture_v = -1
        else:
            posture_v = 0
        return {
            "transpiration_daily": transp_v,
            "night_dryback_pct": dryback_v,
            "truss_dist_cm": truss_v,
            "leaf_spad": spad_v,
            "cum_pn_daily": cpn_d_v,
            "n_supply_daily": nsup_v,
            "leaf_posture_code": int(posture_v),
            "current_stage": normalize_steering_stage(prev_stage),
        }

    def _get_t1_prev_stage(z_val: str, w_val: int, df_ref: pd.DataFrame) -> str:
        if df_ref is not None and not df_ref.empty and "zone_id" in df_ref.columns and "week_no" in df_ref.columns:
            prev_df = df_ref[(df_ref["zone_id"] == str(z_val)) & (df_ref["week_no"] == int(w_val) - 1)]
            if not prev_df.empty:
                raw_st = prev_df.iloc[0].get("steering_stage")
                if raw_st is None or (isinstance(raw_st, float) and np.isnan(raw_st)) or str(raw_st).strip() == "":
                    raw_st = prev_df.iloc[0].get("current_stage")
                return normalize_steering_stage(raw_st)
        return "STANDBY"

    def _recompute_tab1_steering(force_all: bool = False, prev_stage_override: str | None = None):
        z_cur = str(st.session_state.get("t1_zone_id", "Zone_A"))
        w_cur = int(st.session_state.get("t1_week_no", 1))
        src_vals = {
            col_k: float(st.session_state.get(f"{b_key}__num", d_val))
            for col_k, b_key, _, _, d_val in TAB1_SOURCE_SPECS
        }
        if prev_stage_override is not None:
            prev_st = normalize_steering_stage(prev_stage_override)
        else:
            prev_st = _get_t1_prev_stage(z_cur, w_cur, load_db_snapshot())

        preview = _compute_tab1_steering_preview(
            src_vals["dli_daily"],
            src_vals["t_mean"],
            src_vals["t_day"],
            src_vals["t_night"],
            src_vals["vpd_mean"],
            src_vals["vwc"],
            src_vals["drainage_rate"],
            src_vals["fruit_load"],
            src_vals["stem_diameter"],
            src_vals["cwsi"],
            prev_stage=prev_st,
        )
        overrides = st.session_state.setdefault("t1_manual_overrides", {})
        for col_k, b_key, min_v, max_v, _ in TAB1_STEERING_NUM_SPECS:
            if force_all or not overrides.get(col_k, False):
                val = float(np.clip(float(preview[col_k]), float(min_v), float(max_v)))
                st.session_state[f"{b_key}__slider"] = val
                st.session_state[f"{b_key}__num"] = val
        if force_all or not overrides.get("leaf_posture_code", False):
            st.session_state["t1_posture"] = int(preview["leaf_posture_code"])
        if force_all or not overrides.get("current_stage", False):
            st.session_state["t1_curr_stage"] = str(preview["current_stage"])

    def _sync_tab1_for_zone_week():
        z_cur = str(st.session_state.get("t1_zone_id", "Zone_A"))
        w_cur = max(1, min(52, int(st.session_state.get("t1_week_no", 1))))
        st.session_state["t1_week_no"] = w_cur
        st.session_state["t1_manual_overrides"] = {}
        df_cur = load_db_snapshot()
        matched_row = None
        if df_cur is not None and not df_cur.empty and "zone_id" in df_cur.columns and "week_no" in df_cur.columns:
            m = df_cur[(df_cur["zone_id"] == z_cur) & (df_cur["week_no"] == w_cur)]
            if not m.empty:
                matched_row = m.iloc[0]

        prev_st = _get_t1_prev_stage(z_cur, w_cur, df_cur)
        if matched_row is not None:
            for col_k, b_key, min_v, max_v, d_val in TAB1_SOURCE_SPECS:
                raw_v = matched_row.get(col_k)
                v_num = float(raw_v) if pd.notna(raw_v) else float(d_val)
                v_clamped = float(np.clip(v_num, float(min_v), float(max_v)))
                st.session_state[f"{b_key}__slider"] = v_clamped
                st.session_state[f"{b_key}__num"] = v_clamped
            row_stage = matched_row.get("current_stage")
            use_stage = (
                normalize_steering_stage(row_stage)
                if row_stage is not None and not (isinstance(row_stage, float) and np.isnan(row_stage)) and str(row_stage).strip() != ""
                else prev_st
            )
            _recompute_tab1_steering(force_all=True, prev_stage_override=use_stage)
            for col_k, b_key, min_v, max_v, _ in TAB1_STEERING_NUM_SPECS:
                raw_sv = matched_row.get(col_k)
                if pd.notna(raw_sv):
                    sv_clamped = float(np.clip(float(raw_sv), float(min_v), float(max_v)))
                    st.session_state[f"{b_key}__slider"] = sv_clamped
                    st.session_state[f"{b_key}__num"] = sv_clamped
            raw_pos = matched_row.get("leaf_posture_code")
            if pd.notna(raw_pos):
                st.session_state["t1_posture"] = int(normalize_leaf_posture_code(raw_pos))
        else:
            for _, b_key, min_v, max_v, d_val in TAB1_SOURCE_SPECS:
                if f"{b_key}__num" not in st.session_state:
                    init_v = float(np.clip(float(d_val), float(min_v), float(max_v)))
                    st.session_state[f"{b_key}__slider"] = init_v
                    st.session_state[f"{b_key}__num"] = init_v
            _recompute_tab1_steering(force_all=True, prev_stage_override=prev_st)

    def _on_t1_source_change():
        _recompute_tab1_steering(force_all=False)

    def _make_t1_override_cb(field_name: str):
        def _cb():
            overrides = st.session_state.setdefault("t1_manual_overrides", {})
            overrides[field_name] = True
        return _cb

    with st.container():
        st.caption("🎛️ 각 지표의 레인지 슬라이더를 움직이거나 우측 숫자 입력·스테퍼(-/+)를 조정하면 두 값이 실시간으로 동기화되며, 원천 입력 변경 시 하단 4.2 생육 조향 실측 지표가 자동 연산됩니다.")
        col1, col2, col3 = st.columns(3, gap="large")
        zone_options = ["Zone_A", "Zone_B", "Zone_C", "Zone_D", "Zone_E"]
        if "t1_zone_id" not in st.session_state or st.session_state["t1_zone_id"] not in zone_options:
            st.session_state["t1_zone_id"] = (
                st.session_state["active_zone_id"]
                if st.session_state["active_zone_id"] in zone_options
                else zone_options[0]
            )
        if "t1_week_no" not in st.session_state:
            st.session_state["t1_week_no"] = max(1, min(52, int(st.session_state["active_week_no"])))
        if "t1_manual_overrides" not in st.session_state:
            st.session_state["t1_manual_overrides"] = {}
        if not st.session_state.get("t1_initialized"):
            _sync_tab1_for_zone_week()
            st.session_state["t1_initialized"] = True

        with col1:
            st.markdown('<div class="sf-group-label">🌡️ 구역 · 주차 · 광/온도 환경</div>', unsafe_allow_html=True)
            zone_id = st.selectbox("구역", zone_options, key="t1_zone_id", on_change=_sync_tab1_for_zone_week)
            week_no = int(st.number_input("주차", min_value=1, max_value=52, step=1, key="t1_week_no", on_change=_sync_tab1_for_zone_week))
            dli_daily = render_synced_slider_input("일일 DLI (mol/m²/d)", 0.0, 60.0, 25.0, 0.1, "t1_dli_daily", "%.1f", on_user_change=_on_t1_source_change)
            t_mean = render_synced_slider_input("24시간 평균온도 (°C)", 5.0, 40.0, 20.0, 0.1, "t1_t_mean", "%.1f", on_user_change=_on_t1_source_change)
            t_day = render_synced_slider_input("주간온도 (°C)", 5.0, 45.0, 23.0, 0.1, "t1_t_day", "%.1f", on_user_change=_on_t1_source_change)
            t_night = render_synced_slider_input("야간온도 (°C)", 5.0, 35.0, 17.0, 0.1, "t1_t_night", "%.1f", on_user_change=_on_t1_source_change)
        with col2:
            st.markdown('<div class="sf-group-label">🌿 대기 수분 · 작물 생육 지표</div>', unsafe_allow_html=True)
            vpd_mean = render_synced_slider_input("평균 VPD (kPa)", 0.0, 5.0, 1.3, 0.05, "t1_vpd_mean", "%.2f", on_user_change=_on_t1_source_change)
            vpd_max = render_synced_slider_input("최고 VPD max (kPa)", 0.0, 6.0, 1.8, 0.05, "t1_vpd_max", "%.2f", on_user_change=_on_t1_source_change)
            rh_mean = render_synced_slider_input("평균 상대습도 (%)", 20.0, 100.0, 75.0, 0.5, "t1_rh_mean", "%.1f", on_user_change=_on_t1_source_change)
            fruit_load = render_synced_slider_input("착과수 (개/m²)", 0.0, 200.0, 70.0, 1.0, "t1_fruit_load", "%.0f", on_user_change=_on_t1_source_change)
            t_leaf = render_synced_slider_input("작물 엽온 (°C)", 5.0, 45.0, 19.0, 0.1, "t1_t_leaf", "%.1f", on_user_change=_on_t1_source_change)
            cwsi = render_synced_slider_input("수분 스트레스 지수 (CWSI)", 0.0, 1.0, 0.2, 0.01, "t1_cwsi", "%.2f", on_user_change=_on_t1_source_change)
        with col3:
            st.markdown('<div class="sf-group-label">💧 근권 배액 · 줄기 · 수확량</div>', unsafe_allow_html=True)
            vwc = render_synced_slider_input("슬래브 수분함량 VWC (%)", 20.0, 95.0, 60.0, 0.5, "t1_vwc", "%.1f", on_user_change=_on_t1_source_change)
            drainage_rate = render_synced_slider_input("배액율 (%)", 0.0, 80.0, 30.0, 0.5, "t1_drainage_rate", "%.1f", on_user_change=_on_t1_source_change)
            y_actual = render_synced_slider_input("실제수확량 (kg/m²)", 0.0, 15.0, 3.5, 0.05, "t1_y_actual", "%.2f", on_user_change=_on_t1_source_change)
            y_target = render_synced_slider_input("목표수확량 (kg/m²)", 0.0, 15.0, 3.0, 0.05, "t1_y_target", "%.2f", on_user_change=_on_t1_source_change)
            stem_diameter = render_synced_slider_input("줄기직경 (mm)", 4.0, 25.0, 11.0, 0.1, "t1_stem_diameter", "%.1f", on_user_change=_on_t1_source_change)
            stem_shrinkage = render_synced_slider_input("줄기 수축량 (mm)", 0.0, 3.0, 0.4, 0.05, "t1_stem_shrinkage", "%.2f", on_user_change=_on_t1_source_change)

        t1_overrides = st.session_state.get("t1_manual_overrides", {})
        manual_cnt = sum(1 for k in TAB1_STEERING_8_KEYS if t1_overrides.get(k, False))
        prev_transp_disp = float(st.session_state.get("t1_transp__num", 3.59))
        prev_dryback_disp = float(st.session_state.get("t1_dryback__num", 12.0))
        prev_cpn_disp = float(st.session_state.get("t1_cpn_d__num", 19.9))
        prev_nsup_disp = float(st.session_state.get("t1_nsup__num", 20.1))

        st_bar_c1, st_bar_c2 = st.columns([3.1, 1.1], gap="small")
        with st_bar_c1:
            mode_badge = (
                f"<span style='background:#fffbeb;color:#92400e;border:1px solid #fde68a;border-radius:6px;padding:0.15rem 0.5rem;font-weight:700;'>수동 고정 {manual_cnt}개 · 나머지 자동연동</span>"
                if manual_cnt > 0
                else "<span style='background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:6px;padding:0.15rem 0.5rem;font-weight:700;'>전체 실시간 자동연동</span>"
            )
            st.markdown(
                f"<div style='background:#f8fafc;border:1px solid #bfdbfe;border-radius:10px;padding:0.45rem 0.75rem;font-size:0.78rem;color:#334155;display:flex;flex-wrap:wrap;align-items:center;gap:0.45rem;'>"
                f"<strong style='color:#1e3a8a;'>🌱 4.2 실측 실시간 반영:</strong> "
                f"<code>증산 {prev_transp_disp:.2f}</code> · <code>드라이백 {prev_dryback_disp:.1f}%</code> · "
                f"<code>일일Pn {prev_cpn_disp:.1f}</code> · <code>질소 {prev_nsup_disp:.1f}</code> "
                f"{mode_badge}</div>",
                unsafe_allow_html=True,
            )
        with st_bar_c2:
            if st.button("🔄 실시간 자동 연산값 적용/초기화", key="t1_reset_steering_auto_btn", use_container_width=True):
                st.session_state["t1_manual_overrides"] = {}
                _recompute_tab1_steering(force_all=True)
                st.rerun()

        with st.expander("🌱 4.2 생육 조향 실측 지표 (8종 · 실시간 자동 연산 연동)", expanded=False):
            st_c1, st_c2, st_c3 = st.columns(3, gap="large")
            with st_c1:
                in1_transp = render_synced_slider_input(
                    f"일일 증산량 transpiration_daily (L/m²/d){' [수동]' if t1_overrides.get('transpiration_daily') else ''}",
                    0.0, 12.0, 3.59, 0.05, "t1_transp", "%.2f",
                    on_user_change=_make_t1_override_cb("transpiration_daily"),
                )
                in1_dryback = render_synced_slider_input(
                    f"야간 드라이백 night_dryback_pct (%){' [수동]' if t1_overrides.get('night_dryback_pct') else ''}",
                    0.0, 35.0, 12.0, 0.5, "t1_dryback", "%.1f",
                    on_user_change=_make_t1_override_cb("night_dryback_pct"),
                )
                in1_truss = render_synced_slider_input(
                    f"개화화방 거리 truss_dist_cm (cm){' [수동]' if t1_overrides.get('truss_dist_cm') else ''}",
                    5.0, 35.0, 18.0, 0.5, "t1_truss", "%.1f",
                    on_user_change=_make_t1_override_cb("truss_dist_cm"),
                )
            with st_c2:
                in1_spad = render_synced_slider_input(
                    f"엽색 SPAD (leaf_spad){' [수동]' if t1_overrides.get('leaf_spad') else ''}",
                    15.0, 75.0, 46.0, 0.5, "t1_spad", "%.1f",
                    on_user_change=_make_t1_override_cb("leaf_spad"),
                )
                in1_cpn_d = render_synced_slider_input(
                    f"일일 순광합성 적산 cum_pn_daily{' [수동]' if t1_overrides.get('cum_pn_daily') else ''}",
                    0.0, 50.0, 19.9, 0.5, "t1_cpn_d", "%.1f",
                    on_user_change=_make_t1_override_cb("cum_pn_daily"),
                )
                in1_nsup = render_synced_slider_input(
                    f"일일 질소 공급량 n_supply_daily{' [수동]' if t1_overrides.get('n_supply_daily') else ''}",
                    0.0, 50.0, 20.1, 0.5, "t1_nsup", "%.1f",
                    on_user_change=_make_t1_override_cb("n_supply_daily"),
                )
            with st_c3:
                if "t1_posture" not in st.session_state:
                    st.session_state["t1_posture"] = 0
                in1_posture = st.selectbox(
                    f"상부 엽자세 leaf_posture_code{' [수동]' if t1_overrides.get('leaf_posture_code') else ''}",
                    options=[0, -1, 1],
                    format_func=lambda v: {0: "STANDBY/O(수평 · 0)", -1: "UP(상향 · -1)", 1: "DOWN(하향 · +1)"}[v],
                    key="t1_posture",
                    on_change=_make_t1_override_cb("leaf_posture_code"),
                )
                if "t1_curr_stage" not in st.session_state or st.session_state["t1_curr_stage"] not in VALID_STEERING_STAGES:
                    st.session_state["t1_curr_stage"] = "STANDBY"
                in1_curr_stage = st.selectbox(
                    f"이전 조향 단계 current_stage{' [수동]' if t1_overrides.get('current_stage') else ''}",
                    options=list(VALID_STEERING_STAGES),
                    key="t1_curr_stage",
                    on_change=_make_t1_override_cb("current_stage"),
                )

        st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)
        submitted = st.button("💾 데이터 저장 및 자동 연산 실행", key="tab1_submit_btn", use_container_width=True)

        if submitted:
            conn = sqlite3.connect(DB_NAME)
            df_existing = pd.read_sql("SELECT * FROM yield_swing_data", conn)
            df_existing = ensure_steering_columns(normalize_master_columns(df_existing))
            conn.close()

            existing_steer_vals = {}
            if not df_existing.empty:
                prev_match = df_existing[(df_existing["zone_id"] == zone_id) & (df_existing["week_no"] == week_no)]
                if not prev_match.empty:
                    for sk in STEERING_COL_DEFAULTS:
                        existing_steer_vals[sk] = prev_match.iloc[0].get(sk, STEERING_COL_DEFAULTS[sk])

            new_data = {
                "zone_id": zone_id, "week_no": week_no, "dli_daily": dli_daily,
                "t_mean": t_mean, "t_day": t_day, "t_night": t_night,
                "dif_temp": t_day - t_night,
                "vpd_mean": vpd_mean, "vpd_max": vpd_max, "rtr": (dli_daily * 10) / max(t_mean, 1),
                "rh_mean": rh_mean, "dew_point": t_mean - ((100 - rh_mean) / 5),
                "fruit_load": fruit_load, "t_leaf": t_leaf, "cwsi": cwsi,
                "stem_diameter": stem_diameter, "stem_shrinkage": stem_shrinkage,
                "vwc": vwc, "drainage_rate": drainage_rate, "y_actual": y_actual,
                "y_target": y_target, "cum_pn_8w": 0, "tr_index": 0, "gdd_8w": 0,
                "lagged_dli_7w": 0, "lagged_temp_7w": 0, "w_avg": 0,
                "yield_swing_delta": 0, "ma_3week": 0, "swing_index": 0,
                "grade_distribution": 0, "brix_variance": 0, "fli": 0,
            }
            for sk, sv in STEERING_COL_DEFAULTS.items():
                new_data[sk] = existing_steer_vals.get(sk, sv)
            new_data.update({
                "transpiration_daily": float(in1_transp),
                "night_dryback_pct": float(in1_dryback),
                "truss_dist_cm": float(in1_truss),
                "leaf_posture_code": int(in1_posture),
                "leaf_spad": float(in1_spad),
                "cum_pn_daily": float(in1_cpn_d),
                "n_supply_daily": float(in1_nsup),
                "current_stage": normalize_steering_stage(in1_curr_stage),
            })

            df_new_row = pd.DataFrame([new_data])
            if not df_existing.empty:
                mask_keep = ~((df_existing["zone_id"] == zone_id) & (df_existing["week_no"] == week_no))
                df_combined = pd.concat([df_existing[mask_keep], df_new_row], ignore_index=True)
            else:
                df_combined = df_new_row
            df_processed = calculate_derived_variables(df_combined)
            df_processed = apply_batch_crop_steering(
                df_processed,
                df_bench,
                load_steering_calib(),
                target_filter=(zone_id, int(week_no)),
            )

            conn = sqlite3.connect(DB_NAME)
            df_processed.to_sql("yield_swing_data", conn, index=False, if_exists="replace")
            conn.close()

            clear_tab2_widget_cache(zone_id, int(week_no))
            sync_active_target(zone_id, int(week_no), sync_widgets=True)
            saved_row = df_processed[(df_processed["zone_id"] == zone_id) & (df_processed["week_no"] == week_no)].iloc[0]
            st.session_state["tab1_last_saved"] = {
                "zone_id": zone_id,
                "week_no": int(week_no),
                "tr_index": float(saved_row["tr_index"]),
                "cum_pn_8w": float(saved_row["cum_pn_8w"]),
                "swing_index": float(saved_row["swing_index"]) if pd.notna(saved_row["swing_index"]) else 0.0,
                "gbi_score": float(saved_row["gbi_score"]) if pd.notna(saved_row.get("gbi_score")) else 0.0,
                "steering_stage": str(saved_row.get("steering_stage") or "STANDBY"),
            }
            st.rerun()

    if "tab1_last_saved" in st.session_state:
        last_saved = st.session_state["tab1_last_saved"]
        st.success(f"✅ [{last_saved['zone_id']}] {last_saved['week_no']}주차 원천 데이터가 성공적으로 연산되어 DB에 저장되었습니다!")
        st.markdown(
            f"""
            <div class="sf-insight-card" style="margin-top:0.75rem;">
                <strong>🌿 다음 단계 이동 안내 — 4.2 생육 조향 연계 준비 완료</strong><br/>
                <strong>방금 저장한 [{last_saved['zone_id']}] {last_saved['week_no']}주차 데이터로 Tab 2(🌿 4.2 생육 조향 자율 판단 및 제어)에서 4.2 생육 조향 진단을 진행하세요.</strong><br/>
                <span style="font-size:0.82rem; color:#475569;">
                    자동 연동 완료: 구역(<code>{last_saved['zone_id']}</code>), 주차(<code>{last_saved['week_no']}주차</code>),
                    <code>cum_pn_8w={last_saved['cum_pn_8w']:.1f}</code>, <code>tr_index={last_saved['tr_index']:.3f}</code>,
                    <code>swing_index={last_saved['swing_index']:.2f}%</code>,
                    <code>gbi_score={last_saved.get('gbi_score', 0.0):+.3f}</code> (<code>{last_saved.get('steering_stage', 'STANDBY')}</code>)가 Tab 2·6·7에 기본값으로 자동 반영됩니다.
                </span>
            </div>
            """,
            unsafe_allow_html=True,
        )

with tab2:
    with st.container(border=True):
        st.markdown(
            """
            <div class="sf-section-header">
                <h3 class="sf-section-title">🌿 4.2 생육 조향(Crop Steering) 자율 판단 및 제어</h3>
                <span class="sf-pill sf-pill-blue">GBI 5대 지표 · 5대 레버 처방 · C/N율 강도·종료 · T/R 안전 인터락</span>
            </div>
            <p style="font-size:0.9rem; color:#475569; margin-bottom:1rem;">
                Tab 1 또는 통합 DB의 공통 생육·환경 변수(<code>zone_id, week_no, dli_daily, t_mean, t_day, t_night, vpd_mean, vwc, stem_diameter, fruit_load, tr_index, cum_pn_8w</code>)를
                자동 연계해 <strong>GBI 생육 밸런스</strong>, <strong>5대 조향 레버 목표</strong>, <strong>C/N율 기반 강도/종료 판정</strong> 및 <strong>steering_plan.json</strong>을 생성합니다.
            </p>
            """,
            unsafe_allow_html=True,
        )

        conn = sqlite3.connect(DB_NAME) if os.path.exists(DB_NAME) else None
        if conn is not None:
            df_steer_db = pd.read_sql("SELECT * FROM yield_swing_data", conn)
            conn.close()
            df_steer_db = ensure_steering_columns(normalize_master_columns(df_steer_db))
        else:
            df_steer_db = pd.DataFrame()

        if df_steer_db.empty:
            st.warning("⚠️ DB에 저장된 데이터가 없습니다. Tab 1에서 원천 데이터를 입력하거나 Tab 3에서 CSV를 업로드해 주세요.")
        else:
            steer_zones = sorted(df_steer_db["zone_id"].dropna().unique().tolist())
            if st.session_state.get("tab2_steer_zone") not in steer_zones:
                st.session_state["tab2_steer_zone"] = (
                    st.session_state["active_zone_id"]
                    if st.session_state["active_zone_id"] in steer_zones
                    else steer_zones[0]
                )

            st_sel_c1, st_sel_c2 = st.columns(2, gap="medium")
            with st_sel_c1:
                steer_zone = st.selectbox("조향 대상 구역 선택 (전역 세션 연동)", steer_zones, key="tab2_steer_zone")
            steer_zone_weeks = sorted(df_steer_db[df_steer_db["zone_id"] == steer_zone]["week_no"].astype(int).unique().tolist())
            if st.session_state.get("tab2_steer_week") not in steer_zone_weeks:
                st.session_state["tab2_steer_week"] = (
                    int(st.session_state["active_week_no"])
                    if int(st.session_state["active_week_no"]) in steer_zone_weeks
                    else steer_zone_weeks[-1]
                )
            with st_sel_c2:
                steer_week = int(
                    st.selectbox(
                        "조향 진단 주차 선택 (전역 세션 연동)",
                        steer_zone_weeks,
                        format_func=lambda w: f"{w}주차",
                        key="tab2_steer_week",
                    )
                )
            sync_active_target(steer_zone, steer_week, sync_widgets=False)

            steer_row_df = df_steer_db[(df_steer_db["zone_id"] == steer_zone) & (df_steer_db["week_no"] == steer_week)]
            base_row = steer_row_df.iloc[0] if not steer_row_df.empty else df_steer_db.iloc[-1]

            # 9S-9P 기준선 조회
            ref_stem_val = None
            if not df_bench.empty and "week_no" in df_bench.columns and "st_stem_diameter" in df_bench.columns:
                b_match = df_bench[(df_bench["week_no"] == steer_week) & (df_bench.get("zone_id", steer_zone) == steer_zone)] if "zone_id" in df_bench.columns else df_bench[df_bench["week_no"] == steer_week]
                if b_match.empty:
                    b_match = df_bench[df_bench["week_no"] == steer_week]
                if not b_match.empty and pd.notna(b_match["st_stem_diameter"].iloc[0]):
                    ref_stem_val = float(b_match["st_stem_diameter"].iloc[0])

            calib_cfg = load_steering_calib()
            with st.expander("⚙️ 4.2 조향 캘리브레이션 설정 (crop_steering_calib.json)", expanded=False):
                cal_c1, cal_c2, cal_c3, cal_c4, cal_c5 = st.columns(5)
                with cal_c1:
                    calib_cfg["weights"]["stem"] = st.number_input("줄기직경 가중치", value=float(calib_cfg["weights"]["stem"]), min_value=0.0, max_value=1.0, step=0.05, key="cal_w_stem")
                with cal_c2:
                    calib_cfg["weights"]["transpiration"] = st.number_input("증산량 가중치", value=float(calib_cfg["weights"]["transpiration"]), min_value=0.0, max_value=1.0, step=0.05, key="cal_w_transp")
                with cal_c3:
                    calib_cfg["weights"]["dryback"] = st.number_input("드라이백 가중치", value=float(calib_cfg["weights"]["dryback"]), min_value=0.0, max_value=1.0, step=0.05, key="cal_w_dry")
                with cal_c4:
                    calib_cfg["weights"]["truss_leaf"] = st.number_input("화방·엽자세 가중치", value=float(calib_cfg["weights"]["truss_leaf"]), min_value=0.0, max_value=1.0, step=0.05, key="cal_w_truss")
                with cal_c5:
                    calib_cfg["weights"]["spad"] = st.number_input("엽색 SPAD 가중치", value=float(calib_cfg["weights"]["spad"]), min_value=0.0, max_value=1.0, step=0.05, key="cal_w_spad")

                cal_b1, cal_b2, cal_b3 = st.columns(3)
                with cal_b1:
                    calib_cfg["cn_band"]["min"] = st.number_input("C/N 정상 하한", value=float(calib_cfg["cn_band"]["min"]), min_value=0.50, max_value=1.00, step=0.05, key="cal_cn_min")
                with cal_b2:
                    calib_cfg["cn_band"]["max"] = st.number_input("C/N 정상 상한", value=float(calib_cfg["cn_band"]["max"]), min_value=1.00, max_value=1.60, step=0.05, key="cal_cn_max")
                with cal_b3:
                    calib_cfg["guardrails"]["tr_index_min"] = st.number_input("T/R 안전 인터락 하한", value=float(calib_cfg["guardrails"]["tr_index_min"]), min_value=1.00, max_value=3.50, step=0.10, key="cal_tr_min")

                st.download_button(
                    label="📥 캘리브레이션 설정 다운로드 (crop_steering_calib.json)",
                    data=json.dumps(calib_cfg, ensure_ascii=False, indent=2).encode("utf-8"),
                    file_name="crop_steering_calib.json",
                    mime="application/json",
                    key="tab2_download_calib_json",
                )

            # 연동된 공통 지표 요약 바
            def _num_or(val, fallback):
                return float(val) if pd.notna(val) else float(fallback)

            db_dli = _num_or(base_row.get("dli_daily"), 25.0)
            db_t_mean = _num_or(base_row.get("t_mean"), 20.0)
            db_t_day = _num_or(base_row.get("t_day"), db_t_mean + 3.0)
            db_t_night = _num_or(base_row.get("t_night"), db_t_mean - 3.0)
            db_vpd = _num_or(base_row.get("vpd_mean"), 1.3)
            db_vwc = _num_or(base_row.get("vwc"), 60.0)
            db_stem = _num_or(base_row.get("stem_diameter"), 11.0)
            db_fruit = _num_or(base_row.get("fruit_load"), 70.0)
            db_tr_idx = _num_or(base_row.get("tr_index"), 2.7)
            db_cum_pn = _num_or(base_row.get("cum_pn_8w"), 700.0)
            db_cwsi = _num_or(base_row.get("cwsi"), 0.2)
            db_drain = _num_or(base_row.get("drainage_rate"), 30.0)

            st.markdown(
                f"""
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:0.75rem 1rem; margin:0.5rem 0 0.85rem 0; font-size:0.8rem; color:#334155;">
                    <strong style="color:#0f172a;">🔗 DB 공통 변수 자동 연계 ([{steer_zone}] {steer_week}주차):</strong>
                    <code>dli_daily={db_dli:.1f}</code> · <code>t_mean={db_t_mean:.1f}°C</code> (주 {db_t_day:.1f} / 야 {db_t_night:.1f}) ·
                    <code>vpd_mean={db_vpd:.2f} kPa</code> · <code>vwc={db_vwc:.1f}%</code> · <code>cwsi={db_cwsi:.2f}</code> ·
                    <code>stem_diameter={db_stem:.2f} mm</code> · <code>fruit_load={db_fruit:.1f}</code> ·
                    <code>cum_pn_8w={db_cum_pn:.1f}</code> · <code>tr_index={db_tr_idx:.3f}</code>
                </div>
                """,
                unsafe_allow_html=True,
            )

            default_transp = _num_or(base_row.get("transpiration_daily"), round(max(1.2, min(5.5, db_dli * 0.11 + db_vpd * 0.45)), 2))
            default_dryback = _num_or(base_row.get("night_dryback_pct"), round(max(5.0, min(18.0, 18.0 - (db_vwc - 55.0) * 0.45)), 1))
            default_cum_pn_daily = _num_or(base_row.get("cum_pn_daily"), round(max(8.0, db_cum_pn / 56.0), 2))
            default_n_supply = _num_or(base_row.get("n_supply_daily"), round(max(8.0, default_cum_pn_daily * (0.96 if db_stem > 11.4 else 1.02)), 2))
            default_truss = _num_or(base_row.get("truss_dist_cm"), 18.0)
            default_posture = normalize_leaf_posture_code(base_row.get("leaf_posture_code"))
            default_spad = _num_or(base_row.get("leaf_spad"), 46.0)
            default_curr_stage = normalize_steering_stage(base_row.get("current_stage"))
            default_feed_ec = _num_or(base_row.get("feed_ec"), 2.6)
            default_drain_ec = _num_or(base_row.get("drain_ec"), 3.4)
            default_sc1 = _num_or(base_row.get("screen1_pct"), 15.0)
            default_sc2 = _num_or(base_row.get("screen2_pct"), 10.0)

            sim_hdr_c1, sim_hdr_c2 = st.columns([3.2, 1], gap="medium")
            with sim_hdr_c1:
                st.caption("🎛️ DB 저장 실측값을 기본으로 불러오며, 아래 슬라이더를 움직여 GBI·조향 단계·5대 레버 처방을 실시간으로 시뮬레이션할 수 있습니다.")
            with sim_hdr_c2:
                if st.button("🔄 DB 실측값으로 초기화", key=f"t2_reset_{steer_zone}_{steer_week}", use_container_width=True):
                    clear_tab2_widget_cache(steer_zone, steer_week)
                    st.rerun()

            scol1, scol2, scol3 = st.columns(3, gap="medium")
            with scol1:
                st.markdown('<div class="sf-group-label">📏 GBI 형태 지표 (가중치 0.50 · 슬라이더+스테퍼)</div>', unsafe_allow_html=True)
                in_stem = render_synced_slider_input("줄기 직경 stem_diameter (mm · 30%)", 4.0, 25.0, db_stem, 0.1, f"t2_stem_{steer_zone}_{steer_week}", "%.1f")
                in_truss = render_synced_slider_input("개화화방 거리 truss_dist_cm (cm · 10% 연계)", 5.0, 35.0, default_truss, 0.5, f"t2_truss_{steer_zone}_{steer_week}", "%.1f")
                in_posture = st.selectbox(
                    "상부 엽자세 leaf_posture_code",
                    options=[0, -1, 1],
                    index=[0, -1, 1].index(default_posture) if default_posture in [0, -1, 1] else 0,
                    format_func=lambda v: {0: "STANDBY/O(수평 · 0)", -1: "UP(상향 · -1/생식)", 1: "DOWN(하향 · +1/영양)"}[v],
                    key=f"t2_posture_{steer_zone}_{steer_week}",
                )
                in_spad = render_synced_slider_input("엽색 지수 leaf_spad (SPAD · 10%)", 15.0, 75.0, default_spad, 0.5, f"t2_spad_{steer_zone}_{steer_week}", "%.1f")

            with scol2:
                st.markdown('<div class="sf-group-label">💧 GBI 대사 · 보호 지표 (가중치 0.50 · 슬라이더+스테퍼)</div>', unsafe_allow_html=True)
                in_transp = render_synced_slider_input("일일 증산량 transpiration_daily (L/m²/d · 25%)", 0.0, 12.0, default_transp, 0.1, f"t2_transp_{steer_zone}_{steer_week}", "%.2f")
                in_dryback = render_synced_slider_input("야간 드라이백 night_dryback_pct (% · 25%)", 0.0, 35.0, default_dryback, 0.5, f"t2_dryback_{steer_zone}_{steer_week}", "%.1f")
                in_vwc = render_synced_slider_input("현재 슬래브 VWC (%)", 20.0, 95.0, db_vwc, 0.5, f"t2_vwc_{steer_zone}_{steer_week}", "%.1f")
                in_tr_idx = render_synced_slider_input("T/R 균형 지수 tr_index (보호 기준)", 0.5, 6.0, db_tr_idx, 0.05, f"t2_tr_{steer_zone}_{steer_week}", "%.2f")
                in_cwsi = render_synced_slider_input("수분 스트레스 지수 cwsi (보호 기준)", 0.0, 1.0, db_cwsi, 0.01, f"t2_cwsi_{steer_zone}_{steer_week}", "%.2f")

            with scol3:
                st.markdown('<div class="sf-group-label">⚖️ C/N율 · 이전 단계 · EC · 스크린</div>', unsafe_allow_html=True)
                in_cum_pn_d = render_synced_slider_input("일일 순광합성 적산 cum_pn_daily", 0.0, 50.0, default_cum_pn_daily, 0.5, f"t2_cpn_{steer_zone}_{steer_week}", "%.1f")
                in_n_sup = render_synced_slider_input("일일 질소 공급량 n_supply_daily", 0.0, 50.0, default_n_supply, 0.5, f"t2_nsup_{steer_zone}_{steer_week}", "%.1f")
                in_curr_stage = st.selectbox(
                    "이전 조향 단계 current_stage",
                    options=list(VALID_STEERING_STAGES),
                    index=list(VALID_STEERING_STAGES).index(default_curr_stage),
                    key=f"t2_cstage_{steer_zone}_{steer_week}",
                )
                in_feed_ec = render_synced_slider_input("공급 EC (feed_ec, dS/m)", 0.5, 6.0, default_feed_ec, 0.1, f"t2_fec_{steer_zone}_{steer_week}", "%.2f")
                in_drain_ec = render_synced_slider_input("배액 EC (drain_ec, dS/m)", 0.5, 8.0, default_drain_ec, 0.1, f"t2_dec_{steer_zone}_{steer_week}", "%.2f")
                in_sc1 = render_synced_slider_input("1차 스크린 (%)", 0.0, 100.0, default_sc1, 1.0, f"t2_sc1_{steer_zone}_{steer_week}", "%.0f")
                in_sc2 = render_synced_slider_input("2차 스크린 (%)", 0.0, 100.0, default_sc2, 1.0, f"t2_sc2_{steer_zone}_{steer_week}", "%.0f")

            steer_res = compute_crop_steering(
                {
                    "stem_diameter": in_stem,
                    "ref_stem_diameter": ref_stem_val,
                    "truss_dist_cm": in_truss,
                    "leaf_posture_code": in_posture,
                    "leaf_spad": in_spad,
                    "transpiration_daily": in_transp,
                    "night_dryback_pct": in_dryback,
                    "cum_pn_daily": in_cum_pn_d,
                    "n_supply_daily": in_n_sup,
                    "tr_index": in_tr_idx,
                    "cwsi": in_cwsi,
                    "vwc": in_vwc,
                    "t_mean": db_t_mean,
                    "t_day": db_t_day,
                    "t_night": db_t_night,
                    "dli_daily": db_dli,
                    "feed_ec": in_feed_ec,
                    "drain_ec": in_drain_ec,
                    "screen1_pct": in_sc1,
                    "screen2_pct": in_sc2,
                    "current_stage": in_curr_stage,
                },
                calib_cfg,
            )

            st.markdown("<div style='height:0.65rem;'></div>", unsafe_allow_html=True)

            # [1단계] GBI 5대 지표 진단 결과
            st.markdown('<div class="sf-group-label">📐 [1단계] GBI 5대 지표 진단 (gbi_score = 0.30·D + 0.25·T + 0.25·W + 0.10·A + 0.10·C)</div>', unsafe_allow_html=True)
            g_col1, g_col2 = st.columns([1.05, 1.4], gap="large")
            with g_col1:
                stage_val = steer_res["steering_stage"]
                stage_palette = {
                    "GEN_2": ("#fef2f2", "#dc2626", "🔥 GEN_2 (강한 생식 조향)"),
                    "GEN_1": ("#fffbeb", "#d97706", "🌤️ GEN_1 (1단계 생식 조향)"),
                    "STANDBY": ("#eff6ff", "#2563eb", "✅ STANDBY (균형 유지 / 종료)"),
                    "VEG_1": ("#ecfeff", "#0284c7", "💧 VEG_1 (1단계 영양 조향)"),
                    "VEG_2": ("#eff6ff", "#1d4ed8", "🌿 VEG_2 (강한 영양 조향)"),
                }
                st_bg, st_bd, st_label = stage_palette.get(stage_val, ("#eff6ff", "#2563eb", stage_val))
                st.markdown(
                    f"""
                    <div style="background:{st_bg}; border:1px solid {st_bd}44; border-left:5px solid {st_bd}; border-radius:12px; padding:1rem 1.15rem;">
                        <div style="font-size:0.78rem; font-weight:700; color:#475569;">최종 생육 밸런스 지수 (gbi_score) &amp; 조향 단계</div>
                        <div style="font-size:1.75rem; font-weight:800; color:{st_bd}; margin:0.2rem 0;">
                            {steer_res['gbi_score']:+.4f}
                            <span style="font-size:0.95rem; margin-left:0.5rem; background:{st_bd}; color:#ffffff; padding:0.2rem 0.65rem; border-radius:9999px;">{st_label}</span>
                        </div>
                        <div style="font-size:0.78rem; color:#475569; margin-top:0.2rem;">
                            단계 전이: <code>{in_curr_stage}</code> → <code>{stage_val}</code>
                        </div>
                        <div style="font-size:0.84rem; font-weight:600; color:#0f172a; margin-top:0.3rem;">
                            진단 소견: {steer_res['tendency_label']}
                        </div>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )
            with g_col2:
                gbi_df = pd.DataFrame([
                    {"지표": "D · 줄기 직경 (stem_diameter)", "가중치": "0.30", "편차 점수 (-0.5~+0.5)": steer_res["gbi_stem_score"], "가중 기여": round(calib_cfg["weights"]["stem"] * steer_res["gbi_stem_score"], 4)},
                    {"지표": "T · 일일 증산량 (transpiration_daily)", "가중치": "0.25", "편차 점수 (-0.5~+0.5)": steer_res["gbi_transp_score"], "가중 기여": round(calib_cfg["weights"]["transpiration"] * steer_res["gbi_transp_score"], 4)},
                    {"지표": "W · 야간 드라이백 (night_dryback_pct)", "가중치": "0.25", "편차 점수 (-0.5~+0.5)": steer_res["gbi_dryback_score"], "가중 기여": round(calib_cfg["weights"]["dryback"] * steer_res["gbi_dryback_score"], 4)},
                    {"지표": "A · 화방거리·엽자세 (truss_dist_cm, posture)", "가중치": "0.10", "편차 점수 (-0.5~+0.5)": steer_res["gbi_truss_leaf_score"], "가중 기여": round(calib_cfg["weights"]["truss_leaf"] * steer_res["gbi_truss_leaf_score"], 4)},
                    {"지표": "C · 엽색 SPAD (leaf_spad)", "가중치": "0.10", "편차 점수 (-0.5~+0.5)": steer_res["gbi_spad_score"], "가중 기여": round(calib_cfg["weights"]["spad"] * steer_res["gbi_spad_score"], 4)},
                ])
                st.dataframe(gbi_df, use_container_width=True, hide_index=True)

            # [2단계] 5대 조향 레버 처방 & [3단계] C/N율 · T/R 안전 인터락
            st.markdown('<div class="sf-group-label">🎛️ [2단계] 5대 조향 레버 목표 처방 &amp; [3단계] C/N율 강도·종료 판정</div>', unsafe_allow_html=True)
            lever_df = pd.DataFrame([
                {"조향 레버": "1. 주야간 온도교차 (dif_temp / t_day · t_night)", "현재값": f"{db_t_day - db_t_night:.2f}°C ({db_t_day:.1f}/{db_t_night:.1f})", "처방 목표값": f"{steer_res['target_dif_temp']:.2f}°C ({steer_res['target_t_day']:.1f}/{steer_res['target_t_night']:.1f})"},
                {"조향 레버": "2. 근권 수분함량 (vwc)", "현재값": f"{in_vwc:.1f}%", "처방 목표값": f"{steer_res['target_vwc']:.1f}%"},
                {"조향 레버": "3. 야간 드라이백 (night_dryback_pct)", "현재값": f"{in_dryback:.1f}%", "처방 목표값": f"{steer_res['target_night_dryback_pct']:.1f}%"},
                {"조향 레버": "4. 양액·배액 EC (feed_ec / drain_ec)", "현재값": f"{in_feed_ec:.2f} / {in_drain_ec:.2f} dS/m", "처방 목표값": f"{steer_res['target_feed_ec']:.2f} / {steer_res['target_drain_ec']:.2f} dS/m"},
                {"조향 레버": "5. 스크린·광온비 (screen1_pct · screen2_pct · rtr)", "현재값": f"{in_sc1:.0f}% · {in_sc2:.0f}% · {(db_dli*10/max(db_t_mean,1)):.2f}", "처방 목표값": f"{steer_res['target_screen1_pct']:.1f}% · {steer_res['target_screen2_pct']:.1f}% · {steer_res['target_rtr']:.2f}"},
            ])
            lv_c1, lv_c2 = st.columns([1.35, 1], gap="large")
            with lv_c1:
                st.dataframe(lever_df, use_container_width=True, hide_index=True)
            with lv_c2:
                cn_ok = calib_cfg["cn_band"]["min"] <= steer_res["cn_ratio"] <= calib_cfg["cn_band"]["max"]
                cn_bg = "#eff6ff" if cn_ok else "#fffbeb"
                cn_bd = "#2563eb" if cn_ok else "#d97706"
                gr_bg = "#fef2f2" if steer_res["guardrail_triggered"] else "#f8fafc"
                gr_bd = "#dc2626" if steer_res["guardrail_triggered"] else "#cbd5e1"
                st.markdown(
                    f"""
                    <div style="background:{cn_bg}; border:1px solid {cn_bd}55; border-left:4px solid {cn_bd}; border-radius:10px; padding:0.75rem 0.95rem; margin-bottom:0.55rem; font-size:0.82rem;">
                        <strong style="color:#0f172a;">⚖️ 탄질균형(C/N) 기반 조향 강도·복귀 판정</strong> (<code>cn_ratio = {steer_res['cn_ratio']:.3f}</code> · 활성: <code>{steer_res['steering_active']}</code>)<br/>
                        <span style="color:#334155;">{steer_res['cn_status']}</span>
                    </div>
                    <div style="background:{gr_bg}; border:1px solid {gr_bd}; border-radius:10px; padding:0.75rem 0.95rem; font-size:0.82rem;">
                        <strong style="color:#0f172a;">🛡️ 지상부-뿌리 균형 보호 상태</strong> (T/R율: <code>tr_index = {in_tr_idx:.3f}</code>)<br/>
                        <span style="color:#334155;">{steer_res['steering_guardrail']}</span>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )

            if "tab2_last_saved_msg" in st.session_state:
                st.success(st.session_state.pop("tab2_last_saved_msg"))

            save_col1, save_col2 = st.columns(2, gap="medium")
            with save_col1:
                if st.button("💾 4.2 생육 조향 결과 통합 DB 저장", key="tab2_save_steering_btn", use_container_width=True):
                    conn = sqlite3.connect(DB_NAME)
                    df_save = pd.read_sql("SELECT * FROM yield_swing_data", conn)
                    df_save = ensure_steering_columns(normalize_master_columns(df_save))
                    mask_row = (df_save["zone_id"] == steer_zone) & (df_save["week_no"] == steer_week)
                    now_ts = datetime.now().isoformat(timespec="seconds")
                    update_fields = {
                        "stem_diameter": in_stem,
                        "vwc": in_vwc,
                        "cwsi": in_cwsi,
                        "tr_index": in_tr_idx,
                        "dif_temp": steer_res["target_dif_temp"],
                        "rtr": steer_res["target_rtr"],
                        "cum_pn_daily": in_cum_pn_d,
                        "n_supply_daily": in_n_sup,
                        "cn_ratio": steer_res["cn_ratio"],
                        "truss_dist_cm": in_truss,
                        "leaf_posture_code": int(in_posture),
                        "leaf_spad": in_spad,
                        "transpiration_daily": in_transp,
                        "night_dryback_pct": in_dryback,
                        "feed_ec": in_feed_ec,
                        "drain_ec": in_drain_ec,
                        "screen1_pct": in_sc1,
                        "screen2_pct": in_sc2,
                        "gbi_stem_score": steer_res["gbi_stem_score"],
                        "gbi_truss_leaf_score": steer_res["gbi_truss_leaf_score"],
                        "gbi_spad_score": steer_res["gbi_spad_score"],
                        "gbi_transp_score": steer_res["gbi_transp_score"],
                        "gbi_dryback_score": steer_res["gbi_dryback_score"],
                        "gbi_score": steer_res["gbi_score"],
                        "current_stage": in_curr_stage,
                        "steering_stage": steer_res["steering_stage"],
                        "steering_active": bool(steer_res["steering_active"]),
                        "steering_gain": steer_res["steering_gain"],
                        "steering_guardrail": steer_res["steering_guardrail"],
                        "steering_updated_at": now_ts,
                    }
                    if mask_row.any():
                        for uk, uv in update_fields.items():
                            df_save.loc[mask_row, uk] = uv
                    df_save.to_sql("yield_swing_data", conn, index=False, if_exists="replace")
                    conn.close()
                    clear_tab2_widget_cache(steer_zone, steer_week)
                    st.session_state["tab2_last_saved_msg"] = f"✅ [{steer_zone}] {steer_week}주차 4.2 생육 조향 결과({steer_res['steering_stage']}, GBI {steer_res['gbi_score']:+.3f})가 통합 DB에 저장되었습니다!"
                    st.rerun()

            steering_plan_payload = {
                "schema_version": "4.8.1",
                "source_app": "crop_steering_4_2",
                "zone_id": steer_zone,
                "week_no": int(steer_week),
                "timestamp": datetime.now().isoformat(timespec="seconds"),
                "current_stage": in_curr_stage,
                "steering_stage": steer_res["steering_stage"],
                "steering_active": bool(steer_res["steering_active"]),
                "steering_gain": steer_res["steering_gain"],
                "gbi_score": steer_res["gbi_score"],
                "gbi_components": {
                    "gbi_stem_score": steer_res["gbi_stem_score"],
                    "gbi_transp_score": steer_res["gbi_transp_score"],
                    "gbi_dryback_score": steer_res["gbi_dryback_score"],
                    "gbi_truss_leaf_score": steer_res["gbi_truss_leaf_score"],
                    "gbi_spad_score": steer_res["gbi_spad_score"],
                },
                "rtr": steer_res["target_rtr"],
                "cn_ratio": steer_res["cn_ratio"],
                "tr_index": round(in_tr_idx, 3),
                "dif_temp": steer_res["target_dif_temp"],
                "levers": {
                    "t_day": steer_res["target_t_day"],
                    "t_night": steer_res["target_t_night"],
                    "vwc": steer_res["target_vwc"],
                    "night_dryback_pct": steer_res["target_night_dryback_pct"],
                    "feed_ec": steer_res["target_feed_ec"],
                    "drain_ec": steer_res["target_drain_ec"],
                    "screen1_pct": steer_res["target_screen1_pct"],
                    "screen2_pct": steer_res["target_screen2_pct"],
                },
                "guardrail": steer_res["steering_guardrail"],
            }
            with save_col2:
                st.download_button(
                    label="📤 조향 처방 교환 JSON 다운로드 (steering_plan.json)",
                    data=json.dumps(steering_plan_payload, ensure_ascii=False, indent=2).encode("utf-8"),
                    file_name="steering_plan.json",
                    mime="application/json",
                    key="tab2_download_steering_json",
                    use_container_width=True,
                )

with tab3:
    with st.container(border=True):
        st.markdown(
            """
            <div class="sf-section-header">
                <h3 class="sf-section-title">📂 CSV 또는 Excel 파일 일괄 업로드 및 4.8.1절 자동 연산</h3>
                <span class="sf-pill sf-pill-blue">Batch ETL Pipeline</span>
            </div>
            <p style="font-size:0.9rem; color:#475569; margin-bottom:1rem;">
                스마트팜 센서 및 생육 측정 원천 데이터가 담긴 CSV 또는 Excel 파일을 업로드하면,
                마스터 변수코드 자동 정규화 및 <strong>4.8.1절 공식</strong>과 <strong>4.2 생육 조향 실측 8종</strong>
                (<code>transpiration_daily, night_dryback_pct, truss_dist_cm, leaf_posture_code, leaf_spad, cum_pn_daily, n_supply_daily, current_stage</code> — 누락 시 파생 공식·기본값 자동 보완)이
                일괄 연산되어 통합 DB에 반영됩니다.
            </p>
            """,
            unsafe_allow_html=True,
        )

        uploaded_file = st.file_uploader(
            "원천 데이터 파일 업로드 (CSV 또는 Excel)",
            type=["csv", "xlsx"],
            key="tab3_file_uploader"
        )

        if uploaded_file is not None:
            try:
                uploaded_file.seek(0)
                if uploaded_file.name.lower().endswith(".csv"):
                    df_upload = read_csv_with_fallback(uploaded_file)
                else:
                    dtype_map = {col: "object" for col in CSV_STRING_COLS}
                    try:
                        df_upload = pd.read_excel(uploaded_file, dtype=dtype_map)
                    except Exception:
                        uploaded_file.seek(0)
                        df_upload = pd.read_excel(uploaded_file)
                    df_upload = _coerce_uploaded_string_cols(df_upload)

                st.markdown(
                    f"""
                    <div style="margin:0.75rem 0 0.5rem 0; display:flex; align-items:center; gap:0.5rem;">
                        <span class="sf-pill sf-pill-blue">📁 업로드된 원천 데이터 미리보기</span>
                        <span class="sf-pill sf-pill-blue-solid">총 {len(df_upload):,}행</span>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )
                st.dataframe(df_upload, use_container_width=True, height=300)

                if df_snapshot.empty:
                    st.warning("📌 **현재 통합 DB 저장 데이터: 0행** — ※ 아래 **'4.8.1절 공식 적용 및 자동 연산 실행'** 버튼을 눌러야 통합 DB에 저장되고 Tab 2 생육 조향에 반영됩니다.")
                else:
                    st.info("ℹ️ ※ 아래 **'4.8.1절 공식 적용 및 자동 연산 실행'** 버튼을 눌러야 통합 DB에 저장되고 Tab 2 생육 조향에 반영됩니다.")

                _tab3_need_rerun = False
                if st.button("🚀 4.8.1절 공식 적용 및 자동 연산 실행", key="tab3_calc_button", use_container_width=True):
                    df_processed = calculate_derived_variables(df_upload)
                    df_processed = apply_batch_crop_steering(df_processed, df_bench, load_steering_calib())
                    conn = sqlite3.connect(DB_NAME)
                    df_processed.to_sql("yield_swing_data", conn, index=False, if_exists="replace")
                    conn.close()
                    clear_tab2_widget_cache()
                    target_zone = "Zone_A"
                    target_week = 1
                    if not df_processed.empty:
                        latest_row = df_processed.sort_values(by=["week_no", "zone_id"]).iloc[-1]
                        target_zone = str(latest_row["zone_id"])
                        target_week = int(latest_row["week_no"])
                    st.session_state["pending_sync_zone"] = target_zone
                    st.session_state["pending_sync_week"] = target_week
                    sync_active_target(target_zone, target_week, sync_widgets=True)
                    st.session_state["tab3_last_result"] = {
                        "count": len(df_processed),
                        "zone_id": target_zone,
                        "week_no": target_week,
                        "df": df_processed,
                    }
                    _tab3_need_rerun = True

                tab3_res = st.session_state.get("tab3_last_result")
                if not _tab3_need_rerun and tab3_res and isinstance(tab3_res.get("df"), pd.DataFrame):
                    df_processed = tab3_res["df"]
                    st.success(
                        f"🎉 총 {tab3_res['count']:,}주차 데이터 자동 연산 및 DB 저장 완료! "
                        f"([{tab3_res['zone_id']}] {tab3_res['week_no']}주차가 Tab 2 생육 조향 기본 타겟으로 자동 동기화되었습니다.)"
                    )

                    st.markdown("---")
                    st.markdown('<div class="sf-group-label">📊 핵심 연산 지표 요약 뷰</div>', unsafe_allow_html=True)
                    st.markdown(
                        """
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem; margin-bottom:0.65rem;">
                            <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.25rem 0.7rem; border-radius:9999px; font-size:0.75rem; font-weight:700; background:#f8fafc; color:#475569; border:1px solid #cbd5e1;">
                                ⬜ 원천 입력 데이터
                            </span>
                            <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.25rem 0.7rem; border-radius:9999px; font-size:0.75rem; font-weight:700; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;">
                                🔵 파란색 강조: 4.8.1절 자동 연산 데이터 (순광합성량 8주 적산, 7주 시차 광량, 평균 단과중, T/R 지수, 스윙 지수)
                            </span>
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )
                    key_derived_cols = [
                        "zone_id", "week_no", "dli_daily", "t_mean", "cum_pn_8w",
                        "lagged_dli_7w", "w_avg", "tr_index", "y_actual", "swing_index",
                        "gbi_score", "steering_stage"
                    ]
                    avail_cols = [c for c in key_derived_cols if c in df_processed.columns]
                    df_summary = df_processed[avail_cols].rename(columns=FACTOR_LABELS)
                    styled_summary = style_derived_columns(
                        df_summary,
                        ["cum_pn_8w", "lagged_dli_7w", "w_avg", "tr_index", "swing_index", "gbi_score", "steering_stage"],
                    )
                    st.dataframe(styled_summary, use_container_width=True, height=320)
            except Exception as e:
                _tab3_need_rerun = False
                st.error(f"❌ 파일 처리 중 오류 발생: {e}")
            if _tab3_need_rerun:
                st.rerun()
        else:
            st.info("💡 안내: 상단의 **Browse files** 버튼을 클릭하여 원천 CSV 또는 Excel 파일을 업로드해 주세요.")

with tab4:
    with st.container(border=True):
        st.markdown(
            """
            <div class="sf-section-header">
                <h3 class="sf-section-title">📊 현재 저장된 스마트팜 통합 DB 조회 (4.8.1 연산 &amp; 4.2 조향 이력 연계)</h3>
                <span class="sf-pill sf-pill-blue">smartfarm_yield_swing.db</span>
            </div>
            """,
            unsafe_allow_html=True,
        )

        if os.path.exists(DB_NAME):
            conn = sqlite3.connect(DB_NAME)
            df_db = pd.read_sql("SELECT * FROM yield_swing_data", conn)
            conn.close()

            df_db = ensure_steering_columns(normalize_master_columns(df_db))
            max_week = int(df_db["week_no"].max()) if not df_db.empty else 0
            steered_df = df_db[df_db["steering_stage"].notna()] if not df_db.empty else pd.DataFrame()
            st.info(
                f"✅ **[DB 연동 완료]** 총 {len(df_db):,}행의 4.8.1절 연산 결과 및 "
                f"{len(steered_df):,}건의 4.2 생육 조향 이력이 반영되어 있습니다. (수집 범위: 1 ~ {max_week}주차)"
            )

            if not steered_df.empty:
                st.markdown('<div class="sf-group-label">🌿 4.2 생육 조향 저장 이력 요약 (구역·주차별 상태)</div>', unsafe_allow_html=True)
                steer_hist_cols = [c for c in ["zone_id", "week_no", "steering_stage", "steering_active", "gbi_score", "cn_ratio", "tr_index", "dif_temp", "steering_guardrail", "steering_updated_at"] if c in steered_df.columns]
                st.dataframe(
                    steered_df[steer_hist_cols].sort_values(["zone_id", "week_no"], ascending=[True, False]).rename(columns=FACTOR_LABELS),
                    use_container_width=True,
                    height=180,
                    hide_index=True,
                )

            st.markdown(
                """
                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem; margin:0.4rem 0 0.6rem 0;">
                    <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.25rem 0.7rem; border-radius:9999px; font-size:0.75rem; font-weight:700; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;">
                        🔵 파란색 강조 열: 4.8.1절 자동 연산 &amp; 4.2 조향 연계 데이터
                    </span>
                </div>
                """,
                unsafe_allow_html=True,
            )

            df_db_renamed = df_db.rename(columns=FACTOR_LABELS)
            styled_db = style_derived_columns(df_db_renamed)
            st.dataframe(styled_db, use_container_width=True, height=430)

            st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)
            csv = df_db.to_csv(index=False).encode("utf-8-sig")
            st.download_button(
                label="📥 현재 DB 데이터를 표준 CSV로 다운로드 (yield_swing_export.csv)",
                data=csv,
                file_name="yield_swing_export.csv",
                mime="text/csv; charset=utf-8"
            )
        else:
            st.info("아직 저장된 데이터가 없습니다.")

with tab5:
    with st.container(border=True):
        st.markdown(
            """
            <div class="sf-section-header">
                <h3 class="sf-section-title">📈 구역별 변수 시계열 및 9S-9P 기준선 비교</h3>
                <span class="sf-pill sf-pill-blue">실제값(파란색) vs 9S-9P 기준선(빨간색)</span>
            </div>
            """,
            unsafe_allow_html=True,
        )

        if not os.path.exists(DB_NAME):
            st.info("아직 저장된 실시간 데이터가 없습니다.")
        else:
            conn = sqlite3.connect(DB_NAME)
            df_chart = pd.read_sql("SELECT * FROM yield_swing_data", conn)
            conn.close()

            df_chart = ensure_steering_columns(normalize_master_columns(df_chart))
            if df_chart.empty:
                st.info("DB에 시각화할 데이터가 없습니다.")
            else:
                df_chart = df_chart.groupby(["zone_id", "week_no"], as_index=False).mean(numeric_only=True)

                c1, c2 = st.columns(2, gap="medium")
                with c1:
                    numeric_cols = df_chart.select_dtypes(include=[np.number]).columns.tolist()
                    if "week_no" in numeric_cols:
                        numeric_cols.remove("week_no")

                    col_options = {col: FACTOR_LABELS.get(col, col) for col in numeric_cols}
                    default_index = numeric_cols.index("swing_index") if "swing_index" in numeric_cols else 0

                    selected_col_key = st.selectbox(
                        "비교할 변수 선택",
                        options=list(col_options.keys()),
                        index=default_index,
                        format_func=lambda x: col_options[x],
                        key="tab4_var_select"
                    )
                with c2:
                    all_zones = df_chart["zone_id"].unique().tolist()
                    selected_zones = st.multiselect(
                        "비교할 구역 선택",
                        options=all_zones,
                        default=all_zones,
                        key="tab4_zone_select"
                    )

                filtered_actual = df_chart[df_chart["zone_id"].isin(selected_zones)] if selected_zones else df_chart

                if filtered_actual.empty:
                    st.warning("선택된 조건에 해당하는 데이터가 없습니다.")
                else:
                    var_label = col_options.get(selected_col_key, selected_col_key)
                    ref_col_expected = f"st_{selected_col_key}".strip()
                    cleaned_bench_columns = [str(c).strip().replace("\ufeff", "") for c in df_bench.columns]

                    matched_ref_col = None
                    for c in cleaned_bench_columns:
                        if c.lower() == ref_col_expected.lower():
                            matched_ref_col = c
                            break

                    has_bench_col = (matched_ref_col is not None) and (not df_bench.empty)
                    has_valid_bench = (
                        has_bench_col
                        and (not pd.to_numeric(df_bench[matched_ref_col], errors="coerce").dropna().empty)
                    )

                    if has_valid_bench:
                        st.markdown(f"#### 📉 **[{var_label}] 실제값(파란색) vs 9S-9P 기준선(빨간색) 비교**")
                        # CSV 내부에 구역별로 다른 기준값이 존재하는지 확인
                        has_zone_diff = False
                        if "zone_id" in df_bench.columns:
                            zone_nunique = df_bench.groupby("week_no")[matched_ref_col].nunique()
                            has_zone_diff = (zone_nunique > 1).any()

                        bench_mode = st.radio(
                            "9S-9P 기준선 표시 방식",
                            ["단일 표준 기준선 (모든 구역 공통)", "구역별 CSV 기준선 개별 표시"],
                            index=0,
                            horizontal=True,
                            key="tab4_bench_mode",
                        )

                        if bench_mode == "단일 표준 기준선 (모든 구역 공통)":
                            if "zone_id" in df_bench.columns and "Zone_A" in df_bench["zone_id"].values:
                                df_bench_std = (
                                    df_bench[df_bench["zone_id"] == "Zone_A"][["week_no", matched_ref_col]]
                                    .groupby("week_no", as_index=False)[matched_ref_col]
                                    .mean(numeric_only=True)
                                )
                            else:
                                df_bench_std = (
                                    df_bench.groupby("week_no", as_index=False)[matched_ref_col]
                                    .mean(numeric_only=True)
                                )
                            df_bench_std = df_bench_std.rename(columns={matched_ref_col: "std_ref_val"})

                            if has_zone_diff:
                                st.caption("ℹ️ 참고: `cold_start_standards.csv` 내 구역별 기준값이 서로 달라, 토마토 공통 표준 환경(Zone_A 기준) 단일 기준선으로 통합하여 비교합니다.")
                    else:
                        if selected_col_key == "swing_index":
                            st.markdown(f"#### 📉 **[{var_label}] 실제값(파란색) 및 ±20% 스윙 경계 구간 비교**")
                            st.info(
                                f"💡 안내: `cold_start_standards.csv`가 미검출되었거나 `{ref_col_expected}` 기준선 값이 비어 있어, "
                                "기본 **스윙 비이탈 구간(-20% ~ +20%) 및 ±20% 스윙 경계선**과 함께 표시합니다."
                            )
                        else:
                            st.markdown(f"#### 📉 **[{var_label}] 실제값(파란색) 시계열 비교**")
                            st.info(
                                f"💡 안내: 선택하신 **{var_label}** 변수에 대응하는 9S-9P `st_` 기준선 컬럼(`{ref_col_expected}`)이 "
                                "`cold_start_standards.csv`에 정의되어 있지 않거나 CSV가 로드되지 않았습니다."
                            )

                    actual_palette = ["#1d4ed8", "#2563eb", "#0284c7", "#4f46e5", "#0ea5e9"]
                    ref_palette = ["#e74c3c", "#f97316", "#dc2626", "#fb7185", "#be123c"]

                    if PLOTLY_AVAILABLE:
                        fig = go.Figure()
                        all_y_vals = []

                        if has_valid_bench:
                            if bench_mode == "단일 표준 기준선 (모든 구역 공통)":
                                merged_plot_df = pd.merge(
                                    filtered_actual[["week_no", "zone_id", selected_col_key]],
                                    df_bench_std[["week_no", "std_ref_val"]],
                                    on="week_no",
                                    how="left",
                                )

                                for z_idx, z in enumerate(selected_zones):
                                    z_color = actual_palette[z_idx % len(actual_palette)]
                                    sub_z = merged_plot_df[merged_plot_df["zone_id"] == z].dropna(subset=[selected_col_key]).sort_values("week_no")
                                    if not sub_z.empty:
                                        all_y_vals.extend(sub_z[selected_col_key].astype(float).tolist())
                                        fig.add_trace(
                                            go.Scatter(
                                                x=sub_z["week_no"],
                                                y=sub_z[selected_col_key],
                                                mode="lines+markers",
                                                name=f"{z} (실제)",
                                                line=dict(color=z_color, width=2.8),
                                                marker=dict(size=6.5, color=z_color, line=dict(width=1.2, color="#ffffff")),
                                            )
                                        )

                                actual_weeks = filtered_actual["week_no"].unique()
                                std_rows = df_bench_std[df_bench_std["week_no"].isin(actual_weeks)].dropna(subset=["std_ref_val"]).sort_values("week_no")
                                if not std_rows.empty:
                                    all_y_vals.extend(std_rows["std_ref_val"].astype(float).tolist())
                                    fig.add_trace(
                                        go.Scatter(
                                            x=std_rows["week_no"],
                                            y=std_rows["std_ref_val"],
                                            mode="lines+markers",
                                            name="9S-9P 표준 기준선",
                                            line=dict(color="#e74c3c", width=2.4),
                                            marker=dict(size=6, symbol="diamond", color="#e74c3c", line=dict(width=1, color="#ffffff")),
                                        )
                                    )
                            else:
                                filtered_bench = df_bench[df_bench["zone_id"].isin(selected_zones)].copy()
                                merged_plot_df = pd.merge(
                                    filtered_actual[["week_no", "zone_id", selected_col_key]],
                                    filtered_bench[["week_no", "zone_id", matched_ref_col]],
                                    on=["week_no", "zone_id"],
                                    how="left",
                                )

                                for z_idx, z in enumerate(selected_zones):
                                    z_color = actual_palette[z_idx % len(actual_palette)]
                                    r_color = ref_palette[z_idx % len(ref_palette)]
                                    sub_z = merged_plot_df[merged_plot_df["zone_id"] == z].sort_values("week_no")
                                    sub_act = sub_z.dropna(subset=[selected_col_key])
                                    if not sub_act.empty:
                                        all_y_vals.extend(sub_act[selected_col_key].astype(float).tolist())
                                        fig.add_trace(
                                            go.Scatter(
                                                x=sub_act["week_no"],
                                                y=sub_act[selected_col_key],
                                                mode="lines+markers",
                                                name=f"{z} (실제)",
                                                line=dict(color=z_color, width=2.8),
                                                marker=dict(size=6.5, color=z_color, line=dict(width=1.2, color="#ffffff")),
                                            )
                                        )
                                    sub_ref = sub_z.dropna(subset=[matched_ref_col])
                                    if not sub_ref.empty:
                                        all_y_vals.extend(sub_ref[matched_ref_col].astype(float).tolist())
                                        fig.add_trace(
                                            go.Scatter(
                                                x=sub_ref["week_no"],
                                                y=sub_ref[matched_ref_col],
                                                mode="lines+markers",
                                                name=f"{z} (9S-9P 기준)",
                                                line=dict(color=r_color, width=2.2),
                                                marker=dict(size=5.5, symbol="diamond", color=r_color, line=dict(width=1, color="#ffffff")),
                                            )
                                        )
                        else:
                            for z_idx, z in enumerate(selected_zones):
                                z_color = actual_palette[z_idx % len(actual_palette)]
                                sub_z = filtered_actual[filtered_actual["zone_id"] == z].dropna(subset=[selected_col_key]).sort_values("week_no")
                                if not sub_z.empty:
                                    all_y_vals.extend(sub_z[selected_col_key].astype(float).tolist())
                                    fig.add_trace(
                                        go.Scatter(
                                            x=sub_z["week_no"],
                                            y=sub_z[selected_col_key],
                                            mode="lines+markers",
                                            name=f"{z} (실제)",
                                            line=dict(color=z_color, width=2.8),
                                            marker=dict(size=6.5, color=z_color, line=dict(width=1.2, color="#ffffff")),
                                        )
                                    )

                        if selected_col_key == "swing_index":
                            y_lower = min(-28.0, float(min(all_y_vals)) - 4.0) if all_y_vals else -28.0
                            y_upper = max(28.0, float(max(all_y_vals)) + 4.0) if all_y_vals else 28.0

                            # 스윙 비이탈 구간 (-20% ~ +20%) 희미한 반투명 배경 영역 (opacity ~0.09)
                            fig.add_hrect(
                                y0=-20.0,
                                y1=20.0,
                                fillcolor="rgba(37, 99, 235, 0.09)",
                                layer="below",
                                line_width=0,
                            )

                            # 0% 중심 기준선
                            fig.add_hline(y=0.0, line_dash="solid", line_color="#94a3b8", line_width=1.1, layer="below")

                            # +20% / -20% 스윙 경계선 (점선/대시선) + 겹치지 않는 라벨
                            fig.add_hline(
                                y=20.0,
                                line_dash="dash",
                                line_color="#dc2626",
                                line_width=1.9,
                                annotation_text="+20% 스윙 경계",
                                annotation_position="top right",
                                annotation_font_size=11,
                                annotation_font_color="#b91c1c",
                                annotation_bgcolor="rgba(255, 255, 255, 0.90)",
                            )
                            fig.add_hline(
                                y=-20.0,
                                line_dash="dash",
                                line_color="#dc2626",
                                line_width=1.9,
                                annotation_text="-20% 스윙 경계",
                                annotation_position="bottom right",
                                annotation_font_size=11,
                                annotation_font_color="#b91c1c",
                                annotation_bgcolor="rgba(255, 255, 255, 0.90)",
                            )

                            fig.update_yaxes(range=[y_lower, y_upper])
                        elif selected_col_key == "yield_swing_delta":
                            fig.add_hline(
                                y=0.0,
                                line_dash="dash",
                                line_color="#64748b",
                                line_width=1.5,
                                annotation_text="목표 수확량 일치선 (0)",
                                annotation_position="top left",
                                annotation_font_size=11,
                                annotation_font_color="#475569",
                            )

                        fig.update_layout(
                            xaxis_title="주차 (Week)",
                            yaxis_title=var_label,
                            legend_title="범례",
                            height=480,
                            plot_bgcolor="#ffffff",
                            paper_bgcolor="#ffffff",
                            font=dict(family="Plus Jakarta Sans, Noto Sans KR, sans-serif", color="#0f172a"),
                            hovermode="x unified",
                            margin=dict(l=20, r=20, t=35, b=20),
                        )
                        fig.update_xaxes(showgrid=True, gridcolor="#eff6ff", zeroline=False)
                        fig.update_yaxes(showgrid=True, gridcolor="#eff6ff", zerolinecolor="#bfdbfe")
                        st.plotly_chart(fig, use_container_width=True)

                        if selected_col_key == "swing_index":
                            st.markdown(
                                """
                                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem; margin:0.2rem 0 0.65rem 0;">
                                    <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.25rem 0.7rem; border-radius:9999px; font-size:0.75rem; font-weight:700; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;">
                                        🔵 실제값 곡선 (#1D4ED8 / #2563EB)
                                    </span>
                                    <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.25rem 0.7rem; border-radius:9999px; font-size:0.75rem; font-weight:700; background:rgba(37, 99, 235, 0.09); color:#1e40af; border:1px solid #bfdbfe;">
                                        🟦 스윙 비이탈 구간 (-20% ~ +20% 반투명 영역)
                                    </span>
                                    <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.25rem 0.7rem; border-radius:9999px; font-size:0.75rem; font-weight:700; background:#fef2f2; color:#b91c1c; border:1px solid #fecaca;">
                                        🟥 +20% / -20% 스윙 경계선 (점선 · ±20% 초과 스윙 이탈)
                                    </span>
                                </div>
                                """,
                                unsafe_allow_html=True,
                            )

                        if has_valid_bench:
                            st.info("💡 안내: **파란색 계열 실선과 원형 점**은 구역별 실제 수집/연산 데이터이며, **빨간색 다이아몬드 선**은 토마토 생육 표준 9S-9P 관리기준선입니다.")

                        st.markdown("---")
                        st.markdown(
                            f'<div class="sf-group-label">{"📋 상세 비교 데이터 테이블" if has_valid_bench else "📋 상세 데이터 테이블"}</div>',
                            unsafe_allow_html=True,
                        )

                        pivot_actual_tbl = filtered_actual.pivot(index="week_no", columns="zone_id", values=selected_col_key)
                        plot_table_data = pd.DataFrame(index=sorted(filtered_actual["week_no"].unique()))

                        if has_valid_bench:
                            if bench_mode == "단일 표준 기준선 (모든 구역 공통)":
                                std_series = df_bench_std.set_index("week_no")["std_ref_val"]
                                plot_table_data["9S-9P 표준 기준선"] = std_series.reindex(plot_table_data.index)
                                for z in selected_zones:
                                    if z in pivot_actual_tbl.columns:
                                        plot_table_data[f"{z} (실제)"] = pivot_actual_tbl[z]
                            else:
                                pivot_combined = merged_plot_df.pivot(index="week_no", columns="zone_id")
                                for z in selected_zones:
                                    if (selected_col_key, z) in pivot_combined.columns:
                                        plot_table_data[f"{z} (실제)"] = pivot_combined[(selected_col_key, z)]
                                    if (matched_ref_col, z) in pivot_combined.columns:
                                        plot_table_data[f"{z} (9S-9P 기준)"] = pivot_combined[(matched_ref_col, z)]
                        else:
                            for z in selected_zones:
                                if z in pivot_actual_tbl.columns:
                                    plot_table_data[f"{z} (실제)"] = pivot_actual_tbl[z]

                        st.dataframe(
                            plot_table_data.reset_index().rename(columns={"index": "주차 (Week)", "week_no": "주차 (Week)"}),
                            use_container_width=True,
                            height=350
                        )

                    else:
                        st.warning("⚠️ 현재 환경에 `plotly` 패키지가 설치되어 있지 않아 Streamlit 기본 차트로 표시합니다.")
                        pivot_actual_tbl = filtered_actual.pivot(index="week_no", columns="zone_id", values=selected_col_key)
                        pivot_chart = pd.DataFrame(index=sorted(filtered_actual["week_no"].unique()))
                        if has_valid_bench:
                            if bench_mode == "단일 표준 기준선 (모든 구역 공통)":
                                std_series = df_bench_std.set_index("week_no")["std_ref_val"]
                                pivot_chart["9S-9P 표준 기준선"] = std_series.reindex(pivot_chart.index)
                                for z in selected_zones:
                                    if z in pivot_actual_tbl.columns:
                                        pivot_chart[f"{z} (실제)"] = pivot_actual_tbl[z]
                            else:
                                filtered_bench = df_bench[df_bench["zone_id"].isin(selected_zones)].copy()
                                merged_plot_df = pd.merge(
                                    filtered_actual[["week_no", "zone_id", selected_col_key]],
                                    filtered_bench[["week_no", "zone_id", matched_ref_col]],
                                    on=["week_no", "zone_id"],
                                    how="left"
                                )
                                for z in selected_zones:
                                    sub = merged_plot_df[merged_plot_df["zone_id"] == z].set_index("week_no")
                                    if selected_col_key in sub.columns:
                                        pivot_chart[f"{z} (실제)"] = sub[selected_col_key]
                                    if matched_ref_col in sub.columns:
                                        pivot_chart[f"{z} (9S-9P 기준)"] = sub[matched_ref_col]
                        else:
                            for z in selected_zones:
                                if z in pivot_actual_tbl.columns:
                                    pivot_chart[f"{z} (실제)"] = pivot_actual_tbl[z]

                        pivot_chart_display = pivot_chart.copy()
                        if selected_col_key == "swing_index":
                            pivot_chart_display["주의 상한 (+10%)"] = 10.0
                            pivot_chart_display["주의 하한 (-10%)"] = -10.0
                            pivot_chart_display["위험 상한 (+20%)"] = 20.0
                            pivot_chart_display["위험 하한 (-20%)"] = -20.0

                        st.line_chart(pivot_chart_display)
                        st.markdown("---")
                        st.markdown('<div class="sf-group-label">📋 상세 비교 데이터 테이블</div>', unsafe_allow_html=True)
                        st.dataframe(
                            pivot_chart.reset_index().rename(columns={"index": "주차 (Week)"}),
                            use_container_width=True,
                            height=350
                        )

with tab6:
    with st.container(border=True):
        st.markdown(
            """
            <div class="sf-section-header">
                <h3 class="sf-section-title">🔍 FAS-D 2단계 계층적 스윙 진단 시스템 (4.2 조향 이력 연계)</h3>
                <span class="sf-pill sf-pill-blue">Macro-Micro Pearson Diagnostic · 7주 시차 &amp; 조향 역추적</span>
            </div>
            <p style="font-size:0.9rem; color:#475569; margin-bottom:1rem;">
                실제 데이터가 수집된 주차 범위 내에서 스윙 발생 주차를 탐지하고 1·2단계 피어슨 상관분석, 7주 시차 리드타임 추적,
                그리고 <strong>당시 및 6~8주 전 4.2 생육 조향 상태·원천 지표 편차 대조</strong>를 수행합니다.
            </p>
            """,
            unsafe_allow_html=True,
        )

        if not os.path.exists(DB_NAME):
            st.warning("⚠️ 저장된 DB가 없습니다. 데이터를 먼저 업로드해 주세요.")
        else:
            conn = sqlite3.connect(DB_NAME)
            df_analysis = pd.read_sql("SELECT * FROM yield_swing_data", conn)
            conn.close()

            df_analysis = ensure_steering_columns(normalize_master_columns(df_analysis))
            if df_analysis.empty:
                st.warning("⚠️ DB에 저장된 데이터가 없습니다.")
            else:
                df_analysis["swing_index"] = df_analysis["swing_index"].fillna(0)
                swing_alert_df = df_analysis[df_analysis["swing_index"].abs() >= 20.0].sort_values(by="week_no")

                max_collected_week = int(df_analysis["week_no"].max()) if not df_analysis.empty else 0
                st.markdown(
                    f'<div class="sf-group-label">🚨 [스윙 모니터링] 수집 데이터 범위(1 ~ {max_collected_week}주차) 중 주의/위험 스윙(±20% 이상) 발생 리스트</div>',
                    unsafe_allow_html=True,
                )

                if len(swing_alert_df) > 0:
                    alert_cols = ["zone_id", "week_no", "y_actual", "ma_3week", "swing_index", "cum_pn_8w", "tr_index"]
                    if "steering_stage" in swing_alert_df.columns:
                        alert_cols.extend(["steering_stage", "gbi_score"])
                    st.dataframe(
                        swing_alert_df[alert_cols].rename(columns=FACTOR_LABELS),
                        use_container_width=True,
                        height=220
                    )
                else:
                    st.info(f"현재 수집된 1 ~ {max_collected_week}주차 데이터 중 임계값(±20%)을 초과하는 스윙 주차가 없습니다.")

                st.markdown("---")
                st.markdown('<div class="sf-group-label">🎯 재배사 진단 타겟 주차 선택 및 2단계 상관분석</div>', unsafe_allow_html=True)

                zones = sorted(df_analysis["zone_id"].dropna().unique().tolist())
                if len(zones) > 0:
                    if st.session_state.get("tab6_zone_select") not in zones:
                        st.session_state["tab6_zone_select"] = (
                            st.session_state["active_zone_id"]
                            if st.session_state["active_zone_id"] in zones
                            else zones[0]
                        )
                    col_sel1, col_sel2 = st.columns(2, gap="medium")
                    with col_sel1:
                        selected_zone = st.selectbox("진단 구역 선택 (전역 세션 연동)", zones, key="tab6_zone_select")
                    with col_sel2:
                        available_weeks = sorted(df_analysis[df_analysis["zone_id"] == selected_zone]["week_no"].astype(int).unique().tolist())
                        if available_weeks:
                            if st.session_state.get("tab6_week_select") not in available_weeks:
                                st.session_state["tab6_week_select"] = (
                                    int(st.session_state["active_week_no"])
                                    if int(st.session_state["active_week_no"]) in available_weeks
                                    else available_weeks[-1]
                                )
                            selected_week = int(
                                st.selectbox(
                                    f"진단 주차 선택 (수집된 주차: 1 ~ {max_collected_week}주차 · 전역 연동)",
                                    available_weeks,
                                    key="tab6_week_select"
                                )
                            )
                        else:
                            selected_week = 1
                            st.selectbox("진단 주차 선택", [1], key="tab6_week_select_empty")
                    sync_active_target(selected_zone, selected_week, sync_widgets=False)

                    target_rows = df_analysis[(df_analysis["zone_id"] == selected_zone) & (df_analysis["week_no"] == selected_week)]

                    if not target_rows.empty:
                        target_row = target_rows.iloc[0]
                        current_dli = target_row["dli_daily"]

                        tc1, tc2, tc3 = st.columns(3, gap="medium")
                        with tc1:
                            st.markdown(
                                f"""
                                <div class="sf-kpi-card" style="background:#f8fafc;">
                                    <div class="sf-kpi-label">[{selected_zone}] {selected_week}주차 실제 수확량</div>
                                    <div class="sf-kpi-value">{target_row['y_actual']:.2f} <span style="font-size:0.85rem;">kg/m²</span></div>
                                </div>
                                """,
                                unsafe_allow_html=True,
                            )
                        with tc2:
                            sw_val = target_row["swing_index"]
                            sw_color = "#b91c1c" if abs(sw_val) >= 20.0 else "#2563eb"
                            st.markdown(
                                f"""
                                <div class="sf-kpi-card" style="background:#f8fafc;">
                                    <div class="sf-kpi-label">수확량 스윙 지수 (Swing Index)</div>
                                    <div class="sf-kpi-value" style="color:{sw_color};">{sw_val:.2f}%</div>
                                </div>
                                """,
                                unsafe_allow_html=True,
                            )
                        with tc3:
                            st.markdown(
                                f"""
                                <div class="sf-kpi-card" style="background:#f8fafc;">
                                    <div class="sf-kpi-label">당해주차 일일광량 (DLI)</div>
                                    <div class="sf-kpi-value">{current_dli:.2f} <span style="font-size:0.85rem;">mol/m²·day</span></div>
                                </div>
                                """,
                                unsafe_allow_html=True,
                            )

                        st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)
                        th_col1, th_col2 = st.columns(2, gap="medium")
                        with th_col1:
                            r_threshold = st.slider(
                                "통계적 유의미성 최소 상관계수 기준 (|r| Threshold)",
                                min_value=0.20,
                                max_value=0.80,
                                value=0.40,
                                step=0.05,
                                key="tab6_r_threshold",
                            )
                        with th_col2:
                            p_threshold = st.selectbox(
                                "유의수준 임계값 (p-value < α)",
                                options=[0.05, 0.01, 0.10],
                                index=0,
                                key="tab6_p_threshold",
                            )

                        # 4.2 생육 조향 이력 & 원천 지표 편차 대조 (당해주차 + 6~8주 전)
                        st.markdown('<div class="sf-group-label">🌿 [조향 역추적] 당해주차 및 6~8주 전(t-8 ~ t-6) 4.2 생육 조향 상태 &amp; 원천 지표 편차 대조</div>', unsafe_allow_html=True)
                        trace_weeks = sorted(list({selected_week} | {selected_week - k for k in (8, 7, 6) if selected_week - k >= 1}))
                        trace_rows = []
                        zone_diag_df = df_analysis[df_analysis["zone_id"] == selected_zone].sort_values("week_no")
                        for tw in trace_weeks:
                            t_sub = zone_diag_df[zone_diag_df["week_no"] == tw]
                            if t_sub.empty:
                                continue
                            tr_r = t_sub.iloc[0]
                            rel_tag = "당해주차 (t)" if tw == selected_week else f"{selected_week - tw}주 전 (t-{selected_week - tw})"
                            # 기준선 대비 원천 지표 편차 (dli_daily, t_mean)
                            dli_ref_v = float(zone_diag_df["dli_daily"].mean())
                            t_ref_v = float(zone_diag_df["t_mean"].mean())
                            if not df_bench.empty and "week_no" in df_bench.columns:
                                b_tw = df_bench[df_bench["week_no"] == tw]
                                if "zone_id" in df_bench.columns and not b_tw[b_tw["zone_id"] == selected_zone].empty:
                                    b_tw = b_tw[b_tw["zone_id"] == selected_zone]
                                if not b_tw.empty:
                                    if "st_dli_daily" in b_tw.columns and pd.notna(b_tw["st_dli_daily"].iloc[0]):
                                        dli_ref_v = float(b_tw["st_dli_daily"].iloc[0])
                                    if "st_t_mean" in b_tw.columns and pd.notna(b_tw["st_t_mean"].iloc[0]):
                                        t_ref_v = float(b_tw["st_t_mean"].iloc[0])

                            s_stage = tr_r.get("steering_stage")
                            has_stage = pd.notna(s_stage) and str(s_stage).strip() not in ("", "None", "nan")
                            s_gbi = tr_r.get("gbi_score")
                            s_cn = tr_r.get("cn_ratio")
                            trace_rows.append({
                                "시점 구분": rel_tag,
                                "주차": f"{tw}주차",
                                "4.2 조향 단계": str(s_stage).strip() if has_stage else "미기록 (Tab 2 미실행)",
                                "GBI 지수": f"{float(s_gbi):+.3f}" if pd.notna(s_gbi) else "-",
                                "C/N율": f"{float(s_cn):.2f}" if pd.notna(s_cn) else "-",
                                "T/R 지수": f"{float(tr_r['tr_index']):.3f}" if pd.notna(tr_r.get("tr_index")) else "-",
                                "DLI 편차 (vs 기준)": f"{float(tr_r['dli_daily']) - dli_ref_v:+.2f}",
                                "평균온도 편차 (vs 기준)": f"{float(tr_r['t_mean']) - t_ref_v:+.2f}°C",
                                "VWC (%)": f"{float(tr_r['vwc']):.1f}" if pd.notna(tr_r.get("vwc")) else "-",
                            })

                        if trace_rows:
                            st.dataframe(pd.DataFrame(trace_rows), use_container_width=True, hide_index=True)

                        if st.button("🔬 2단계 계층적 상관분석(Macro-Micro) 실행", key="tab6_analysis_button", use_container_width=True):
                            st.session_state["tab6_diag_executed"] = True

                        if st.session_state.get("tab6_diag_executed", False):
                            zone_df = zone_diag_df

                            st.markdown("---")
                            macro_vars = ["x1_cum_dli_8w", "gdd_8w", "fli", "cum_pn_8w", "tr_index", "w_avg"]
                            macro_records = []
                            for var_key in macro_vars:
                                r_val, p_val, n_valid = calc_pearson_stats(zone_df[var_key], zone_df["swing_index"])
                                is_sig = (abs(r_val) >= r_threshold) and (p_val < p_threshold) and (n_valid >= 4)
                                macro_records.append({
                                    "var_key": var_key,
                                    "핵심 인자 설명": FACTOR_LABELS.get(var_key, var_key),
                                    "Pearson (r)": round(r_val, 4),
                                    "|r|": round(abs(r_val), 4),
                                    "p-value": round(p_val, 4),
                                    "n": n_valid,
                                    "유의성 검증": "✅ 유의미" if is_sig else "⚪ 기준 미달",
                                    "is_sig": is_sig,
                                    "_r": r_val,
                                    "_p": p_val,
                                })

                            macro_result_df = pd.DataFrame(macro_records)
                            sig_candidates = sorted(
                                [rec for rec in macro_records if rec["is_sig"]],
                                key=lambda rec: abs(rec["_r"]),
                                reverse=True,
                            )
                            has_significant_factor = len(sig_candidates) > 0
                            best_rec = sig_candidates[0] if has_significant_factor else None

                            SOURCE_FEATURE_META = [
                                ("dli_daily", "mol/m²/d"),
                                ("rtr", ""),
                                ("t_mean", "°C"),
                                ("t_day", "°C"),
                                ("t_night", "°C"),
                                ("vpd_mean", "kPa"),
                                ("vpd_max", "kPa"),
                                ("t_leaf", "°C"),
                                ("cwsi", ""),
                                ("fruit_load", "개/m²"),
                                ("stem_diameter", "mm"),
                                ("vwc", "%"),
                                ("drainage_rate", "%"),
                            ]
                            SOURCE_UNIT_MAP = dict(SOURCE_FEATURE_META)

                            MACRO_TO_MICRO_FEATURES = {
                                "x1_cum_dli_8w": ["dli_daily", "rtr", "t_day"],
                                "gdd_8w": ["t_mean", "t_day", "t_night", "vpd_mean", "rtr"],
                                "cum_pn_8w": ["dli_daily", "vpd_mean", "vpd_max", "t_leaf", "cwsi", "rtr"],
                                "tr_index": ["fruit_load", "stem_diameter", "vwc", "drainage_rate", "cwsi"],
                                "fli": ["fruit_load", "dli_daily", "stem_diameter", "rtr", "cwsi"],
                                "w_avg": ["fruit_load", "dli_daily", "t_mean", "vwc", "cwsi"],
                            }
                            MACRO_MICRO_GROUP_LABELS = {
                                "x1_cum_dli_8w": "광·일사 관련 피처",
                                "gdd_8w": "온도·대사 관련 피처",
                                "cum_pn_8w": "광합성·기공/수분 스트레스 관련 피처",
                                "tr_index": "지상부 부하 및 근권 수분·균형 관련 피처",
                                "fli": "과일 부하·광량·체력 관련 피처",
                                "w_avg": "동화산물 분배·과실 비대 관련 피처",
                            }

                            def _fmt_sensor_val(val, unit_str: str) -> str:
                                if val is None:
                                    return "-"
                                return f"{val:.2f} {unit_str}".strip() if unit_str else f"{val:.2f}"

                            def _fmt_delta_val(delta, unit_str: str) -> str:
                                if delta is None:
                                    return "-"
                                return f"{delta:+.2f}{unit_str}" if unit_str in ("°C", "%") else (
                                    f"{delta:+.2f} {unit_str}" if unit_str else f"{delta:+.2f}"
                                )

                            def _get_diag_ref_value(m_key: str, week_num: int):
                                st_col = f"st_{m_key}"
                                if not df_bench.empty and "week_no" in df_bench.columns and st_col in df_bench.columns:
                                    b_sub = df_bench[df_bench["week_no"] == week_num]
                                    if "zone_id" in df_bench.columns:
                                        b_z = b_sub[b_sub["zone_id"] == selected_zone]
                                        if not b_z.empty:
                                            b_sub = b_z
                                    if not b_sub.empty and pd.notna(b_sub[st_col].iloc[0]):
                                        return float(b_sub[st_col].iloc[0]), "기준선"
                                if m_key in zone_df.columns:
                                    s_col = pd.to_numeric(zone_df[m_key], errors="coerce").dropna()
                                    if not s_col.empty:
                                        return float(s_col.mean()), "구역평균"
                                return None, "기준선"

                            FEATURE_DIRECTION_RULES = {
                                "stem_diameter": (0.2, "굵어짐 (기준 초과 ▲ · 초세 과다·영양 성향)", "가늘어짐 (기준 미달 ▼ · 초세 약화·생식 성향)", "적정 굵기 (기준 부합 ●)"),
                                "t_leaf": (0.3, "높음 (기준 초과 ▲ · 고온·증산 부하)", "낮음 (기준 미달 ▼ · 엽온 저하·증산 둔화)", "적정 엽온 (기준 부합 ●)"),
                                "dli_daily": (0.8, "높음 (기준 초과 ▲ · 광량 충분·동화 증가)", "낮음 (기준 미달 ▼ · 일사 부족·광합성 저하)", "적정 광량 (기준 부합 ●)"),
                                "rtr": (0.5, "높음 (기준 초과 ▲ · 광 대비 저온·생식 성향)", "낮음 (기준 미달 ▼ · 광 대비 고온·도장 우려)", "적정 광-온 비 (기준 부합 ●)"),
                                "t_mean": (0.4, "높음 (기준 초과 ▲ · 고온·호흡 소모 증가)", "낮음 (기준 미달 ▼ · 저온·생육/대사 둔화)", "적정 온도 (기준 부합 ●)"),
                                "t_day": (0.5, "높음 (기준 초과 ▲ · 주간 고온·열 부하)", "낮음 (기준 미달 ▼ · 주간 저온·광합성 둔화)", "적정 주간온도 (기준 부합 ●)"),
                                "t_night": (0.4, "높음 (기준 초과 ▲ · 야간 고온·영양 성향)", "낮음 (기준 미달 ▼ · 야간 저온·전류 둔화)", "적정 야간온도 (기준 부합 ●)"),
                                "vpd_mean": (0.08, "높음 (기준 초과 ▲ · 대기 건조·증산 부담)", "낮음 (기준 미달 ▼ · 다습·증산 정체)", "적정 VPD (기준 부합 ●)"),
                                "vpd_max": (0.12, "높음 (기준 초과 ▲ · 한낮 건조·기공 닫힘 우려)", "낮음 (기준 미달 ▼ · 주간 다습·증산 부진)", "적정 최고 VPD (기준 부합 ●)"),
                                "cwsi": (0.03, "높음 (기준 초과 ▲ · 수분 스트레스 상승)", "낮음 (기준 미달 ▼ · 수분 여력 양호)", "적정 수분 상태 (기준 부합 ●)"),
                                "fruit_load": (2.0, "높음 (기준 초과 ▲ · 착과 과다·초세 부담)", "낮음 (기준 미달 ▼ · 착과 부족·영양 치우침)", "적정 착과량 (기준 부합 ●)"),
                                "vwc": (1.5, "높음 (기준 초과 ▲ · 근권 과습·영양 성향)", "낮음 (기준 미달 ▼ · 배지 건조·생식 자극)", "적정 배지 수분 (기준 부합 ●)"),
                                "drainage_rate": (2.0, "높음 (기준 초과 ▲ · 배액 과다·세척 증가)", "낮음 (기준 미달 ▼ · 배액 부족·염류 주의)", "적정 배액율 (기준 부합 ●)"),
                            }

                            def _describe_feature_direction(m_key: str, obs_val, ref_val):
                                if obs_val is None or ref_val is None:
                                    return "판정 불가 (-)", "flat", None
                                delta = float(obs_val) - float(ref_val)
                                tol, hi_txt, lo_txt, ok_txt = FEATURE_DIRECTION_RULES.get(
                                    m_key,
                                    (0.1, "높음 (기준 초과 ▲)", "낮음 (기준 미달 ▼)", "적정 수준 (기준 부합 ●)"),
                                )
                                if delta > tol:
                                    return hi_txt, "high", delta
                                if delta < -tol:
                                    return lo_txt, "low", delta
                                return ok_txt, "flat", delta

                            def _stage_plain_label(stage_val) -> str:
                                if pd.isna(stage_val):
                                    return "미기록"
                                s = str(stage_val).strip().upper()
                                mapping = {
                                    "STANDBY": "균형 유지(STANDBY)",
                                    "VEG_1": "초기 영양생장 보강(VEG_1)",
                                    "VEG_2": "강한 영양생장 유도(VEG_2)",
                                    "GEN_1": "초기 생식생장 전환(GEN_1)",
                                    "GEN_2": "강한 생식생장 유도(GEN_2)",
                                }
                                return mapping.get(s, s if s not in ("", "NONE", "NAN") else "미기록")

                            micro_by_factor = {}
                            if has_significant_factor:
                                for sf_rec in sig_candidates:
                                    sf_key = sf_rec["var_key"]
                                    candidate_keys = MACRO_TO_MICRO_FEATURES.get(
                                        sf_key,
                                        ["dli_daily", "t_mean", "vpd_mean", "fruit_load", "vwc", "drainage_rate"],
                                    )
                                    # 데이터프레임에 실제 존재하는 컬럼만 자동 필터링해 누락 컬럼 오류 방지
                                    valid_keys = [k for k in candidate_keys if k in zone_df.columns]
                                    f_rows = []
                                    for m_key in valid_keys:
                                        m_unit = SOURCE_UNIT_MAP.get(m_key, "")
                                        mr_val, mp_val, mn_val = calc_pearson_stats(zone_df[m_key], zone_df[sf_key])
                                        m_sig = (abs(mr_val) >= r_threshold) and (mp_val < p_threshold) and (mn_val >= 4)
                                        f_rows.append({
                                            "var_key": m_key,
                                            "unit": m_unit,
                                            "원천 센서 설명": FACTOR_LABELS.get(m_key, m_key),
                                            "r": mr_val,
                                            "abs_r": abs(mr_val),
                                            "p_val": mp_val,
                                            "n": mn_val,
                                            "is_sig": m_sig,
                                        })
                                    micro_by_factor[sf_key] = f_rows

                            lag_week = max(1, selected_week - 7)
                            lag_row = zone_df[zone_df["week_no"] == lag_week]
                            l_row_first = lag_row.iloc[0] if len(lag_row) > 0 else None

                            common_micro_summary = []
                            if has_significant_factor:
                                total_sig_cnt = len(sig_candidates)
                                mapped_key_set = {
                                    it["var_key"]
                                    for sf_rec in sig_candidates
                                    for it in micro_by_factor.get(sf_rec["var_key"], [])
                                }
                                ordered_mapped_keys = [
                                    m_key for m_key, _ in SOURCE_FEATURE_META if m_key in mapped_key_set
                                ]
                                for m_key in ordered_mapped_keys:
                                    m_unit = SOURCE_UNIT_MAP.get(m_key, "")
                                    linked_items = []
                                    for sf_rec in sig_candidates:
                                        sf_key = sf_rec["var_key"]
                                        m_item = next(
                                            (it for it in micro_by_factor.get(sf_key, []) if it["var_key"] == m_key),
                                            None,
                                        )
                                        if m_item is not None:
                                            linked_items.append((sf_rec, m_item))
                                    if not linked_items:
                                        continue
                                    affected_items = [(sf_rec, m_item) for sf_rec, m_item in linked_items if m_item["is_sig"]]
                                    affected_cnt = len(affected_items)
                                    mapped_cnt = len(linked_items)
                                    mapped_avg_abs_r = sum(m_item["abs_r"] for _, m_item in linked_items) / max(1, mapped_cnt)
                                    sig_avg_abs_r = (
                                        sum(m_item["abs_r"] for _, m_item in affected_items) / affected_cnt
                                        if affected_cnt > 0
                                        else mapped_avg_abs_r
                                    )
                                    lag_obs = (
                                        float(l_row_first[m_key])
                                        if l_row_first is not None and m_key in l_row_first.index and pd.notna(l_row_first.get(m_key))
                                        else None
                                    )
                                    curr_obs = (
                                        float(target_row[m_key])
                                        if m_key in target_row.index and pd.notna(target_row.get(m_key))
                                        else None
                                    )
                                    common_micro_summary.append({
                                        "var_key": m_key,
                                        "label": FACTOR_LABELS.get(m_key, m_key),
                                        "unit": m_unit,
                                        "affected_count": affected_cnt,
                                        "mapped_count": mapped_cnt,
                                        "total_sig": total_sig_cnt,
                                        "affected_labels": [sf_rec["핵심 인자 설명"] for sf_rec, _ in affected_items],
                                        "avg_abs_r": sig_avg_abs_r,
                                        "mapped_avg_abs_r": mapped_avg_abs_r,
                                        "lag_val": lag_obs,
                                        "curr_val": curr_obs,
                                    })
                                common_micro_summary.sort(
                                    key=lambda item: (item["affected_count"], item["avg_abs_r"], item["mapped_count"]),
                                    reverse=True,
                                )

                            res_col1, res_col2 = st.columns(2, gap="large")

                            with res_col1:
                                st.markdown(
                                    f'<div class="sf-group-label">[1단계] Macro 상관분석 (검증 기준: |r| ≥ {r_threshold:.2f} & p &lt; {p_threshold:.2f})</div>',
                                    unsafe_allow_html=True,
                                )
                                display_macro_df = macro_result_df[["핵심 인자 설명", "Pearson (r)", "|r|", "p-value", "유의성 검증"]]
                                st.dataframe(display_macro_df, use_container_width=True, hide_index=True)

                                if has_significant_factor and best_rec is not None:
                                    top_factor = best_rec["var_key"]
                                    top_r = best_rec["_r"]
                                    top_p = best_rec["_p"]
                                    top_factor_name = best_rec["핵심 인자 설명"]
                                    sig_names_str = ", ".join(rec["핵심 인자 설명"] for rec in sig_candidates)
                                    st.info(
                                        f"⚡ **1단계 진단 결과**: {selected_week}주차 스윙에 통계적으로 유의미한 인자는 "
                                        f"**총 {len(sig_candidates)}개** (`{sig_names_str}`)이며, 최상위 인자는 "
                                        f"**'{top_factor_name}'** (`r = {top_r:.4f}`, `|r| = {abs(top_r):.4f}`, `p = {top_p:.4f}`)입니다."
                                    )
                                else:
                                    max_obs = max(macro_records, key=lambda rec: abs(rec["_r"])) if macro_records else None
                                    st.warning(
                                        "⚠️ 현재 선택된 주차의 스윙은 특정 단일 인자의 지배적 영향이 아닌 복합 노이즈 또는 기상 변동에 기인하며, "
                                        "통계적으로 유의미한 주범 인자가 도출되지 않았습니다."
                                    )
                                    if max_obs is not None:
                                        st.caption(
                                            f"참고 — 최대 관측 상관계수 인자 '{max_obs['핵심 인자 설명']}': "
                                            f"r = {max_obs['_r']:.4f} (|r| = {abs(max_obs['_r']):.4f}, p = {max_obs['_p']:.4f}) → "
                                            f"임계 기준(|r| ≥ {r_threshold:.2f}, p < {p_threshold:.2f}) 미충족"
                                        )

                            with res_col2:
                                top_micro_name = ""
                                top_micro_r = 0.0
                                top_micro_key = ""
                                if has_significant_factor and best_rec is not None:
                                    top_factor_micro = micro_by_factor.get(best_rec["var_key"], [])
                                    if top_factor_micro:
                                        best_micro = max(top_factor_micro, key=lambda rec: rec["abs_r"])
                                        top_micro_name = best_micro["원천 센서 설명"]
                                        top_micro_r = best_micro["r"]
                                        top_micro_key = best_micro["var_key"]

                                    st.markdown(
                                        f'<div class="sf-group-label">[2단계 요약] 인자별 매핑 원천 피처 최상위 매칭 · 기준 대비 방향 ({len(sig_candidates)}개)</div>',
                                        unsafe_allow_html=True,
                                    )
                                    summary_rows = []
                                    for idx, sf_rec in enumerate(sig_candidates):
                                        sf_micros = micro_by_factor.get(sf_rec["var_key"], [])
                                        best_m = max(sf_micros, key=lambda rec: rec["abs_r"]) if sf_micros else None
                                        if best_m is not None:
                                            bm_key = best_m["var_key"]
                                            bm_unit = best_m["unit"]
                                            lag_obs_v = (
                                                float(l_row_first[bm_key])
                                                if l_row_first is not None and bm_key in l_row_first.index and pd.notna(l_row_first.get(bm_key))
                                                else None
                                            )
                                            curr_obs_v = (
                                                float(target_row[bm_key])
                                                if bm_key in target_row.index and pd.notna(target_row.get(bm_key))
                                                else None
                                            )
                                            lag_ref_v, _ = _get_diag_ref_value(bm_key, lag_week)
                                            curr_ref_v, _ = _get_diag_ref_value(bm_key, selected_week)
                                            dir_label, _, lag_delta = _describe_feature_direction(
                                                bm_key,
                                                lag_obs_v if lag_obs_v is not None else curr_obs_v,
                                                lag_ref_v if lag_obs_v is not None else curr_ref_v,
                                            )
                                            curr_delta = (curr_obs_v - curr_ref_v) if (curr_obs_v is not None and curr_ref_v is not None) else None
                                            lag_arrow = "▲" if (lag_delta is not None and lag_delta > 0) else ("▼" if (lag_delta is not None and lag_delta < 0) else "●")
                                            curr_arrow = "▲" if (curr_delta is not None and curr_delta > 0) else ("▼" if (curr_delta is not None and curr_delta < 0) else "●")
                                            if lag_week == selected_week:
                                                delta_text = f"당해 {_fmt_delta_val(curr_delta, bm_unit)} ({curr_arrow})" if curr_delta is not None else "-"
                                            else:
                                                t7_part = f"7주 전 {_fmt_delta_val(lag_delta, bm_unit)} {lag_arrow}" if lag_delta is not None else "7주 전 -"
                                                t0_part = f"당해 {_fmt_delta_val(curr_delta, bm_unit)} {curr_arrow}" if curr_delta is not None else "당해 -"
                                                delta_text = f"{t7_part} · {t0_part}"
                                        else:
                                            dir_label = "-"
                                            delta_text = "-"

                                        summary_rows.append({
                                            "1단계 인자": f"#{idx + 1} {sf_rec['핵심 인자 설명']}",
                                            "최대 상관 피처 (r)": (
                                                f"{best_m['원천 센서 설명']} (r={best_m['r']:+.3f})"
                                                if best_m else "-"
                                            ),
                                            "기준 대비 방향 (7주 전 기준)": dir_label,
                                            "기준 대비 편차 (t-7 · t)": delta_text,
                                        })
                                    st.dataframe(pd.DataFrame(summary_rows), use_container_width=True, hide_index=True)
                                    st.caption(
                                        "방향성(▲ 초과 / ▼ 미달)은 해당 주차 9S-9P 기준선(미제공 시 구역 평균) 대비 7주 전(t-7) 관측값 기준으로 판정했습니다."
                                    )
                                else:
                                    st.markdown('<div class="sf-group-label">[2단계] Micro 원인 추적 (실행 보류)</div>', unsafe_allow_html=True)
                                    st.info(
                                        "🛡️ **Guardrail 작동 (오진단 방지)**\n\n"
                                        "1단계 Macro 상관분석에서 통계적 유의미성 기준"
                                        f"(`|r| ≥ {r_threshold:.2f}` 및 `p < {p_threshold:.2f}`)을 충족하는 지배적 인자가 없어, "
                                        "노이즈 기반의 2단계 Micro 추적 및 7주 시차 리드타임 인사이트 생성을 중단했습니다."
                                    )

                            if has_significant_factor and best_rec is not None and common_micro_summary:
                                st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)
                                st.markdown(
                                    f'<div class="sf-group-label">📊 [2단계 교차 매트릭스] 매핑 원천 피처 × 1단계 유의미 인자 전체 가로 비교 ({len(sig_candidates)}종 · ✅ |r|≥{r_threshold:.2f} &amp; p&lt;{p_threshold:.2f})</div>',
                                    unsafe_allow_html=True,
                                )
                                matrix_rows = []
                                factor_col_names = [
                                    f"#{idx + 1} {sf_rec['핵심 인자 설명']} (r={sf_rec['_r']:.3f})"
                                    for idx, sf_rec in enumerate(sig_candidates)
                                ]
                                for sensor_row in common_micro_summary:
                                    m_key = sensor_row["var_key"]
                                    row_dict = {
                                        "원천 피처 설명": f"{sensor_row['label']} ({m_key})",
                                    }
                                    for sf_rec, col_name in zip(sig_candidates, factor_col_names):
                                        sf_micros = micro_by_factor.get(sf_rec["var_key"], [])
                                        cell = next((it for it in sf_micros if it["var_key"] == m_key), None)
                                        if cell is not None:
                                            badge = "✅" if cell["is_sig"] else "⚪"
                                            row_dict[col_name] = f"{badge} r={cell['r']:.4f} (p={cell['p_val']:.4f})"
                                        else:
                                            row_dict[col_name] = "— (비매핑)"
                                    row_dict["유의 인자 수 (유의/매핑)"] = (
                                        f"{sensor_row['affected_count']} / {sensor_row['mapped_count']} (전체 {sensor_row['total_sig']})"
                                    )
                                    matrix_rows.append(row_dict)

                                matrix_df = pd.DataFrame(matrix_rows)

                                def _highlight_matrix_col(col):
                                    if col.name in factor_col_names:
                                        styles = []
                                        for v in col:
                                            if isinstance(v, str) and v.startswith("✅"):
                                                styles.append("background-color: #eff6ff; color: #1d4ed8; font-weight: 600;")
                                            elif isinstance(v, str) and v.startswith("—"):
                                                styles.append("color: #94a3b8;")
                                            else:
                                                styles.append("")
                                        return styles
                                    return ["" for _ in col]

                                try:
                                    styled_matrix = matrix_df.style.apply(_highlight_matrix_col, axis=0)
                                    st.dataframe(styled_matrix, use_container_width=True, hide_index=True)
                                except Exception:
                                    st.dataframe(matrix_df, use_container_width=True, hide_index=True)

                                st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)
                                st.markdown(
                                    f'<div class="sf-group-label">🔍 [2단계 전체 상세] 1단계 유의미 인자별 매핑 원천 피처 상관분석 전체 ({len(sig_candidates)}종 모두 펼침)</div>',
                                    unsafe_allow_html=True,
                                )
                                for row_start in range(0, len(sig_candidates), 2):
                                    detail_cols = st.columns(2, gap="medium")
                                    for col_idx in range(2):
                                        cand_idx = row_start + col_idx
                                        if cand_idx >= len(sig_candidates):
                                            continue
                                        sf_rec = sig_candidates[cand_idx]
                                        sf_key = sf_rec["var_key"]
                                        detail_rows = micro_by_factor.get(sf_key, [])
                                        group_desc = MACRO_MICRO_GROUP_LABELS.get(sf_key, "연관 원천 피처")
                                        with detail_cols[col_idx]:
                                            with st.container(border=True):
                                                st.markdown(
                                                    f"<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.25rem;margin-bottom:0.25rem;'>"
                                                    f"<strong style='color:#0f172a;font-size:0.88rem;'>#{cand_idx + 1} {sf_rec['핵심 인자 설명']} <span style='color:#64748b;font-weight:500;'>({sf_key})</span></strong>"
                                                    f"<span style='color:#1d4ed8;font-size:0.78rem;font-weight:600;'>1단계 r = {sf_rec['_r']:.4f} · p = {sf_rec['_p']:.4f}</span>"
                                                    f"</div>"
                                                    f"<div style='font-size:0.74rem;color:#475569;margin-bottom:0.45rem;'>매핑 기준: <strong>{group_desc}</strong> ({len(detail_rows)}개)</div>",
                                                    unsafe_allow_html=True,
                                                )
                                                factor_micro_df = pd.DataFrame([
                                                    {
                                                        "매핑 원천 피처": f"{it['원천 센서 설명']} ({it['var_key']})",
                                                        "r": round(it["r"], 4),
                                                        "p-value": round(it["p_val"], 4),
                                                        "유의성": "✅ 유의미" if it["is_sig"] else "⚪ 미달",
                                                    }
                                                    for it in detail_rows
                                                ])
                                                st.dataframe(factor_micro_df, use_container_width=True, hide_index=True)

                            if has_significant_factor and common_micro_summary:
                                strong_commons = [c for c in common_micro_summary if c["affected_count"] > 0]
                                synthesis_rows = strong_commons if strong_commons else common_micro_summary
                                st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)
                                st.markdown(
                                    f'<div class="sf-group-label">🧭 [2단계 종합] 공통 원인 원천 센서 종합 분석 (매핑 피처 중 유의미 {len(strong_commons)}종 집계 · {lag_week}주차 t-7 관측값 대조)</div>',
                                    unsafe_allow_html=True,
                                )
                                common_df = pd.DataFrame([
                                    {
                                        "원천 피처 설명": f"{c['label']} ({c['var_key']})",
                                        "영향 인자 수 (유의/매핑)": f"{c['affected_count']} / {c['mapped_count']} (전체 {c['total_sig']})",
                                        "영향 받은 1단계 유의미 인자": ", ".join(c["affected_labels"]) if c["affected_labels"] else "-",
                                        "평균 상관계수 |r|": round(c["avg_abs_r"], 4),
                                        "7주 전(t-7) 실제 관측값": _fmt_sensor_val(c["lag_val"], c["unit"]),
                                        "당해주차(t) 관측값": _fmt_sensor_val(c["curr_val"], c["unit"]),
                                    }
                                    for c in synthesis_rows
                                ])
                                st.dataframe(common_df, use_container_width=True, hide_index=True)

                                top_common = common_micro_summary[0]
                                if strong_commons:
                                    top_lag_val_str = _fmt_sensor_val(top_common["lag_val"], top_common["unit"])
                                    top_lag_str = f", 7주 전({lag_week}주차) 관측값 <code>{top_lag_val_str}</code>" if top_common["lag_val"] is not None else ""
                                    extra_str = ""
                                    if len(strong_commons) > 1:
                                        extra_parts = [
                                            f"{c['label']}({c['affected_count']}/{c['mapped_count']}, 평균 |r|={c['avg_abs_r']:.4f}"
                                            + (f", t-7={_fmt_sensor_val(c['lag_val'], c['unit'])}" if c["lag_val"] is not None else "")
                                            + ")"
                                            for c in strong_commons[1:3]
                                        ]
                                        extra_str = f" 추가 공통 영향 피처: {' · '.join(extra_parts)}."
                                    common_insight_html = (
                                        f"<strong>공통 원인 원천 피처 요약 인사이트:</strong> 1단계 유의미 인자 <strong>{len(sig_candidates)}종</strong>별 매핑 피처 중 "
                                        f"가장 핵심적으로 유의미하게 작용한 공통 원천 피처는 <strong>{top_common['label']}</strong>"
                                        f"(매핑 <code>{top_common['mapped_count']}</code>종 중 <code>{top_common['affected_count']}</code>종 유의, "
                                        f"평균 <code>|r| = {top_common['avg_abs_r']:.4f}</code>{top_lag_str})입니다.{extra_str}"
                                    )
                                else:
                                    top_lag_str = (
                                        f", t-7={_fmt_sensor_val(top_common['lag_val'], top_common['unit'])}"
                                        if top_common["lag_val"] is not None else ""
                                    )
                                    common_insight_html = (
                                        f"<strong>공통 원인 원천 피처 요약 인사이트:</strong> 1단계 유의미 인자 {len(sig_candidates)}종에 매핑된 피처 중 설정된 임계 기준"
                                        f"(<code>|r| ≥ {r_threshold:.2f}</code>, <code>p &lt; {p_threshold:.2f}</code>)을 충족한 피처는 없으나, "
                                        f"평균 상관계수 기준 최상위 매핑 피처는 <strong>{top_common['label']}</strong>(평균 <code>|r| = {top_common['avg_abs_r']:.4f}</code>{top_lag_str})입니다."
                                    )
                                st.markdown(
                                    f"<div style='background:#f8fafc;border:1px solid #bfdbfe;border-radius:12px;padding:0.75rem 1rem;font-size:0.84rem;color:#1e293b;line-height:1.55;'>{common_insight_html}</div>",
                                    unsafe_allow_html=True,
                                )

                            if has_significant_factor and best_rec is not None:
                                st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)
                                if l_row_first is not None:
                                    l_row = l_row_first
                                    lag_stage = l_row.get("steering_stage")
                                    has_lag_stage = pd.notna(lag_stage) and str(lag_stage).strip() not in ("", "None", "nan")
                                    curr_stage = target_row.get("steering_stage")
                                    has_curr_stage = pd.notna(curr_stage) and str(curr_stage).strip() not in ("", "None", "nan")

                                    swing_v = target_row.get("swing_index")
                                    swing_txt = (
                                        f" (수확량 스윙 {float(swing_v):+.1f}%)"
                                        if pd.notna(swing_v) else ""
                                    )

                                    top_common_item = common_micro_summary[0] if common_micro_summary else None
                                    if top_common_item is not None:
                                        tc_key = top_common_item["var_key"]
                                        tc_ref_lag, _ = _get_diag_ref_value(tc_key, lag_week)
                                        tc_dir_txt, tc_state, _ = _describe_feature_direction(
                                            tc_key, top_common_item["lag_val"], tc_ref_lag
                                        )
                                        common_summary_sentence = (
                                            f"여러 핵심 지표에 공통으로 영향을 준 주원인은 7주 전 기준 대비 "
                                            f"<strong>'{top_common_item['label']}'</strong>이 <strong>{tc_dir_txt}</strong> 상태였던 점입니다."
                                        )
                                    else:
                                        tc_key = ""
                                        tc_state = "flat"
                                        common_summary_sentence = (
                                            f"핵심 병목 지표와 연결된 주원인 변수는 <strong>'{top_micro_name}'</strong>입니다."
                                        )

                                    extra_micro_sentence = ""
                                    if top_micro_key and top_micro_key != tc_key:
                                        tm_lag_v = (
                                            float(l_row[top_micro_key])
                                            if top_micro_key in l_row.index and pd.notna(l_row.get(top_micro_key))
                                            else None
                                        )
                                        tm_ref_v, _ = _get_diag_ref_value(top_micro_key, lag_week)
                                        tm_dir_txt, tm_state, _ = _describe_feature_direction(top_micro_key, tm_lag_v, tm_ref_v)
                                        extra_micro_sentence = (
                                            f" 아울러 최상위 병목과 직접 맞물린 <strong>'{top_micro_name}'</strong> 역시 "
                                            f"<strong>{tm_dir_txt}</strong> 흐름을 보였습니다."
                                        )
                                    else:
                                        tm_state = tc_state

                                    lag_dli_v = float(l_row["dli_daily"])
                                    curr_dli_v = float(current_dli)
                                    lag_dli_ref, _ = _get_diag_ref_value("dli_daily", lag_week)
                                    curr_dli_ref, _ = _get_diag_ref_value("dli_daily", selected_week)
                                    lag_dli_diff = (lag_dli_v - lag_dli_ref) if lag_dli_ref is not None else 0.0
                                    curr_dli_diff = (curr_dli_v - curr_dli_ref) if curr_dli_ref is not None else 0.0
                                    lag_dli_word = "충분했던" if lag_dli_diff > 0.8 else ("부족했던" if lag_dli_diff < -0.8 else "적정했던")
                                    curr_dli_word = "높아졌습니다" if curr_dli_diff > 0.8 else ("부족한 상태입니다" if curr_dli_diff < -0.8 else "안정 수준을 회복했습니다")

                                    lag_t_v = float(l_row["t_mean"])
                                    curr_t_v = float(target_row["t_mean"])
                                    lag_t_ref, _ = _get_diag_ref_value("t_mean", lag_week)
                                    curr_t_ref, _ = _get_diag_ref_value("t_mean", selected_week)
                                    lag_t_diff = (lag_t_v - lag_t_ref) if lag_t_ref is not None else 0.0
                                    curr_t_diff = (curr_t_v - curr_t_ref) if curr_t_ref is not None else 0.0

                                    if has_lag_stage and has_curr_stage:
                                        steer_flow_sentence = (
                                            f"생육 조향은 7주 전 <strong>{_stage_plain_label(lag_stage)}</strong>에서 "
                                            f"이번 주 <strong>{_stage_plain_label(curr_stage)}</strong>으로 전환되었으며, "
                                            f"당시 누적된 생육 밸런스 변화가 7주간 과실 비대 시차를 거쳐 이번 주 수확량 출렁임으로 이어졌습니다."
                                        )
                                    elif has_lag_stage:
                                        steer_flow_sentence = (
                                            f"7주 전 조향 단계는 <strong>{_stage_plain_label(lag_stage)}</strong>였으며, "
                                            f"당시 환경 편차와 초세 흐름이 7주 뒤 현재 수확량 변동으로 나타났습니다."
                                        )
                                    else:
                                        steer_flow_sentence = (
                                            "7주 전 조향 기록은 남아 있지 않으나, 당시 누적된 광·온도 편차와 작물 균형 변화가 "
                                            "7주간의 과실 발달 시차를 거쳐 이번 주 수확량 변동으로 나타났습니다."
                                        )

                                    check_points = []
                                    check_keys = {k for k in (tc_key, top_micro_key) if k}
                                    if ("t_leaf" in check_keys or "t_day" in check_keys or "vpd_mean" in check_keys or "vpd_max" in check_keys) and (tc_state == "high" or tm_state == "high"):
                                        check_points.append("한낮 엽온·건조 부하가 높았던 구간과 맞물리므로 차광 스크린 개도, 환기 시점, 오후 관수 전략을 점검하세요.")
                                    if "stem_diameter" in check_keys:
                                        if tc_state == "low" or tm_state == "low":
                                            check_points.append("줄기가 가늘어지며 초세가 약화된 흐름이므로 착과 부담(적과)을 줄이고 야간온도·드라이백 강도를 완화해 초세를 보강하세요.")
                                        elif tc_state == "high" or tm_state == "high":
                                            check_points.append("줄기가 굵어지며 영양생장 쪽으로 치우친 흐름이므로 야간 드라이백 강화와 급액 EC 상향으로 생식 전환이 작동하는지 확인하세요.")
                                    if "dli_daily" in check_keys or "rtr" in check_keys:
                                        check_points.append("일사량 변화 대비 평균온도(RTR)가 지나치게 높거나 낮아 동화산물 호흡 손실이 커지지 않도록 주·야간 온도 차이를 점검하세요.")
                                    if "vwc" in check_keys or "drainage_rate" in check_keys or "cwsi" in check_keys or "fruit_load" in check_keys:
                                        check_points.append("근권 배지 수분(VWC)·배액율과 현재 착과량 균형이 맞는지 확인해 뿌리 부담(T/R 불균형)을 미리 완화해 주세요.")
                                    if not check_points:
                                        check_points.append("핵심 환경 편차가 확인된 주간에는 급액 EC·야간 드라이백·환기 설정을 기준선 근처로 부드럽게 복귀시켜 주세요.")
                                    check_points.append("이번 주의 환경·조향 상태는 향후 6~8주 뒤 수확량으로 다시 돌아오므로, Tab 2에서 C/N 균형과 T/R 보호 작동 여부를 함께 점검해 주세요.")

                                    bullets_html = "".join(f"<li>{pt}</li>" for pt in check_points[:3])
                                    st.markdown(
                                        f"""
                                        <div class="sf-insight-card">
                                            <div style="font-weight:800; font-size:0.95rem; color:#0f172a; margin-bottom:0.55rem;">
                                                💡 현장 재배사 인사이트 (7주 시차 원인 추적 · {selected_week}주차)
                                            </div>
                                            <div style="margin-bottom:0.45rem;">
                                                <strong style="color:#1d4ed8;">① 핵심 요약</strong><br/>
                                                <strong>{selected_week}주차</strong> 수확량 변동{swing_txt}의 가장 큰 배경은 <strong>'{top_factor_name}'</strong> 변화이며,
                                                {common_summary_sentence}{extra_micro_sentence}
                                            </div>
                                            <div style="margin-bottom:0.45rem;">
                                                <strong style="color:#1d4ed8;">② 7주 전 원인 흐름 ({lag_week}주차 → {selected_week}주차)</strong><br/>
                                                7주 전(<strong>{lag_week}주차</strong>) 일일 광량은 기준 대비 {lag_dli_word} 수준(<code>{lag_dli_v:.1f}</code>, 편차 <code>{lag_dli_diff:+.1f}</code>)에서
                                                이번 주 <code>{curr_dli_v:.1f}</code>(편차 <code>{curr_dli_diff:+.1f}</code>)로 {curr_dli_word}.
                                                평균온도는 7주 전 <code>{lag_t_v:.1f}°C</code>(기준 대비 <code>{lag_t_diff:+.1f}°C</code>)에서
                                                이번 주 <code>{curr_t_v:.1f}°C</code>(기준 대비 <code>{curr_t_diff:+.1f}°C</code>)로 움직였습니다.<br/>
                                                {steer_flow_sentence}
                                            </div>
                                            <div>
                                                <strong style="color:#1d4ed8;">③ 현장 확인 포인트</strong>
                                                <ul style="margin:0.25rem 0 0 1.1rem; padding:0; line-height:1.55;">
                                                    {bullets_html}
                                                </ul>
                                            </div>
                                        </div>
                                        """,
                                        unsafe_allow_html=True,
                                    )
                                else:
                                    st.info("7주 전 과거 데이터 구간이 충분하지 않습니다.")

with tab7:
    with st.container(border=True):
        st.markdown(
            """
            <div class="sf-section-header">
                <h3 class="sf-section-title">🔮 ML 수확량 &amp; 단기 스윙 예측 (4.8.2 · 홀드아웃 검증 + 예측 편향 보정)</h3>
                <span class="sf-pill sf-pill-blue">9-Feature Lag Rollout · 홀드아웃 3주 검증 · 엔탈피 공조 권고</span>
            </div>
            <p style="font-size:0.9rem; color:#475569; margin-bottom:1rem;">
                작물의 <strong>7주 시차 광·온도(Lag)</strong>를 포함한 9개 피처와 <strong>최대 3개 ML 모델</strong>을 동시 비교하며,
                <strong>홀드아웃 검증 오차(MAE·RMSE)</strong>, <strong>예측 편향 보정 배율</strong>,
                <strong>엔탈피 공조 조향 권고</strong>, <strong>52주 누적 수확량 전망</strong>을 제공합니다.
            </p>
            """,
            unsafe_allow_html=True,
        )

        if not SKLEARN_AVAILABLE:
            st.error("⚠️ `scikit-learn>=1.3.0` 패키지가 설치되어 있지 않습니다. `requirements.txt`를 확인한 뒤 설치해 주세요.")
        elif not os.path.exists(DB_NAME):
            st.warning("⚠️ 저장된 DB가 없습니다. Tab 1 또는 Tab 3에서 데이터를 먼저 등록해 주세요.")
        else:
            conn = sqlite3.connect(DB_NAME)
            df_ml_all = pd.read_sql("SELECT * FROM yield_swing_data", conn)
            conn.close()

            df_ml_all = ensure_steering_columns(normalize_master_columns(df_ml_all))
            if df_ml_all.empty:
                st.warning("⚠️ DB에 저장된 데이터가 없습니다. 데이터를 먼저 업로드해 주세요.")
            else:
                ml_zones = sorted(df_ml_all["zone_id"].dropna().unique().tolist())
                if st.session_state.get("tab7_zone_select") not in ml_zones:
                    st.session_state["tab7_zone_select"] = (
                        st.session_state["active_zone_id"]
                        if st.session_state["active_zone_id"] in ml_zones
                        else ml_zones[0]
                    )
                sel_c1, sel_c2 = st.columns(2, gap="medium")
                with sel_c1:
                    ml_zone = st.selectbox("예측 대상 구역 선택 (전역 세션 연동)", ml_zones, key="tab7_zone_select")
                zone_full_df = (
                    df_ml_all[df_ml_all["zone_id"] == ml_zone]
                    .sort_values("week_no")
                    .drop_duplicates(subset=["week_no"], keep="last")
                    .reset_index(drop=True)
                )
                zone_weeks = sorted(zone_full_df["week_no"].astype(int).unique().tolist())

                with sel_c2:
                    if zone_weeks:
                        if st.session_state.get("tab7_base_week_select") not in zone_weeks:
                            act_w = int(st.session_state["active_week_no"])
                            if act_w in zone_weeks and act_w >= 8:
                                st.session_state["tab7_base_week_select"] = act_w
                            elif 20 in zone_weeks:
                                st.session_state["tab7_base_week_select"] = 20
                            else:
                                st.session_state["tab7_base_week_select"] = zone_weeks[-1]
                        base_week = int(
                            st.selectbox(
                                "기준 현재 주차 선택 (선택 주차까지만 학습 데이터로 사용 · 전역 연동)",
                                zone_weeks,
                                format_func=lambda w: f"{w}주차 기준",
                                key="tab7_base_week_select",
                            )
                        )
                    else:
                        base_week = 1
                        st.selectbox("기준 현재 주차 선택", [1], key="tab7_base_week_empty")
                sync_active_target(ml_zone, base_week, sync_widgets=False)

                if "tab6_bias_factor" not in st.session_state:
                    st.session_state["tab6_bias_factor"] = 1.00

                def _reset_tab6_bias_factor():
                    st.session_state["tab6_bias_factor"] = 1.00

                bias_c1, bias_c2 = st.columns([3.2, 1], gap="medium")
                with bias_c1:
                    bias_factor = float(
                        st.slider(
                            "예측 편향 보정 배율 (기본값 1.00 = 보정 없음 · 미래 예측치 y_pred에만 적용)",
                            min_value=0.80,
                            max_value=1.25,
                            step=0.01,
                            format="%.2f배",
                            key="tab6_bias_factor",
                        )
                    )
                with bias_c2:
                    st.markdown("<div style='height:1.45rem;'></div>", unsafe_allow_html=True)
                    st.button(
                        "↺ 기본값(1.00) 초기화",
                        key="tab6_bias_reset_btn",
                        on_click=_reset_tab6_bias_factor,
                        use_container_width=True,
                    )

                model_catalog = {
                    "RandomForestRegressor": {
                        "label": "RandomForestRegressor (1차 기준선 모델)",
                        "color": "#f97316",
                        "dash": "dash",
                    },
                    "HistGradientBoostingRegressor": {
                        "label": "HistGradientBoostingRegressor (히스토그램 부스팅)",
                        "color": "#06b6d4",
                        "dash": "dot",
                    },
                    "ExtraTreesRegressor": {
                        "label": "ExtraTreesRegressor (엑스트라 트리 앙상블)",
                        "color": "#9333ea",
                        "dash": "dashdot",
                    },
                }

                selected_models = st.multiselect(
                    "비교할 ML 모델 선택 (1~3개 선택 · 첫 번째 모델이 대표 모델로 적용)",
                    options=list(model_catalog.keys()),
                    default=["RandomForestRegressor", "HistGradientBoostingRegressor", "ExtraTreesRegressor"],
                    max_selections=3,
                    format_func=lambda m: model_catalog[m]["label"],
                    key="tab6_model_multiselect",
                )

                train_df = zone_full_df[zone_full_df["week_no"] <= base_week].sort_values("week_no").copy()

                if len(train_df) < 8:
                    st.warning("머신러닝 학습을 위해 최소 8주 이상의 수집 데이터가 필요합니다.")
                elif not selected_models:
                    st.info("💡 비교할 머신러닝 모델을 최소 1개 이상 선택해 주세요.")
                else:
                    feature_cols = [
                        "ma_3week",
                        "dli_daily",
                        "t_mean",
                        "vpd_mean",
                        "fruit_load",
                        "cum_pn_8w",
                        "tr_index",
                        "lagged_dli_7w",
                        "lagged_temp_7w",
                    ]
                    train_ml = train_df.copy()
                    train_ml["ma_3week"] = pd.to_numeric(train_ml["ma_3week"], errors="coerce").fillna(
                        pd.to_numeric(train_ml["y_actual"], errors="coerce")
                    )
                    if "lagged_dli_7w" in train_ml.columns:
                        train_ml["lagged_dli_7w"] = pd.to_numeric(train_ml["lagged_dli_7w"], errors="coerce").fillna(
                            pd.to_numeric(train_ml["dli_daily"], errors="coerce")
                        )
                    else:
                        train_ml["lagged_dli_7w"] = pd.to_numeric(train_ml["dli_daily"], errors="coerce")

                    if "lagged_temp_7w" in train_ml.columns:
                        train_ml["lagged_temp_7w"] = pd.to_numeric(train_ml["lagged_temp_7w"], errors="coerce").fillna(
                            pd.to_numeric(train_ml["t_mean"], errors="coerce")
                        )
                    else:
                        train_ml["lagged_temp_7w"] = pd.to_numeric(train_ml["t_mean"], errors="coerce")

                    for fc in feature_cols + ["y_actual", "y_target"]:
                        train_ml[fc] = pd.to_numeric(train_ml[fc], errors="coerce")
                        if train_ml[fc].isna().all():
                            train_ml[fc] = 0.0
                        else:
                            train_ml[fc] = train_ml[fc].fillna(train_ml[fc].median())

                    X_train = train_ml[feature_cols].to_numpy(dtype=float)
                    y_train = train_ml["y_actual"].to_numpy(dtype=float)

                    # 기준선(9S-9P) 조회용 맵 구성
                    bench_lookup = {}
                    if not df_bench.empty and "week_no" in df_bench.columns:
                        if "zone_id" in df_bench.columns and ml_zone in df_bench["zone_id"].values:
                            b_sub = df_bench[df_bench["zone_id"] == ml_zone]
                        elif "zone_id" in df_bench.columns and "Zone_A" in df_bench["zone_id"].values:
                            b_sub = df_bench[df_bench["zone_id"] == "Zone_A"]
                        else:
                            b_sub = df_bench
                        b_sub = b_sub.groupby("week_no", as_index=False).mean(numeric_only=True)
                        for _, brow in b_sub.iterrows():
                            bench_lookup[int(brow["week_no"])] = brow

                    recent_tail = train_ml.tail(4)
                    recent_means = {
                        "dli_daily": float(recent_tail["dli_daily"].mean()),
                        "t_mean": float(recent_tail["t_mean"].mean()),
                        "vpd_mean": float(recent_tail["vpd_mean"].mean()),
                        "fruit_load": float(recent_tail["fruit_load"].mean()),
                    }

                    # 기준 주차에서의 표준 기준선 대비 편차 계산
                    base_bench = bench_lookup.get(base_week)
                    base_offsets = {}
                    for ek in ["dli_daily", "t_mean", "vpd_mean", "fruit_load"]:
                        st_key = f"st_{ek}"
                        if base_bench is not None and st_key in base_bench and pd.notna(base_bench[st_key]):
                            base_offsets[ek] = float(train_ml[ek].iloc[-1]) - float(base_bench[st_key])
                        else:
                            base_offsets[ek] = 0.0

                    # 목표 수확량(y_target) 1~52주 합계 계산 (DB 원본 기준 유지)
                    target_by_week = {}
                    for _, zrow in zone_full_df.iterrows():
                        if pd.notna(zrow.get("y_target")):
                            target_by_week[int(zrow["week_no"])] = float(zrow["y_target"])
                    avg_train_target = float(train_ml["y_target"].mean()) if not train_ml.empty else 3.0
                    season_target_sum = 0.0
                    for w_i in range(1, 53):
                        if w_i in target_by_week:
                            season_target_sum += target_by_week[w_i]
                        elif w_i in bench_lookup and "st_y_target" in bench_lookup[w_i] and pd.notna(bench_lookup[w_i]["st_y_target"]):
                            season_target_sum += float(bench_lookup[w_i]["st_y_target"])
                        else:
                            season_target_sum += avg_train_target

                    max_horizon_week = max(52, base_week + 3)
                    cum_actual = float(train_ml["y_actual"].sum())
                    remaining_weeks_cnt = max(0, 52 - base_week)

                    # 미래 주차별 공통 환경/생육(7주 시차 포함) 타임라인 사전 생성
                    base_env_by_week = {}
                    for _, r_tr in train_ml.iterrows():
                        base_env_by_week[int(r_tr["week_no"])] = {
                            "dli_daily": float(r_tr["dli_daily"]),
                            "t_mean": float(r_tr["t_mean"]),
                            "vpd_mean": float(r_tr["vpd_mean"]),
                            "fruit_load": float(r_tr["fruit_load"]),
                        }

                    first_dli = float(train_ml["dli_daily"].iloc[0])
                    first_temp = float(train_ml["t_mean"].iloc[0])

                    future_env_steps = []
                    env_seq = [
                        {
                            "dli_daily": float(r["dli_daily"]),
                            "vpd_mean": float(r["vpd_mean"]),
                            "fruit_load": float(r["fruit_load"]),
                        }
                        for _, r in train_ml.iterrows()
                    ]

                    for w_idx in range(base_week + 1, max_horizon_week + 1):
                        steps_ahead = w_idx - base_week
                        decay = math.exp(-0.30 * steps_ahead)
                        cycle_week = ((w_idx - 1) % 52) + 1
                        w_bench = bench_lookup.get(cycle_week)
                        step_env = {}
                        for ek in ["dli_daily", "t_mean", "vpd_mean", "fruit_load"]:
                            st_key = f"st_{ek}"
                            if w_bench is not None and st_key in w_bench and pd.notna(w_bench[st_key]):
                                step_env[ek] = float(w_bench[st_key]) + base_offsets[ek] * decay
                            else:
                                phase = ((cycle_week - 1) / 51.0) * 2.0 * math.pi
                                base_phase = ((base_week - 1) / 51.0) * 2.0 * math.pi
                                seasonal_delta = math.sin(phase - 0.4) - math.sin(base_phase - 0.4)
                                amp_map = {"dli_daily": 2.5, "t_mean": 1.4, "vpd_mean": 0.18, "fruit_load": 6.0}
                                step_env[ek] = recent_means[ek] + amp_map[ek] * seasonal_delta

                        base_env_by_week[w_idx] = step_env
                        env_seq.append({
                            "dli_daily": step_env["dli_daily"],
                            "vpd_mean": step_env["vpd_mean"],
                            "fruit_load": step_env["fruit_load"],
                        })
                        recent_8_env = env_seq[-8:]
                        temp_pn_sum = sum((item["dli_daily"] * 0.85) - (item["vpd_mean"] * 1.2) for item in recent_8_env)
                        step_cum_pn = float(np.clip(temp_pn_sum * 10.0 + 500.0, 300.0, 1200.0))
                        step_tr = float(3.5 - 0.02 * step_env["fruit_load"] + 0.001 * step_cum_pn)

                        lag_w = w_idx - 7
                        if lag_w in base_env_by_week:
                            step_lag_dli = float(base_env_by_week[lag_w]["dli_daily"])
                            step_lag_temp = float(base_env_by_week[lag_w]["t_mean"])
                        else:
                            step_lag_dli = first_dli
                            step_lag_temp = first_temp

                        future_env_steps.append({
                            "week_no": w_idx,
                            "dli_daily": step_env["dli_daily"],
                            "t_mean": step_env["t_mean"],
                            "vpd_mean": step_env["vpd_mean"],
                            "fruit_load": step_env["fruit_load"],
                            "cum_pn_8w": step_cum_pn,
                            "tr_index": step_tr,
                            "lagged_dli_7w": step_lag_dli,
                            "lagged_temp_7w": step_lag_temp,
                        })

                    def build_estimator(name: str):
                        if name == "RandomForestRegressor":
                            return RandomForestRegressor(
                                n_estimators=150,
                                max_depth=6,
                                min_samples_leaf=2,
                                random_state=42,
                            )
                        if name == "HistGradientBoostingRegressor":
                            return HistGradientBoostingRegressor(
                                max_iter=120,
                                max_depth=4,
                                min_samples_leaf=3,
                                learning_rate=0.08,
                                random_state=42,
                            )
                        return ExtraTreesRegressor(
                            n_estimators=150,
                            max_depth=6,
                            min_samples_leaf=2,
                            random_state=42,
                        )

                    def compute_feature_importances(estimator, X_mat, y_vec):
                        if hasattr(estimator, "feature_importances_"):
                            raw_imp = np.asarray(estimator.feature_importances_, dtype=float)
                        else:
                            try:
                                perm = permutation_importance(
                                    estimator,
                                    X_mat,
                                    y_vec,
                                    n_repeats=5,
                                    random_state=42,
                                )
                                raw_imp = np.maximum(0.0, np.asarray(perm.importances_mean, dtype=float))
                            except Exception:
                                raw_imp = np.ones(X_mat.shape[1], dtype=float)
                        total_imp = float(np.sum(raw_imp))
                        if total_imp <= 0.0:
                            return np.full(X_mat.shape[1], 1.0 / X_mat.shape[1], dtype=float)
                        return raw_imp / total_imp

                    # 홀드아웃 3주 검증 가능 여부 (base_week >= 12주 및 학습 데이터 >= 12행)
                    can_holdout_val = (base_week >= 12) and (len(train_ml) >= 12)
                    if can_holdout_val:
                        val_fit_ml = train_ml.iloc[:-3].copy()
                        val_eval_ml = train_ml.iloc[-3:].copy()
                        X_val_fit = val_fit_ml[feature_cols].to_numpy(dtype=float)
                        y_val_fit = val_fit_ml["y_actual"].to_numpy(dtype=float)
                        y_val_true = val_eval_ml["y_actual"].to_numpy(dtype=float)
                        val_weeks_label = f"{int(val_eval_ml['week_no'].iloc[0])}~{int(val_eval_ml['week_no'].iloc[-1])}주차"
                    else:
                        val_weeks_label = "N/A"

                    model_results = {}
                    comparison_rows = []

                    for idx_m, m_name in enumerate(selected_models):
                        est = build_estimator(m_name)
                        est.fit(X_train, y_train)

                        y_in_pred = est.predict(X_train)
                        mae_val = float(np.mean(np.abs(y_train - y_in_pred)))
                        rmse_val = float(np.sqrt(np.mean((y_train - y_in_pred) ** 2)))

                        # 마지막 3주 홀드아웃 순차 롤아웃 검증 오차 계산
                        if can_holdout_val:
                            val_est = build_estimator(m_name)
                            val_est.fit(X_val_fit, y_val_fit)
                            val_yield_hist = val_fit_ml["y_actual"].tolist()
                            val_preds = []
                            for _, v_row in val_eval_ml.iterrows():
                                v_ma3 = float(np.mean(val_yield_hist[-3:])) if val_yield_hist else float(val_fit_ml["y_actual"].mean())
                                x_val_vec = np.array([[
                                    v_ma3,
                                    float(v_row["dli_daily"]),
                                    float(v_row["t_mean"]),
                                    float(v_row["vpd_mean"]),
                                    float(v_row["fruit_load"]),
                                    float(v_row["cum_pn_8w"]),
                                    float(v_row["tr_index"]),
                                    float(v_row["lagged_dli_7w"]),
                                    float(v_row["lagged_temp_7w"]),
                                ]], dtype=float)
                                v_pred = max(0.05, float(val_est.predict(x_val_vec)[0]))
                                val_preds.append(v_pred)
                                val_yield_hist.append(v_pred)
                            y_val_pred_arr = np.asarray(val_preds, dtype=float)
                            val_mae_val = float(np.mean(np.abs(y_val_true - y_val_pred_arr)))
                            val_rmse_val = float(np.sqrt(np.mean((y_val_true - y_val_pred_arr) ** 2)))
                            val_mae_disp = round(val_mae_val, 4)
                            val_rmse_disp = round(val_rmse_val, 4)
                        else:
                            val_mae_val = None
                            val_rmse_val = None
                            val_mae_disp = "N/A (데이터 부족)"
                            val_rmse_disp = "N/A (데이터 부족)"

                        yield_hist = train_ml["y_actual"].tolist()
                        m_future_rows = []

                        for f_step in future_env_steps:
                            curr_ma3 = float(np.mean(yield_hist[-3:])) if yield_hist else float(train_ml["y_actual"].mean())
                            x_vec = np.array([[
                                curr_ma3,
                                f_step["dli_daily"],
                                f_step["t_mean"],
                                f_step["vpd_mean"],
                                f_step["fruit_load"],
                                f_step["cum_pn_8w"],
                                f_step["tr_index"],
                                f_step["lagged_dli_7w"],
                                f_step["lagged_temp_7w"],
                            ]], dtype=float)

                            y_pred_raw = max(0.05, float(est.predict(x_vec)[0]))
                            y_pred = max(0.05, y_pred_raw * bias_factor)
                            denom = curr_ma3 if curr_ma3 != 0 else 1.0
                            swing_pred = ((y_pred - curr_ma3) / denom) * 100.0
                            abs_sw = abs(swing_pred)
                            if abs_sw >= 20.0:
                                sw_level = "위험"
                            elif abs_sw >= 10.0:
                                sw_level = "주의"
                            else:
                                sw_level = "안정"

                            m_future_rows.append({
                                "week_no": f_step["week_no"],
                                "ma_3week_ref": curr_ma3,
                                "y_pred": y_pred,
                                "swing_index_pred": swing_pred,
                                "swing_level": sw_level,
                                "is_alert": abs_sw >= 10.0,
                            })
                            yield_hist.append(y_pred)

                        m_future_df = pd.DataFrame(m_future_rows)
                        m_short_df = m_future_df.head(3).copy()
                        m_season_df = m_future_df[m_future_df["week_no"] <= 52].copy()

                        m_cum_future = float(m_season_df["y_pred"].sum()) if not m_season_df.empty else 0.0
                        m_total_pred = cum_actual + m_cum_future
                        m_ach_rate = (m_total_pred / season_target_sum * 100.0) if season_target_sum > 0 else 0.0
                        m_short_avg_swing = float(m_short_df["swing_index_pred"].mean()) if not m_short_df.empty else 0.0

                        imp_arr = compute_feature_importances(est, X_train, y_train)

                        model_results[m_name] = {
                            "mae": mae_val,
                            "rmse": rmse_val,
                            "val_mae": val_mae_val,
                            "val_rmse": val_rmse_val,
                            "future_df": m_future_df,
                            "short_df": m_short_df,
                            "season_df": m_season_df,
                            "cum_future": m_cum_future,
                            "total_pred": m_total_pred,
                            "achievement_rate": m_ach_rate,
                            "short_avg_swing": m_short_avg_swing,
                            "importances": imp_arr,
                        }

                        comparison_rows.append({
                            "모델명": f"{m_name} (대표)" if idx_m == 0 else m_name,
                            "학습 MAE (kg/m²)": round(mae_val, 4),
                            "학습 RMSE (kg/m²)": round(rmse_val, 4),
                            "검증 MAE (kg/m²)": val_mae_disp,
                            "검증 RMSE (kg/m²)": val_rmse_disp,
                            "향후 3주 평균 스윙 지수 (%)": round(m_short_avg_swing, 2),
                            "52주 최종 예상 총 수확량 (kg/m²)": round(m_total_pred, 2),
                            "목표 달성률 (%)": round(m_ach_rate, 1),
                        })

                    rep_model_name = selected_models[0]
                    rep_res = model_results[rep_model_name]
                    short_term_df = rep_res["short_df"]

                    # ---------------------------------------------------------
                    # 1) 잔여 시즌 누적 수확량 전망 KPI (대표 모델 기준)
                    # ---------------------------------------------------------
                    bias_pct = (bias_factor - 1.0) * 100.0
                    is_bias_active = abs(bias_factor - 1.0) > 1e-6
                    bias_badge_txt = f" · 편향 보정 {bias_factor:.2f}배 ({bias_pct:+.1f}%)" if is_bias_active else ""
                    st.markdown(
                        f'<div class="sf-group-label">📦 잔여 시즌 누적 수확량 전망 (1 ~ 52주차 · 대표 모델: {rep_model_name}{bias_badge_txt})</div>',
                        unsafe_allow_html=True,
                    )
                    if is_bias_active:
                        st.info(
                            f"🎯 **예측 편향 보정 반영 중**: 현재 **{bias_factor:.2f}배** (`예측치 {bias_pct:+.1f}%`)가 적용되어 있습니다. "
                            "보정 배율은 **미래 예측 수확량(`y_pred`), 단기 스윙 예측치, 잔여·최종 시즌 예상 수확량, 목표 달성률**에만 반영되며, "
                            "DB의 과거 실측값·목표 기준선·홀드아웃 검증 오차는 원본 그대로 유지됩니다."
                        )
                    m1, m2, m3, m4 = st.columns(4, gap="medium")
                    with m1:
                        st.metric(
                            label=f"현재까지 누적 수확량 (1~{base_week}주)",
                            value=f"{cum_actual:.2f} kg/m²",
                            delta=f"{len(train_df)}주 실측 합계",
                        )
                    with m2:
                        future_label = f"잔여 시즌 예상 수확량 ({base_week + 1}~52주)" if remaining_weeks_cnt > 0 else "잔여 시즌 예상 수확량 (완료)"
                        st.metric(
                            label=future_label,
                            value=f"{rep_res['cum_future']:.2f} kg/m²",
                            delta=f"잔여 {remaining_weeks_cnt}주 예측",
                        )
                    with m3:
                        st.metric(
                            label="최종 시즌 예상 총 수확량",
                            value=f"{rep_res['total_pred']:.2f} kg/m²",
                            delta=f"{rep_res['total_pred'] - season_target_sum:+.2f} kg/m² (vs 목표 {season_target_sum:.1f})",
                        )
                    with m4:
                        st.metric(
                            label="목표 수확량 대비 달성률",
                            value=f"{rep_res['achievement_rate']:.1f}%",
                            delta=f"{rep_res['achievement_rate'] - 100.0:+.1f}%p",
                        )

                    st.markdown("<div style='height:0.65rem;'></div>", unsafe_allow_html=True)

                    # ---------------------------------------------------------
                    # 2) 단기 스윙 조기 경보 (향후 3주 배지 요약 · 대표 모델 기준)
                    # ---------------------------------------------------------
                    st.markdown(
                        f'<div class="sf-group-label">🚨 단기 스윙 조기 경보 ({base_week + 1} ~ {base_week + 3}주차 예측 · 대표 모델: {rep_model_name})</div>',
                        unsafe_allow_html=True,
                    )
                    badge_cols = st.columns(3, gap="medium")
                    for idx_b, (_, s_row) in enumerate(short_term_df.iterrows()):
                        with badge_cols[idx_b]:
                            sw_lvl = s_row["swing_level"]
                            if sw_lvl == "위험":
                                card_bg, card_border, badge_bg = "#fef2f2", "#fecaca", "#dc2626"
                                badge_txt, val_color = "🚨 스윙 위험 경보", "#b91c1c"
                            elif sw_lvl == "주의":
                                card_bg, card_border, badge_bg = "#fffbeb", "#fde68a", "#d97706"
                                badge_txt, val_color = "⚠️ 스윙 주의 경보", "#b45309"
                            else:
                                card_bg, card_border, badge_bg = "#eff6ff", "#bfdbfe", "#2563eb"
                                badge_txt, val_color = "✅ 정상 조향 유지", "#1e3a8a"

                            st.markdown(
                                f"""
                                <div style="background:{card_bg}; border:1px solid {card_border}; border-radius:14px; padding:0.95rem 1.1rem;">
                                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:0.45rem;">
                                        <span style="font-size:0.85rem; font-weight:800; color:#0f172a;">{int(s_row['week_no'])}주차 예측 (t+{idx_b + 1})</span>
                                        <span style="background:{badge_bg}; color:#ffffff; padding:0.2rem 0.6rem; border-radius:9999px; font-size:0.72rem; font-weight:700;">{badge_txt}</span>
                                    </div>
                                    <div style="font-size:1.25rem; font-weight:800; color:{val_color};">
                                        {s_row['y_pred']:.2f} <span style="font-size:0.8rem; font-weight:600;">kg/m²</span>
                                        <span style="font-size:0.88rem; margin-left:0.45rem;">(스윙 {s_row['swing_index_pred']:+.2f}%)</span>
                                    </div>
                                    <div style="font-size:0.75rem; color:#475569; margin-top:0.25rem;">
                                        직전 3주 이동평균 기준: {s_row['ma_3week_ref']:.2f} kg/m²
                                    </div>
                                </div>
                                """,
                                unsafe_allow_html=True,
                            )

                    # ---------------------------------------------------------
                    # 2-1) 단기 스윙 경보 연동 '엔탈피 공조 & 생육 조향 권고 가이드' (테스트 모드)
                    # ---------------------------------------------------------
                    st.markdown("<div style='height:0.65rem;'></div>", unsafe_allow_html=True)
                    max_abs_sw_3w = float(short_term_df["swing_index_pred"].abs().max()) if not short_term_df.empty else 0.0
                    mean_sw_3w = float(short_term_df["swing_index_pred"].mean()) if not short_term_df.empty else 0.0

                    last_obs = train_ml.iloc[-1]
                    curr_t = float(last_obs["t_mean"])
                    curr_vpd = float(last_obs["vpd_mean"])
                    curr_dli_val = float(last_obs["dli_daily"])
                    curr_fruit = float(last_obs["fruit_load"])
                    curr_lag_dli = float(last_obs["lagged_dli_7w"])
                    curr_lag_t = float(last_obs["lagged_temp_7w"])

                    ref_t = float(base_bench["st_t_mean"]) if (base_bench is not None and "st_t_mean" in base_bench and pd.notna(base_bench["st_t_mean"])) else float(train_ml["t_mean"].mean())
                    ref_vpd = float(base_bench["st_vpd_mean"]) if (base_bench is not None and "st_vpd_mean" in base_bench and pd.notna(base_bench["st_vpd_mean"])) else float(train_ml["vpd_mean"].mean())
                    ref_dli = float(base_bench["st_dli_daily"]) if (base_bench is not None and "st_dli_daily" in base_bench and pd.notna(base_bench["st_dli_daily"])) else float(train_ml["dli_daily"].mean())
                    ref_fruit = float(base_bench["st_fruit_load"]) if (base_bench is not None and "st_fruit_load" in base_bench and pd.notna(base_bench["st_fruit_load"])) else float(train_ml["fruit_load"].mean())

                    delta_t = curr_t - ref_t
                    delta_vpd = curr_vpd - ref_vpd
                    delta_dli = curr_dli_val - ref_dli
                    delta_fruit = curr_fruit - ref_fruit

                    is_danger = max_abs_sw_3w >= 20.0
                    is_caution = (max_abs_sw_3w >= 10.0) and (not is_danger)

                    if is_danger or is_caution:
                        guide_items = []

                        # 엔탈피 공조(열·수분 밸런스) 통합 진단
                        high_temp = (delta_t >= 0.8) or (curr_t >= 22.5)
                        low_temp = (delta_t <= -0.8) or (curr_t <= 17.5)
                        high_vpd = (delta_vpd >= 0.15) or (curr_vpd >= 1.55)
                        low_vpd = (delta_vpd <= -0.15) or (curr_vpd <= 0.85)

                        if high_temp and high_vpd:
                            guide_items.append(
                                f"<strong>고온·과건조 엔탈피 불균형 대응</strong>: 현재 평균온도(<code>{curr_t:.1f}°C</code>, 기준 대비 <code>{delta_t:+.1f}°C</code>)와 "
                                f"증기압차(<code>{curr_vpd:.2f} kPa</code>, 기준 대비 <code>{delta_vpd:+.2f} kPa</code>)가 모두 높습니다. "
                                "단순 냉방 환기만 가동하면 과건조가 심화되므로 <strong>고압 포그/가습 분무와 차광·냉방 환기를 병행</strong>하여 실내 엔탈피(현열+잠열)를 동시 하강시키고 기공 폐쇄를 방지하세요."
                            )
                        elif high_temp and low_vpd:
                            guide_items.append(
                                f"<strong>고온·과습(저 VPD) 엔탈피 정체 대응</strong>: 온도(<code>{curr_t:.1f}°C</code>)는 높으나 VPD(<code>{curr_vpd:.2f} kPa</code>, <code>{delta_vpd:+.2f} kPa</code>)가 낮아 증산이 억제되고 있습니다. "
                                "<strong>제습 공조 가동과 순환팬·천창 환기량 상향</strong>을 결합해 잠열 부하와 수분 정체를 동시에 배출하세요."
                            )
                        elif low_temp and low_vpd:
                            guide_items.append(
                                f"<strong>저온·과습(VPD 부족) 엔탈피 저하 대응</strong>: 평균온도(<code>{curr_t:.1f}°C</code>, <code>{delta_t:+.1f}°C</code>)와 "
                                f"VPD(<code>{curr_vpd:.2f} kPa</code>, <code>{delta_vpd:+.2f} kPa</code>)가 동반 하락했습니다. "
                                "<strong>야간 최저온도 상향 및 최소 환기·제습 보완</strong>으로 이슬점 결로를 예방하고 근권 양수분 흡수력을 회복하세요."
                            )
                        elif low_temp and high_vpd:
                            guide_items.append(
                                f"<strong>저온·과건조 엔탈피 편차 대응</strong>: 저온(<code>{curr_t:.1f}°C</code>) 구간에서 VPD(<code>{curr_vpd:.2f} kPa</code>)가 높아 난방 건조 스트레스가 우려됩니다. "
                                "<strong>보온 커튼 조기 밀폐 및 미세 가습</strong>으로 온습도 엔탈피 균형을 완만하게 보정하세요."
                            )
                        else:
                            if high_vpd:
                                guide_items.append(
                                    f"<strong>증기압차 과다(고 VPD) 수분 밸런스 조정</strong>: VPD가 <code>{curr_vpd:.2f} kPa</code>(기준 대비 <code>{delta_vpd:+.2f}</code>)로 높아 "
                                    "가습·차광 보정으로 잎 증산 스트레스를 완화하는 엔탈피 제어를 권장합니다."
                                )
                            elif low_vpd:
                                guide_items.append(
                                    f"<strong>증기압차 부족(저 VPD) 제습·환기 보완</strong>: VPD가 <code>{curr_vpd:.2f} kPa</code>(기준 대비 <code>{delta_vpd:+.2f}</code>)로 낮아 "
                                    "야간 가온 환기 및 제습 공조로 적정 증산 흐름을 확보하세요."
                                )
                            else:
                                guide_items.append(
                                    f"<strong>선행 7주 시차·생육 리듬 연동 엔탈피 미세 조향</strong>: 현재 온습도(<code>{curr_t:.1f}°C</code> / VPD <code>{curr_vpd:.2f} kPa</code>)는 기준 부근이나 "
                                    f"7주 전 광량(<code>{curr_lag_dli:.1f}</code>)·온도(<code>{curr_lag_t:.1f}°C</code>) 시차 영향으로 향후 스윙 변동이 예측됩니다. "
                                    "주야간 온도차(RTR)와 습도 편차 진폭을 최소화하는 안정형 엔탈피 공조를 유지하세요."
                                )

                        # 광량 및 착과 부하 생육 조향 권고
                        if delta_dli <= -1.5 or delta_fruit >= 3.0:
                            guide_items.append(
                                f"<strong>착과 부하 및 광-온 비(RTR) 조절</strong>: 현재 일일 광량(<code>{curr_dli_val:.1f}</code>, 기준 대비 <code>{delta_dli:+.1f}</code>) 대비 "
                                f"착과 부하(<code>{curr_fruit:.1f}개/m²</code>, 기준 대비 <code>{delta_fruit:+.1f}</code>) 부담이 커지고 있습니다. "
                                "<strong>적과를 통한 착과 부하 완화 및 24시간 평균온도 소폭 하향</strong>으로 수확량 급락 스윙을 방어하세요."
                            )
                        elif delta_dli >= 1.5 or delta_fruit <= -3.0:
                            guide_items.append(
                                f"<strong>동화산물 전류 및 착과 밸런스 확보</strong>: 광량 여유(<code>{curr_dli_val:.1f}</code>, <code>{delta_dli:+.1f}</code>) 대비 "
                                f"착과 부하(<code>{curr_fruit:.1f}개/m²</code>, <code>{delta_fruit:+.1f}</code>)를 적정 수준으로 유도하고 "
                                "주간 광합성 산물이 과실로 원활히 이동하도록 주야간 온도 교차를 확보하세요."
                            )
                        else:
                            swing_dir_msg = "하락(공급 저하)" if mean_sw_3w < 0 else "상승(숙기 집중)"
                            guide_items.append(
                                f"<strong>생육 및 수확 리듬 평준화</strong>: 향후 3주 평균 <code>{mean_sw_3w:+.2f}%</code>({swing_dir_msg}) 방향의 스윙이 예상되므로 "
                                f"현재 착과수(<code>{curr_fruit:.1f}개/m²</code>)와 8주 순광합성 적산량 추이를 점검해 수확 피크를 분산하세요."
                            )

                        adv_border = "#dc2626" if is_danger else "#d97706"
                        adv_bg = "#fff5f5" if is_danger else "#fffbeb"
                        adv_badge_bg = "#dc2626" if is_danger else "#d97706"
                        adv_title_badge = (
                            f"🚨 위험 경보 연동 (최대 |스윙| {max_abs_sw_3w:.1f}% ≥ 20%)"
                            if is_danger
                            else f"⚠️ 주의 경보 연동 (최대 |스윙| {max_abs_sw_3w:.1f}% ≥ 10%)"
                        )
                        items_html = "".join(f"<li style='margin-bottom:0.4rem;'>{g}</li>" for g in guide_items)
                        st.markdown(
                            f"""
                            <div style="background:{adv_bg}; border:1px solid {adv_border}44; border-left:5px solid {adv_border}; border-radius:12px; padding:1rem 1.2rem; color:#0f172a;">
                                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem; margin-bottom:0.6rem;">
                                    <strong style="font-size:0.96rem;">🌡️ 엔탈피 공조 &amp; 생육 조향 권고 가이드</strong>
                                    <span style="background:{adv_badge_bg}; color:#ffffff; padding:0.2rem 0.65rem; border-radius:9999px; font-size:0.74rem; font-weight:700;">{adv_title_badge}</span>
                                </div>
                                <ul style="margin:0 0 0.65rem 1.15rem; padding:0; font-size:0.88rem; line-height:1.58;">
                                    {items_html}
                                </ul>
                                <div style="font-size:0.78rem; color:#475569; border-top:1px dashed #cbd5e1; padding-top:0.5rem;">
                                    ※ 현재 테스트 검증 단계로 자동/수동 공조 설비 직접 제어는 비활성화되어 있으며, 조향 권고 메시지만 제공됩니다.
                                </div>
                            </div>
                            """,
                            unsafe_allow_html=True,
                        )
                    else:
                        st.markdown(
                            f"""
                            <div style="background:#eff6ff; border:1px solid #bfdbfe; border-left:5px solid #2563eb; border-radius:12px; padding:1rem 1.2rem; color:#0f172a;">
                                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem; margin-bottom:0.45rem;">
                                    <strong style="font-size:0.96rem;">🌡️ 엔탈피 공조 &amp; 생육 조향 권고 가이드</strong>
                                    <span style="background:#2563eb; color:#ffffff; padding:0.2rem 0.65rem; border-radius:9999px; font-size:0.74rem; font-weight:700;">✅ 안정 범위 (최대 |스윙| {max_abs_sw_3w:.1f}% &lt; 10%)</span>
                                </div>
                                <p style="margin:0 0 0.55rem 0; font-size:0.88rem; line-height:1.58;">
                                    향후 3주 예상 스윙 지수가 모두 ±10% 이내로 예측되어 <strong>현재 엔탈피 공조(온도 <code>{curr_t:.1f}°C</code> · VPD <code>{curr_vpd:.2f} kPa</code>) 및 생육 밸런스가 안정적</strong>입니다. 현재 설정된 자율 조향 운전 모드를 유지하세요.
                                </p>
                                <div style="font-size:0.78rem; color:#475569; border-top:1px dashed #bfdbfe; padding-top:0.5rem;">
                                    ※ 현재 테스트 검증 단계로 자동/수동 공조 설비 직접 제어는 비활성화되어 있으며, 조향 권고 메시지만 제공됩니다.
                                </div>
                            </div>
                            """,
                            unsafe_allow_html=True,
                        )

                    st.markdown("<div style='height:0.75rem;'></div>", unsafe_allow_html=True)

                    # ---------------------------------------------------------
                    # 3) 통합 시계열 차트 (실제 파란 실선 + 모델별 예측선 동시 비교 + 스윙 가이드)
                    # ---------------------------------------------------------
                    st.markdown(
                        f'<div class="sf-group-label">📈 [{ml_zone}] 1 ~ 52주차 수확량 실적(파란 실선) vs 선택 모델별 예측 비교 (스윙 가이드 포함)</div>',
                        unsafe_allow_html=True,
                    )

                    actual_plot_df = train_ml[train_ml["week_no"] <= 52].copy()
                    rep_season_df = rep_res["season_df"]
                    has_forecast_guide = (not rep_season_df.empty) and (not actual_plot_df.empty)

                    if has_forecast_guide:
                        base_ma3_val = float(rep_season_df["ma_3week_ref"].iloc[0])
                        guide_weeks = [int(actual_plot_df["week_no"].iloc[-1])] + rep_season_df["week_no"].astype(int).tolist()
                        guide_ma3 = [base_ma3_val] + rep_season_df["ma_3week_ref"].astype(float).tolist()
                        guide_u10 = [m * 1.10 for m in guide_ma3]
                        guide_l10 = [max(0.0, m * 0.90) for m in guide_ma3]
                        guide_u20 = [m * 1.20 for m in guide_ma3]
                        guide_l20 = [max(0.0, m * 0.80) for m in guide_ma3]
                        guide_u_danger = [m * 1.28 for m in guide_ma3]
                        guide_l_danger = [max(0.0, m * 0.72) for m in guide_ma3]

                    if PLOTLY_AVAILABLE:
                        fig_ml = go.Figure()

                        if has_forecast_guide:
                            # 예측 구간 스윙 가이드 밴드 (위험 외곽 -> 주의 -> 안정 순으로 배경 배치)
                            # 1) 상단 위험 외곽 (+20% 초과)
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_u20,
                                    mode="lines",
                                    line=dict(width=0),
                                    showlegend=False,
                                    hoverinfo="skip",
                                )
                            )
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_u_danger,
                                    mode="lines",
                                    line=dict(width=0),
                                    fill="tonexty",
                                    fillcolor="rgba(220, 38, 38, 0.06)",
                                    showlegend=False,
                                    hoverinfo="skip",
                                )
                            )
                            # 2) 하단 위험 외곽 (-20% 미만)
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_l_danger,
                                    mode="lines",
                                    line=dict(width=0),
                                    showlegend=False,
                                    hoverinfo="skip",
                                )
                            )
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_l20,
                                    mode="lines",
                                    line=dict(width=0),
                                    fill="tonexty",
                                    fillcolor="rgba(220, 38, 38, 0.06)",
                                    showlegend=False,
                                    hoverinfo="skip",
                                )
                            )
                            # 3) 상단 주의 밴드 (+10% ~ +20%)
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_u10,
                                    mode="lines",
                                    line=dict(width=0),
                                    showlegend=False,
                                    hoverinfo="skip",
                                )
                            )
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_u20,
                                    mode="lines",
                                    line=dict(color="#dc2626", width=1.6, dash="dot"),
                                    fill="tonexty",
                                    fillcolor="rgba(245, 158, 11, 0.12)",
                                    name="위험 경계 (±20%)",
                                    legendgroup="ml_swing_danger",
                                    hoverinfo="skip",
                                )
                            )
                            # 4) 하단 주의 밴드 (-20% ~ -10%)
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_l20,
                                    mode="lines",
                                    line=dict(color="#dc2626", width=1.6, dash="dot"),
                                    showlegend=False,
                                    legendgroup="ml_swing_danger",
                                    hoverinfo="skip",
                                )
                            )
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_l10,
                                    mode="lines",
                                    line=dict(width=0),
                                    fill="tonexty",
                                    fillcolor="rgba(245, 158, 11, 0.12)",
                                    showlegend=False,
                                    hoverinfo="skip",
                                )
                            )
                            # 5) 정상 조향 안정 밴드 (-10% ~ +10%)
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_l10,
                                    mode="lines",
                                    line=dict(color="#d97706", width=1.4, dash="dash"),
                                    showlegend=False,
                                    legendgroup="ml_swing_caution",
                                    hoverinfo="skip",
                                )
                            )
                            fig_ml.add_trace(
                                go.Scatter(
                                    x=guide_weeks,
                                    y=guide_u10,
                                    mode="lines",
                                    line=dict(color="#d97706", width=1.4, dash="dash"),
                                    fill="tonexty",
                                    fillcolor="rgba(219, 234, 254, 0.42)",
                                    name="주의 경계 (±10%)",
                                    legendgroup="ml_swing_caution",
                                    hoverinfo="skip",
                                )
                            )

                        fig_ml.add_trace(
                            go.Scatter(
                                x=actual_plot_df["week_no"],
                                y=actual_plot_df["y_actual"],
                                mode="lines+markers",
                                name="실제 수확량 (과거~기준 주차)",
                                line=dict(color="#1d4ed8", width=3),
                                marker=dict(size=6.5, color="#1d4ed8", line=dict(width=1.2, color="#ffffff")),
                            )
                        )
                        for m_name in selected_models:
                            m_res = model_results[m_name]
                            m_season_df = m_res["season_df"]
                            if not m_season_df.empty and not actual_plot_df.empty:
                                last_act_w = int(actual_plot_df["week_no"].iloc[-1])
                                last_act_y = float(actual_plot_df["y_actual"].iloc[-1])
                                pred_x = [last_act_w] + m_season_df["week_no"].tolist()
                                pred_y = [last_act_y] + m_season_df["y_pred"].tolist()
                                style_cfg = model_catalog[m_name]
                                fig_ml.add_trace(
                                    go.Scatter(
                                        x=pred_x,
                                        y=pred_y,
                                        mode="lines+markers",
                                        name=f"{m_name} 예측",
                                        line=dict(color=style_cfg["color"], width=2.8, dash=style_cfg["dash"]),
                                        marker=dict(size=5.5, color=style_cfg["color"], line=dict(width=1, color="#ffffff")),
                                    )
                                )
                        fig_ml.add_vline(
                            x=base_week,
                            line_dash="dot",
                            line_color="#2563eb",
                            annotation_text=f"예측 기준: {base_week}주차",
                            annotation_position="top left",
                        )
                        fig_ml.update_layout(
                            xaxis=dict(title="주차 (Week)", range=[1, 52], dtick=4, showgrid=True, gridcolor="#eff6ff"),
                            yaxis=dict(title="주간 수확량 (kg/m²)", showgrid=True, gridcolor="#eff6ff"),
                            legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
                            height=460,
                            plot_bgcolor="#ffffff",
                            paper_bgcolor="#ffffff",
                            hovermode="x unified",
                            margin=dict(l=20, r=20, t=42, b=20),
                            font=dict(family="Plus Jakarta Sans, Noto Sans KR, sans-serif", color="#0f172a"),
                        )
                        st.plotly_chart(fig_ml, use_container_width=True)
                    else:
                        chart_df_fb = pd.DataFrame({"주차": range(1, 53)}).set_index("주차")
                        chart_df_fb["실제 수확량"] = actual_plot_df.set_index("week_no")["y_actual"]
                        for m_name in selected_models:
                            m_season_df = model_results[m_name]["season_df"]
                            if not m_season_df.empty:
                                chart_df_fb[f"{m_name} 예측"] = m_season_df.set_index("week_no")["y_pred"]
                        if has_forecast_guide:
                            guide_fb = pd.DataFrame({
                                "주차": guide_weeks,
                                "주의 상한 (+10%)": guide_u10,
                                "주의 하한 (-10%)": guide_l10,
                                "위험 상한 (+20%)": guide_u20,
                                "위험 하한 (-20%)": guide_l20,
                            }).set_index("주차")
                            chart_df_fb = chart_df_fb.join(guide_fb, how="left")
                        st.line_chart(chart_df_fb)

                    st.markdown(
                        f"""
                        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem; background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:0.55rem 0.9rem; margin:0.2rem 0 0.75rem 0; font-size:0.8rem; color:#1e3a8a;">
                            <span>
                                💡 <strong>스윙 가이드 안내 ({rep_model_name} 기준)</strong>: 예측 구간 스윙 지수는 직전 3주 이동평균(MA₃) 대비 변동률(<code>(예측치 − MA₃) / MA₃ × 100%</code>) 기준이며,
                                <strong>±10% 이내 정상 조향(파란 밴드)</strong> · <strong>±10~20% 주의(주황 파선)</strong> · <strong>±20% 이상 위험(빨간 점선)</strong> 범위로 표시됩니다.
                            </span>
                        </div>
                        """,
                        unsafe_allow_html=True,
                    )

                    # ---------------------------------------------------------
                    # 4) 모델별 성과 및 전망 비교 요약 테이블 (학습 오차 + 홀드아웃 검증 오차)
                    # ---------------------------------------------------------
                    val_caption_suffix = f"마지막 3주({val_weeks_label}) 홀드아웃 검증 포함" if can_holdout_val else "홀드아웃 검증: 12주 미만 데이터 부족"
                    st.markdown(
                        f'<div class="sf-group-label">🏆 모델별 성과(학습·홀드아웃 검증 MAE·RMSE) 및 52주 시즌 전망 비교 · {val_caption_suffix}</div>',
                        unsafe_allow_html=True,
                    )
                    comp_df = pd.DataFrame(comparison_rows)
                    st.dataframe(comp_df, use_container_width=True, hide_index=True)

                    st.markdown("---")

                    # ---------------------------------------------------------
                    # 5) 하단: 대표 모델 향후 3주 상세 표 & 변수 중요도 막대 그래프
                    # ---------------------------------------------------------
                    bot_col1, bot_col2 = st.columns([1.15, 1], gap="large")
                    with bot_col1:
                        st.markdown(
                            f'<div class="sf-group-label">📋 향후 3주 단기 스윙 예측 상세 표 (대표 모델: {rep_model_name})</div>',
                            unsafe_allow_html=True,
                        )
                        short_disp = short_term_df.copy()
                        short_disp["예측 주차"] = short_disp["week_no"].astype(int).astype(str) + "주차"
                        short_disp["직전 3주 이동평균 (kg/m²)"] = short_disp["ma_3week_ref"].round(3)
                        short_disp["예상 수확량 (kg/m²)"] = short_disp["y_pred"].round(3)
                        short_disp["예상 스윙 지수 (%)"] = short_disp["swing_index_pred"].round(2)
                        short_disp["조향 상태 판정"] = short_disp["swing_level"].apply(
                            lambda lv: "🚨 위험 경보 (≥20%)" if lv == "위험" else ("⚠️ 주의 경보 (≥10%)" if lv == "주의" else "✅ 정상 조향 유지")
                        )
                        st.dataframe(
                            short_disp[
                                [
                                    "예측 주차",
                                    "직전 3주 이동평균 (kg/m²)",
                                    "예상 수확량 (kg/m²)",
                                    "예상 스윙 지수 (%)",
                                    "조향 상태 판정",
                                ]
                            ],
                            use_container_width=True,
                            hide_index=True,
                        )

                    with bot_col2:
                        st.markdown(
                            f'<div class="sf-group-label">📊 주요 변수 중요도 9개 피처 (대표 모델: {rep_model_name})</div>',
                            unsafe_allow_html=True,
                        )
                        imp_df = pd.DataFrame({
                            "주요 변수": [FACTOR_LABELS.get(c, c) for c in feature_cols],
                            "중요도": rep_res["importances"],
                        }).sort_values("중요도", ascending=True)

                        if PLOTLY_AVAILABLE:
                            fig_imp = px.bar(
                                imp_df,
                                x="중요도",
                                y="주요 변수",
                                orientation="h",
                                text=imp_df["중요도"].map(lambda v: f"{v * 100:.1f}%"),
                                color="중요도",
                                color_continuous_scale=["#dbeafe", "#2563eb"],
                            )
                            fig_imp.update_layout(
                                height=320,
                                showlegend=False,
                                coloraxis_showscale=False,
                                plot_bgcolor="#ffffff",
                                paper_bgcolor="#ffffff",
                                margin=dict(l=10, r=25, t=10, b=10),
                                xaxis_title="상대 중요도 (Feature Importance)",
                                yaxis_title="",
                                font=dict(family="Plus Jakarta Sans, Noto Sans KR, sans-serif", color="#0f172a"),
                            )
                            fig_imp.update_traces(textposition="outside")
                            st.plotly_chart(fig_imp, use_container_width=True)
                        else:
                            st.bar_chart(imp_df.set_index("주요 변수")["중요도"])

                    ml_pred_payload = {
                        "schema_version": "4.8.1",
                        "source_app": "swing_analyzer_ml",
                        "generated_at": datetime.now().isoformat(timespec="seconds"),
                        "zone_id": ml_zone,
                        "base_week": int(base_week),
                        "rep_model": rep_model_name,
                        "bias_factor": round(float(bias_factor), 2),
                        "features_used": feature_cols,
                        "metrics": {
                            "train_mae": round(float(rep_res["mae"]), 4),
                            "train_rmse": round(float(rep_res["rmse"]), 4),
                            "val_mae": round(float(rep_res["val_mae"]), 4) if rep_res["val_mae"] is not None else None,
                            "val_rmse": round(float(rep_res["val_rmse"]), 4) if rep_res["val_rmse"] is not None else None,
                            "val_window": val_weeks_label,
                        },
                        "season_summary": {
                            "cum_actual": round(float(cum_actual), 3),
                            "cum_future_pred": round(float(rep_res["cum_future"]), 3),
                            "total_season_pred": round(float(rep_res["total_pred"]), 3),
                            "y_target_season": round(float(season_target_sum), 3),
                            "achievement_rate_pct": round(float(rep_res["achievement_rate"]), 2),
                        },
                        "short_term_forecast": [
                            {
                                "week_no": int(sr["week_no"]),
                                "ma_3week": round(float(sr["ma_3week_ref"]), 3),
                                "y_pred": round(float(sr["y_pred"]), 3),
                                "swing_index": round(float(sr["swing_index_pred"]), 2),
                                "swing_level": str(sr["swing_level"]),
                            }
                            for _, sr in short_term_df.iterrows()
                        ],
                        "season_forecast": [
                            {
                                "week_no": int(fr["week_no"]),
                                "ma_3week": round(float(fr["ma_3week_ref"]), 3),
                                "y_pred": round(float(fr["y_pred"]), 3),
                                "swing_index": round(float(fr["swing_index_pred"]), 2),
                                "swing_level": str(fr["swing_level"]),
                            }
                            for _, fr in rep_season_df.iterrows()
                        ],
                    }
                    st.download_button(
                        label="📤 타 앱 연계용 예측 결과 JSON 다운로드 (ml_pred.json)",
                        data=json.dumps(ml_pred_payload, ensure_ascii=False, indent=2).encode("utf-8"),
                        file_name="ml_pred.json",
                        mime="application/json",
                        key="tab6_download_ml_pred_json",
                    )



