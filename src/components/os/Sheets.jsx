import {useMemo, useState} from 'react';
import {importWorkbook, LETTERS, sheetEvaluator} from '../../lib/officeSheets.mjs';

export default function Sheets({file, onChange, report}) {
  const [books,setBooks]=useState([]), [index,setIndex]=useState(0);
  const evaluate=useMemo(()=>sheetEvaluator(file.cells),[file.cells]);
  const rows=Math.max(1,Math.min(100,file.rowCount || 20)), cols=Math.max(1,Math.min(26,file.colCount || 8));
  async function pick(e) {
    const input=e.target.files[0]; e.target.value=''; if(!input)return;
    try { const list=await importWorkbook(input); if(!list.length)throw Error('Nenhuma aba legível no arquivo.'); setBooks(list);setIndex(0); }
    catch(err){setBooks([]);report(err.message);}
  }
  function apply() {
    try {
      const {truncated,...sheet}=books[index].read();
      if (truncated && !window.confirm('A planilha excede 100 linhas ou 26 colunas. Importar apenas a área A1:Z100?')) return;
      onChange({...sheet, ...(file.name==='Sem título'?{name:books[index].name}:{})});
      setBooks([]);report('Planilha importada. Salve para sincronizar.');
    } catch(e){report(e.message);}
  }
  return <div className="space-y-3">
    <label className="small block">Importar CSV ou XLSX<input className="field mt-1" type="file" accept=".csv,.xlsx" onChange={pick}/></label>
    {books.length>0 && <div className="flex flex-wrap gap-2"><label>Aba do arquivo<select className="field" value={index} onChange={e=>setIndex(+e.target.value)}>{books.map((b,i)=><option value={i} key={i}>{b.name}</option>)}</select></label><button className="secondary" onClick={apply}>Aplicar à planilha</button></div>}
    <p className="small">Use =A1+B1 ou funções como =SUM(A1:A5). Também há AVERAGE, MIN, MAX e COUNT.</p>
    <div className="flex gap-2 flex-wrap"><button className="secondary" disabled={rows>=100} onClick={()=>onChange({rowCount:Math.min(rows+10,100)})}>+ 10 linhas</button><button className="secondary" disabled={cols>=26} onClick={()=>onChange({colCount:cols+1})}>+ Coluna</button></div>
    <div className="overflow-auto max-h-[55vh]"><table><thead><tr><th>#</th>{Array.from(LETTERS.slice(0,cols),c=><th key={c}>{c}</th>)}</tr></thead>
      <tbody>{Array.from({length:rows},(_,i)=><tr key={i}><th scope="row">{i+1}</th>{Array.from(LETTERS.slice(0,cols),c=>{
        const key=c+(i+1), value=file.cells?.[key]??'';
        return <td key={key}><input aria-label={key} className="field !w-24" value={value} onChange={e=>onChange({cells:{...file.cells,[key]:e.target.value}})}/>
          {String(value).startsWith('=')&&<small>{evaluate(key)}</small>}</td>;})}</tr>)}</tbody></table></div>
  </div>;
}
