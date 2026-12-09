'use client';
import {useEffect,useState} from 'react';
import {MessageCircle,Send,Users,Paperclip,RotateCcw} from 'lucide-react';
import {supabase} from '../../lib/supabase';
const trim=v=>String(v||'').trim();
const whatsappNumber=value=>{
 const digits=String(value||'').replace(/\D/g,'');
 if(digits.length<10||digits.length>15)return '';
 return digits.startsWith('55')?digits:'55'+digits;
};
function parse(text){let rows=[],row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(cell);cell=''}else if((c==='\r'||c==='\n')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>trim(v)))rows.push(row);row=[];cell=''}else cell+=c}row.push(cell);if(row.some(v=>trim(v)))rows.push(row);return rows}
export default function NexusCustomerRegistry({companyId}){
 const [rows,setRows]=useState([]),[preview,setPreview]=useState([]),[search,setSearch]=useState(''),[selected,setSelected]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[selectedIds,setSelectedIds]=useState([]),[message,setMessage]=useState(''),[attachment,setAttachment]=useState(null),[sendIndex,setSendIndex]=useState(0);
 const load=async()=>{let all=[];for(let from=0;from<10000;from+=1000){const r=await supabase.from('nexus_customer_registry').select('*').eq('company_id',companyId).order('external_code').range(from,from+999);if(r.error)throw r.error;all.push(...(r.data||[]));if((r.data||[]).length<1000)break}setRows(all)};
 useEffect(()=>{let mounted=true;setRows([]);setSelected(null);setPreview([]);setLoading(true);load().catch(e=>{if(mounted)setError(e.message)}).finally(()=>{if(mounted)setLoading(false)});return()=>{mounted=false}},[companyId]);
 const pick=async e=>{const f=e.target.files?.[0];if(!f)return;setError('');setNotice('');try{const data=parse((await f.text()).replace(/^\uFEFF/,''));if(!data.some(r=>r[1]==='Entidade'&&r[4]==='CNPJ/CPF'))throw Error('Arquivo inválido: esperado Relatório de Clientes com coluna Entidade e CNPJ/CPF.');const records=data.filter(r=>/^\d+$/.test(trim(r[0]))&&trim(r[3])).map(r=>({external_code:trim(r[0]),name:trim(r[3]),tax_id:trim(r[4]),address:trim(r[5]),city:trim(r[8]),birth_date:trim(r[13]),phone:trim(r[15]),fax:trim(r[17]),mobile:trim(r[20])}));if(!records.length)throw Error('Nenhum cliente encontrado.');setPreview(records)}catch(err){setPreview([]);setError(err.message)}};
 const upload=async()=>{if(busy)return;setBusy(true);setError('');setNotice('');try{for(let i=0;i<preview.length;i+=100){const r=await supabase.from('nexus_customer_registry').upsert(preview.slice(i,i+100).map(x=>({...x,company_id:companyId,updated_at:new Date().toISOString()})),{onConflict:'company_id,external_code'});if(r.error)throw r.error}await load();setPreview([]);setNotice('Relatório importado. Clientes atualizados pelo código, sem duplicar cadastros.')}catch(err){setError(err.message)}finally{setBusy(false)}};
 const shown=rows.filter(x=>[x.external_code,x.name,x.tax_id,x.city].join(' ').toLowerCase().includes(search.toLowerCase()));
 const sendable=shown.filter(x=>whatsappNumber(x.mobile));
 const recipients=selectedIds.map(id=>rows.find(x=>x.id===id)).filter(x=>x&&whatsappNumber(x.mobile));
 const whatsappLink=client=>{
  const text=message.trim().replaceAll('{nome}',client.name||'').replaceAll('{cidade}',client.city||'').replaceAll('{codigo}',client.external_code||'');
  return 'https://wa.me/'+whatsappNumber(client.mobile)+(text?'?text='+encodeURIComponent(text):'');
 };
 const openNext=()=>{const client=recipients[sendIndex];if(!client)return;window.open(whatsappLink(client),'_blank','noopener,noreferrer');setSendIndex(current=>current+1)};
 return <section className="space-y-5"><div className="panel"><h2 className="text-xl font-semibold">Relatório Analítico de Clientes</h2><p className="small mt-2">Consulte dados cadastrais do relatório de clientes. A importação não altera os clientes do faturamento nem cria notas ou vencimentos.</p></div>{error&&<p role="alert" className="text-red-300">{error}</p>}{notice&&<p role="status" className="text-nexus-300">{notice}</p>}
 <div className="panel space-y-3"><h3 className="font-semibold">Importar relatório de clientes</h3><input type="file" accept=".csv,text/csv" className="field w-full" onChange={pick}/>{preview.length>0&&<><p className="small">{preview.length} clientes identificados. Confira os dados antes de salvar.</p>{preview.slice(0,3).map(x=><p key={x.external_code} className="small">{x.external_code} · {x.name}</p>)}<button className="primary" disabled={busy} onClick={upload}>{busy?'Importando...':'Confirmar importação'}</button></>}</div>
 <div className="panel space-y-3">
  <div className="flex flex-wrap justify-between gap-3"><h3 className="font-semibold">Clientes ({shown.length})</h3><span className="small">Total importado: {rows.length}</span></div>
  <input className="field w-full" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pesquisar nome, código, CPF/CNPJ ou cidade"/>
  {sendable.length>0&&<div className="flex flex-wrap items-center justify-between gap-2">
   <label className="small inline-flex items-center gap-2"><input type="checkbox" checked={sendable.every(x=>selectedIds.includes(x.id))} onChange={e=>setSelectedIds(e.target.checked?[...new Set([...selectedIds,...sendable.map(x=>x.id)])]:selectedIds.filter(id=>!sendable.some(x=>x.id===id)))}/> Selecionar clientes com celular ({sendable.length})</label>
   <button type="button" className="secondary" onClick={()=>{setSelectedIds([]);setSendIndex(0)}}>Limpar seleção</button>
  </div>}
  {loading?<p className="small">Carregando clientes...</p>:shown.length===0?<p className="small">Nenhum cliente encontrado.</p>:<div className="max-h-[560px] overflow-auto">
   {shown.slice(0,300).map(x=><div key={x.id} className="flex items-center gap-3 border-b border-[var(--nx-line)] px-2 py-3 hover:bg-nexus-500/5 rounded">
    {whatsappNumber(x.mobile)&&<input type="checkbox" aria-label={'Selecionar '+x.name} checked={selectedIds.includes(x.id)} onChange={e=>setSelectedIds(current=>e.target.checked?[...new Set([...current,x.id])]:current.filter(id=>id!==x.id))}/>}
    <button type="button" onClick={()=>setSelected(x)} className="min-w-0 flex-1 text-left"><strong>{x.name}</strong><p className="small">Código {x.external_code} · {x.city||'Cidade não informada'} · {x.tax_id||'Documento não informado'}</p></button>
   </div>)}{shown.length>300&&<p className="small mt-3">Mostrando 300 resultados. Refine sua pesquisa para localizar o cliente.</p>}
  </div>}
 </div>
 {selectedIds.length>0&&<div className="panel space-y-3">
  <div className="flex items-center gap-2"><Users size={19}/><h3 className="font-semibold">Envio assistido pelo WhatsApp ({recipients.length})</h3></div>
  <p className="small">Escreva uma mensagem e abra uma conversa por vez. No WhatsApp, revise e toque em Enviar antes de voltar para abrir o próximo chat.</p>
  <label className="block text-sm">Mensagem<textarea className="field mt-1 min-h-28" maxLength={4000} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Escreva sua mensagem. Use {nome}, {cidade} ou {codigo} para personalizar."/></label>
  <p className="small">Personalize o texto com {'{nome}'}, {'{cidade}'} e {'{codigo}'}.</p>
  <label className="small flex flex-wrap items-center gap-2"><Paperclip size={16}/> Arquivo para anexar manualmente<input className="field max-w-sm" type="file" onChange={e=>setAttachment(e.target.files?.[0]||null)}/></label>
  {attachment&&<p className="small">Selecionado: {attachment.name}. Anexe o arquivo manualmente em cada conversa.</p>}
  {recipients.length>0?<div className="flex flex-wrap items-center gap-3"><button type="button" className="primary inline-flex items-center gap-2" onClick={openNext} disabled={sendIndex>=recipients.length}><Send size={16}/>{sendIndex<recipients.length?'Abrir conversa de '+recipients[sendIndex].name:'Todos os chats foram abertos'}</button><span className="small">{Math.min(sendIndex,recipients.length)} de {recipients.length} conversas abertas</span>{sendIndex>=recipients.length&&<button type="button" className="secondary inline-flex items-center gap-2" onClick={()=>setSendIndex(0)}><RotateCcw size={15}/>Recomeçar</button>}</div>:<p className="small">Os clientes selecionados não têm celular válido.</p>}
  <p className="small">O Nexus prepara as conversas, mas você confirma cada envio no WhatsApp.</p>
 </div>}
 {selected&&<div className="panel space-y-3"><div className="flex justify-between gap-3"><h3 className="text-lg font-semibold">Ficha do cliente</h3><button className="secondary" onClick={()=>setSelected(null)}>Fechar</button></div><div className="grid sm:grid-cols-2 gap-3">{[['Código',selected.external_code],['Nome',selected.name],['CPF/CNPJ',selected.tax_id],['Endereço',selected.address],['Cidade',selected.city],['Telefone',selected.phone],['Celular',selected.mobile],['Fax',selected.fax],['Data de nascimento',selected.birth_date]].map(([label,value])=><div key={label}><p className="small">{label}</p><div className="flex flex-wrap items-center gap-2"><p className="font-medium break-words">{value||'Não informado'}</p>{label==='Celular'&&whatsappNumber(value)&&<a className="secondary inline-flex items-center gap-1 !px-2 !py-1 text-sm" href={'https://wa.me/'+whatsappNumber(value)} target="_blank" rel="noopener noreferrer" aria-label={'Abrir conversa no WhatsApp com '+selected.name} title="Abrir conversa no WhatsApp"><MessageCircle size={17}/> WhatsApp</a>}</div></div>)}</div></div>}
 </section>
}