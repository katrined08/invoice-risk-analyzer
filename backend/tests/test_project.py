from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from risk_engine import InvoiceDataError, analyze_invoices, parse_invoices_csv
from database import connect, replace_invoices, load_invoices, spend_by_supplier


class InvoiceProjectTests(unittest.TestCase):
    def setUp(self):
        self.csv = (Path(__file__).resolve().parents[2] / "frontend" / "public" / "sample_invoices_en.csv").read_bytes()
        self.records = parse_invoices_csv(self.csv)

    def test_read_sample(self):
        self.assertEqual(len(self.records), 13)
        self.assertEqual(self.records[0]["amount_cents"], 80000)

    def test_core_flags(self):
        result = analyze_invoices(self.records)
        self.assertEqual(sum("Missing approval" in r["flags"] for r in result), 2)
        self.assertEqual(sum("Possible duplicate" in r["flags"] for r in result), 1)
        self.assertEqual(sum("Near approval threshold" in r["flags"] for r in result), 2)
        self.assertEqual(sum("Weekend payment" in r["flags"] for r in result), 2)
        self.assertEqual(sum(bool(r["flags"]) for r in result), 6)

    def test_threshold_change(self):
        result = analyze_invoices(self.records, approval_limit=4000)
        self.assertEqual(sum("Missing approval" in r["flags"] for r in result), 1)

    def test_legacy_four_columns(self):
        legacy = b"invoice_id,supplier,amount,is_approved\nA,Example,1000,True\n"
        records = parse_invoices_csv(legacy)
        self.assertEqual(records[0]["payment_date"], "")
        self.assertTrue(records[0]["is_approved"])

    def test_german_style_csv(self):
        csvdata = "invoice_id;supplier;amount;is_approved;payment_date\nA;Example;1.234,56;Nein;21.11.2026\n"
        rows = parse_invoices_csv(csvdata.encode())
        self.assertEqual(rows[0]["amount_cents"], 123456)
        self.assertFalse(rows[0]["is_approved"])
        self.assertEqual(rows[0]["payment_date"], "2026-11-21")

    def test_missing_columns(self):
        with self.assertRaises(InvoiceDataError):
            parse_invoices_csv(b"invoice_id,supplier\nA,Example\n")

    def test_bad_status(self):
        with self.assertRaises(InvoiceDataError):
            parse_invoices_csv(b"invoice_id,supplier,amount,is_approved\nA,Example,100,maybe\n")

    def test_bad_date(self):
        with self.assertRaises(InvoiceDataError):
            parse_invoices_csv(b"invoice_id,supplier,amount,is_approved,payment_date\nA,Example,100,True,2026-02-30\n")

    def test_in_memory_sqlite(self):
        conn = connect()
        try:
            replace_invoices(conn, self.records)
            data = load_invoices(conn)
            summary = spend_by_supplier(conn)
            self.assertEqual(len(data), 13)
            self.assertEqual(sum(s["invoice_count"] for s in summary), 13)
            self.assertEqual(conn.execute("SELECT count(*) FROM invoices WHERE amount_cents >= 200000 AND is_approved=0").fetchone()[0], 2)
        finally:
            conn.close()

    def test_duplicate_exact_match(self):
        sample = parse_invoices_csv(b"invoice_id,supplier,amount,is_approved\nA,Shop,100,True\nA,Shop,101,True\nA,Shop,100,True\n")
        result = analyze_invoices(sample)
        self.assertEqual(sum("Possible duplicate" in r["flags"] for r in result), 1)


if __name__ == "__main__":
    unittest.main()
