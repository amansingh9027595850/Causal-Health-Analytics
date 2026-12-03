import base64
import csv
import io
import os
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import openpyxl


def _is_missing(val: Any) -> bool:
    if val is None:
        return True
    if isinstance(val, float) and np.isnan(val):
        return True
    if isinstance(val, str) and val.strip() in ("", "NA", "N/A", "na", "null", "NULL", "NaN", "nan"):
        return True
    return False


def _try_float(val: Any) -> Optional[float]:
    if _is_missing(val):
        return None
    if isinstance(val, bool):
        return 1.0 if val else 0.0
    if isinstance(val, (int, float)):
        return float(val)
    try:
        return float(str(val).strip())
    except (ValueError, TypeError):
        return None


def load_table(
    file_path: Optional[str] = None,
    file_type: Optional[str] = None,
    file_content_base64: Optional[str] = None,
) -> Dict[str, Any]:
    """Load CSV or Excel (.xlsx) from disk path or base64 payload without pandas."""
    raw_bytes: Optional[bytes] = None
    if file_content_base64:
        raw_bytes = base64.b64decode(file_content_base64)
    elif file_path:
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Dataset file not found at path: {file_path}")
        with open(file_path, "rb") as bf:
            raw_bytes = bf.read()
    else:
        raise ValueError("Either filePath or fileContentBase64 must be provided.")

    ext = (file_type or (os.path.splitext(file_path)[1].lstrip(".") if file_path else "csv")).lower()
    rows: List[Dict[str, Any]] = []
    columns: List[str] = []

    if ext == "csv":
        text_stream = io.StringIO(raw_bytes.decode("utf-8-sig"))
        reader = csv.DictReader(text_stream)
        if not reader.fieldnames:
            raise ValueError("The uploaded CSV dataset contains no header columns.")
        columns = [str(c).strip() for c in reader.fieldnames]
        for raw_row in reader:
            cleaned = {str(k).strip(): v for k, v in raw_row.items() if k is not None}
            rows.append(cleaned)
    elif ext == "xlsx":
        wb = openpyxl.load_workbook(io.BytesIO(raw_bytes), read_only=True, data_only=True)
        ws = wb.active
        row_iter = ws.iter_rows(values_only=True)
        header = next(row_iter, None)
        if not header:
            raise ValueError("The uploaded Excel workbook contains no header row.")
        columns = [str(c).strip() if c is not None else f"col_{idx}" for idx, c in enumerate(header)]
        for vals in row_iter:
            if all(v is None for v in vals):
                continue
            rows.append({columns[i]: (vals[i] if i < len(vals) else None) for i in range(len(columns))})
        wb.close()
    else:
        raise ValueError(f"Unsupported format '{ext}' in Python analyzer. Please upload CSV or XLSX.")

    if not rows or not columns:
        raise ValueError("The uploaded dataset contains no rows or columns.")

    return {"columns": columns, "rows": rows}


def _column_is_numeric(values: List[Any]) -> Tuple[bool, List[Optional[float]]]:
    nums: List[Optional[float]] = []
    non_missing = 0
    for v in values:
        if _is_missing(v):
            nums.append(None)
        else:
            non_missing += 1
            f = _try_float(v)
            if f is None:
                return False, []
            nums.append(f)
    return non_missing > 0, nums


