import {useEffect,useRef,useState} from 'react'
import {Search,X} from 'lucide-react'
import {findModules} from '../lib/moduleSearch.mjs'

export default function ModuleSearch({sections,navigate}){
 const [query,setQuery]=useState(''),[open,show]=useState(false),[index,select]=useState(0)
 const input=useRef(null),list=useRef(null)
 const results=findModules(sections,query)
 function close(){show(false);setQuery('');select(0)}
 function choose(item){
  if(!item)return
  close();input.current.blur();navigate(item.id)
 }
 useEffect(()=>{
  if(open)list.current?.children[index]?.scrollIntoView({block:'nearest'})
 },[open,index,query])
 function keys(e){
  if(e.nativeEvent.isComposing)return
  if(e.key==='Escape'){close();input.current.blur();return}
  if(e.key==='Enter'&&open){e.preventDefault();choose(results[index]);return}
  if(['ArrowDown','ArrowUp'].includes(e.key)&&results.length){
   e.preventDefault();show(true);select((index+(e.key==='ArrowDown'?1:-1)+results.length)%results.length)
  }
 }
 return <div className="relative z-30 w-full min-w-0 lg:flex-1 lg:max-w-md lg:mx-auto print:hidden" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))close()}}>
  <div className="flex items-center gap-2 px-3 rounded-xl border border-[var(--nx-line)] bg-[var(--nx-canvas)] focus-within:border-[var(--nx-shine)]">
   <Search size={17} className="shrink-0 text-[var(--nx-dim)]"/>
   <input ref={input} className="w-full min-w-0 bg-transparent py-3 text-sm outline-none" role="combobox" aria-label="Pesquisar módulos" aria-expanded={open} aria-controls="module-list" aria-autocomplete="list" aria-activedescendant={open&&results[index]?'hit-'+index:undefined} placeholder="Pesquisar módulos…" autoComplete="off" value={query} onKeyDown={keys} onFocus={()=>show(true)} onClick={()=>show(true)} onChange={e=>{setQuery(e.target.value);select(0);show(true)}}/>
   {query&&<button type="button" aria-label="Limpar pesquisa" onClick={()=>{setQuery('');select(0);input.current.focus()}}><X size={16}/></button>}
  </div>
  {open&&<div className="absolute top-full inset-x-0 mt-2 rounded-xl border border-[var(--nx-line)] bg-[var(--nx-sidebar)] shadow-2xl p-1.5">
   <div ref={list} role="listbox" id="module-list" aria-label="Módulos" className="max-h-[min(48dvh,360px)] overflow-y-auto overscroll-contain">
    {results.map(({id,label,Icon,group},i)=><button key={id} type="button" role="option" id={'hit-'+i} aria-selected={i===index} tabIndex={-1} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(results[i])} className={'w-full rounded-lg px-3 py-2 flex items-center gap-3 text-left text-sm hover:bg-[var(--nx-hover)] '+(i===index?'bg-[var(--nx-selected)]':'')}>
     <Icon size={17} className="shrink-0 text-[var(--nx-shine)]"/><span>{label}<small className="block text-[10px] tracking-wide text-[var(--nx-dim)]">{group}</small></span>
    </button>)}
   </div>
   {!results.length&&<p role="status" className="p-3 text-sm">Nenhum módulo encontrado. Tente outro nome.</p>}
  </div>}
 </div>
}
