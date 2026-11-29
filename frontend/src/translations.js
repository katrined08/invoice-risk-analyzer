// All user-visible labels are here. Edit both languages in the same place.
export const words = {
  de: {
    subtitle: "Risikoorientierte Rechnungsprüfung – transparent und einfach",
    tag: "PORTFOLIO-DEMO · KEINE ECHTEN KUNDENDATEN",
    source: "1. Daten auswählen", settings: "2. Regeln festlegen",
    csv: "CSV hochladen", manual: "Einzelrechnung", demo: "Beispieldaten",
    csvHint: "CSV auswählen (max. 5 MB, UTF-8)", chosen: "Ausgewählt",
    template: "CSV-Beispiel herunterladen", templateEn: "Beispiel EN",
    invoiceId: "Rechnungsnummer", supplier: "Lieferant", amount: "Betrag (€)",
    approved: "Freigegeben", date: "Zahlungsdatum (optional)",
    limit: "Freigabegrenze (€)", near: "Bereich knapp unter Grenze (%)",
    weekend: "Zahlungen am Wochenende prüfen", analyze: "Rechnungen prüfen",
    analyzing: "Prüfung läuft …", showDemo: "Demo prüfen",
    initial: "Bitte wählen Sie eine CSV-Datei oder geben Sie eine Rechnung ein.",
    about: "Kein Login, keine Speicherung von Uploads. Nur fiktive Daten verwenden.",
    outdated: "Regeln geändert: bitte erneut prüfen, um das Ergebnis zu aktualisieren.",
    invalid: "Bitte Rechnungsnummer, Lieferant und einen gültigen Betrag eingeben.",
    result: "Prüfergebnisse", analyzed: "Geprüfte Rechnungen", flagged: "Mit Hinweisen",
    high: "Hohe Risikostufe", duplicates: "Mögliche Duplikate", filter: "Suchen",
    all: "Alle Risikostufen", flaggedOnly: "Nur Auffälligkeiten", export: "CSV-Bericht herunterladen",
    invoiceTable: "Rechnungsübersicht", supplierTotals: "Beträge nach Lieferant",
    findings: "Prüfhinweise", riskLevel: "Risikostufe", riskScore: "Punkte",
    noFindings: "Keine Hinweise nach den gewählten Regeln", noMatch: "Keine passenden Einträge",
    explain: "Warum wurde diese Rechnung markiert?", noRecords: "Noch kein Analyseergebnis",
    low: "Niedrig", medium: "Mittel", highLevel: "Hoch", none: "Kein Hinweis",
    MissingApproval: "Fehlende Freigabe", PossibleDuplicate: "Mögliches Duplikat",
    NearApprovalThreshold: "Knapp unter Freigabegrenze", WeekendPayment: "Wochenendzahlung",
    whyMissing: "Der Betrag erreicht die Freigabegrenze, aber die Rechnung ist nicht freigegeben.",
    whyDuplicate: "Lieferant, Rechnungsnummer und Betrag kommen in dieser Datei erneut vor.",
    whyNear: "Der Betrag liegt knapp unter der festgelegten Freigabegrenze.",
    whyWeekend: "Das angegebene Zahlungsdatum fällt auf Samstag oder Sonntag.",
    note: "Ein Hinweis ist kein Betrugsnachweis; eine manuelle Prüfung bleibt nötig.",
    manualNote: "Eine Einzelrechnung kann nicht mit früheren Rechnungen verglichen werden.",
    summary: "Datenfluss: React → FastAPI → Python-Risikoregeln → SQLite-Summen → Ergebnis",
    error: "Fehler", tabRows: "Rechnungen", tabSuppliers: "Lieferanten"
  },
  en: {
    subtitle: "Invoice risk checks – transparent and simple",
    tag: "PORTFOLIO DEMO · NO REAL CUSTOMER DATA",
    source: "1. Choose data", settings: "2. Set rules",
    csv: "Upload CSV", manual: "Single invoice", demo: "Sample data",
    csvHint: "Select CSV (max 5 MB, UTF-8)", chosen: "Selected",
    template: "Download sample CSV", templateEn: "Sample EN",
    invoiceId: "Invoice number", supplier: "Supplier", amount: "Amount (€)",
    approved: "Approved", date: "Payment date (optional)",
    limit: "Approval limit (€)", near: "Near-threshold range (%)",
    weekend: "Flag weekend payments", analyze: "Analyze invoices",
    analyzing: "Analyzing …", showDemo: "Analyze demo",
    initial: "Select a CSV file or enter one invoice to begin.",
    about: "No login or persistent upload storage. Use synthetic data only.",
    outdated: "Settings changed: analyze again to update the results.",
    invalid: "Enter an invoice number, supplier and valid amount.",
    result: "Analysis results", analyzed: "Invoices analyzed", flagged: "Flagged invoices",
    high: "High-risk invoices", duplicates: "Possible duplicates", filter: "Search",
    all: "All risk levels", flaggedOnly: "Only flagged", export: "Download CSV report",
    invoiceTable: "Invoice overview", supplierTotals: "Amounts by supplier",
    findings: "Findings", riskLevel: "Risk level", riskScore: "Score",
    noFindings: "No findings under the selected rules", noMatch: "No matching invoices",
    explain: "Why was this invoice flagged?", noRecords: "No analysis yet",
    low: "Low", medium: "Medium", highLevel: "High", none: "No flag",
    MissingApproval: "Missing approval", PossibleDuplicate: "Possible duplicate",
    NearApprovalThreshold: "Near approval threshold", WeekendPayment: "Weekend payment",
    whyMissing: "The amount meets the approval limit, but approval is missing.",
    whyDuplicate: "Supplier, invoice number and amount appear again in this file.",
    whyNear: "The amount is just below the configured approval limit.",
    whyWeekend: "The recorded payment date is a Saturday or Sunday.",
    note: "A flag does not prove fraud. Manual review is required.",
    manualNote: "A single invoice cannot be compared with earlier invoices.",
    summary: "Data flow: React → FastAPI → Python rules → SQLite totals → Results",
    error: "Error", tabRows: "Invoices", tabSuppliers: "Suppliers"
  }
};

export const levelText = (level, w) => ({
  High: w.highLevel, Medium: w.medium, Low: w.low, "No flag": w.none
})[level] ?? level;

const flagKeys = {
  "Missing approval": ["MissingApproval", "whyMissing"],
  "Possible duplicate": ["PossibleDuplicate", "whyDuplicate"],
  "Near approval threshold": ["NearApprovalThreshold", "whyNear"],
  "Weekend payment": ["WeekendPayment", "whyWeekend"]
};
export const flagTitle = (flag, w) => w[flagKeys[flag]?.[0]] ?? flag;
export const flagReason = (flag, w) => w[flagKeys[flag]?.[1]] ?? flag;