def profile_dataframe(table: Dict[str, Any]) -> Dict[str, Any]:
    """Compute column metadata, missingness, and descriptive statistics."""
    columns = table["columns"]
    rows = table["rows"]
    total_rows = len(rows)
    total_missing = 0
    columns_info: List[Dict[str, Any]] = []

    for col in columns:
        vals = [r.get(col) for r in rows]
        non_null_raw = [v for v in vals if not _is_missing(v)]
        missing_count = total_rows - len(non_null_raw)
        total_missing += missing_count
        missing_pct = round((missing_count / total_rows) * 100, 2) if total_rows > 0 else 0.0

        is_num, parsed_nums = _column_is_numeric(vals)
        unique_strs = set(str(v).strip() for v in non_null_raw)
        unique_count = len(unique_strs)

        if len(non_null_raw) == 0:
            inferred = "empty"
            dtype = "empty"
        elif is_num:
            num_arr = np.array([x for x in parsed_nums if x is not None], dtype=float)
            uniq_num = set(np.unique(num_arr).tolist())
            if uniq_num.issubset({0.0, 1.0}) and len(uniq_num) <= 2:
                inferred = "binary"
            elif unique_count == total_rows and unique_count > 20 and np.all(num_arr == np.floor(num_arr)):
                inferred = "identifier_or_numeric"
            else:
                inferred = "numeric"
            dtype = "float64"
        elif unique_count == 2:
            inferred = "binary_categorical"
            dtype = "string"
        else:
            inferred = "categorical"
            dtype = "string"

        col_meta: Dict[str, Any] = {
            "name": col,
            "dtype": dtype,
            "inferredType": inferred,
            "missingCount": missing_count,
            "missingPct": missing_pct,
            "uniqueCount": unique_count,
        }

        if is_num and len(non_null_raw) > 0:
            arr = np.array([x for x in parsed_nums if x is not None], dtype=float)
            col_meta["stats"] = {
                "mean": round(float(np.mean(arr)), 4),
                "std": round(float(np.std(arr, ddof=1)) if len(arr) > 1 else 0.0, 4),
                "min": round(float(np.min(arr)), 4),
                "median": round(float(np.median(arr)), 4),
                "max": round(float(np.max(arr)), 4),
                "q25": round(float(np.quantile(arr, 0.25)), 4),
                "q75": round(float(np.quantile(arr, 0.75)), 4),
            }
        else:
            counts = Counter(str(v).strip() for v in non_null_raw).most_common(5)
            col_meta["topValues"] = [{"value": k, "count": int(v)} for k, v in counts]

        columns_info.append(col_meta)

    return {
        "recordCount": total_rows,
        "columnCount": len(columns),
        "columnNames": columns,
        "totalMissingCells": total_missing,
        "completenessPct": round((1.0 - total_missing / max(total_rows * len(columns), 1)) * 100, 2),
        "columns": columns_info,
    }


def _coerce_binary_list(values: List[Any], name: str) -> Tuple[List[Optional[float]], Dict[str, Any]]:
    non_null = [v for v in values if not _is_missing(v)]
    is_num, parsed = _column_is_numeric(values)

    if is_num:
        unique_nums = sorted(set(x for x in parsed if x is not None))
        if len(unique_nums) < 2:
            raise ValueError(f"Variable '{name}' has fewer than 2 unique values and cannot define groups.")
        if len(unique_nums) > 2:
            raise ValueError(
                f"Variable '{name}' has {len(unique_nums)} distinct values. Causal treatment estimation requires a binary (2-level) variable."
            )
        if set(unique_nums) == {0.0, 1.0}:
            return parsed, {"controlValue": 0, "treatedValue": 1}
        low, high = unique_nums[0], unique_nums[1]
        mapped = [None if x is None else (1.0 if x == high else 0.0) for x in parsed]
        return mapped, {"controlValue": str(low), "treatedValue": str(high)}

    str_vals = sorted(set(str(v).strip() for v in non_null))
    if len(str_vals) < 2:
        raise ValueError(f"Variable '{name}' has fewer than 2 unique values.")
    if len(str_vals) > 2:
        raise ValueError(
            f"Variable '{name}' has {len(str_vals)} distinct values. Causal treatment estimation requires a binary (2-level) variable."
        )
    positive_hints = {"1", "true", "yes", "treated", "treatment", "case", "exposed", "y"}
    if str_vals[0].lower() in positive_hints and str_vals[1].lower() not in positive_hints:
        treated_val, control_val = str_vals[0], str_vals[1]
    else:
        control_val, treated_val = str_vals[0], str_vals[1]

    mapped = [None if _is_missing(v) else (1.0 if str(v).strip() == treated_val else 0.0) for v in values]
    return mapped, {"controlValue": control_val, "treatedValue": treated_val}


