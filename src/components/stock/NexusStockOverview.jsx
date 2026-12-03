'use client';
import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
const daysUntil=s=>{const [y,m,d]=String(s).slice(0,10).split('-').map(Number);if(!y||!m||!d)return null;const now=new Date();return Math.round((Date.UTC(y,m-1,d)-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000)};
export default function NexusStockOverview({companyId,onNavigate}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{let live=true;setData(null);setError('');setLoading(true);(async()=>{try{
 const counts=await Promise.all([
 supabase.from('nexus_stock_items').select('id',{count:'exact',head:true}).eq('company_id',companyId).eq('active',true),
 supabase.from('nexus_count_sessions').select('id',{count:'exact',head:true}).eq('company_id',companyId),
 supabase.from('nexus_uniforms').select('id',{count:'exact',head:true}).eq('company_id',companyId),
 supabase.from('nexus_stock_expirations').select('id',{count:'exact',head:true}).eq('company_id',companyId)
 ]);
 for(const r of counts)if(r.error)throw r.error;
 const {data:entries,error:e}=await supabase.from('nexus_stock_expirations').select('id,expiration_date,quantity,item_id').eq('company_id',companyId).gte('expiration_date',new Date(Date.now()-86400000*365).toISOString().slice(0,10)).order('expiration_date').limit(1000);
 if(e)throw e;
 const expired=(entries||[]).filter(x=>daysUntil(x.expiration_date)<0).length,soon=(entries||[]).filter(x=>{const n=daysUntil(x.expiration_date);return n>=0&&n<=30}).length;
 if(live)setData({products:counts[0].count||0,sessions:counts[1].count||0,uniforms:counts[2].count||0,expirations:counts[3].count||0,expired,soon,partial:(counts[3].count||0)>1000});
 }catch(e){if(live)setError(e.message)}finally{if(live)setLoading(false)}})();return()=>{live=false}},[companyId]);
 const cards=data?[['Produtos ativos',data.products,'stock'],['Conferências registradas',data.sessions,'stockreports'],['Uniformes cadastrados',data.uniforms,'uniforms'],['Lotes com validade',data.expirations,'expiry'],['Vencidos (amostra)',data.expired,'expiry'],['Vencem em 30 dias (amostra)',data.soon,'expiry']]:[];
 return <section className="space-y-5"><div className="panel"><h2 className="text-xl font-semibold">Visão Geral do Estoque</h2><p className="small mt-2">Resumo dos dados do Controle de Estoque da empresa selecionada. Não inclui produtos ou relatórios da Análise Comercial.</p></div>
 {loading&&<p className="small">Carregando indicadores...</p>}{error&&<p role="alert" className="text-red-300">{error}</p>}
 {data&&<><div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{cards.map(([label,value,target])=><button key={label} type="button" onClick={()=>onNavigate(target)} className="panel text-left hover:border-emerald-500 transition-colors"><p className="small">{label}</p><p className="text-2xl font-semibold mt-2">{value}</p><p className="small mt-2">Abrir módulo</p></button>)}</div><div className="panel"><h3 className="font-semibold">Atenção aos vencimentos</h3><p className="small mt-2">A contagem de vencimentos considera até 1.000 lotes com datas no último ano ou futuras. Os indicadores de vencimento são informativos e não representam baixas automáticas de estoque.</p>{data.partial&&<p className="text-amber-300 text-sm mt-2">Existem mais lotes que o limite consultado; consulte Validades para conferir os registros.</p>}<button className="primary mt-3" onClick={()=>onNavigate('expiry')}>Consultar validades</button></div></>}
 </section>;
}
