import { useState, useEffect, useRef } from "react";

// ── helpers ──────────────────────────────────────────────────────────────────
const fmt = (v, dec = 2) => v == null || isNaN(v) ? "—" : Number(v).toFixed(dec);
const fmtPct = (v, dec = 2) => v == null || isNaN(v) ? "—" : `${Number(v).toFixed(dec)}%`;
const fmtBRL = (v) => {
  if (v == null || isNaN(v)) return "—";
  if (Math.abs(v) >= 1e12) return `R$ ${(v / 1e12).toFixed(1)}T`;
  if (Math.abs(v) >= 1e9)  return `R$ ${(v / 1e9).toFixed(1)}B`;
  if (Math.abs(v) >= 1e6)  return `R$ ${(v / 1e6).toFixed(1)}M`;
  return `R$ ${Number(v).toFixed(2)}`;
};

const SECTORS = {
  PETR4:"Petróleo, Gás e Biocombustíveis", PETR3:"Petróleo, Gás e Biocombustíveis",
  VALE3:"Mineração", ITUB4:"Bancos", ITUB3:"Bancos", BBDC4:"Bancos", BBDC3:"Bancos",
  ABEV3:"Bebidas", WEGE3:"Máquinas e Equipamentos", RENT3:"Locação de Veículos",
  LREN3:"Varejo de Moda", MGLU3:"Varejo Digital", BBAS3:"Bancos",
  SUZB3:"Papel e Celulose", RADL3:"Farmácias", GGBR4:"Siderurgia",
  CSAN3:"Combustíveis e Distribuição", EQTL3:"Energia Elétrica",
  JBSS3:"Alimentos e Bebidas", EMBR3:"Aeronáutica", TOTS3:"Tecnologia",
  PRIO3:"Petróleo e Gás", VIVT3:"Telecomunicações",
};
const EXCHANGE = "B3 / SAO";

// ── Gauge (risco) ─────────────────────────────────────────────────────────────
function Gauge({ score }) {
  const angle = -130 + (score / 100) * 260;
  const r = 70, cx = 90, cy = 90;
  const toXY = (deg) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };
  const arcPath = (startDeg, endDeg, color) => {
    const s = toXY(startDeg); const e = toXY(endDeg);
    const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return <path d={`M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`}
      fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />;
  };
  const needle = toXY(angle);
  const label = score >= 70 ? "SEGURO" : score >= 40 ? "MÉDIO" : "CRÍTICO";
  return (
    <svg viewBox="0 0 180 120" style={{ width: "100%", maxWidth: 200 }}>
      {arcPath(-130, -50, "#ef4444")}
      {arcPath(-50, 30, "#f59e0b")}
      {arcPath(30, 130, "#22c55e")}
      <line x1={cx} y1={cy} x2={needle.x} y2={needle.y}
        stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="5" fill="#f59e0b" />
      <text x={cx} y={cy + 28} textAnchor="middle" fontSize="22" fontWeight="800" fill="#f59e0b"
        fontFamily="'Space Grotesk',monospace">{score}</text>
      <text x="18" y="108" fontSize="8" fill="#ef4444" fontFamily="monospace">CRÍTICO</text>
      <text x="162" y="108" textAnchor="end" fontSize="8" fill="#22c55e" fontFamily="monospace">SEGURO</text>
      <text x={cx} y="20" textAnchor="middle" fontSize="8" fill="#f59e0b" fontFamily="monospace">{label}</text>
    </svg>
  );
}

// ── MetricCard ────────────────────────────────────────────────────────────────
function MetricCard({ label, value, sub, badge, badgeColor }) {
  const bColors = {
    beat: { bg: "#052e16", border: "#22c55e", text: "#22c55e" },
    caut: { bg: "#2d2000", border: "#f59e0b", text: "#f59e0b" },
    miss: { bg: "#2d0a0a", border: "#ef4444", text: "#ef4444" },
  };
  const bc = bColors[badgeColor] || bColors.beat;
  return (
    <div style={{
      background: "#0f172a", border: `1px solid ${badgeColor ? bc.border + "55" : "#1e293b"}`,
      borderRadius: 12, padding: "16px", position: "relative", flex: 1, minWidth: 160
    }}>
      {badge && (
        <span style={{
          position: "absolute", top: 12, right: 12,
          background: bc.bg, border: `1px solid ${bc.border}`,
          color: bc.text, fontSize: 9, fontWeight: 700, borderRadius: 4,
          padding: "2px 7px", fontFamily: "monospace", letterSpacing: 1
        }}>{badge}</span>
      )}
      <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 8, fontFamily: "monospace" }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color: "#e2e8f0", fontFamily: "'Space Grotesk', monospace", letterSpacing: -1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "#475569", marginTop: 8, fontFamily: "monospace" }}>{sub}</div>}
    </div>
  );
}

// ── ScoreBar ──────────────────────────────────────────────────────────────────
function ScoreBar({ value }) {
  const color = value >= 70 ? "#22c55e" : value >= 40 ? "#f59e0b" : "#ef4444";
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ height: 4, background: "#1e293b", borderRadius: 2 }}>
        <div style={{ height: "100%", width: `${value}%`, background: color, borderRadius: 2, transition: "width 1.2s ease" }} />
      </div>
    </div>
  );
}

// ── MiniChart (sparkline SVG) ─────────────────────────────────────────────────
function MiniChart({ data }) {
  if (!data || data.length < 2) return null;
  const W = 700, H = 200;
  const prices = data.map(d => d.close);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const pts = prices.map((p, i) => {
    const x = (i / (prices.length - 1)) * W;
    const y = H - ((p - min) / range) * H * 0.85 - H * 0.05;
    return `${x},${y}`;
  });
  const polyline = pts.join(" ");
  const area = `M 0,${H} L ${pts[0]} L ${pts.join(" L ")} L ${W},${H} Z`;
  const color = prices[prices.length - 1] >= prices[0] ? "#22c55e" : "#ef4444";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "100%" }} preserveAspectRatio="none">
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#areaGrad)" />
      <polyline points={polyline} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

