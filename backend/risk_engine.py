"""CSV validation and transparent invoice risk rules.

This module uses only Python's standard library so its business logic is easy
for a beginning developer to study and unit test.
"""

import csv
from datetime import datetime, date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from io import StringIO

REQUIRED_COLUMNS = ("invoice_id", "supplier", "amount", "is_approved")
TRUE_VALUES = {"true", "yes", "ja", "1"}
FALSE_VALUES = {"false", "no", "nein", "0"}
MAX_FILE_BYTES = 5 * 1024 * 1024


class InvoiceDataError(ValueError):
    """Raised when an uploaded invoice CSV cannot be validated."""


def _amount_to_cents(value: str, row: int) -> int:
    text = str(value).strip().replace("€", "").replace("EUR", "").replace("eur", "")
    text = text.replace(" ", "").replace("\u00a0", "")
    # Support both 1234.56 and 1.234,56, and German 1234,56.
    if "," in text and "." in text:
        if text.rfind(",") > text.rfind("."):
            text = text.replace(".", "").replace(",", ".")
        else:
            text = text.replace(",", "")
    elif "," in text:
        text = text.replace(",", ".")
    try:
        amount = Decimal(text)
        if not amount.is_finite() or amount < 0 or amount > Decimal("1000000000"):
            raise InvalidOperation
        cents = amount * 100
        if cents != cents.to_integral_value():
            raise InvalidOperation
        return int(cents)
    except (InvalidOperation, ValueError):
        raise InvoiceDataError(
            f"Row {row}: invalid amount {value!r}. Use e.g. 3500.50 or 3.500,50."
        ) from None


def _approved_value(value: str, row: int) -> bool:
    text = str(value).strip().lower()
    if text in TRUE_VALUES:
        return True
    if text in FALSE_VALUES:
        return False
    raise InvoiceDataError(
        f"Row {row}: is_approved must be True/False, Yes/No, Ja/Nein, or 1/0."
    )


def _iso_date(value: str, row: int) -> str:
    text = str(value).strip()
    if not text:
        return ""
    for fmt in ("%Y-%m-%d", "%d.%m.%Y"):
        try:
            return datetime.strptime(text, fmt).date().isoformat()
        except ValueError:
            pass
    raise InvoiceDataError(f"Row {row}: invalid payment_date {text!r}; use YYYY-MM-DD or DD.MM.YYYY.")


def parse_invoices_csv(content: bytes) -> list[dict]:
    """Read and validate CSV bytes. Return normalized invoice dictionaries."""
    if not content:
        raise InvoiceDataError("The CSV file is empty.")
    if len(content) > MAX_FILE_BYTES:
        raise InvoiceDataError("CSV file is larger than the 5 MB demo limit.")
    try:
        decoded = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise InvoiceDataError("Please save the CSV with UTF-8 encoding.") from None
    if not decoded.strip():
        raise InvoiceDataError("The CSV file contains no data.")

    header = decoded.splitlines()[0]
    delimiter = ";" if header.count(";") > header.count(",") else ","
    reader = csv.DictReader(StringIO(decoded, newline=""), delimiter=delimiter)
    if not reader.fieldnames:
        raise InvoiceDataError("Missing CSV header row.")
    normalized_headers = [name.strip().lower() for name in reader.fieldnames]
    if len(normalized_headers) != len(set(normalized_headers)):
        raise InvoiceDataError("Some CSV header names occur more than once.")
    rename = dict(zip(reader.fieldnames, normalized_headers))
    missing = [column for column in REQUIRED_COLUMNS if column not in normalized_headers]
    if missing:
        raise InvoiceDataError("Missing required columns: " + ", ".join(missing))

    normalized_rows = []
    for number, raw in enumerate(reader, start=2):
        if None in raw:
            raise InvoiceDataError(f"Row {number}: too many values for the header (check separator).")
        data = {rename[key]: (value or "").strip() for key, value in raw.items()}
        if not any(data.values()):
            continue
        invoice_id = data["invoice_id"]
        supplier = data["supplier"]
        if not invoice_id or not supplier:
            raise InvoiceDataError(f"Row {number}: invoice_id and supplier cannot be blank.")
        normalized_rows.append({
            "source_row": number,
            "invoice_id": invoice_id,
            "supplier": supplier,
            "amount_cents": _amount_to_cents(data["amount"], number),
            "is_approved": _approved_value(data["is_approved"], number),
            "payment_date": _iso_date(data.get("payment_date", ""), number),
        })
    if not normalized_rows:
        raise InvoiceDataError("The CSV has a header but no invoice records.")
    return normalized_rows


def analyze_invoices(invoices: list[dict], approval_limit: int = 2000,
                     near_percent: int = 5, check_weekend: bool = True) -> list[dict]:
    """Assign explainable *review flags*; flags are not proof of fraud.

    Points: missing approval +60, repeated exact invoice +50,
    near approval limit +20, weekend payment +15. Capped at 100.
    """
    if approval_limit <= 0:
        raise ValueError("Approval limit must be positive.")
    if not 1 <= near_percent <= 20:
        raise ValueError("near_percent must be between 1 and 20")
    limit_cents = int(Decimal(str(approval_limit)) * 100)
    near_from_cents = int((Decimal(limit_cents) * (Decimal(100 - near_percent) / 100))
                          .to_integral_value(rounding=ROUND_HALF_UP))
    seen = set()
    findings = []
    for invoice in invoices:
        flags = []
        explanations = []
        score = 0
        amount_cents = invoice["amount_cents"]
        approved = invoice["is_approved"]
        key = (invoice["supplier"].strip().casefold(),
               invoice["invoice_id"].strip().casefold(), amount_cents)

        if amount_cents >= limit_cents and not approved:
            flags.append("Missing approval")
            explanations.append("Amount meets the approval threshold, but approval is missing.")
            score += 60
        if key in seen:
            flags.append("Possible duplicate")
            explanations.append("Same supplier, invoice number and amount occurred earlier in this upload.")
            score += 50
        else:
            seen.add(key)
        if near_from_cents <= amount_cents < limit_cents:
            flags.append("Near approval threshold")
            explanations.append("Amount is just below the approval limit; review if needed.")
            score += 20
        payment_date = invoice.get("payment_date", "")
        if check_weekend and payment_date and date.fromisoformat(payment_date).weekday() >= 5:
            flags.append("Weekend payment")
            explanations.append("Payment date is a Saturday or Sunday; verify against company policy.")
            score += 15
        score = min(score, 100)
        level = "High" if score >= 60 else "Medium" if score >= 30 else "Low" if score > 0 else "No flag"
        findings.append({
            **invoice,
            "risk_score": score,
            "risk_level": level,
            "flags": flags,
            "reason": " ".join(explanations) if flags else "No findings under the selected rules.",
        })
    return findings
