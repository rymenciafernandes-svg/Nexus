'use client';
import { useEffect, useRef, useState } from 'react';
import { readXpertFile } from '../../lib/xpertCsv';
import { supabase } from '../../lib/supabase';

/** Conferência XPERT: importação local, salvamento explícito e recuperação no Supabase. Não altera saldos. */
export default function NexusStockImport({ companyId, userId, mode, resumeRequest, onNavigate, visible }) {
  const [report, setReport] = useState(null);
  const [query, setQuery] = useState('');
  const [categoryFilter,setCategoryFilter]=useState('all');
  const [countFilter,setCountFilter]=useState('all');
  const [quantityEditor,setQuantityEditor]=useState(null);
  const [counted, setCounted] = useState({});
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);
  const cameraBusyRef = useRef(false);
  const [scanValue, setScanValue] = useState('');
  const [draftNotice, setDraftNotice] = useState('');
  const [reportName, setReportName] = useState('');
  const [fingerprint, setFingerprint] = useState('');
  const [remoteSession, setRemoteSession] = useState(null);
  const [saving, setSaving] = useState(false);
  const [remoteMessage, setRemoteMessage] = useState('');
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [history, setHistory] = useState([]);
  const [sector,setSector]=useState('');
  const [choosing,setChoosing]=useState(false);
  const lastResume=useRef(0);
  const reportPicker=useRef(null);
  const readOnly=Boolean(remoteSession && remoteSession.status!=='draft');
  const importing=mode==='import';
  const [publishing,setPublishing]=useState(false);
  const [groups,setGroups]=useState([]);
  const [targetGroup,setTargetGroup]=useState('');
  const [newGroupName,setNewGroupName]=useState('');
  const refreshGroups=async()=>{
    const {data,error:e}=await supabase.from('nexus_stock_report_groups').select('id,name,report_name,updated_at').eq('company_id',companyId).order('name');
    if(e)setError(e.message);else setGroups(data||[]);
  };
  useEffect(()=>{if(companyId&&visible)void refreshGroups();},[companyId,visible]);
  const publishReport=async()=>{
    if(publishing||!companyId||!report)return;
    const creating=targetGroup==='new';
    const target=groups.find(group=>group.id===targetGroup);
    const name=creating?newGroupName.trim():target?.name;
    if(!name||name.length<2||name.length>80){setError('Selecione um setor ou informe um nome com 2 a 80 caracteres.');return;}
    if(creating&&groups.some(group=>group.name.trim().toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR'))){
      setError('Esse setor já existe. Selecione-o na lista para substituir seu CSV.');return;
    }
    if(!report.items.length){setError('O CSV precisa conter pelo menos um produto.');return;}
    const action=creating?'Criar o setor '+name:'Substituir o relatório do setor '+name;
    if(!window.confirm(action+' com '+report.items.length+' produtos?'))return;
    setPublishing(true);setError('');setRemoteMessage('');
    try{
      const products=report.items.map(p=>({code:String(p.code),name:String(p.name),quantity:Number(p.quantity),category:p.category||'',barcode:p.barcode||''}));
      const {data,error:e}=await supabase.rpc('nexus_publish_stock_group',{p_company:companyId,p_group_name:name,p_report_name:reportName||'Relatório XPERT',p_products:products});
      if(e)throw e;
      await refreshGroups();
      if(creating){setTargetGroup('');setNewGroupName('');}
      setReport(null);setReportName('');
      setRemoteMessage(data+' produtos publicados no setor '+name+'. Outros setores foram preservados.');
    }catch(e){setError('Publicação do relatório: '+e.message)}finally{setPublishing(false)}
  };
  const fetchHistory = async () => {
    if (!companyId || !supabase) return;
    const {data,error:err}=await supabase.from('nexus_count_sessions').select('id,report_name,status,created_at,created_by').eq('company_id',companyId).order('updated_at',{ascending:false}).order('id').limit(20);
    if(err) {setError('Histórico: '+err.message);return;}
    setHistory(data||[]);
  };
  useEffect(()=>{if(!importing&&visible)void fetchHistory();},[companyId,importing,visible]);
  const openSession = async (id) => {
    if (!supabase || !companyId) return;
    setLoadingRemote(true);setError('');setRemoteMessage('');
    try {
      const {data:session,error:e1}=await supabase.from('nexus_count_sessions').select('id,company_id,report_name,report_fingerprint,status,created_by').eq('id',id).eq('company_id',companyId).single();
      if(e1)throw e1;
      const rows=[];
      for(let from=0;;from+=500){
        const {data,error:e2}=await supabase.from('nexus_count_lines').select('code,name,barcode,expected_quantity,counted_quantity').eq('company_id',companyId).eq('session_id',id).order('code').range(from,from+499);
        if(e2)throw e2;
        rows.push(...(data||[]));
        if(!data||data.length<500)break;
      }
      if(!rows.length)throw new Error('Esta conferência ainda não possui produtos salvos.');
      setChoosing(false);setQuery('');setScanValue('');setCategoryFilter('all');setCountFilter('all');setQuantityEditor(null);setReport({items:rows.map(x=>({code:x.code,name:x.name,barcode:x.barcode||'',alternative_code:'',quantity:Number(x.expected_quantity)})),headers:1,errors:[]});
      setCounted(Object.fromEntries(rows.filter(x=>x.counted_quantity!==null).map(x=>[x.code,String(x.counted_quantity)])));
      setReportName(session.report_name);
      setFingerprint(session.report_fingerprint);
      setRemoteSession(session);
      setRemoteMessage('Conferência recuperada do Supabase.');
    }catch(e){setError(e.message||'Falha ao abrir conferência.');}
    finally{setLoadingRemote(false);}
  };
  useEffect(()=>{
    if(importing||!visible||!resumeRequest||lastResume.current===resumeRequest)return;
    lastResume.current=resumeRequest;
    void (async()=>{
      setLoadingRemote(true);
      try {
        const {data,error}=await supabase.from('nexus_count_sessions').select('id').eq('company_id',companyId).eq('status','draft').order('updated_at',{ascending:false}).order('id').limit(1).maybeSingle();
        if(error)throw error;
        if(data)await openSession(data.id);
        else setRemoteMessage('Nenhuma contagem em andamento. Escolha um setor para começar.');
      }catch(e){setError(e.message)}
      finally{setLoadingRemote(false)}
    })();
  },[companyId,importing,resumeRequest,visible]);

  async function startFromSector(){
    if(!sector||loadingRemote||saving)return;
    const group=groups.find(g=>g.id===sector);
    if(!group)return;
    setLoadingRemote(true);setError('');
    try {
      const items=[];
      for(let from=0;;from+=500){
        const {data,error}=await supabase.from('nexus_stock_items').select('code,name,category,barcode,quantity').eq('company_id',companyId).eq('report_group_id',group.id).eq('active',true).order('code').order('id').range(from,from+499);
        if(error)throw error;
        items.push(...data);
        if(data.length<500)break;
      }
      if(!items.length)throw Error('Este setor está sem produtos ativos. Atualize o relatório XPERT.');
      setReport({items:items.map(p=>({...p,quantity:Number(p.quantity)})),headers:0,errors:[]});
      setFingerprint(crypto.randomUUID());setReportName(group.name+' · '+(group.report_name||'Relatório XPERT'));
      setRemoteSession(null);setCounted({});setQuery('');setScanValue('');setQuantityEditor(null);setCategoryFilter('all');setCountFilter('all');setDraftNotice('');setChoosing(false);
      setRemoteMessage('Contagem iniciada com o relatório salvo de '+group.name+'.');
    }catch(e){setError(e.message)}
    finally{setLoadingRemote(false)}
  }
  const saveRemote = async () => {
    if(!report||!companyId||!supabase||saving)return;
    if(readOnly){setError('Conferência encerrada: não pode ser editada.');return;}
    if(!fingerprint){setError('Aguarde a identificação do relatório antes de salvar.');return;}
    setSaving(true);setError('');setRemoteMessage('');
    try {
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user)throw new Error('Sessão expirada. Entre novamente.');
      let session=remoteSession;
      if(!session){
        const {data:existing,error:lookupError}=await supabase.from('nexus_count_sessions').select('id,company_id,report_name,report_fingerprint,status,created_by').eq('company_id',companyId).eq('created_by',user.id).eq('report_fingerprint',fingerprint).neq('status','archived').maybeSingle();
        if(lookupError)throw lookupError;
        if(existing)session=existing;
        else {
          const {data:created,error:createError}=await supabase.from('nexus_count_sessions').insert({company_id:companyId,created_by:user.id,report_name:reportName||'Relatório XPERT',report_fingerprint:fingerprint}).select('id,company_id,report_name,report_fingerprint,status,created_by').single();
          if(createError)throw createError;
          session=created;
        }
      }
      if(session.status!=='draft')throw new Error('Já existe uma conferência encerrada para este relatório. Ela não pode ser sobrescrita.');
      const {count:existingCount,error:countError}=await supabase.from('nexus_count_lines').select('id',{count:'exact',head:true}).eq('session_id',session.id).eq('company_id',companyId);
      if(countError)throw countError;
      if(!existingCount){
        for(let i=0;i<report.items.length;i+=100){
          const batch=report.items.slice(i,i+100).map(x=>({company_id:companyId,session_id:session.id,code:x.code,name:x.name.slice(0,255),barcode:x.barcode||null,expected_quantity:x.quantity,counted_quantity:null}));
          const {error:insertError}=await supabase.from('nexus_count_lines').insert(batch);
          if(insertError)throw insertError;
        }
      }else if(existingCount!==report.items.length){
        throw new Error('A conferência no banco está incompleta. Nenhuma quantidade foi sobrescrita. Confira antes de continuar.');
      }
      const changes=report.items.filter(x=>counted[x.code]!==undefined&&counted[x.code]!==''&&Number.isFinite(Number(counted[x.code]))&&Number(counted[x.code])>=0);
      for(let i=0;i<changes.length;i+=10){
        const results=await Promise.all(changes.slice(i,i+10).map(x=>supabase.from('nexus_count_lines').update({counted_quantity:Number(counted[x.code])}).eq('company_id',companyId).eq('session_id',session.id).eq('code',x.code).select('id')));
        const failed=results.find(x=>x.error||!x.data?.length);
        if(failed)throw new Error(failed.error?.message||'Uma contagem não pôde ser atualizada.');
      }
      await supabase.from('nexus_count_sessions').update({updated_at:new Date().toISOString()}).eq('id',session.id).eq('company_id',companyId).eq('status','draft');
      setRemoteSession(session);
      setRemoteMessage('Conferência salva no Supabase: '+changes.length+' produtos contados.');
      await fetchHistory();
    }catch(e){setError('Salvamento: '+(e.message||'Erro desconhecido')+'. Seu rascunho local continua disponível.');}
    finally{setSaving(false);}
  };
  const closeRemote = async () => {
    if(!remoteSession||readOnly||saving||!window.confirm('Encerrar esta conferência? Depois disso, não será possível editá-la.'))return;
    setSaving(true);setError('');
    const {data,error:e}=await supabase.from('nexus_count_sessions').update({status:'closed'}).eq('id',remoteSession.id).eq('company_id',companyId).eq('status','draft').select('id,status').single();
    if(e)setError(e.message);
    else{setRemoteSession(x=>({...x,status:data.status}));setRemoteMessage('Conferência encerrada. Nenhum saldo foi modificado.');await fetchHistory();}
    setSaving(false);
  };
  const archiveCount = async ({id,report_name}) => {
    if(saving||loadingRemote||!window.confirm('Arquivar a conferência "'+report_name+'"? Ela sairá da lista em andamento e ficará disponível para consulta no histórico.'))return;
    setSaving(true);setError('');setRemoteMessage('');
    try {
      const {data,error}=await supabase.from('nexus_count_sessions').update({status:'archived',updated_at:new Date().toISOString()})
        .eq('company_id',companyId).eq('id',id).eq('created_by',userId).eq('status','draft').select('id').maybeSingle();
      if(error)throw error;
      if(!data)throw new Error('A conferência mudou ou você não tem permissão para arquivá-la.');
      setHistory(old=>old.map(item=>item.id===id?{...item,status:'archived'}:item));
      setRemoteSession(old=>old?.id===id?{...old,status:'archived'}:old);
      setRemoteMessage('Conferência arquivada.');
    }catch(e){setError(e.message)}
    finally{setSaving(false)}
  };
  const draftKey = companyId && report ? 'nexus-count-draft:' + companyId + ':' + report.items.length + ':' + report.items.reduce((h,p) => { const v=p.code+':'+p.quantity; for(let i=0;i<v.length;i++)h=(Math.imul(h,31)+v.charCodeAt(i))|0; return h; }, 7) : null;
  useEffect(() => {
    if (!draftKey || remoteSession) return;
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
  }, [draftKey, remoteSession]);
  useEffect(() => {
    if (!draftKey || readOnly) return;
    try { localStorage.setItem(draftKey, JSON.stringify(counted)); }
    catch { setDraftNotice('Armazenamento local indisponível. Exporte a contagem para não perder os dados.'); }
  }, [draftKey, counted, readOnly]);
  const clearDraft = () => {
    if (!draftKey || readOnly || !window.confirm('Apagar as quantidades contadas deste relatório neste navegador?')) return;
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
    try {
      const result = await readXpertFile(file);
      const raw = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256',raw);
      const hash = [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
      setReport(result);setCounted({});setCategoryFilter('all');setCountFilter('all');setQuantityEditor(null);setDraftNotice('');setRemoteMessage('');
      setReportName(file.name);setFingerprint(hash);setRemoteSession(null);setChoosing(false);setQuery('');
    }
    catch (e) { setError(e.message); }
  };
  useEffect(()=>{if(!visible&&scannerRef.current)void stopCamera();},[visible]);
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
  const categories=[...new Set((report?.items||[]).map(p=>p.category||'Sem categoria'))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const filtered = (report?.items || []).filter(p =>
    (categoryFilter==='all'||(p.category||'Sem categoria')===categoryFilter) &&
    (countFilter==='all'||(countFilter==='pending'&&(counted[p.code]===undefined||counted[p.code]===''))||(countFilter==='counted'&&counted[p.code]!==undefined&&counted[p.code]!=='')||(countFilter==='divergent'&&counted[p.code]!==undefined&&counted[p.code]!==''&&Math.abs(Number(counted[p.code])-p.quantity)>0.00001)) &&
    [p.code,p.barcode,p.alternative_code,p.name].some(v=>String(v).toLowerCase().includes(query.toLowerCase()))
  );
  const setQuantity=(code,value)=>setCounted(old=>({...old,[code]:value===''?undefined:String(value)}));
  const openQuantityEditor=p=>{if(readOnly)return;setQuantityEditor({code:p.code,name:p.name,value:counted[p.code]??''})};
  const saveQuantityEditor=e=>{e.preventDefault();if(!quantityEditor)return;const value=Number(quantityEditor.value);if(quantityEditor.value===''||!Number.isFinite(value)||value<0){setError('Informe uma quantidade válida.');return;}setQuantity(quantityEditor.code,quantityEditor.value);setQuantityEditor(null);setError('')};
  const exportCounts = () => {
    if (!report) return;
    const escape = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
    const rows = [['Código','Produto','Saldo XPERT','Contagem','Diferença'],...report.items.map(p => [p.code,p.name,p.quantity,counted[p.code] ?? '',counted[p.code] === undefined ? '' : Number(counted[p.code])-p.quantity])];
    const csv = '\uFEFF' + rows.map(row => row.map(escape).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a'); a.href=url; a.download='nexus-contagem.csv'; a.click(); URL.revokeObjectURL(url);
  };
  const filePicker=<label className="block w-full rounded-lg border border-[var(--nx-control)] p-3">
    <span className="block font-medium">Selecionar relatório CSV</span>
    <input ref={importing?reportPicker:undefined} className="mt-2 block w-full text-sm" type="file" accept=".csv,text/csv"
      onChange={e=>{const file=e.target.files?.[0];e.target.value='';void load(file)}}/>
    {reportName&&importing&&<span className="small mt-2 block break-words">{reportName}</span>}
  </label>;
  const statusLabel={archived:'Arquivada',closed:'Encerrada',draft:'Em andamento'};
  return <section className="nexus-stock-mobile" style={{color:'inherit',maxWidth:1150,margin:'auto',minWidth:0}}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-2xl font-bold">{importing?'Importar Relatórios XPERT':'Contagem de Estoque'}</h2>
      <button className="secondary" onClick={()=>onNavigate(importing?'stock':'stock-import')}>{importing?'Ir para contagem':'Importar relatório XPERT'}</button>
    </div>
    {importing ? <>
      {filePicker}
    <div className="panel" style={{marginTop:16,padding:16}}>
      <h3 style={{fontWeight:700}}>Relatórios por setor</h3>
      <p style={{fontSize:12,opacity:.8}}>Você pode manter Posto e Conveniência ao mesmo tempo. Um novo arquivo substitui apenas os produtos do setor escolhido. Os demais permanecem salvos.</p>
      <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:12}}>
        <label className="block w-full sm:max-w-sm">Setor do relatório
          <select aria-label="Setor do relatório" className="field mt-1" value={targetGroup} disabled={publishing} onChange={e=>{setTargetGroup(e.target.value);setError('')}}>
            <option value="">Selecione um setor</option>
            <option value="new">Criar novo setor</option>
            {groups.map(group=><option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </label>
        {targetGroup==='new'&&<label className="block w-full sm:max-w-sm">Nome do novo setor
          <input className="field mt-1" placeholder="Ex.: Gasolina ou Conveniência" maxLength={80} value={newGroupName} disabled={publishing} onChange={e=>setNewGroupName(e.target.value)}/>
        </label>}
      </div>
      <p style={{fontSize:12,opacity:.8,marginTop:8}}>O Nexus identifica automaticamente as categorias presentes no CSV. Se o arquivo não trouxer essa informação, as categorias já salvas serão preservadas.</p>
      {report&&<p style={{fontSize:12,opacity:.8,marginTop:8}}>Códigos de barras presentes no arquivo: {report.items.filter(x=>x.barcode).length} de {report.items.length}. Se o XPERT não os exportar, o Nexus não poderá preenchê-los automaticamente.</p>}
      {report&&<p style={{fontSize:12,opacity:.8,marginTop:8}}>Categorias identificadas no arquivo: {[...new Set(report.items.map(x=>x.category).filter(Boolean))].join(', ')||'Nenhuma — o arquivo não informa categorias.'}</p>}
      <button className="primary" style={{marginTop:12}} disabled={!report?.items.length||!targetGroup||publishing||(targetGroup==='new'&&newGroupName.trim().length<2)} onClick={publishReport}>{publishing?'Publicando...':targetGroup==='new'?'Criar setor e importar CSV':'Publicar CSV no setor'}</button>
      <div style={{marginTop:12}}>{groups.length?groups.map(g=><div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--nx-line)] py-3" key={g.id}><p>{g.name}: {g.report_name||'Sem relatório'} · {new Date(g.updated_at).toLocaleString('pt-BR')}</p><button type="button" className="secondary" disabled={publishing} onClick={()=>{setTargetGroup(g.id);setReport(null);setReportName('');reportPicker.current?.click()}}>Substituir CSV</button></div>):<p>Nenhum setor cadastrado.</p>}</div>
    </div>
    </> : <>
      <div className="panel mb-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{report?reportName:'Contagens em andamento'}</strong><button type="button" className="primary" disabled={loadingRemote||saving} onClick={()=>setChoosing(v=>!v)}>Nova contagem</button></div>
        {loadingRemote&&<p role="status">Carregando contagem…</p>}
        {(!report||readOnly)&&history.filter(x=>x.status==='draft').map(x=><div key={x.id} className="flex flex-wrap gap-2">
          <button className="secondary min-w-0 flex-1 text-left" disabled={loadingRemote||saving} onClick={()=>openSession(x.id)}>{x.report_name} · Continuar</button>
          {x.created_by===userId&&<button type="button" className="secondary text-amber-200" disabled={loadingRemote||saving} onClick={()=>archiveCount(x)} aria-label={'Arquivar '+x.report_name}>Arquivar</button>}
        </div>)}
        {!report&&!loadingRemote&&!history.some(x=>x.status==='draft')&&<p className="small">Nenhuma contagem em andamento.</p>}
        {choosing&&<div className="space-y-2"><label>Setor<select className="field" value={sector} onChange={e=>setSector(e.target.value)}><option value="">Selecione um setor</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label><button className="secondary" disabled={!sector||loadingRemote||saving} onClick={()=>{if(!report||confirm('Abrir outra contagem? Salve as alterações atuais antes de trocar.'))void startFromSector()}}>Usar relatório salvo</button><details className="pt-2"><summary className="cursor-pointer">Usar outro CSV nesta contagem</summary><div className="mt-3">
          {filePicker}
        </div></details></div>}
      </div>
    {report&&<div className="stock-file-actions" style={{display:'flex',gap:12,flexWrap:'wrap',margin:'20px 0'}}>
      <button onClick={saveRemote} disabled={!report||saving||loadingRemote||readOnly} style={{padding:12,border:'1px solid var(--nx-shine)',borderRadius:10}}>{saving?'Salvando...':'Salvar no Supabase'}</button>
      {remoteSession?.status==='draft'&&<button onClick={closeRemote} disabled={saving} style={{padding:12,border:'1px solid #777',borderRadius:10}}>Encerrar conferência</button>}
      {remoteSession?.status==='draft'&&remoteSession.created_by===userId&&<button className="secondary text-amber-200" disabled={saving||loadingRemote} onClick={()=>archiveCount(remoteSession)}>Arquivar conferência</button>}
      <button onClick={exportCounts} disabled={!report} style={{padding:12,border:'1px solid #777',borderRadius:10}}>Exportar contagem</button>
    </div>}
    </>}
    {error && <p role="alert" style={{color:'#ef4444'}}>{error}</p>}
    {remoteMessage&&<p role="status" style={{color:'var(--nx-shine)'}}>{remoteMessage}</p>}
    {!importing&&remoteSession&&<p style={{fontSize:12}}>Situação no Supabase: <strong>{statusLabel[remoteSession.status]}</strong></p>}
    {!importing&&<details style={{margin:'12px 0'}}><summary>Histórico de conferências no Supabase ({history.length})</summary>{history.length===0?<p>Nenhuma conferência salva.</p>:<ul>{history.map(x=><li key={x.id} style={{padding:6}}><button type="button" disabled={loadingRemote||saving} onClick={()=>openSession(x.id)} style={{textDecoration:'underline'}}>{x.report_name} — {new Date(x.created_at).toLocaleString('pt-BR')} — {statusLabel[x.status]}</button></li>)}</ul>}</details>}
    {draftNotice && <p role="status" style={{color:'var(--nx-shine)'}}>{draftNotice}</p>}
    {!importing && report && <>
      <p><strong>{report.items.length}</strong> produtos reconhecidos • {report.headers} cabeçalhos • {report.errors.length} avisos</p>
      <div style={{display:'flex',gap:12,flexWrap:'wrap',margin:'12px 0'}}>
        <div style={{padding:12,border:'1px solid var(--nx-outline)',borderRadius:10}}>Contados: <strong>{countedItems.length}</strong> / {report.items.length}</div>
        <div style={{padding:12,border:'1px solid var(--nx-outline)',borderRadius:10}}>Divergências: <strong>{divergentItems.length}</strong></div>
        <button type="button" disabled={readOnly} onClick={clearDraft} style={{padding:12,border:'1px solid #777',borderRadius:10}}>Limpar rascunho</button>
      </div>
      <p style={{fontSize:12,opacity:.8}}>O rascunho é salvo neste navegador. Clique em Salvar no Supabase para sincronizar a conferência; a contagem não altera saldos. Uma conferência encerrada é somente leitura.</p>
      {report.errors.length>0 && <details><summary>Ver avisos de importação</summary><ul>{report.errors.slice(0,30).map((x,i)=><li key={i}>{x}</li>)}</ul></details>}
      <div style={{display:'flex',gap:8,margin:'16px 0',flexWrap:'wrap'}}>
        <input aria-label="Pesquisar produto ou código de barras" placeholder="Código, barras ou descrição" value={query} onChange={e=>setQuery(e.target.value)} style={{padding:12,border:'1px solid #777',borderRadius:8,flex:'1 1 230px',color:'inherit',background:'transparent'}} />
        <button onClick={scanning?()=>{void stopCamera()}:startCamera} style={{padding:12,border:'1px solid #777',borderRadius:8}}>{scanning?'Fechar câmera':'Abrir câmera'}</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-3"><label className="text-sm">Categoria<select className="field mt-1 w-full" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="all">Todas as categorias</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></label><label className="text-sm">Situação da contagem<select className="field mt-1 w-full" value={countFilter} onChange={e=>setCountFilter(e.target.value)}><option value="all">Todos os produtos</option><option value="pending">Pendentes</option><option value="counted">Contados</option><option value="divergent">Com divergência</option></select></label></div>
      <div id="nexus-stock-reader" style={{width:'100%',maxWidth:420,display:scanning?'block':'block'}} />
      {scanValue && <p>Último código lido: {scanValue}</p>}
      <div className="stock-desktop-table" style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>{['Código','Produto','Código de barras','Saldo XPERT','Contagem','Diferença','Ações'].map(t=><th key={t} style={{textAlign:'left',padding:10,borderBottom:'1px solid #777'}}>{t}</th>)}</tr></thead>
      <tbody>{filtered.slice(0,150).map(p=><tr key={p.code}><td style={{padding:8}}>{p.code}</td><td>{p.name}</td><td>{p.barcode}</td><td>{p.quantity}</td><td><input aria-label={`Contagem ${p.code}`} type="number" min="0" step="0.001" value={counted[p.code]??''} disabled={readOnly} onChange={e=>setCounted(old=>({...old,[p.code]:e.target.value===''?undefined:e.target.value}))} style={{width:105,padding:8,border:'1px solid #777',borderRadius:6,color:'inherit',background:'transparent'}} /></td><td>{counted[p.code]===undefined?'—':(Number(counted[p.code])-p.quantity).toFixed(3)}</td><td><button type="button" className="secondary !px-3 !py-2 text-xs" disabled={readOnly} onClick={()=>openQuantityEditor(p)}>Informar quantidade</button></td></tr>)}</tbody></table></div>
      <div className="stock-mobile-cards space-y-3">{filtered.slice(0,150).map(p=><article key={p.code} className="panel !p-3 space-y-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="small">Código {p.code}</p><h3 className="font-semibold break-words">{p.name}</h3>{p.barcode&&<p className="small break-all">Barras: {p.barcode}</p>}</div><span className="text-xs shrink-0">Saldo: {p.quantity}</span></div><div className="grid grid-cols-2 gap-2"><label className="text-sm">Contagem<input aria-label={`Contagem ${p.code}`} type="number" min="0" step="0.001" className="field mt-1 w-full" value={counted[p.code]??''} disabled={readOnly} onChange={e=>setCounted(old=>({...old,[p.code]:e.target.value===''?undefined:e.target.value}))}/></label><div className="text-sm">Diferença<p className="mt-2 font-semibold">{counted[p.code]===undefined?'—':(Number(counted[p.code])-p.quantity).toFixed(3)}</p></div></div><button type="button" className="secondary w-full" disabled={readOnly} onClick={()=>openQuantityEditor(p)}>Informar quantidade</button></article>)}</div>
      {quantityEditor&&<div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4" role="presentation" onClick={()=>setQuantityEditor(null)}><form role="dialog" aria-modal="true" aria-label="Informar quantidade contada" className="panel w-full max-w-md space-y-4" onClick={e=>e.stopPropagation()} onSubmit={saveQuantityEditor}><h3 className="font-semibold text-lg">Contagem de produto</h3><p className="small">{quantityEditor.name}</p><label className="block text-sm">Quantidade encontrada<input autoFocus required type="number" min="0" step="0.001" className="field mt-2 w-full" value={quantityEditor.value} onChange={e=>setQuantityEditor(x=>({...x,value:e.target.value}))}/></label><div className="flex justify-end gap-2"><button type="button" className="secondary" onClick={()=>setQuantityEditor(null)}>Cancelar</button><button type="submit" className="primary">Confirmar</button></div></form></div>}
      {filtered.length>150 && <p>Mostrando 150 de {filtered.length} resultados. Use a busca para localizar o produto.</p>}
    </>}
    <style jsx>{` .nexus-stock-mobile{padding:24px} .stock-mobile-cards{display:none} @media(max-width:640px){.nexus-stock-mobile{padding:12px 2px}.nexus-stock-mobile h2{font-size:21px!important;line-height:1.3}.nexus-stock-mobile .panel{min-width:0;overflow-wrap:anywhere}.stock-file-actions{display:grid!important;grid-template-columns:1fr 1fr;gap:8px!important}.stock-file-actions>*{min-width:0;width:100%;text-align:center}.stock-file-picker{grid-column:1/-1;text-align:left!important}.stock-file-picker input{max-width:100%;font-size:12px}.stock-desktop-table{display:none}.stock-mobile-cards{display:block}.nexus-stock-mobile select,.nexus-stock-mobile input{max-width:100%;min-width:0}.nexus-stock-mobile button{white-space:normal}.nexus-stock-mobile details{overflow-wrap:anywhere}} `}</style>
  </section>;
}
