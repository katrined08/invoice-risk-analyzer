import React, { useState } from "react";
import { analyzeCSV, makeManualCSV, exportReport } from "./api.js";
import { words, flagTitle, flagReason, levelText } from "./translations.js";

const euro = (cents, lang) => new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-GB", {
  style: "currency", currency: "EUR"
}).format((cents ?? 0) / 100);

function RiskBadge({ level, w }) {
  return <span className={`badge badge-${level.toLowerCase().replace(" ", "-")}`}>
    {levelText(level, w)}
  </span>;
}

export default function App() {
  // UI state: choices made by the visitor. No user accounts or saved history.
  const [lang, setLang] = useState("de");
  const w = words[lang];
  const [source, setSource] = useState("csv");
  const [file, setFile] = useState(null);
  const [manual, setManual] = useState({ id: "", supplier: "", amount: "", approved: false, date: "" });
  const [settings, setSettings] = useState({ limit: 2000, near: 5, weekend: true });
  const [results, setResults] = useState(null);
  const [usedSettings, setUsedSettings] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("All");
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [tab, setTab] = useState("rows");
  const [expanded, setExpanded] = useState(null);
  const settingsChanged = results && usedSettings !== JSON.stringify(settings);

  async function run() {
    setError("");
    setLoading(true);
    try {
      let currentFile = file;
      if (source === "manual") {
        if (!manual.id.trim() || !manual.supplier.trim() || manual.amount === "" ||
            !Number.isFinite(Number(manual.amount)) || Number(manual.amount) < 0) {
          throw new Error(w.invalid);
        }
        currentFile = makeManualCSV(manual);
      }
      if (source === "demo") {
        const response = await fetch("/sample_invoices_en.csv");
        if (!response.ok) throw new Error("Demo CSV not found");
        currentFile = new File([await response.blob()], "sample_invoices_en.csv", { type: "text/csv" });
      }
      if (!currentFile) throw new Error(w.initial);
      const payload = await analyzeCSV(currentFile, settings);
      setResults(payload);
      setUsedSettings(JSON.stringify(settings));
      setExpanded(null);
      setTab("rows");
    } catch (e) {
      setError(e.message || "Network error: Python backend unavailable");
    } finally { setLoading(false); }
  }

  const rows = results?.rows ?? [];
  const visible = rows.filter(r => {
    if (onlyFlagged && r.flags.length === 0) return false;
    if (riskFilter !== "All" && riskFilter !== r.risk_level) return false;
    return `${r.invoice_id} ${r.supplier}`.toLowerCase().includes(search.toLowerCase());
  });

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><span className="logo">▦</span>Invoice <b>Risk Analyzer</b></div>
      <div className="lang-switch" aria-label="Language">
        <button onClick={() => setLang("de")} aria-pressed={lang === "de"}>DE</button>
        <button onClick={() => setLang("en")} aria-pressed={lang === "en"}>EN</button>
      </div>
    </header>

    <main className="layout">
      <div className="hero">
        <span className="eyebrow">{w.tag}</span>
        <h1>Invoice Risk Analyzer</h1>
        <p>{w.subtitle}</p>
      </div>

      <div className="columns">
        <aside className="sidebar">
          <section className="panel">
            <h2>{w.source}</h2>
            <div className="source-select" role="group" aria-label={w.source}>
              {["csv", "manual", "demo"].map(option =>
                <button key={option} className={source === option ? "active" : ""}
                  onClick={() => { setSource(option); setResults(null); setError(""); }}>
                  {w[option]}
                </button>
              )}
            </div>
            {source === "csv" && <>
              <label className="field">{w.csvHint}
                <input type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] ?? null)}/>
              </label>
              {file && <p className="small">{w.chosen}: {file.name}</p>}
              <div className="sample-links">
                <a href="/sample_invoices_de.csv" download>{w.template}</a>
                <a href="/sample_invoices_en.csv" download>{w.templateEn}</a>
              </div>
            </>}
            {source === "manual" && <>
              <label className="field">{w.invoiceId}
                <input value={manual.id} onChange={e => setManual({...manual, id:e.target.value})} placeholder="INV-1001" />
              </label>
              <label className="field">{w.supplier}
                <input value={manual.supplier} onChange={e => setManual({...manual, supplier:e.target.value})} placeholder="Beispiel GmbH" />
              </label>
              <label className="field">{w.amount}
                <input type="number" step="0.01" min="0" value={manual.amount}
                  onChange={e => setManual({...manual, amount:e.target.value})} placeholder="3500.00" />
              </label>
              <label className="field">{w.date}
                <input type="date" value={manual.date} onChange={e => setManual({...manual, date:e.target.value})} />
              </label>
              <label className="check"><input type="checkbox" checked={manual.approved}
                onChange={e => setManual({...manual, approved:e.target.checked})}/>{w.approved}</label>
              <p className="small">{w.manualNote}</p>
            </>}
            {source === "demo" && <p className="small">{w.showDemo}: 13 synthetic invoices.</p>}
          </section>
          <section className="panel">
            <h2>{w.settings}</h2>
            <label className="field">{w.limit}
              <input type="number" min="1" max="1000000000" value={settings.limit}
                onChange={e => setSettings({...settings, limit:Number(e.target.value)})}/>
            </label>
            <label className="field">{w.near}
              <input type="number" min="1" max="20" value={settings.near}
                onChange={e => setSettings({...settings, near:Number(e.target.value)})}/>
            </label>
            <label className="check"><input type="checkbox" checked={settings.weekend}
              onChange={e => setSettings({...settings, weekend:e.target.checked})}/>{w.weekend}</label>
          </section>
          <button className="analyze" onClick={run} disabled={loading}>{loading ? w.analyzing : w.analyze}</button>
          <p className="privacy">{w.about}</p>
        </aside>

        <section className="main-area" aria-live="polite">
          {error && <div className="alert" role="alert">{w.error}: {error}</div>}
          {settingsChanged && <div className="notice">{w.outdated}</div>}
          {!results ? <div className="panel empty">
            <div className="empty-icon">▤</div>
            <h2>{w.noRecords}</h2>
            <p>{w.initial}</p>
            <div className="pipeline">React → FastAPI → Python + SQLite</div>
          </div> : <>
            <div className="metrics">
              <div><span>{w.analyzed}</span><strong>{results.counts.total}</strong></div>
              <div><span>{w.flagged}</span><strong>{results.counts.flagged}</strong></div>
              <div><span>{w.high}</span><strong>{results.counts.high}</strong></div>
              <div><span>{w.duplicates}</span><strong>{results.counts.duplicate}</strong></div>
            </div>
            <div className="panel results">
              <div className="results-head">
                <h2>{w.result}</h2>
                <button className="export" onClick={() => exportReport(rows)}>↓ {w.export}</button>
              </div>
              <div className="tabs">
                <button className={tab === "rows" ? "active" : ""} onClick={() => setTab("rows")}>{w.tabRows}</button>
                <button className={tab === "suppliers" ? "active" : ""} onClick={() => setTab("suppliers")}>{w.tabSuppliers}</button>
              </div>
              {tab === "rows" ? <>
                <div className="filterbar">
                  <input aria-label={w.filter} placeholder={w.filter} value={search} onChange={e => setSearch(e.target.value)}/>
                  <select value={riskFilter} aria-label={w.riskLevel} onChange={e => setRiskFilter(e.target.value)}>
                    <option value="All">{w.all}</option>
                    {["High", "Medium", "Low", "No flag"].map(level =>
                      <option key={level} value={level}>{levelText(level,w)}</option>)
                    }
                  </select>
                  <label className="check"><input type="checkbox" checked={onlyFlagged}
                    onChange={e => setOnlyFlagged(e.target.checked)}/>{w.flaggedOnly}</label>
                </div>
                <div className="table-scroll"><table><thead><tr>
                  <th>{w.invoiceId}</th><th>{w.supplier}</th><th>{w.amount}</th><th>{w.approved}</th>
                  <th>{w.riskLevel}</th><th>{w.riskScore}</th><th>{w.findings}</th>
                </tr></thead><tbody>{visible.map(row => <React.Fragment key={row.source_row}>
                  <tr className="invoice-row" onClick={() => setExpanded(expanded === row.source_row ? null : row.source_row)}>
                    <td>{row.invoice_id}</td><td>{row.supplier}</td><td>{euro(row.amount_cents,lang)}</td>
                    <td>{row.is_approved ? "✓" : "—"}</td><td><RiskBadge level={row.risk_level} w={w}/></td>
                    <td>{row.risk_score}</td><td>{row.flags.length ? row.flags.map(f => flagTitle(f,w)).join("; ") : w.noFindings}</td>
                  </tr>
                  {expanded === row.source_row && <tr className="details"><td colSpan={7}>
                    <strong>{w.explain}</strong>
                    <p>{row.flags.length ? row.flags.map(f => flagReason(f,w)).join(" ") : w.noFindings}</p>
                    <small>{w.note}</small>
                  </td></tr>}
                </React.Fragment>)}</tbody></table></div>
                {visible.length === 0 && <p className="small padded">{w.noMatch}</p>}
              </> : <div className="suppliers">
                {results.suppliers.map(item => <div className="supplier" key={item.supplier}>
                  <span>{item.supplier} ({item.invoice_count})</span>
                  <div className="bar"><i style={{width:`${Math.round(100*item.total_cents/Math.max(1,...results.suppliers.map(x=>x.total_cents)))}%`}}/></div>
                  <strong>{euro(item.total_cents,lang)}</strong>
                </div>)}
              </div>}
            </div>
            <p className="small">{w.note}</p>
          </>}
        </section>
      </div>
      <footer>{w.summary}</footer>
    </main>
  </div>;
}