def prepare_analysis_data(
    table: Dict[str, Any],
    treatment_col: str,
    outcome_col: str,
    confounder_cols: List[str],
    missing_strategy: str = "drop",
    time_col: Optional[str] = None,
    unit_col: Optional[str] = None,
) -> Dict[str, Any]:
    """Validate and encode treatment, outcome, confounders, and optional DiD columns."""
    columns = set(table["columns"])
    rows = table["rows"]
    missing_cols = [c for c in [treatment_col, outcome_col, *confounder_cols] if c not in columns]
    if time_col and time_col not in columns:
        missing_cols.append(time_col)
    if unit_col and unit_col not in columns:
        missing_cols.append(unit_col)
    if missing_cols:
        raise ValueError(f"Columns not found in dataset: {', '.join(missing_cols)}")

    if treatment_col == outcome_col:
        raise ValueError("Treatment variable and outcome variable must be different columns.")
    if treatment_col in confounder_cols or outcome_col in confounder_cols:
        raise ValueError("Confounders cannot include the treatment or outcome variable.")
    if len(confounder_cols) == 0:
        raise ValueError("Please select at least one confounding variable to adjust for.")

    unique_confs = list(dict.fromkeys(confounder_cols))
    initial_n = len(rows)

    T_raw, treatment_mapping = _coerce_binary_list([r.get(treatment_col) for r in rows], treatment_col)

    y_vals = [r.get(outcome_col) for r in rows]
    y_is_num, y_parsed = _column_is_numeric(y_vals)
    if y_is_num:
        Y_raw = y_parsed
        outcome_mapping = None
    else:
        Y_raw, outcome_mapping = _coerce_binary_list(y_vals, outcome_col)

    time_raw: Optional[List[Optional[float]]] = None
    time_mapping = None
    if time_col:
        time_raw, time_mapping = _coerce_binary_list([r.get(time_col) for r in rows], time_col)

    keep_indices: List[int] = []
    for idx in range(initial_n):
        if T_raw[idx] is None or Y_raw[idx] is None:
            continue
        if time_raw is not None and time_raw[idx] is None:
            continue
        if unit_col and _is_missing(rows[idx].get(unit_col)):
            continue
        if missing_strategy == "drop":
            if any(_is_missing(rows[idx].get(c)) for c in unique_confs):
                continue
        elif missing_strategy != "impute":
            raise ValueError("missing_strategy must be 'drop' or 'impute'")
        keep_indices.append(idx)

    dropped_n = initial_n - len(keep_indices)
    if len(keep_indices) < 20:
        raise ValueError(
            f"Insufficient complete records ({len(keep_indices)}) after handling missing data. At least 20 records are required."
        )

    T = np.array([T_raw[i] for i in keep_indices], dtype=float)
    Y = np.array([Y_raw[i] for i in keep_indices], dtype=float)
    time_arr = np.array([time_raw[i] for i in keep_indices], dtype=float) if time_raw is not None else None
    unit_arr = np.array([str(rows[i].get(unit_col)) for i in keep_indices]) if unit_col else None

    n_treated = int((T == 1).sum())
    n_control = int((T == 0).sum())
    if n_treated < 5 or n_control < 5:
        raise ValueError(
            f"Insufficient group size (treated={n_treated}, control={n_control}). Each group requires at least 5 observations."
        )

    if np.std(Y) < 1e-12:
        raise ValueError("Outcome variable has zero variance in the analyzed sample; treatment effect cannot be estimated.")

    is_binary_outcome = set(np.unique(Y).tolist()).issubset({0.0, 1.0})

    X_cols: List[np.ndarray] = []
    feature_names: List[str] = []

    for c in unique_confs:
        col_vals = [rows[i].get(c) for i in keep_indices]
        is_num, parsed = _column_is_numeric(col_vals)
        if is_num:
            non_null = [x for x in parsed if x is not None]
            if len(set(non_null)) <= 1:
                continue
            med = float(np.median(non_null))
            arr = np.array([med if x is None else x for x in parsed], dtype=float)
            if np.std(arr) > 1e-12:
                X_cols.append(arr)
                feature_names.append(c)
        else:
            non_null = [str(v).strip() for v in col_vals if not _is_missing(v)]
            cats = sorted(set(non_null))
            if len(cats) <= 1:
                continue
            mode_val = Counter(non_null).most_common(1)[0][0]
            filled = [mode_val if _is_missing(v) else str(v).strip() for v in col_vals]
            for cat in cats[1:]:
                ind = np.array([1.0 if v == cat else 0.0 for v in filled], dtype=float)
                if np.std(ind) > 1e-12:
                    X_cols.append(ind)
                    feature_names.append(f"{c}_{cat}")

    if not X_cols:
        raise ValueError("No non-constant confounder features remain after encoding.")

    X = np.column_stack(X_cols)

    return {
        "T": T,
        "Y": Y,
        "X": X,
        "featureNames": feature_names,
        "nTotal": int(len(keep_indices)),
        "nInitial": int(initial_n),
        "nDropped": int(dropped_n),
        "nTreated": n_treated,
        "nControl": n_control,
        "isBinaryOutcome": is_binary_outcome,
        "treatmentMapping": treatment_mapping,
        "outcomeMapping": outcome_mapping,
        "timeArr": time_arr,
        "timeMapping": time_mapping,
        "unitArr": unit_arr,
    }
