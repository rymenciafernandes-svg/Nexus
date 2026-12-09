'use client';
import {useState} from 'react';
const brl=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export default function NexusCommercialPlanning({products}){
 const [fixed,setFixed]=useState('5000'),[variable,setVariable]=useState('10'),[price,setPrice]=useState('25'),[units,setUnits]=useState('500'),[growth,setGrowth]=useState('10'),[costGrowth,setCostGrowth]=useState('5');
 const f=Number(fixed),v=Number(variable),p=Number(price),q=Number(units),g=Number(growth),cg=Number(costGrowth);
 const valid=[f,v,p,q,g,cg].every(Number.isFinite)&&f>=0&&v>=0&&p>=0&&q>=0&&g>=-100&&cg>=-100;
 const contribution=p-v,breakEven=valid&&contribution>0?Math.ceil(f/contribution):null;
 const scenario=(label,mult,cmult)=>({label,quantity:Math.max(0,q*mult),revenue:p*Math.max(0,q*mult),cost:f+v*cmult*Math.max(0,q*mult),profit:p*Math.max(0,q*mult)-(f+v*cmult*Math.max(0,q*mult))});
 const cases=valid?[scenario('Base',1,1),scenario('Otimista',1+g/100,1),scenario('Pressão de custos',1,1+cg/100)]:[];
 return <div className="space-y-4">
 <div className="panel"><h3 className="font-semibold mb-2">Ponto de Equilíbrio</h3><p className="small mb-4">Simule um produto ou um mix médio. Os valores são informados manualmente e não modificam o cadastro comercial.</p>
 <div className="grid sm:grid-cols-2 gap-3">{[['fixed','Despesas fixas do período (R$)',fixed,setFixed],['variable','Custo variável por unidade (R$)',variable,setVariable],['price','Preço médio por unidade (R$)',price,setPrice],['units','Unidades previstas no período',units,setUnits]].map(([id,label,value,set])=><label key={id} className="text-sm">{label}<input className="field mt-1 w-full" type="number" min="0" step={id==='units'?'1':'0.01'} value={value} onChange={e=>set(e.target.value)}/></label>)}</div>
 {!valid?<p role="alert" className="text-red-300 mt-3">Confira os valores informados.</p>:<div className="grid sm:grid-cols-3 gap-3 mt-4">{[['Margem de contribuição/un.',brl(contribution)],['Ponto de equilíbrio',breakEven===null?'Não atingível':breakEven+' unidades'],['Faturamento no equilíbrio',breakEven===null?'—':brl(breakEven*p)]].map(([label,value])=><div key={label} className="border border-[var(--nx-line)] rounded-lg p-3"><p className="small">{label}</p><p className="font-semibold mt-1">{value}</p></div>)}</div>}
 {valid&&contribution<=0&&<p className="small mt-3">O preço precisa superar o custo variável por unidade para cobrir despesas fixas.</p>}
 </div>
 <div className="panel"><h3 className="font-semibold mb-2">Projeção de Cenários</h3><p className="small mb-3">Comparação ilustrativa usando as mesmas despesas e preços acima. Não é uma previsão automática de vendas.</p><div className="grid sm:grid-cols-2 gap-3 mb-4"><label className="text-sm">Crescimento no cenário otimista (%)<input className="field mt-1 w-full" type="number" min="-100" step="0.1" value={growth} onChange={e=>setGrowth(e.target.value)}/></label><label className="text-sm">Aumento do custo variável (%)<input className="field mt-1 w-full" type="number" min="-100" step="0.1" value={costGrowth} onChange={e=>setCostGrowth(e.target.value)}/></label></div>
 {valid&&<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Cenário','Unidades','Receita','Custos totais','Resultado estimado'].map(x=><th key={x} className="text-left p-2 border-b border-[var(--nx-line)]">{x}</th>)}</tr></thead><tbody>{cases.map(c=><tr key={c.label}><td className="p-2">{c.label}</td><td className="p-2">{c.quantity.toFixed(0)}</td><td className="p-2">{brl(c.revenue)}</td><td className="p-2">{brl(c.cost)}</td><td className="p-2">{brl(c.profit)}</td></tr>)}</tbody></table></div>}
 </div></div>;
}
