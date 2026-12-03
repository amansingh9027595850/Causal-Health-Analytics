from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

from preprocessing.loader import load_table, profile_dataframe, prepare_analysis_data
from causal_methods.psm import run_psm
from causal_methods.iptw import run_iptw
from causal_methods.regression import run_regression_adjustment
from causal_methods.doubly_robust import run_doubly_robust
from causal_methods.did import run_did
from causal_methods.causal_forest import run_causal_forest
from reports.report_generator import generate_csv_report, generate_pdf_report

app = FastAPI(
    title="CausalHealth Statistical Analysis Service",
    version="1.0.0",
    description="Python microservice performing real causal inference estimation on observational healthcare datasets.",
)


class ProfileRequest(BaseModel):
    filePath: Optional[str] = None
    fileType: Optional[str] = None
    fileContentBase64: Optional[str] = None


class AnalyzeRequest(BaseModel):
    filePath: Optional[str] = None
    fileType: Optional[str] = None
    fileContentBase64: Optional[str] = None
    treatmentVariable: str
    outcomeVariable: str
    confounders: List[str]
    method: str
    parameters: Dict[str, Any] = Field(default_factory=dict)
    timeVariable: Optional[str] = None
    unitVariable: Optional[str] = None


class ReportRequest(BaseModel):
    analysis: Dict[str, Any]


@app.get("/")
def root():
    return {"status": "ok", "service": "causal-analysis-service", "health": "/health", "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok", "service": "causal-analysis-service"}


@app.post("/profile")
def profile_dataset(req: ProfileRequest):
    try:
        table = load_table(req.filePath, req.fileType, req.fileContentBase64)
        profile = profile_dataframe(table)
        return {"success": True, "profile": profile}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to profile dataset: {exc}")


@app.post("/analyze")
def run_analysis(req: AnalyzeRequest):
    try:
        table = load_table(req.filePath, req.fileType, req.fileContentBase64)
        params = req.parameters or {}
        missing_strategy = params.get("missingStrategy", "drop")
        ci_level = float(params.get("ciLevel", 0.95))
        if not (0.5 <= ci_level <= 0.999):
            ci_level = 0.95

        data = prepare_analysis_data(
            table=table,
            treatment_col=req.treatmentVariable,
            outcome_col=req.outcomeVariable,
            confounder_cols=req.confounders,
            missing_strategy=missing_strategy,
            time_col=req.timeVariable or params.get("timeVariable"),
            unit_col=req.unitVariable or params.get("unitVariable"),
        )

        method = req.method.lower().strip()
        X = data["X"]
        T = data["T"]
        Y = data["Y"]
        fnames = data["featureNames"]

        if method == "psm":
            result = run_psm(
                X=X,
                T=T,
                Y=Y,
                feature_names=fnames,
                caliper=float(params.get("caliper", 0.2)),
                ratio=int(params.get("ratio", 1)),
                replace=bool(params.get("replace", True)),
                ci_level=ci_level,
            )
        elif method == "iptw":
            result = run_iptw(
                X=X,
                T=T,
                Y=Y,
                feature_names=fnames,
                stabilized=bool(params.get("stabilized", True)),
                trim_quantile=float(params.get("trimQuantile", 0.01)),
                ci_level=ci_level,
            )
        elif method == "regression_adjustment":
            result = run_regression_adjustment(
                X=X,
                T=T,
                Y=Y,
                feature_names=fnames,
                is_binary_outcome=data["isBinaryOutcome"],
                ci_level=ci_level,
            )
        elif method == "doubly_robust":
            result = run_doubly_robust(
                X=X,
                T=T,
                Y=Y,
                feature_names=fnames,
                is_binary_outcome=data["isBinaryOutcome"],
                n_folds=int(params.get("nFolds", 5)),
                ci_level=ci_level,
            )
        elif method == "did":
            result = run_did(
                X=X,
                T=T,
                Y=Y,
                feature_names=fnames,
                time_arr=data["timeArr"],
                time_mapping=data["timeMapping"],
                unit_arr=data["unitArr"],
                ci_level=ci_level,
            )
        elif method == "causal_forest":
            result = run_causal_forest(
                X=X,
                T=T,
                Y=Y,
                feature_names=fnames,
                is_binary_outcome=data["isBinaryOutcome"],
                n_trees=int(params.get("nTrees", 100)),
                n_folds=int(params.get("nFolds", 5)),
                ci_level=ci_level,
            )
        else:
            raise ValueError(f"Unsupported causal inference method: '{req.method}'")

        result["sampleSize"] = {
            "nInitial": data["nInitial"],
            "nDropped": data["nDropped"],
            "nTotal": data["nTotal"],
            "nTreated": data["nTreated"],
            "nControl": data["nControl"],
        }
        result["variableMapping"] = {
            "treatment": data["treatmentMapping"],
            "outcome": data["outcomeMapping"],
            "outcomeType": "binary" if data["isBinaryOutcome"] else "continuous",
        }
        return {"success": True, "results": result}

    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Causal analysis failed: {exc}")


@app.post("/report/csv")
def export_csv(req: ReportRequest):
    csv_bytes = generate_csv_report(req.analysis)
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=causal-analysis-report.csv"},
    )


@app.post("/report/pdf")
def export_pdf(req: ReportRequest):
    pdf_bytes = generate_pdf_report(req.analysis)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=causal-analysis-report.pdf"},
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
