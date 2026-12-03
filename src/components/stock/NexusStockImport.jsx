'use client';
import { useEffect, useRef, useState } from 'react';
import { readXpertFile } from '../../lib/xpertCsv';

/** Importação e contagem em memória. Não altera estoque nem envia arquivos ao servidor. */
export default function NexusStockImport({ companyId }) {
  const [report, setReport] = useState(null);
  const [query, setQuery] = useState('');
  const [counted, setCounted] = useState({});
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);
  const cameraBusyRef = useRef(false);
  const [scanValue, setScanValue] = useState('');
  const [draftNotice, setDraftNotice] = useState('');
  const draftKey = companyId && report ? 'nexus-count-draft:' + companyId + ':' + report.items.length + ':' + report.items.reduce((h,p) => { const v=p.code+':'+p.quantity; for(let i=0;i<v.length;i++)h=(Math.imul(h,31)+v.charCodeAt(i))|0; return h; }, 7) : null;
  useEffect(() => {
    if (!draftKey) return;
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const draft = JSON.parse(saved);
        if (draft && typeof draft === 'object' && !Array.isArray(draft)) {
          setCounted(draft);
          setDraftNotice('Rascunho desta contagem recuperado neste navegador.');
        }
      }
    } catch { setDraftNotice('Não foi possível recuperar o rascunho local.'); }
  }, [draftKey]);
  useEffect(() => {
    if (!draftKey) return;
    try { localStorage.setItem(draftKey, JSON.stringify(counted)); }
    catch { setDraftNotice('Armazenamento local indisponível. Exporte a contagem para não perder os dados.'); }
  }, [draftKey, counted]);
  const clearDraft = () => {
    if (!draftKey || !window.confirm('Apagar as quantidades contadas deste relatório neste navegador?')) return;
    setCounted({});
    setDraftNotice('Rascunho de contagem limpo.');
  };
  const countedItems = report?.items.filter(p => counted[p.code] !== undefined && counted[p.code] !== '') || [];
  const divergentItems = countedItems.filter(p => Math.abs(Number(counted[p.code]) - p.quantity) > 0.00001);
  const stopCamera = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setScanning(false);
    if (scanner) {
      try { await scanner.stop(); } catch { /* already stopped */ }
      try { scanner.clear(); } catch { /* already cleared */ }
    }
  };
  useEffect(() => () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) scanner.stop().catch(() => {}).finally(() => { try { scanner.clear(); } catch {} });
  }, []);
  const load = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > 10 * 1024 * 1024) { setError('Arquivo maior que 10 MB.'); return; }
    try { const result = await readXpertFile(file); setReport(result); setCounted({}); setDraftNotice(''); }
    catch (e) { setError(e.message); }
  };
  const startCamera = async () => {
    if (cameraBusyRef.current || scanning) return;
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('A câmera exige HTTPS e permissão do navegador.');
      return;
    }
    cameraBusyRef.current = true;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const scanner = new Html5Qrcode('nexus-stock-reader', { verbose: false });
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 140 } },
        value => {
          setQuery(value);
          setScanValue(value);
          void stopCamera();
        },
        () => {}
      );
      if (scannerRef.current === scanner) setScanning(true);
    } catch (e) {
      await stopCamera();
      setError('Não foi possível iniciar a câmera. Verifique a permissão e tente novamente: ' + (e?.message || 'Erro desconhecido'));
    } finally {
      cameraBusyRef.current = false;
    }
  };
  const filtered = (report?.items || []).filter(p => [p.code,p.barcode,p.alternative_code,p.name].some(v => String(v).toLowerCase().includes(query.toLowerCase())));
  const exportCounts = () => {
    if (!report) return;
    const escape = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
    const rows = [['Código','Produto','Saldo XPERT','Contagem','Diferença'],...report.items.map(p => [p.code,p.name,p.quantity,counted[p.code] ?? '',counted[p.code] === undefined ? '' : Number(counted[p.code])-p.quantity])];
    const csv = '\uFEFF' + rows.map(row => row.map(escape).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a'); a.href=url; a.download='nexus-contagem.csv'; a.click(); URL.revokeObjectURL(url);
  };
  return <section style={{padding:24,color:'inherit',maxWidth:1150,margin:'auto'}}>
    <h2 style={{fontSize:24,fontWeight:700}}>Controle de Estoque — Importação XPERT</h2>
    <p>Importe o relatório de conferência para consultar produtos e realizar a contagem. Esta etapa não modifica o banco.</p>
    <div style={{display:'flex',gap:12,flexWrap:'wrap',margin:'20px 0'}}>
      <label style={{padding:12,border:'1px solid #777',borderRadius:10,cursor:'pointer'}}>Selecionar relatório CSV <input type="file" accept=".csv,text/csv" onChange={e=>load(e.target.files?.[0])} style={{display:'block',marginTop:8}} /></label>
      <button onClick={exportCounts} disabled={!report} style={{padding:12,border:'1px solid #777',borderRadius:10}}>Exportar contagem</button>
    </div>
    {error && <p role="alert" style={{color:'#ef4444'}}>{error}</p>}
    {draftNotice && <p role="status" style={{color:'#8ad9b1'}}>{draftNotice}</p>}
    {report && <>
      <p><strong>{report.items.length}</strong> produtos reconhecidos • {report.headers} cabeçalhos • {report.errors.length} avisos</p>
      <div style={{display:'flex',gap:12,flexWrap:'wrap',margin:'12px 0'}}>
        <div style={{padding:12,border:'1px solid #345344',borderRadius:10}}>Contados: <strong>{countedItems.length}</strong> / {report.items.length}</div>
        <div style={{padding:12,border:'1px solid #345344',borderRadius:10}}>Divergências: <strong>{divergentItems.length}</strong></div>
        <button type="button" onClick={clearDraft} style={{padding:12,border:'1px solid #777',borderRadius:10}}>Limpar rascunho</button>
      </div>
      <p style={{fontSize:12,opacity:.8}}>Rascunho salvo apenas neste navegador e separado por empresa e relatório. Para preservar ou compartilhar a contagem, exporte o CSV. Ainda não há sincronização com o Supabase.</p>
      {report.errors.length>0 && <details><summary>Ver avisos de importação</summary><ul>{report.errors.slice(0,30).map((x,i)=><li key={i}>{x}</li>)}</ul></details>}
      <div style={{display:'flex',gap:8,margin:'16px 0',flexWrap:'wrap'}}>
        <input aria-label="Pesquisar produto ou código de barras" placeholder="Código, barras ou descrição" value={query} onChange={e=>setQuery(e.target.value)} style={{padding:12,border:'1px solid #777',borderRadius:8,flex:'1 1 230px',color:'inherit',background:'transparent'}} />
        <button onClick={scanning?()=>{void stopCamera()}:startCamera} style={{padding:12,border:'1px solid #777',borderRadius:8}}>{scanning?'Fechar câmera':'Abrir câmera'}</button>
      </div>
      <div id="nexus-stock-reader" style={{width:'100%',maxWidth:420,display:scanning?'block':'block'}} />
      {scanValue && <p>Último código lido: {scanValue}</p>}
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>{['Código','Produto','Código de barras','Saldo XPERT','Contagem','Diferença'].map(t=><th key={t} style={{textAlign:'left',padding:10,borderBottom:'1px solid #777'}}>{t}</th>)}</tr></thead>
      <tbody>{filtered.slice(0,150).map(p=><tr key={p.code}><td style={{padding:8}}>{p.code}</td><td>{p.name}</td><td>{p.barcode}</td><td>{p.quantity}</td><td><input aria-label={`Contagem ${p.code}`} type="number" min="0" step="0.001" value={counted[p.code]??''} onChange={e=>setCounted(old=>({...old,[p.code]:e.target.value===''?undefined:e.target.value}))} style={{width:105,padding:8,border:'1px solid #777',borderRadius:6,color:'inherit',background:'transparent'}} /></td><td>{counted[p.code]===undefined?'—':(Number(counted[p.code])-p.quantity).toFixed(3)}</td></tr>)}</tbody></table></div>
      {filtered.length>150 && <p>Mostrando 150 de {filtered.length} resultados. Use a busca para localizar o produto.</p>}
    </>}
  </section>;
}