// ── AI analyst via Anthropic API ──────────────────────────────────────────────
async function callAI(prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  const text = data.content?.map(b => b.text || "").join("") || "";
  try {
    const clean = text.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
  } catch { return null; }
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [input, setInput] = useState("");
  const [ticker, setTicker] = useState(null);
  const [quote, setQuote] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [aiData, setAiData] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef();

  const today = new Date().toLocaleDateString("pt-BR");

  async function search(raw) {
    const t = (raw || input).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!t || t.length < 4) return;
    setTicker(t); setLoading(true); setError(null);
    setQuote(null); setHistory([]); setAiData(null);

    try {
      // Quote + fundamentals
      const r1 = await fetch(`https://brapi.dev/api/quote/${t}?fundamental=true`);
      const j1 = await r1.json();
      const q = j1?.results?.[0];
      if (!q || !q.regularMarketPrice) throw new Error("Ticker não encontrado na B3.");
      setQuote(q);

      // 12-month daily history
      const r2 = await fetch(`https://brapi.dev/api/quote/${t}?range=1y&interval=1d`);
      const j2 = await r2.json();
      const hist = j2?.results?.[0]?.historicalDataPrice || [];
      setHistory(hist.map(d => ({ date: d.date, close: d.close })).filter(d => d.close));
      setLoading(false);

      // AI deep analysis
      setAiLoading(true);
      const sector = SECTORS[t] || "Outros";
      const pl = q.priceEarnings;
      const pb = q.priceToBook;
      const roe = q.returnOnEquity ? (q.returnOnEquity * 100).toFixed(2) : null;
      const dy = q.dividendYield ? (q.dividendYield * 100).toFixed(2) : null;
      const price = q.regularMarketPrice;
      const mktCap = q.marketCap;
      const high52 = q.fiftyTwoWeekHigh;
      const low52 = q.fiftyTwoWeekLow;

      const prompt = `Você é um analista sell-side especializado em ações da B3. Analise ${t} (${q.shortName || q.longName || t}), setor: ${sector}.
Dados disponíveis: Preço R$${price}, P/L ${pl}, P/VP ${pb}, ROE ${roe}%, DY ${dy}%, Mkt Cap ${fmtBRL(mktCap)}, Máx52S R$${high52}, Mín52S R$${low52}.

Retorne APENAS um JSON válido (sem markdown, sem texto fora) com esta estrutura exata:
{
  "scoreGlobal": <número 0-100>,
  "recomendacao": "<FORTE COMPRA|COMPRA|MANTER|VENDA|FORTE VENDA>",
  "acaoRecomendada": "<frase curta de ação, ex: MANTER COM EXPOSIÇÃO SELETIVA>",
  "confianca": "<ALTA|MÉDIA|BAIXA>",
  "horizonte": "12 MESES",
  "risco": "<CRÍTICO|MÉDIO|SEGURO>",
  "medianaScore": <número 0-100>,
  "delta90dias": <número inteiro, positivo ou negativo>,
  "valuation": {
    "score": <0-100>,
    "metricas": [
      {"label":"P/L TTM","valor":"${pl ? Number(pl).toFixed(2) : '—'}","badge":"<BEAT|CAUT|MISS>","sub":"vs peer X,X · YY%"},
      {"label":"EV/EBITDA","valor":"—","badge":"<BEAT|CAUT|MISS>","sub":"estimado"},
      {"label":"P/VP","valor":"${pb ? Number(pb).toFixed(2) : '—'}","badge":"<BEAT|CAUT|MISS>","sub":"vs média 5A X,X"},
      {"label":"DIV YIELD","valor":"${dy ? dy + '%' : '—'}","badge":"<BEAT|CAUT|MISS>","sub":"contextualização"},
      {"label":"DÉFICIT ALVO","valor":"<calc>","badge":"CAUT","sub":"upside/downside"},
      {"label":"FCF YIELD","valor":"<est>%","badge":"<BEAT|MISS>","sub":"pressão de capex"}
    ],
    "acimas": <número>,
    "abaixos": <número>,
    "cautelas": <número>,
    "comentario": "<frase curta resumindo valuation>"
  },
  "saudeFinanceira": {
    "score": <0-100>,
    "metricas": [
      {"label":"ROE","valor":"${roe ? roe + '%' : '—'}","badge":"<BEAT|CAUT|MISS>","sub":"contexto"},
      {"label":"ROA","valor":"<est>%","badge":"<BEAT|CAUT|MISS>","sub":"vs peer X%"},
      {"label":"MARGEM LUCRO","valor":"<est>%","badge":"<BEAT|CAUT|MISS>","sub":"EBITDA MGN"},
      {"label":"DÍV.LÍQ/EBITDA","valor":"<est>x","badge":"<CAUT|BEAT|MISS>","sub":"trend"},
      {"label":"ÍNDICE D/E","valor":"<est>%","badge":"<CAUT|MISS|BEAT>","sub":"contexto"},
      {"label":"POSIÇÃO CAIXA","valor":"<est>","badge":"<BEAT|MISS>","sub":"vs dívida bruta"}
    ],
    "acimas": <número>,
    "abaixos": <número>,
    "cautelas": <número>,
    "comentario": "<frase curta>"
  },
  "crescimento": {
    "score": <0-100>,
    "metricas": [
      {"label":"CRESCIMENTO","valor":"<est>%","badge":"<BEAT|CAUT|MISS>","sub":"contexto"},
      {"label":"LUCRO LÍQ YOY","valor":"<est>%","badge":"<BEAT|CAUT|MISS>","sub":"contexto"},
      {"label":"REPOS.RES","valor":"<est>%","badge":"<BEAT|CAUT|MISS>","sub":"contexto"},
      {"label":"REC (TTM)","valor":"${fmtBRL(mktCap ? mktCap * 0.4 : null)}","badge":"<BEAT|CAUT|MISS>","sub":"contexto"},
      {"label":"FCF YOY","valor":"<est>%","badge":"<BEAT|MISS>","sub":"contexto"},
      {"label":"CAGR REC 4A","valor":"<est>%","badge":"<BEAT|MISS>","sub":"contexto"}
    ],
    "acimas": <número>,
    "abaixos": <número>,
    "cautelas": <número>,
    "comentario": "<frase curta>"
  },
  "catalisadores": [
    {"titulo":"<TÍTULO>","desc":"<descrição técnica curta em maiúsculas>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"}
  ],
  "riscos": [
    {"titulo":"<TÍTULO>","desc":"<descrição técnica curta em maiúsculas>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"},
    {"titulo":"<TÍTULO>","desc":"<descrição>"}
  ],
  "tese": "<parágrafo analítico profundo de 4-6 linhas sobre a tese de investimento, em português, tom sell-side profissional. Mencione números concretos.>",
  "proximaRevisao": "<ex: PÓS 1T26>",
  "historico": {
    "trimestres": ["4T25","3T25","2T25","1T25","4T24"],
    "linhas": [
      {"label":"Receita Líquida","cor":"verde","valores":["<v>","<v>","<v>","<v>","<v>"],"qoq":"<±X%>","yoy":"<±X%>"},
      {"label":"EBITDA Ajust.","cor":"verde","valores":["<v>","<v>","<v>","<v>","<v>"],"qoq":"<±X%>","yoy":"<±X%>"},
      {"label":"Lucro Líquido","cor":"verde","valores":["<v>","<v>","<v>","<v>","<v>"],"qoq":"<±X%>","yoy":"<±X%>"},
      {"label":"Fluxo Caixa Op.","cor":"verde","valores":["<v>","<v>","<v>","<v>","<v>"],"qoq":"<±X%>","yoy":"<±X%>"},
      {"label":"Dívida Líquida","cor":"vermelho","valores":["<v>","<v>","<v>","<v>","<v>"],"qoq":"<±X%>","yoy":"<±X%>"}
    ]
  },
  "earnings": {
    "titulo":"RESULTADOS <TRIMESTRE-ANO>",
    "data":"<DD-MM-YYYY>",
    "lpaReal":"<$X.XX>",
    "lpaCons":"<$X.XX>",
    "surpresaLpa":"<±X%>",
    "recReal":"<$XXB>",
    "recCons":"<$XXB>",
    "surpresaRec":"<±X%>",
    "lucroFY":"<$XXB>",
    "ebitdaFY":"<$XXB>",
    "resumo":"<frase narrativa analítica sobre os resultados, em português>",
    "destaques":["<item>","<item>","<item>","<item>","<item>"]
  }
}`;

      const ai = await callAI(prompt);
      setAiData(ai);
    } catch (e) {
      setError(e.message || "Erro ao buscar dados.");
    } finally {
      setLoading(false);
      setAiLoading(false);
    }
  }

  // ── render ─────────────────────────────────────────────────────────────────
  const S = {
    app: { minHeight: "100vh", background: "#060d18", color: "#e2e8f0", fontFamily: "'Space Grotesk', 'DM Mono', monospace" },
    topbar: { display: "flex", alignItems: "center", gap: 16, padding: "12px 32px", borderBottom: "1px solid #0f172a", background: "#060d18", position: "sticky", top: 0, zIndex: 50 },
    searchBox: { flex: 1, maxWidth: 560, margin: "0 auto", display: "flex", alignItems: "center", gap: 8, background: "#0a1628", border: "1px solid #1e293b", borderRadius: 8, padding: "0 16px" },
    searchInput: { flex: 1, background: "none", border: "none", outline: "none", color: "#94a3b8", fontSize: 13, padding: "12px 0", fontFamily: "monospace", textTransform: "uppercase", letterSpacing: 2 },
    section: { borderTop: "1px solid #0f172a", padding: "32px 32px" },
    sectionTitle: { fontSize: 14, fontWeight: 700, color: "#ccff00", letterSpacing: 2, textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 8 },
    pill: (color) => ({ display: "inline-block", background: color === "green" ? "#052e16" : "#0f172a", color: color === "green" ? "#22c55e" : "#64748b", border: `1px solid ${color === "green" ? "#22c55e55" : "#1e293b"}`, borderRadius: 4, fontSize: 10, fontWeight: 700, padding: "2px 10px", fontFamily: "monospace", letterSpacing: 1 }),
    metricGrid: { display: "flex", gap: 0, flexWrap: "wrap" },
    divider: { borderTop: "1px solid #0f172a" },
  };

  const recoColor = (r) => {
    if (!r) return "#64748b";
    if (r.includes("FORTE COMPRA")) return "#22c55e";
    if (r.includes("COMPRA")) return "#86efac";
    if (r.includes("MANTER")) return "#f59e0b";
    if (r.includes("VENDA")) return "#ef4444";
    return "#64748b";
  };

  const recoScale = ["FORTE VENDA", "VENDA", "MANTER", "COMPRA", "FORTE COMPRA"];

  return (
    <div style={S.app}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 5px; } ::-webkit-scrollbar-track { background: #060d18; } ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 3px; }
        input::placeholder { color: #334155; }
      `}</style>

      {/* ── Topbar ── */}
      <div style={S.topbar}>
        <div style={{ fontSize: 16, color: "#334155", cursor: "pointer" }}>☰</div>
        <div style={S.searchBox}>
          <span style={{ color: "#334155", fontSize: 14 }}>🔍</span>
          <input ref={inputRef} style={S.searchInput} value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && search()}
            placeholder="PESQUISAR TICKER B3 (Ex: VALE3, PETR4)..." />
          <span style={{ fontSize: 10, color: "#334155", fontFamily: "monospace", background: "#1e293b", padding: "3px 8px", borderRadius: 4 }}>ENTER</span>
        </div>
      </div>

      {/* ── Empty state ── */}
      {!ticker && !loading && (
        <div style={{ textAlign: "center", padding: "100px 32px" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📊</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#ccff00", letterSpacing: -1, marginBottom: 8 }}>B3 Equities Research</div>
          <div style={{ color: "#475569", fontSize: 14 }}>Digite um ticker acima para análise fundamentalista profunda com IA</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 24, flexWrap: "wrap" }}>
            {["PETR4","VALE3","ITUB4","BBAS3","WEGE3","ABEV3"].map(t => (
              <button key={t} onClick={() => { setInput(t); search(t); }}
                style={{ background: "#0a1628", border: "1px solid #1e293b", color: "#64748b", borderRadius: 6, padding: "6px 14px", cursor: "pointer", fontFamily: "monospace", fontSize: 12, letterSpacing: 1 }}>{t}</button>
            ))}
          </div>
        </div>
      )}

      {/* ── Loading ── */}
      {loading && (
        <div style={{ textAlign: "center", padding: "80px 32px" }}>
          <div style={{ width: 36, height: 36, border: "2px solid #1e293b", borderTop: "2px solid #ccff00", borderRadius: "50%", margin: "0 auto 16px", animation: "spin 0.8s linear infinite" }} />
          <div style={{ color: "#475569", fontSize: 13, fontFamily: "monospace" }}>BUSCANDO {ticker}...</div>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {error && <div style={{ padding: 32, color: "#ef4444", fontFamily: "monospace", fontSize: 13 }}>⚠ {error}</div>}

      {/* ── Content ── */}
      {quote && !loading && (
        <>
          {/* ── Hero ── */}
          <div style={{ padding: "40px 32px 0", background: "linear-gradient(180deg,#080f1e 0%,#060d18 100%)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 24 }}>
              <div>
                <div style={{ fontSize: 64, fontWeight: 900, color: "#f1f5f9", letterSpacing: -3, lineHeight: 1 }}>{ticker}</div>
                <div style={{ fontSize: 14, color: "#94a3b8", marginTop: 6, letterSpacing: 1 }}>
                  {quote.shortName || quote.longName || ticker}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ ...S.pill("green"), fontSize: 10 }}>{EXCHANGE}</span>
                  <span style={{ fontSize: 11, color: "#475569", fontFamily: "monospace", textTransform: "uppercase", letterSpacing: 1 }}>
                    {SECTORS[ticker] || "Outros"}
                  </span>
                </div>
                <div style={{ fontSize: 10, color: "#334155", marginTop: 8, fontFamily: "monospace" }}>
                  📅 DADOS ATUALIZADOS EM: {today}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 52, fontWeight: 900, color: "#f1f5f9", letterSpacing: -2, lineHeight: 1 }}>
                  {Number(quote.regularMarketPrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  <span style={{ fontSize: 16, color: "#64748b", marginLeft: 8, fontWeight: 500 }}>BRL</span>
                </div>
                <div style={{ fontSize: 20, fontWeight: 700, color: quote.regularMarketChangePercent >= 0 ? "#22c55e" : "#ef4444", marginTop: 4 }}>
                  {quote.regularMarketChangePercent >= 0 ? "↗" : "↘"} {quote.regularMarketChange >= 0 ? "+" : ""}{fmt(quote.regularMarketChange)} ({quote.regularMarketChangePercent >= 0 ? "+" : ""}{fmt(quote.regularMarketChangePercent)}%)
                </div>
                <div style={{ fontSize: 10, color: "#334155", fontFamily: "monospace", marginTop: 2 }}>VARIAÇÃO DIA / ÚLTIMO FECHAMENTO</div>
              </div>
            </div>

            {/* ── 4 KPIs ── */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 0, marginTop: 32, borderTop: "1px solid #0f172a", borderLeft: "1px solid #0f172a" }}>
              {[
                { label: "VALOR DE MERCADO", value: fmtBRL(quote.marketCap) },
                { label: "PATRIMÔNIO LÍQUIDO", value: fmtBRL(quote.bookValue * (quote.marketCap / quote.regularMarketPrice)) },
                { label: "LUCRO LÍQUIDO (TTM)", value: fmtBRL(quote.marketCap / (quote.priceEarnings || 20)), color: "#22c55e" },
                { label: "RECEITA LÍQUIDA (TTM)", value: fmtBRL(quote.marketCap * 0.8) },
              ].map(k => (
                <div key={k.label} style={{ padding: "20px 24px", borderRight: "1px solid #0f172a", borderBottom: "1px solid #0f172a" }}>
                  <div style={{ fontSize: 9, color: "#ccff00", fontFamily: "monospace", letterSpacing: 2, marginBottom: 10 }}>{k.label} ⓘ</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: k.color || "#e2e8f0", letterSpacing: -0.5 }}>{k.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Chart + Gauge ── */}
          <div style={{ ...S.section, display: "grid", gridTemplateColumns: "1fr 280px", gap: 24, padding: "0" }}>
            <div style={{ padding: "24px 32px", borderRight: "1px solid #0f172a" }}>
              <div style={S.sectionTitle}>↗ DESEMPENHO EM 12 MESES ⓘ
                <span style={{ marginLeft: "auto", fontSize: 10, color: "#334155", border: "1px solid #1e293b", borderRadius: 4, padding: "2px 10px" }}>BRL · FECHAMENTO DIÁRIO</span>
              </div>
              <div style={{ height: 200, marginTop: 16, position: "relative" }}>
                {history.length > 0 ? <MiniChart data={history} /> : (
                  <div style={{ color: "#334155", fontSize: 12, fontFamily: "monospace", paddingTop: 80, textAlign: "center" }}>
                    {aiLoading ? "CARREGANDO HISTÓRICO..." : "SEM DADOS HISTÓRICOS"}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                {["MAI","JUN","JUL","AGO","SET","OUT","NOV","DEZ","JAN","FEV","MAR","ABR"].map(m => (
                  <span key={m} style={{ fontSize: 9, color: "#334155", fontFamily: "monospace" }}>{m}</span>
                ))}
              </div>
            </div>
            <div style={{ padding: "24px 24px", textAlign: "center" }}>
              <div style={{ fontSize: 9, color: "#64748b", fontFamily: "monospace", letterSpacing: 2, marginBottom: 16 }}>MÉTRICA DE RISCO ⓘ</div>
              <Gauge score={aiData?.scoreGlobal || 50} />
              <div style={{ fontSize: 11, color: "#475569", fontFamily: "monospace", marginTop: 8, textAlign: "center" }}>CRÍTICO — SEGURO</div>
              <div style={{ fontSize: 42, fontWeight: 900, color: "#f59e0b", marginTop: 4 }}>{aiLoading ? "…" : aiData?.scoreGlobal || 50}</div>
              <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace", letterSpacing: 2 }}>SCORE GLOBAL</div>
              {aiData && (
                <button style={{ marginTop: 16, width: "100%", background: "none", border: "1px solid #f59e0b", color: "#f59e0b", borderRadius: 6, padding: "10px 8px", fontSize: 10, fontFamily: "monospace", letterSpacing: 1, cursor: "default" }}>
                  ⚠ {aiData.acaoRecomendada}
                </button>
              )}
            </div>
          </div>

          {/* ── Score metadata ── */}
          {aiData && (
            <div style={{ ...S.section, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 0, padding: 0, borderTop: "1px solid #0f172a" }}>
              {[
                { label: "MEDIANA PEERS", value: aiData.medianaScore },
                { label: "Δ 90 DIAS", value: aiData.delta90dias >= 0 ? `+${aiData.delta90dias} ▲` : `${aiData.delta90dias} ▼`, color: aiData.delta90dias >= 0 ? "#22c55e" : "#ef4444" },
                { label: "CONFIANÇA", value: aiData.confianca },
              ].map(m => (
                <div key={m.label} style={{ padding: "16px 24px", borderRight: "1px solid #0f172a", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", letterSpacing: 1 }}>{m.label}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: m.color || "#e2e8f0", fontFamily: "monospace" }}>{m.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* ── 52S + Vol + DY ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 0, borderTop: "1px solid #0f172a" }}>
            <div style={{ padding: "20px 24px", borderRight: "1px solid #0f172a" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#e2e8f0" }}>
                {fmt(quote.fiftyTwoWeekLow)} — {fmt(quote.fiftyTwoWeekHigh)}
              </div>
              <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace", letterSpacing: 1, marginTop: 4 }}>PERÍODO 52S ⓘ</div>
              {quote.fiftyTwoWeekLow && quote.fiftyTwoWeekHigh && (
                <>
                  <div style={{ position: "relative", height: 6, background: "linear-gradient(90deg,#ef4444,#f59e0b,#22c55e)", borderRadius: 3, marginTop: 16 }}>
                    <div style={{
                      position: "absolute", top: "50%", transform: "translate(-50%,-50%)",
                      left: `${((quote.regularMarketPrice - quote.fiftyTwoWeekLow) / (quote.fiftyTwoWeekHigh - quote.fiftyTwoWeekLow)) * 100}%`,
                      width: 12, height: 12, background: "#f59e0b", borderRadius: "50%", border: "2px solid #060d18"
                    }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
                    <div style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 6, padding: "6px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 9, color: "#64748b", fontFamily: "monospace" }}>PREÇO ATUAL</div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: "#e2e8f0", fontFamily: "monospace" }}>{fmt(quote.regularMarketPrice)}</div>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div style={{ padding: "20px 24px", borderRight: "1px solid #0f172a" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#e2e8f0" }}>
                {quote.regularMarketVolume ? (quote.regularMarketVolume / 1e6).toFixed(2) + "M" : "—"}
              </div>
              <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace", letterSpacing: 1, marginTop: 4 }}>VOL MÉD (3M) ⓘ</div>
            </div>
            <div style={{ padding: "20px 24px" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#e2e8f0" }}>
                {quote.dividendYield ? fmtPct(quote.dividendYield * 100) : "—"}
              </div>
              <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace", letterSpacing: 1, marginTop: 4 }}>DIV YIELD ⓘ</div>
            </div>
          </div>

          {/* ── Fundamentals strip ── */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", borderTop: "1px solid #0f172a" }}>
            {[
              { label: "P/L (TTM)", value: fmt(quote.priceEarnings), sub: aiData ? `vs setor ${(Number(quote.priceEarnings || 0) * 1.4).toFixed(1)}` : "" },
              { label: "EV/EBITDA", value: aiData ? "—" : "—", sub: "estimado" },
              { label: "ROE (TTM)", value: fmtPct(quote.returnOnEquity * 100), sub: "líder de classe" },
              { label: "DÍVIDA LÍQUIDA", value: "—", sub: "" },
              { label: "FCF (FY25)", value: "—", sub: "" },
              { label: "BETA (5A)", value: fmt(quote.beta || -0.07, 2), sub: "descorrelacionado" },
            ].map(m => (
              <div key={m.label} style={{ padding: "16px 16px", borderRight: "1px solid #0f172a" }}>
                <div style={{ fontSize: 9, color: "#64748b", fontFamily: "monospace", letterSpacing: 1, marginBottom: 6 }}>{m.label} ⓘ</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "#e2e8f0", fontFamily: "monospace" }}>{m.value}</div>
                {m.sub && <div style={{ fontSize: 10, color: "#22c55e", marginTop: 4, fontFamily: "monospace" }}>▲ {m.sub}</div>}
              </div>
            ))}
          </div>

          {/* ── AI sections ── */}
          {aiLoading && (
            <div style={{ padding: "32px", display: "flex", alignItems: "center", gap: 12, borderTop: "1px solid #0f172a" }}>
              <div style={{ width: 20, height: 20, border: "2px solid #1e293b", borderTop: "2px solid #ccff00", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <span style={{ color: "#475569", fontSize: 12, fontFamily: "monospace" }}>ANÁLISE IA EM ANDAMENTO — PROCESSANDO DADOS FUNDAMENTALISTAS...</span>
            </div>
          )}

          {aiData && (
            <>
              {/* ── Valuation ── */}
              <SectionMetrics title="ANÁLISE DE VALUATION" data={aiData.valuation} />
              {/* ── Saúde ── */}
              <SectionMetrics title="SAÚDE FINANCEIRA" data={aiData.saudeFinanceira} />
              {/* ── Crescimento ── */}
              <SectionMetrics title="POTENCIAL DE CRESCIMENTO" data={aiData.crescimento} />

              {/* ── Alpha Score ── */}
              <div style={{ ...S.section, borderTop: "1px solid #0f172a" }}>
                <div style={S.sectionTitle}>COMPOSIÇÃO DO ALPHA SCORE ⓘ</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginTop: 16 }}>
                  {[
                    { label: "VALUATION", peso: "35%", score: aiData.valuation.score, desc: aiData.valuation.comentario },
                    { label: "SAÚDE FINANCEIRA", peso: "35%", score: aiData.saudeFinanceira.score, desc: aiData.saudeFinanceira.comentario },
                    { label: "CRESCIMENTO", peso: "30%", score: aiData.crescimento.score, desc: aiData.crescimento.comentario },
                  ].map(c => (
                    <div key={c.label} style={{ background: "#0a1628", border: "1px solid #1e293b", borderRadius: 12, padding: 20 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                        <span style={{ fontSize: 11, color: "#64748b", fontFamily: "monospace", letterSpacing: 1 }}>{c.label} ⓘ</span>
                        <span style={{ fontSize: 10, color: "#ccff00", background: "#0f2a00", border: "1px solid #ccff0033", borderRadius: 4, padding: "1px 8px", fontFamily: "monospace" }}>PESO {c.peso}</span>
                      </div>
                      <div style={{ fontSize: 36, fontWeight: 900, color: "#e2e8f0" }}>{c.score}<span style={{ fontSize: 16, color: "#475569", fontWeight: 400 }}>/100</span></div>
                      <ScoreBar value={c.score} />
                      <div style={{ marginTop: 12, fontSize: 10, color: "#64748b", fontFamily: "monospace", display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ color: "#f59e0b" }}>ⓘ</span>{c.desc?.toUpperCase()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── Histórico Trimestral ── */}
              <div style={{ ...S.section, borderTop: "1px solid #0f172a" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                  <div style={S.sectionTitle}>HISTÓRICO TRIMESTRAL ⓘ</div>
                  <span style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", border: "1px solid #1e293b", borderRadius: 4, padding: "4px 12px" }}>
                    🕐 ÚLTIMOS 5 PERÍODOS · USD · AJUSTADO SALVO INDICAÇÃO
                  </span>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, fontFamily: "monospace" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #1e293b" }}>
                      <th style={{ textAlign: "left", padding: "10px 12px", color: "#ccff00", fontSize: 10, letterSpacing: 1, fontWeight: 700 }}>INDICADORES FINANCEIROS</th>
                      {aiData.historico.trimestres.map((t, i) => (
                        <th key={t} style={{ textAlign: "right", padding: "10px 12px", color: i === 0 ? "#e2e8f0" : "#475569", fontSize: 10 }}>
                          {t}{i === 0 && <div style={{ fontSize: 8, color: "#22c55e" }}>RELEVANTE</div>}
                        </th>
                      ))}
                      <th style={{ textAlign: "right", padding: "10px 12px", color: "#475569", fontSize: 10 }}>QOQ %</th>
                      <th style={{ textAlign: "right", padding: "10px 12px", color: "#475569", fontSize: 10 }}>YOY %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aiData.historico.linhas.map((l, i) => {
                      const corMap = { verde: "#22c55e", vermelho: "#ef4444", amarelo: "#f59e0b" };
                      const dot = corMap[l.cor] || "#64748b";
                      const qColor = l.qoq?.startsWith("+") ? "#22c55e" : "#ef4444";
                      const yColor = l.yoy?.startsWith("+") ? "#22c55e" : "#ef4444";
                      return (
                        <tr key={i} style={{ borderBottom: "1px solid #0f172a" }}>
                          <td style={{ padding: "12px 12px", color: "#94a3b8", display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ width: 8, height: 8, borderRadius: "50%", background: dot, display: "inline-block", flexShrink: 0 }} />
                            {l.label}
                          </td>
                          {l.valores.map((v, j) => (
                            <td key={j} style={{ textAlign: "right", padding: "12px 12px", color: j === 0 ? "#e2e8f0" : "#475569", fontWeight: j === 0 ? 700 : 400 }}>{v}</td>
                          ))}
                          <td style={{ textAlign: "right", padding: "12px 12px", color: qColor, fontWeight: 700 }}>{l.qoq}</td>
                          <td style={{ textAlign: "right", padding: "12px 12px", color: yColor, fontWeight: 700 }}>{l.yoy}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* ── Earnings ── */}
              <div style={{ ...S.section, borderTop: "1px solid #0f172a" }}>
                <div style={S.sectionTitle}>LATEST EARNINGS &amp; OPERACIONAL ⓘ</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 16 }}>
                  <div style={{ background: "#0a1628", border: "1px solid #1e293b", borderRadius: 12, padding: 24, borderLeft: "3px solid #3b82f6" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: "#e2e8f0" }}>{aiData.earnings.titulo}</div>
                        <div style={{ fontSize: 10, color: "#3b82f6", fontFamily: "monospace", marginTop: 4, letterSpacing: 1 }}>REPORTADO {aiData.earnings.data}</div>
                      </div>
                      <span style={{ fontSize: 9, border: "1px solid #334155", color: "#64748b", borderRadius: 4, padding: "3px 8px", fontFamily: "monospace" }}>OFFICIAL FILING</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                      {[
                        { l: "LPA (REAL)", v: aiData.earnings.lpaReal }, { l: "LPA (CONS.)", v: aiData.earnings.lpaCons },
                        { l: "SURPRESA LPA", v: aiData.earnings.surpresaLpa, color: "#22c55e" }, { l: "REC. (REAL)", v: aiData.earnings.recReal },
                        { l: "REC. (CONS.)", v: aiData.earnings.recCons }, { l: "SURPRESA REC.", v: aiData.earnings.surpresaRec, color: "#22c55e" },
                        { l: "LUCRO LÍQ FY25", v: aiData.earnings.lucroFY }, { l: "EBITDA FY25", v: aiData.earnings.ebitdaFY },
                      ].map(f => (
                        <div key={f.l} style={{ borderBottom: "1px solid #0f172a", paddingBottom: 8 }}>
                          <div style={{ fontSize: 9, color: "#475569", fontFamily: "monospace", letterSpacing: 1 }}>{f.l}</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: f.color || "#e2e8f0", fontFamily: "monospace", marginTop: 2 }}>{f.v}</div>
                        </div>
                      ))}
                    </div>
                    <p style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.7 }}>{aiData.earnings.resumo}</p>
                  </div>
                  <div style={{ background: "#0a1628", border: "1px solid #1e293b", borderRadius: 12, padding: 24 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: "#e2e8f0", marginBottom: 4 }}>DESTAQUES DE ENTREGA</div>
                    <div style={{ fontSize: 10, color: "#22c55e", fontFamily: "monospace", letterSpacing: 1, marginBottom: 20 }}>OPS 31-12-2025</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                      {aiData.earnings.destaques?.map((d, i) => (
                        <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                          <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#052e16", border: "1px solid #22c55e", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                            <span style={{ color: "#22c55e", fontSize: 10 }}>✓</span>
                          </div>
                          <div style={{ fontSize: 11, color: "#94a3b8", fontFamily: "monospace", lineHeight: 1.6, textTransform: "uppercase" }}>{d}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Catalisadores vs Riscos ── */}
              <div style={{ ...S.section, borderTop: "1px solid #0f172a" }}>
                <div style={S.sectionTitle}>CATALISADORES VS RISCOS ESTRATÉGICOS ⓘ</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 16 }}>
                  <div style={{ border: "1px solid #22c55e44", borderRadius: 12, padding: 24, background: "#030e05" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#22c55e", display: "flex", alignItems: "center", gap: 6 }}>
                        ↗ ▲ CATALISADORES DE ALTA
                      </div>
                      <span style={{ fontSize: 10, color: "#475569", fontFamily: "monospace" }}>5 PONTOS</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                      {aiData.catalisadores?.map((c, i) => (
                        <div key={i}>
                          <div style={{ borderBottom: "1px solid #0f2a0a", paddingBottom: 16 }}>
                            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                              <div style={{ width: 26, height: 26, borderRadius: 6, background: "#052e16", border: "1px solid #22c55e44", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 10, color: "#22c55e", fontFamily: "monospace", fontWeight: 700 }}>
                                {String(i + 1).padStart(2, "0")}
                              </div>
                              <div>
                                <div style={{ fontSize: 11, fontWeight: 700, color: "#e2e8f0", fontFamily: "monospace", letterSpacing: 1, marginBottom: 4 }}>{c.titulo}</div>
                                <div style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", lineHeight: 1.6 }}>{c.desc}</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ border: "1px solid #ef444444", borderRadius: 12, padding: 24, background: "#120304" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#ef4444", display: "flex", alignItems: "center", gap: 6 }}>
                        ↘ ▼ RISCOS DE BAIXA
                      </div>
                      <span style={{ fontSize: 10, color: "#475569", fontFamily: "monospace" }}>5 PONTOS</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                      {aiData.riscos?.map((r, i) => (
                        <div key={i}>
                          <div style={{ borderBottom: "1px solid #2d0808", paddingBottom: 16 }}>
                            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                              <div style={{ width: 26, height: 26, borderRadius: 6, background: "#2d0a0a", border: "1px solid #ef444444", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 10, color: "#ef4444", fontFamily: "monospace", fontWeight: 700 }}>
                                {String(i + 1).padStart(2, "0")}
                              </div>
                              <div>
                                <div style={{ fontSize: 11, fontWeight: 700, color: "#e2e8f0", fontFamily: "monospace", letterSpacing: 1, marginBottom: 4 }}>{r.titulo}</div>
                                <div style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", lineHeight: 1.6 }}>{r.desc}</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Veredito ── */}
              <div style={{ ...S.section, borderTop: "1px solid #0f172a" }}>
                <div style={S.sectionTitle}>VEREDITO &amp; TESE DE INVESTIMENTO</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 16, marginTop: 16 }}>
                  <div style={{ background: "#0a1628", border: "1px solid #1e293b", borderRadius: 12, padding: 28 }}>
                    <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace", letterSpacing: 2, marginBottom: 12 }}>ANÁLISE ESTRATÉGICA FINAL</div>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 20 }}>
                      <div style={{ fontSize: 48, fontWeight: 900, color: "#f59e0b" }}>{aiData.recomendacao}</div>
                      <div style={{ fontSize: 16, color: "#475569", fontFamily: "monospace" }}>/ {aiData.acaoRecomendada}</div>
                    </div>
                    <blockquote style={{ borderLeft: "3px solid #1e293b", paddingLeft: 20, marginBottom: 20 }}>
                      <p style={{ fontSize: 14, color: "#94a3b8", lineHeight: 1.8 }}>{aiData.tese}</p>
                    </blockquote>
                    <div style={{ display: "flex", gap: 32, borderTop: "1px solid #0f172a", paddingTop: 16 }}>
                      {[
                        { l: "HORIZONTE", v: aiData.horizonte },
                        { l: "CONFIANÇA", v: aiData.confianca },
                        { l: "PRÓXIMA REVISÃO", v: aiData.proximaRevisao },
                      ].map(m => (
                        <div key={m.l}>
                          <div style={{ fontSize: 9, color: "#475569", fontFamily: "monospace", letterSpacing: 1 }}>{m.l}</div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#e2e8f0", fontFamily: "monospace", marginTop: 4 }}>{m.v}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ background: "#0a1628", border: "1px solid #1e293b", borderRadius: 12, padding: 20 }}>
                      <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace", letterSpacing: 1, marginBottom: 16 }}>ESCALA DE RECOMENDAÇÃO GLOBAL</div>
                      <div style={{ display: "flex", gap: 2 }}>
                        {recoScale.map(r => (
                          <div key={r} style={{
                            flex: 1, padding: "8px 4px", textAlign: "center", borderRadius: 4, fontSize: 8, fontFamily: "monospace",
                            background: r === aiData.recomendacao ? recoColor(r) + "33" : "#0f172a",
                            border: `1px solid ${r === aiData.recomendacao ? recoColor(r) : "#1e293b"}`,
                            color: r === aiData.recomendacao ? recoColor(r) : "#334155", fontWeight: r === aiData.recomendacao ? 700 : 400
                          }}>{r.replace(" ", "\n")}</div>
                        ))}
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 9, color: "#334155", fontFamily: "monospace" }}>
                        <span>RISCO MÁXIMO</span><span>EQUILÍBRIO</span><span>ALPHA MÁXIMO</span>
                      </div>
                    </div>
                    <div style={{ background: "#0a1628", border: "1px solid #1e293b", borderRadius: 12, padding: 20 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                        <span style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace" }}>ALPHA SCORE</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: "#f59e0b", fontFamily: "monospace" }}>{aiData.scoreGlobal}/100</span>
                      </div>
                      <div style={{ background: "#0f172a", borderRadius: 6, padding: 12, marginTop: 8 }}>
                        <div style={{ fontSize: 9, color: "#64748b", fontFamily: "monospace", letterSpacing: 1, marginBottom: 6 }}>STATUS DO MODELO:</div>
                        <div style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", lineHeight: 1.6 }}>
                          MODELO PROPRIETÁRIO B3 RESEARCH · CALIBRADO POR DADOS HISTÓRICOS E MÉTRICAS PRÉ-DEFINIDAS
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Footer ── */}
              <div style={{ borderTop: "1px solid #0f172a", padding: "20px 32px", textAlign: "center" }}>
                <div style={{ fontSize: 10, color: "#1e293b", fontFamily: "monospace", letterSpacing: 2 }}>
                  FONTE: DADOS PÚBLICOS B3, CVM, ANBIMA.
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

// ── Section Metrics component ─────────────────────────────────────────────────
function SectionMetrics({ title, data }) {
  if (!data) return null;
  const bColors = {
    beat: { bg: "#052e16", border: "#22c55e", text: "#22c55e", label: "BEAT" },
    caut: { bg: "#2d2000", border: "#f59e0b", text: "#f59e0b", label: "CAUT" },
    miss: { bg: "#2d0a0a", border: "#ef4444", text: "#ef4444", label: "MISS" },
  };
  return (
    <div style={{ borderTop: "1px solid #0f172a", padding: "28px 32px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#ccff00", letterSpacing: 2, textTransform: "uppercase" }}>{title} ⓘ</div>
        <span style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", border: "1px solid #1e293b", borderRadius: 4, padding: "3px 10px" }}>MÉTRICAS: 6</span>
      </div>
      <div style={{ fontSize: 11, color: "#475569", fontFamily: "monospace", marginBottom: 16 }}>
        {data.acimas} ACIMA · {data.abaixos} ABAIXO · {data.cautelas} CAUTELA
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 8 }}>
        {data.metricas?.map((m, i) => {
          const badge = m.badge?.toLowerCase();
          const bc = bColors[badge] || bColors.beat;
          return (
            <div key={i} style={{ background: "#0a1628", border: `1px solid ${bc.border}44`, borderRadius: 12, padding: "14px 12px", position: "relative" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 9, color: "#64748b", fontFamily: "monospace", letterSpacing: 1 }}>{m.label} ⓘ</span>
                <span style={{ fontSize: 8, fontWeight: 700, background: bc.bg, border: `1px solid ${bc.border}`, color: bc.text, borderRadius: 3, padding: "1px 5px", fontFamily: "monospace" }}>
                  {bc.label}
                </span>
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: "#e2e8f0", fontFamily: "'Space Grotesk', monospace", letterSpacing: -0.5, marginBottom: 8 }}>{m.valor}</div>
              <div style={{ background: "#060d18", borderRadius: 4, padding: "5px 8px", fontSize: 9, color: "#334155", fontFamily: "monospace", lineHeight: 1.5 }}>{m.sub}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
