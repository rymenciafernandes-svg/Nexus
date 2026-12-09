'use client';
import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';

export default function NexusStockReports({companyId}){
  const [sessions,setSessions]=useState([]);
  const [selected,setSelected]=useState(null);
  const [lines,setLines]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [filter,setFilter]=useState('all');
  useEffect(()=>{
    let cancelled=false;
    setSelected(null);setLines([]);setSessions([]);setError('');
    if(!companyId||!supabase)return;
    (async()=>{
      const {data,error:e}=await supabase.from('nexus_count_sessions')
        .select('id,report_name,status,created_at,created_by')
        .eq('company_id',companyId).order('created_at',{ascending:false}).limit(100);
      if(cancelled)return;
      if(e)setError('Não foi possível carregar as conferências: '+e.message);
      else setSessions(data||[]);
    })();
    return()=>{cancelled=true};
  },[companyId]);
  const open=async(session)=>{
    setSelected(session);setLines([]);setBusy(true);setError('');
    try{
      const all=[];
      for(let start=0;;start+=500){
        const {data,error:e}=await supabase.from('nexus_count_lines')
          .select('code,name,barcode,expected_quantity,counted_quantity')
          .eq('company_id',companyId).eq('session_id',session.id)
          .order('code').range(start,start+499);
        if(e)throw e;
        all.push(...(data||[]));
        if((data||[]).length<500)break;
      }
      setLines(all);
    }catch(e){setError(e.message||'Falha ao carregar os produtos.');}
    finally{setBusy(false);}
  };
  const counted=lines.filter(x=>x.counted_quantity!==null);
  const divergent=counted.filter(x=>Math.abs(Number(x.counted_quantity)-Number(x.expected_quantity))>0.00001);
  const visible=lines.filter(x=>filter==='all'||(filter==='counted'&&x.counted_quantity!==null)||(filter==='divergent'&&x.counted_quantity!==null&&Math.abs(Number(x.counted_quantity)-Number(x.expected_quantity))>0.00001)||(filter==='pending'&&x.counted_quantity===null));
  const exportCsv=()=>{
    if(!selected||!lines.length)return;
    const quote=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
    const rows=[['Código','Produto','Código de barras','Saldo XPERT','Contagem','Diferença','Situação'],...visible.map(x=>[x.code,x.name,x.barcode||'',x.expected_quantity,x.counted_quantity??'',x.counted_quantity===null?'':Number(x.counted_quantity)-Number(x.expected_quantity),x.counted_quantity===null?'Pendente':Number(x.counted_quantity)===Number(x.expected_quantity)?'Conferido':'Divergente'])];
    const blob=new Blob(['\uFEFF'+rows.map(row=>row.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='nexus-relatorio-contagem.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  return <section className="space-y-5">
    <div className="panel"><h2 className="text-xl font-semibold">Relatórios de Estoque</h2><p className="small mt-2">Consulte conferências XPERT salvas no Supabase, visualize divergências e exporte os resultados. Nenhum saldo oficial é alterado.</p></div>
    {error&&<p role="alert" className="text-red-300">{error}</p>}
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="panel lg:col-span-1"><h3 className="font-semibold mb-3">Conferências ({sessions.length})</h3>
        {sessions.length===0?<p className="small">Nenhuma conferência encontrada. Salve uma contagem na aba Contagem de Estoque.</p>:<div className="space-y-2 max-h-[520px] overflow-auto">{sessions.map(s=><button key={s.id} onClick={()=>open(s)} className={'w-full text-left rounded-lg border p-3 '+(selected?.id===s.id?'border-nexus-500':'border-[var(--nx-line)]')}><div className="font-medium break-all">{s.report_name}</div><div className="small">{new Date(s.created_at).toLocaleString('pt-BR')} · {s.status==='archived'?'Arquivada':s.status==='closed'?'Encerrada':'Em andamento'}</div></button>)}</div>}
      </div>
      <div className="panel lg:col-span-2">{!selected?<p className="small">Selecione uma conferência para visualizar o relatório.</p>:busy?<p className="small">Carregando relatório...</p>:<>
        <div className="flex items-center justify-between gap-3 flex-wrap"><div><h3 className="font-semibold break-all">{selected.report_name}</h3><p className="small">{selected.status==='archived'?'Arquivada':selected.status==='closed'?'Encerrada':'Em andamento'}</p></div><button className="secondary" onClick={exportCsv} disabled={!lines.length}>Exportar CSV</button></div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5 mb-5">{[['Produtos',lines.length],['Contados',counted.length],['Pendentes',lines.length-counted.length],['Divergências',divergent.length]].map(([name,value])=><div key={name} className="rounded-lg border border-[var(--nx-line)] p-3"><p className="small">{name}</p><p className="text-xl font-bold mt-1">{value}</p></div>)}</div>
        <label className="block text-sm mb-3">Filtrar produtos<select className="field mt-1" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todos</option><option value="counted">Contados</option><option value="pending">Pendentes</option><option value="divergent">Divergentes</option></select></label>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Código','Produto','Saldo XPERT','Contagem','Diferença'].map(x=><th key={x} className="text-left p-2 border-b border-[var(--nx-line)]">{x}</th>)}</tr></thead><tbody>{visible.slice(0,200).map(x=><tr key={x.code}><td className="p-2">{x.code}</td><td className="p-2">{x.name}</td><td className="p-2">{x.expected_quantity}</td><td className="p-2">{x.counted_quantity??'—'}</td><td className="p-2">{x.counted_quantity===null?'—':(Number(x.counted_quantity)-Number(x.expected_quantity)).toFixed(3)}</td></tr>)}</tbody></table></div>
        {visible.length>200&&<p className="small mt-3">Exibindo 200 de {visible.length} produtos. A exportação inclui todos os resultados filtrados.</p>}
      </>}</div>
    </div>
  </section>;
}
