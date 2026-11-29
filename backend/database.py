"""SQLite persistence and SQL-based summaries for Invoice Risk Analyzer."""

import sqlite3

SCHEMA = """
CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY,
    invoice_id TEXT NOT NULL,
    supplier TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
    is_approved INTEGER NOT NULL CHECK(is_approved IN (0,1)),
    payment_date TEXT
)
"""


def connect(database_path=":memory:"):
    connection = sqlite3.connect(str(database_path))
    connection.row_factory = sqlite3.Row
    return connection


def replace_invoices(connection, records: list[dict]):
    """Replace demo records in one SQL transaction, without touching other files."""
    with connection:
        connection.execute(SCHEMA)
        connection.execute("DELETE FROM invoices")
        connection.executemany(
            """INSERT INTO invoices (id, invoice_id, supplier, amount_cents,
               is_approved, payment_date) VALUES (?, ?, ?, ?, ?, ?)""",
            [(r["source_row"], r["invoice_id"], r["supplier"], r["amount_cents"],
              int(r["is_approved"]), r["payment_date"] or None) for r in records],
        )


def load_invoices(connection) -> list[dict]:
    rows = connection.execute(
        "SELECT id, invoice_id, supplier, amount_cents, is_approved, payment_date "
        "FROM invoices ORDER BY id"
    ).fetchall()
    return [{"source_row": r["id"], "invoice_id": r["invoice_id"],
             "supplier": r["supplier"], "amount_cents": r["amount_cents"],
             "is_approved": bool(r["is_approved"]), "payment_date": r["payment_date"] or ""}
            for r in rows]


def spend_by_supplier(connection) -> list[dict]:
    """SQL GROUP BY powers a chart in the Streamlit app."""
    rows = connection.execute(
        "SELECT supplier, COUNT(*) AS invoice_count, SUM(amount_cents) AS total_cents "
        "FROM invoices GROUP BY supplier ORDER BY total_cents DESC, supplier"
    ).fetchall()
    return [dict(row) for row in rows]
