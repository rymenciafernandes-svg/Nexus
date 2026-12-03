'use client';
import { useEffect, useRef, useState } from 'react';
import { readXpertFile } from '../../lib/xpertCsv';

/** Importação e contagem em memória. Não altera estoque nem envia arquivos ao servidor. */
export default function NexusStockImport() {
  const [report, setReport] = useState(null);
  const [query, setQuery] = useState('');
  const [counted, setCounted] = useState({});
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const readerRef = useRef(null);
  const runningRef = useRef(false);
  const [scanValue, setScanValue] = useState('');
  const stopCamera = () => { runningRef.current = false; streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; setScanning(false); };
  useEffect(() => () => { runningRef.current = false; streamRef.current?.getTracks().forEach(t => t.stop()); }, []);
  const load = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > 10 * 1024 * 1024) { setError('Arquivo maior que 10 MB.'); return; }
    try { const result = await readXpertFile(file); setReport(result); setCounted({}); }
    catch (e) { setError(e.message); }
  };
  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) { setError('A câmera exige HTTPS e permissão do navegador.'); return; }
    if (!('BarcodeDetector' in window)) { setError('Leitor automático indisponível neste navegador. Digite ou use um leitor USB no campo de busca.'); return; }
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      const detector = new window.BarcodeDetector({ formats: formats.filter(f => ['ean_13','ean_8','code_128','code_39','upc_a','upc_e','itf'].includes(f)) });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      streamRef.current = stream; runningRef.current = true; setScanning(true);
      await new Promise(resolve => setTimeout(resolve, 50));
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      const scan = async () => {
        if (!runningRef.current) return;
        try {
          if (videoRef.current?.readyState >= 2) {
            const results = await detector.detect(videoRef.current);
            if (results.length) { const value = results[0].rawValue; setQuery(value); setScanValue(value); stopCamera(); return; }
          }
        } catch { /* camera frame not ready */ }
        if (runningRef.current) readerRef.current = requestAnimationFrame(scan);
      };
      readerRef.current = requestAnimationFrame(scan);
    } catch (e) { stopCamera(); setError(`Não foi possível iniciar a câmera: ${e.message}`); }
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
    {report && <>
      <p><strong>{report.items.length}</strong> produtos reconhecidos • {report.headers} cabeçalhos • {report.errors.length} avisos</p>
      {report.errors.length>0 && <details><summary>Ver avisos de importação</summary><ul>{report.errors.slice(0,30).map((x,i)=><li key={i}>{x}</li>)}</ul></details>}
      <div style={{display:'flex',gap:8,margin:'16px 0',flexWrap:'wrap'}}>
        <input aria-label="Pesquisar produto ou código de barras" placeholder="Código, barras ou descrição" value={query} onChange={e=>setQuery(e.target.value)} style={{padding:12,border:'1px solid #777',borderRadius:8,flex:'1 1 230px',color:'inherit',background:'transparent'}} />
        <button onClick={scanning?stopCamera:startCamera} style={{padding:12,border:'1px solid #777',borderRadius:8}}>{scanning?'Fechar câmera':'Abrir câmera'}</button>
      </div>
      {scanning && <video ref={videoRef} playsInline muted style={{maxWidth:420,width:'100%',borderRadius:12}} />}
      {scanValue && <p>Último código lido: {scanValue}</p>}
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>{['Código','Produto','Código de barras','Saldo XPERT','Contagem','Diferença'].map(t=><th key={t} style={{textAlign:'left',padding:10,borderBottom:'1px solid #777'}}>{t}</th>)}</tr></thead>
      <tbody>{filtered.slice(0,150).map(p=><tr key={p.code}><td style={{padding:8}}>{p.code}</td><td>{p.name}</td><td>{p.barcode}</td><td>{p.quantity}</td><td><input aria-label={`Contagem ${p.code}`} type="number" min="0" step="0.001" value={counted[p.code]??''} onChange={e=>setCounted(old=>({...old,[p.code]:e.target.value===''?undefined:e.target.value}))} style={{width:105,padding:8,border:'1px solid #777',borderRadius:6,color:'inherit',background:'transparent'}} /></td><td>{counted[p.code]===undefined?'—':(Number(counted[p.code])-p.quantity).toFixed(3)}</td></tr>)}</tbody></table></div>
      {filtered.length>150 && <p>Mostrando 150 de {filtered.length} resultados. Use a busca para localizar o produto.</p>}
    </>}
  </section>;
}
