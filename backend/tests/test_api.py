import io
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)
SAMPLE = (Path(__file__).resolve().parents[2] / "frontend" / "public" / "sample_invoices_en.csv").read_bytes()

class APITests(unittest.TestCase):
    def test_health(self):
        self.assertEqual(client.get("/api/health").json()["status"], "ok")

    def test_sample_upload(self):
        r=client.post("/api/analyze", files={"file": ("sample.csv", SAMPLE, "text/csv")}, data={"approval_limit": "2000", "near_percent": "5", "check_weekend": "true"})
        self.assertEqual(r.status_code, 200, r.text)
        data=r.json()
        self.assertEqual(data["counts"]["total"], 13)
        self.assertEqual(data["counts"]["flagged"], 6)
        self.assertEqual(data["counts"]["missing"], 2)
        self.assertEqual(data["counts"]["duplicate"], 1)
        self.assertEqual(sum(v["invoice_count"] for v in data["suppliers"]), 13)

    def test_german_csv(self):
        data=(Path(__file__).resolve().parents[2] / "frontend" / "public" / "sample_invoices_de.csv").read_bytes()
        r=client.post("/api/analyze", files={"file": ("rechnungen.csv", data, "text/csv")})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["counts"]["duplicate"], 1)

    def test_bad_file(self):
        r=client.post("/api/analyze", files={"file": ("bad.csv", b"wrong,column\na,b\n", "text/csv")})
        self.assertEqual(r.status_code, 400)

    def test_invalid_limit(self):
        r=client.post("/api/analyze", files={"file": ("sample.csv", SAMPLE, "text/csv")}, data={"approval_limit": "0"})
        self.assertEqual(r.status_code, 400)

if __name__ == "__main__": unittest.main()

class ManualEntryPipelineTests(unittest.TestCase):
    """A single invoice entered in React is converted to this small CSV."""

    def test_manual_missing_approval(self):
        one = b'invoice_id,supplier,amount,is_approved,payment_date\nM-1,Test GmbH,3500.00,False,\n'
        r = client.post('/api/analyze', files={'file': ('manual_invoice.csv', one, 'text/csv')},
                        data={'approval_limit': '2000', 'near_percent': '5', 'check_weekend': 'false'})
        self.assertEqual(r.status_code, 200, r.text)
        response = r.json()
        self.assertEqual(response['counts']['total'], 1)
        self.assertEqual(response['counts']['missing'], 1)
        self.assertEqual(response['counts']['duplicate'], 0)
        self.assertEqual(response['rows'][0]['risk_level'], 'High')

    def test_manual_approved_invoice(self):
        one = b'invoice_id,supplier,amount,is_approved,payment_date\nM-2,Test GmbH,3500.00,True,\n'
        r = client.post('/api/analyze', files={'file': ('manual_invoice.csv', one, 'text/csv')})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()['rows'][0]['risk_level'], 'No flag')
