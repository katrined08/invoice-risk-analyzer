// The ONLY place in React where we communicate with Python.
export async function analyzeCSV(file, settings) {
  const form = new FormData();
  form.append("file", file);
  form.append("approval_limit", String(settings.limit));
  form.append("near_percent", String(settings.near));
  form.append("check_weekend", String(settings.weekend));

  let response;
  try {
    response = await fetch("/api/analyze", { method: "POST", body: form });
  } catch {
    throw new Error("Python backend not reachable. Start FastAPI on port 8000.");
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("No valid API response. Is FastAPI running on port 8000?");
  }
  if (!response.ok) {
    throw new Error(typeof result.detail === "string" ? result.detail : "Invalid request");
  }
  return result; // JSON: {counts, rows, suppliers, settings}
}

// The manual form uses exactly the SAME Python check as an uploaded CSV.
export function makeManualCSV(invoice) {
  const escape = (value) => '"' + String(value ?? "").replaceAll('"', '""') + '"';
  const headers = ["invoice_id", "supplier", "amount", "is_approved", "payment_date"];
  const values = [invoice.id, invoice.supplier, invoice.amount,
    invoice.approved ? "True" : "False", invoice.date];
  const text = headers.join(",") + "\r\n" + values.map(escape).join(",") + "\r\n";
  return new File([text], "manual_invoice.csv", { type: "text/csv;charset=utf-8" });
}

export function exportReport(rows) {
  const columns = ["invoice_id", "supplier", "amount_eur", "is_approved",
    "payment_date", "risk_level", "risk_score", "findings"];
  // Spreadsheet-formula protection for user supplied values.
  const csvValue = (value) => {
    let text = String(value ?? "");
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const lines = rows.map(r => [r.invoice_id, r.supplier,
    (r.amount_cents / 100).toFixed(2), r.is_approved, r.payment_date,
    r.risk_level, r.risk_score, r.flags.join("; ")].map(csvValue).join(","));
  const file = new Blob(["\uFEFF", columns.join(","), "\r\n", lines.join("\r\n")],
    { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "invoice-risk-results.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
