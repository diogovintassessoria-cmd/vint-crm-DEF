import { useState, useEffect } from "react";
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, query, orderBy } from "firebase/firestore";
import { db } from "./firebase";

const brl = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = s => s ? new Date(s + "T00:00:00").toLocaleDateString("pt-BR") : "—";

const inp = { width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "9px 13px", color: "#f1f5f9", fontSize: 14, outline: "none", boxSizing: "border-box", fontFamily: "inherit" };

const PAG = {
  pendente: { label: "Pendente", cor: "#f59e0b", bg: "#f59e0b15" },
  pago:     { label: "Pago",     cor: "#10b981", bg: "#10b98115" },
  atrasado: { label: "Atrasado", cor: "#ef4444", bg: "#ef444415" },
};

const CON = {
  ativo:     { label: "Ativo",     cor: "#10b981" },
  encerrado: { label: "Encerrado", cor: "#64748b" },
  cancelado: { label: "Cancelado", cor: "#ef4444" },
};

function Campo({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontSize: 11, color: "#94a3b8", display: "block", marginBottom: 5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{label}</label>
      {children}
    </div>
  );
}

function Overlay({ children, fechar }) {
  return (
    <div onClick={fechar} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 300, padding: 20 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: "#1e293b", borderRadius: 16, padding: 26, width: "100%", maxWidth: 500, border: "1px solid #334155", maxHeight: "90vh", overflowY: "auto" }}>
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const [aba, setAba] = useState("pag");
  const [clientes, setClientes] = useState([]);
  const [contratos, setContratos] = useState([]);
  const [carregando, setCarregando] = useState(true);

  // pagamentos
  const [mPag, setMPag] = useState(false);
  const [ePagId, setEPagId] = useState(null);
  const [fp, setFp] = useState({ nome: "", servico: "", valor: "", vencimento: "", status: "pendente" });
  const [salvPag, setSalvPag] = useState(false);
  const [filtro, setFiltro] = useState("todos");
  const [buscaP, setBuscaP] = useState("");

  // contratos
  const [mCon, setMCon] = useState(false);
  const [eConId, setEConId] = useState(null);
  const [fc, setFc] = useState({ clienteId: "", titulo: "", descricao: "", valor: "", dataInicio: "", dataFim: "", status: "ativo", observacoes: "", linkContrato: "" });
  const [salvCon, setSalvCon] = useState(false);
  const [buscaC, setBuscaC] = useState("");
  const [detId, setDetId] = useState(null);

  useEffect(() => {
    const u1 = onSnapshot(query(collection(db, "clientes"), orderBy("criadoEm", "desc")),
      snap => { setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() }))); setCarregando(false); });
    const u2 = onSnapshot(query(collection(db, "contratos"), orderBy("criadoEm", "desc")),
      snap => setContratos(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => { u1(); u2(); };
  }, []);

  // ── Pagamentos ────────────────────────────────────────────────
  function abrirPag(c) {
    setEPagId(c?.id || null);
    setFp(c ? { nome: c.nome, servico: c.servico || "", valor: c.valor, vencimento: c.vencimento || "", status: c.status }
             : { nome: "", servico: "", valor: "", vencimento: "", status: "pendente" });
    setMPag(true);
  }

  async function salvarPag() {
    if (!fp.nome.trim() || !fp.valor) return;
    setSalvPag(true);
    const d = { ...fp, valor: parseFloat(fp.valor) };
    if (ePagId) await updateDoc(doc(db, "clientes", ePagId), d);
    else await addDoc(collection(db, "clientes"), { ...d, criadoEm: serverTimestamp() });
    setSalvPag(false); setMPag(false); setEPagId(null);
  }

  async function togglePago(c) {
    await updateDoc(doc(db, "clientes", c.id), { status: c.status === "pago" ? "pendente" : "pago" });
  }

  async function delPag(id) {
    if (confirm("Remover cliente?")) await deleteDoc(doc(db, "clientes", id));
  }

  // ── Contratos ─────────────────────────────────────────────────
  function abrirCon(c) {
    setEConId(c?.id || null);
    setFc(c ? { clienteId: c.clienteId || "", titulo: c.titulo, descricao: c.descricao || "", valor: c.valor || "", dataInicio: c.dataInicio || "", dataFim: c.dataFim || "", status: c.status, observacoes: c.observacoes || "", linkContrato: c.linkContrato || "" }
            : { clienteId: "", titulo: "", descricao: "", valor: "", dataInicio: "", dataFim: "", status: "ativo", observacoes: "", linkContrato: "" });
    setMCon(true);
  }

  async function salvarCon() {
    if (!fc.titulo.trim()) return;
    setSalvCon(true);
    const d = { ...fc, valor: fc.valor ? parseFloat(fc.valor) : "" };
    if (eConId) await updateDoc(doc(db, "contratos", eConId), d);
    else await addDoc(collection(db, "contratos"), { ...d, criadoEm: serverTimestamp() });
    setSalvCon(false); setMCon(false); setEConId(null);
  }

  async function delCon(id) {
    if (confirm("Remover contrato?")) await deleteDoc(doc(db, "contratos", id));
  }

  // ── Filtros ───────────────────────────────────────────────────
  const clisFiltrados = clientes.filter(c =>
    (filtro === "todos" || c.status === filtro) &&
    (c.nome?.toLowerCase().includes(buscaP.toLowerCase()) || (c.servico || "").toLowerCase().includes(buscaP.toLowerCase()))
  );

  const consFiltrados = contratos.filter(c => {
    const cl = clientes.find(x => x.id === c.clienteId);
    return c.titulo?.toLowerCase().includes(buscaC.toLowerCase()) || (cl?.nome || "").toLowerCase().includes(buscaC.toLowerCase());
  });

  const totalGeral    = clientes.reduce((s, c) => s + (c.valor || 0), 0);
  const totalPago     = clientes.filter(c => c.status === "pago").reduce((s, c) => s + (c.valor || 0), 0);
  const totalPendente = clientes.filter(c => c.status !== "pago").reduce((s, c) => s + (c.valor || 0), 0);
  const detalhe       = contratos.find(c => c.id === detId);

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", fontFamily: "Inter, system-ui, sans-serif", color: "#f1f5f9" }}>

      {/* Header */}
      <div style={{ background: "#1e293b", borderBottom: "1px solid #334155", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.15em", color: "#6366f1", textTransform: "uppercase", marginBottom: 2 }}>Vint Assessoria</div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Gestão de Clientes</h1>
        </div>
        <button onClick={() => aba === "pag" ? abrirPag() : abrirCon()}
          style={{ background: "#6366f1", border: "none", color: "#fff", borderRadius: 8, padding: "9px 18px", cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
          {aba === "pag" ? "+ Novo Cliente" : "+ Novo Contrato"}
        </button>
      </div>

      {/* Abas */}
      <div style={{ background: "#1e293b", borderBottom: "1px solid #334155", display: "flex", padding: "0 24px" }}>
        {[["pag", "💰 Pagamentos"], ["con", "📄 Contratos"]].map(([id, txt]) => (
          <button key={id} onClick={() => setAba(id)}
            style={{ padding: "10px 20px", border: "none", borderBottom: aba === id ? "2px solid #6366f1" : "2px solid transparent", background: "transparent", color: aba === id ? "#6366f1" : "#64748b", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
            {txt}
          </button>
        ))}
      </div>

      <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>

        {/* ═══ PAGAMENTOS ═══ */}
        {aba === "pag" && <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, marginBottom: 22 }}>
            {[["💰","Total Geral",brl(totalGeral),"#6366f1"],["✅","Recebido",brl(totalPago),"#10b981"],["⏳","A Receber",brl(totalPendente),"#f59e0b"],["👥","Clientes",clientes.length,"#8b5cf6"]].map(([ic,lb,vl,cr],i) => (
              <div key={i} style={{ background: "#1e293b", borderRadius: 12, padding: 16, border: "1px solid #334155" }}>
                <div style={{ fontSize: 22, marginBottom: 4 }}>{ic}</div>
                <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 3 }}>{lb}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: cr }}>{vl}</div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            <input placeholder="Buscar…" value={buscaP} onChange={e => setBuscaP(e.target.value)} style={{ flex: 1, minWidth: 150, ...inp, padding: "8px 12px" }} />
            {["todos","pendente","pago","atrasado"].map(f => (
              <button key={f} onClick={() => setFiltro(f)}
                style={{ background: filtro===f?"#6366f1":"#1e293b", border:"1px solid "+(filtro===f?"#6366f1":"#334155"), color: filtro===f?"#fff":"#94a3b8", borderRadius:8, padding:"7px 13px", cursor:"pointer", fontSize:12, fontWeight:600 }}>
                {f==="todos"?"Todos":PAG[f]?.label}
              </button>
            ))}
          </div>

          {carregando
            ? <div style={{ textAlign:"center", padding:60, color:"#64748b" }}>Carregando…</div>
            : clisFiltrados.length === 0
              ? <div style={{ textAlign:"center", padding:60, color:"#64748b" }}><div style={{ fontSize:36 }}>📋</div><div style={{ marginTop:10 }}>Nenhum cliente</div></div>
              : <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {clisFiltrados.map(c => {
                  const st = PAG[c.status]||PAG.pendente;
                  const nc = contratos.filter(x => x.clienteId===c.id).length;
                  return (
                    <div key={c.id} style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:12, padding:"14px 18px", display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
                      <button onClick={() => togglePago(c)} style={{ width:24, height:24, borderRadius:6, border: c.status==="pago"?"2px solid #10b981":"2px solid #475569", background: c.status==="pago"?"#10b981":"transparent", cursor:"pointer", flexShrink:0, color:"#fff", fontSize:13 }}>
                        {c.status==="pago"?"✓":""}
                      </button>
                      <div style={{ flex:1, minWidth:100 }}>
                        <div style={{ fontWeight:600, fontSize:14 }}>{c.nome}</div>
                        {c.servico && <div style={{ fontSize:11, color:"#64748b", marginTop:1 }}>{c.servico}</div>}
                        {nc>0 && <div style={{ fontSize:11, color:"#6366f1", marginTop:2 }}>📄 {nc} contrato{nc>1?"s":""}</div>}
                      </div>
                      {c.vencimento && <div style={{ fontSize:12, color:"#64748b" }}>📅 {dataBR(c.vencimento)}</div>}
                      <div style={{ fontWeight:700, fontSize:16 }}>{brl(c.valor)}</div>
                      <span style={{ background:st.bg, color:st.cor, border:"1px solid "+st.cor+"50", borderRadius:6, padding:"2px 10px", fontSize:11, fontWeight:700 }}>{st.label}</span>
                      <div style={{ display:"flex", gap:6 }}>
                        <button onClick={() => abrirPag(c)} style={{ background:"#334155", border:"none", color:"#94a3b8", borderRadius:6, padding:"5px 9px", cursor:"pointer" }}>✏️</button>
                        <button onClick={() => delPag(c.id)} style={{ background:"#334155", border:"none", color:"#ef4444", borderRadius:6, padding:"5px 9px", cursor:"pointer" }}>🗑</button>
                      </div>
                    </div>
                  );
                })}
              </div>
          }
        </>}

        {/* ═══ CONTRATOS ═══ */}
        {aba === "con" && <>
          <div style={{ display:"flex", gap:8, marginBottom:16, alignItems:"center" }}>
            <input placeholder="Buscar título ou cliente…" value={buscaC} onChange={e => setBuscaC(e.target.value)} style={{ flex:1, ...inp, padding:"8px 12px" }} />
            <div style={{ fontSize:13, color:"#64748b", whiteSpace:"nowrap" }}>{consFiltrados.length} contrato{consFiltrados.length!==1?"s":""}</div>
          </div>

          {consFiltrados.length === 0
            ? <div style={{ textAlign:"center", padding:60, color:"#64748b" }}><div style={{ fontSize:36 }}>📄</div><div style={{ marginTop:10 }}>Nenhum contrato</div></div>
            : <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {consFiltrados.map(c => {
                const cl = clientes.find(x => x.id===c.clienteId);
                const st = CON[c.status]||CON.ativo;
                return (
                  <div key={c.id} style={{ background:"#1e293b", border:"1px solid #334155", borderRadius:12, padding:"14px 18px", display:"flex", alignItems:"flex-start", gap:12, flexWrap:"wrap" }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:600, fontSize:15, marginBottom:2 }}>{c.titulo}</div>
                      {cl && <div style={{ fontSize:12, color:"#6366f1", marginBottom:4 }}>👤 {cl.nome}</div>}
                      <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center", marginTop:4 }}>
                        {c.dataInicio && <span style={{ fontSize:11, color:"#64748b" }}>Início: {dataBR(c.dataInicio)}</span>}
                        {c.dataFim && <span style={{ fontSize:11, color:"#64748b" }}>Fim: {dataBR(c.dataFim)}</span>}
                        {c.valor && <span style={{ fontSize:11, color:"#10b981", fontWeight:700 }}>{brl(c.valor)}</span>}
                        {c.linkContrato && (
                          <a href={c.linkContrato.startsWith("http") ? c.linkContrato : "https://"+c.linkContrato} target="_blank" rel="noreferrer"
                            style={{ display:"inline-flex", alignItems:"center", gap:4, background:"#6366f115", border:"1px solid #6366f140", color:"#818cf8", borderRadius:6, padding:"2px 10px", fontSize:11, fontWeight:700, textDecoration:"none" }}>
                            📄 Abrir Contrato
                          </a>
                        )}
                      </div>
                    </div>
                    <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:8 }}>
                      <span style={{ background:st.cor+"20", color:st.cor, border:"1px solid "+st.cor+"50", borderRadius:6, padding:"2px 10px", fontSize:11, fontWeight:700 }}>{st.label}</span>
                      <div style={{ display:"flex", gap:6 }}>
                        <button onClick={() => setDetId(c.id)} style={{ background:"#334155", border:"none", color:"#94a3b8", borderRadius:6, padding:"5px 9px", cursor:"pointer" }}>👁</button>
                        <button onClick={() => abrirCon(c)} style={{ background:"#334155", border:"none", color:"#94a3b8", borderRadius:6, padding:"5px 9px", cursor:"pointer" }}>✏️</button>
                        <button onClick={() => delCon(c.id)} style={{ background:"#334155", border:"none", color:"#ef4444", borderRadius:6, padding:"5px 9px", cursor:"pointer" }}>🗑</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          }
        </>}
      </div>

      {/* ═══ MODAL PAGAMENTO ═══ */}
      {mPag && (
        <Overlay fechar={() => { setMPag(false); setEPagId(null); }}>
          <h2 style={{ margin:"0 0 18px", fontSize:17, fontWeight:700 }}>{ePagId?"Editar Cliente":"Novo Cliente"}</h2>
          {[["Nome *","nome","text","Ex: João Silva"],["Serviço","servico","text","Ex: Site + CRM"],["Valor (R$) *","valor","number","0,00"],["Vencimento","vencimento","date",""]].map(([lb,key,tp,ph]) => (
            <Campo key={key} label={lb}><input type={tp} placeholder={ph} value={fp[key]} onChange={e => setFp(p=>({...p,[key]:e.target.value}))} style={inp} /></Campo>
          ))}
          <Campo label="Status">
            <select value={fp.status} onChange={e => setFp(p=>({...p,status:e.target.value}))} style={inp}>
              {Object.entries(PAG).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Campo>
          <div style={{ display:"flex", gap:10, marginTop:8 }}>
            <button onClick={() => { setMPag(false); setEPagId(null); }} style={{ flex:1, background:"#334155", border:"none", color:"#94a3b8", borderRadius:8, padding:10, cursor:"pointer", fontWeight:600 }}>Cancelar</button>
            <button onClick={salvarPag} disabled={salvPag} style={{ flex:2, background:"#6366f1", border:"none", color:"#fff", borderRadius:8, padding:10, cursor:"pointer", fontWeight:700 }}>{salvPag?"Salvando…":ePagId?"Salvar":"Adicionar"}</button>
          </div>
        </Overlay>
      )}

      {/* ═══ MODAL CONTRATO ═══ */}
      {mCon && (
        <Overlay fechar={() => { setMCon(false); setEConId(null); }}>
          <h2 style={{ margin:"0 0 18px", fontSize:17, fontWeight:700 }}>{eConId?"Editar Contrato":"Novo Contrato"}</h2>
          <Campo label="Cliente">
            <select value={fc.clienteId} onChange={e => setFc(p=>({...p,clienteId:e.target.value}))} style={inp}>
              <option value="">— Nenhum —</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <Campo label="Título *"><input type="text" placeholder="Ex: Desenvolvimento de Site" value={fc.titulo} onChange={e => setFc(p=>({...p,titulo:e.target.value}))} style={inp} /></Campo>
          <Campo label="Descrição"><textarea placeholder="O que está incluído…" value={fc.descricao} onChange={e => setFc(p=>({...p,descricao:e.target.value}))} rows={3} style={inp} /></Campo>
          <Campo label="Valor (R$)"><input type="number" placeholder="0,00" value={fc.valor} onChange={e => setFc(p=>({...p,valor:e.target.value}))} style={inp} /></Campo>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
            <Campo label="Início"><input type="date" value={fc.dataInicio} onChange={e => setFc(p=>({...p,dataInicio:e.target.value}))} style={inp} /></Campo>
            <Campo label="Fim"><input type="date" value={fc.dataFim} onChange={e => setFc(p=>({...p,dataFim:e.target.value}))} style={inp} /></Campo>
          </div>
          <Campo label="Status">
            <select value={fc.status} onChange={e => setFc(p=>({...p,status:e.target.value}))} style={inp}>
              {Object.entries(CON).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Campo>
          <Campo label="Link do Contrato">
            <input type="text" placeholder="Ex: https://drive.google.com/..." value={fc.linkContrato} onChange={e => setFc(p=>({...p,linkContrato:e.target.value}))} style={inp} />
          </Campo>
          <Campo label="Observações"><textarea placeholder="Cláusulas, forma de pagamento…" value={fc.observacoes} onChange={e => setFc(p=>({...p,observacoes:e.target.value}))} rows={2} style={inp} /></Campo>
          <div style={{ display:"flex", gap:10, marginTop:8 }}>
            <button onClick={() => { setMCon(false); setEConId(null); }} style={{ flex:1, background:"#334155", border:"none", color:"#94a3b8", borderRadius:8, padding:10, cursor:"pointer", fontWeight:600 }}>Cancelar</button>
            <button onClick={salvarCon} disabled={salvCon} style={{ flex:2, background:"#6366f1", border:"none", color:"#fff", borderRadius:8, padding:10, cursor:"pointer", fontWeight:700 }}>{salvCon?"Salvando…":eConId?"Salvar":"Criar Contrato"}</button>
          </div>
        </Overlay>
      )}

      {/* ═══ DETALHE CONTRATO ═══ */}
      {detalhe && (
        <Overlay fechar={() => setDetId(null)}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:20 }}>
            <div>
              <div style={{ fontSize:10, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:4 }}>Contrato</div>
              <h2 style={{ margin:0, fontSize:18, fontWeight:700 }}>{detalhe.titulo}</h2>
            </div>
            <button onClick={() => setDetId(null)} style={{ background:"#334155", border:"none", color:"#94a3b8", borderRadius:8, padding:"6px 12px", cursor:"pointer" }}>✕</button>
          </div>
          {(() => {
            const cl = clientes.find(x => x.id===detalhe.clienteId);
            const st = CON[detalhe.status]||CON.ativo;
            return <>
              {cl && (
                <div style={{ background:"#0f172a", borderRadius:10, padding:"12px 16px", marginBottom:14, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <div><div style={{ fontSize:10, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:2 }}>Cliente</div><div style={{ fontWeight:600 }}>{cl.nome}</div></div>
                  <span style={{ background:st.cor+"20", color:st.cor, border:"1px solid "+st.cor+"50", borderRadius:6, padding:"3px 12px", fontSize:12, fontWeight:700 }}>{st.label}</span>
                </div>
              )}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:14 }}>
                {[["Valor",detalhe.valor?brl(detalhe.valor):"—"],["Início",dataBR(detalhe.dataInicio)],["Fim",dataBR(detalhe.dataFim)]].map(([l,v],i) => (
                  <div key={i} style={{ background:"#0f172a", borderRadius:10, padding:"12px 14px" }}>
                    <div style={{ fontSize:10, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:3 }}>{l}</div>
                    <div style={{ fontWeight:700, fontSize:14 }}>{v}</div>
                  </div>
                ))}
              </div>
              {detalhe.linkContrato && (
                <div style={{ background:"#0f172a", borderRadius:10, padding:"14px 16px", marginBottom:14, display:"flex", alignItems:"center", justifyContent:"space-between", gap:10 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <span style={{ fontSize:28 }}>📄</span>
                    <div><div style={{ fontWeight:600 }}>Contrato</div><div style={{ fontSize:11, color:"#64748b", wordBreak:"break-all" }}>{detalhe.linkContrato.slice(0,50)}{detalhe.linkContrato.length>50?"…":""}</div></div>
                  </div>
                  <a href={detalhe.linkContrato.startsWith("http") ? detalhe.linkContrato : "https://"+detalhe.linkContrato} target="_blank" rel="noreferrer"
                    style={{ background:"#6366f1", color:"#fff", borderRadius:8, padding:"8px 16px", fontSize:13, fontWeight:600, textDecoration:"none", whiteSpace:"nowrap" }}>
                    Abrir ↗
                  </a>
                </div>
              )}
              {detalhe.descricao && <div style={{ marginBottom:12 }}><div style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:6, fontWeight:700 }}>Escopo</div><div style={{ background:"#0f172a", borderRadius:10, padding:"12px 14px", fontSize:14, color:"#cbd5e1", lineHeight:1.7, whiteSpace:"pre-wrap" }}>{detalhe.descricao}</div></div>}
              {detalhe.observacoes && <div style={{ marginBottom:12 }}><div style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.1em", marginBottom:6, fontWeight:700 }}>Observações</div><div style={{ background:"#0f172a", borderRadius:10, padding:"12px 14px", fontSize:14, color:"#cbd5e1", lineHeight:1.7, whiteSpace:"pre-wrap" }}>{detalhe.observacoes}</div></div>}
              <div style={{ display:"flex", gap:10, marginTop:16 }}>
                <button onClick={() => { setDetId(null); abrirCon(detalhe); }} style={{ flex:1, background:"#334155", border:"none", color:"#94a3b8", borderRadius:8, padding:10, cursor:"pointer", fontWeight:600 }}>✏️ Editar</button>
                <button onClick={() => setDetId(null)} style={{ flex:1, background:"#6366f1", border:"none", color:"#fff", borderRadius:8, padding:10, cursor:"pointer", fontWeight:700 }}>Fechar</button>
              </div>
            </>;
          })()}
        </Overlay>
      )}
    </div>
  );
}
