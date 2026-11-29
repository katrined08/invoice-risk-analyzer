"""HTTP API for React. No user uploads are written to disk."""
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from risk_engine import InvoiceDataError, MAX_FILE_BYTES, parse_invoices_csv, analyze_invoices
from database import connect, replace_invoices, spend_by_supplier

app = FastAPI(title="Invoice Risk Analyzer API", version="1.0")

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "Invoice Risk Analyzer"}

@app.post("/api/analyze")
async def analyze(
    file: UploadFile = File(...),
    approval_limit: int = Form(2000),
    near_percent: int = Form(5),
    check_weekend: bool = Form(True),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file.")
    if not 1 <= approval_limit <= 1_000_000_000:
        raise HTTPException(status_code=400, detail="Approval limit must be between 1 and 1,000,000,000 EUR.")
    if not 1 <= near_percent <= 20:
        raise HTTPException(status_code=400, detail="Near-threshold range must be between 1 and 20 percent.")
    payload = await file.read(MAX_FILE_BYTES + 1)
    try:
        records = parse_invoices_csv(payload)
        # SQL runs in an isolated in-memory database for each request.
        con = connect()
        try:
            replace_invoices(con, records)
            totals = spend_by_supplier(con)
        finally:
            con.close()
        results = analyze_invoices(records, approval_limit, near_percent, check_weekend)
    except (InvoiceDataError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    counts = {
        "total": len(results),
        "flagged": sum(bool(x["flags"]) for x in results),
        "high": sum(x["risk_level"] == "High" for x in results),
        "medium": sum(x["risk_level"] == "Medium" for x in results),
        "low": sum(x["risk_level"] == "Low" for x in results),
        "missing": sum("Missing approval" in x["flags"] for x in results),
        "duplicate": sum("Possible duplicate" in x["flags"] for x in results),
    }
    return {"counts": counts, "rows": results, "suppliers": totals, "settings": {
        "approval_limit": approval_limit, "near_percent": near_percent,
        "check_weekend": check_weekend}}

dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if dist.is_dir():
    # Mount after API handlers so /api/* is still resolved correctly.
    app.mount("/", StaticFiles(directory=str(dist), html=True), name="frontend")
else:
    @app.get("/")
    def dev_root():
        return {"message": "Frontend is not built. Start Vite on http://localhost:5173."}
