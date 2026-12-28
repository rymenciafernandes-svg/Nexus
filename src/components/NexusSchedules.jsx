import {useEffect,useMemo,useState} from 'react';
import {CalendarDays,CalendarRange,ChevronLeft,ChevronRight,Save,Plus,UserRound,RotateCcw,List,ChevronDown,Printer,Pencil,ArrowUp,ArrowDown,ArrowLeftRight,Trash2} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {addScheduleDays,cycleStartForDate,employeeDayStatus as postoStatus,employeeIsListed,suggestMonthFromCycle} from '../lib/scheduleInsights.mjs';
function printRoster(doc,heading,days,names){
 const svg=(parent,tag,attrs,value)=>{
  const node=doc.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
  if(value!=null)node.textContent=value
  parent.appendChild(node)
  return node
 }
 const W=1400,H=940,left=222,col=(W-left)/days.length
 const h=Math.min(49,740/(names.length+4))
 const sheet=svg(doc.body,'svg',{width:'100%',height:'178mm',viewBox:'0 0 1400 940',style:'display:block;font-family:Arial,sans-serif'})
 const label=(x,y,str,size,color='#142f2a',weight=700,anchor='start')=>svg(sheet,'text',{x,y,fill:color,'font-size':size,'font-weight':weight,'text-anchor':anchor},str)
 label(1,35,heading,32)
 label(1,73,'M  Manhã      T  Tarde      MT  Ambos os turnos      A  Apoio      F  Folga      FE  Férias      !  Conflito      —  Sem registro',18)
 const cell=(i,y,height,value,bg,ink='#16342e',size=18)=>{
  const x=i<0?0:left+i*col,w=i<0?left:col
  svg(sheet,'rect',{x,y,width:w,height,fill:bg,stroke:'#b1bfbc'})
  const font=Math.min(size,height*.65)
  const t=label(i<0?10:x+w/2,y+height/2+font*.34,value,font,ink,700,i<0?'start':'middle')
  if(t.getComputedTextLength()>w-12){t.setAttribute('textLength',w-12);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
 }
 const counts=days.map(()=>[0,0,0,0])
 cell(-1,100,60,'Nome','#16342e','white',20)
 days.forEach((d,i)=>{
  const dow=new Date(d.date+'T12:00:00Z').getUTCDay()
  cell(i,100,32,d.date.slice(-2),dow%6?'#16342e':'#365e80','white')
  cell(i,132,28,['dom','seg','ter','qua','qui','sex','sáb'][dow],dow%6?'#edf4f1':'#d6e6fa','#142f2a',15)
 })
 names.forEach((name,r)=>{
  const y=160+h*r,bg=r%2?'#eef4f2':'white'
  cell(-1,y,h,name,bg)
  days.forEach((day,i)=>{
   const p=employeeDayStatus(day,name)
   const m=p.roles.some(v=>/manhã/i.test(v)),t=p.roles.some(v=>/tarde/i.test(v))
   const off=p.off||(!p.vacation&&[day.morningOff,day.afternoonOff].some(v=>/^folga coletiva$/i.test(v?.trim())))
   const code=p.conflict||(off&&p.roles.length)?'!':p.vacation?'FE':off?'F':m&&t?'MT':m?'M':t?'T':p.roles.length?'A':'—'
   if(['M','T','MT','A'].includes(code)){counts[i][0]++;if(m)counts[i][1]++;if(t)counts[i][2]++}
   if(code==='F')counts[i][3]++
   cell(i,y,h,code,({F:'#ffdb64',FE:'#cbe5ff','!':'#ffc1bb'})[code]||bg,code==='FE'?'#164b94':'#152d28',code.length>1?15:18)
  })
 })
 ;['Pessoas no dia','Manhã','Tarde','Folgas'].forEach((name,r)=>{
  const y=176+h*(names.length+r)
  const draw=(i,v)=>cell(i,y,h,v,r===0?'#16342e':r===3?'#fff1bc':'#edf4f1',r?'#16342e':'white')
  draw(-1,name)
  counts.forEach((values,i)=>draw(i,values[r]))
 })
}
function printMonth(cells, heading, employee, shop, names){
 const frame=document.createElement('iframe')
 frame.style.cssText='position:fixed;left:-200vw;top:0;width:1100px;height:800px;border:0'
 frame.title='Calendário para impressão'
 document.body.appendChild(frame)
 const doc=frame.contentDocument, win=frame.contentWindow
 doc.title=heading
 doc.documentElement.lang='pt-BR'
 const add=(parent,tag,value='',cls='')=>{
  const el=doc.createElement(tag)
  el.textContent=value
  el.className=cls
  parent.appendChild(el)
  return el
 }
 add(doc.head,'style',`
 @page{size:A4 landscape;margin:9mm}
 *{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 body{margin:0;color:#10231e;font:8pt/1.16 Arial,sans-serif}
 header{display:flex;justify-content:space-between;align-items:center;margin-bottom:3mm;font-size:14pt;font-weight:bold}
 table{width:100%;table-layout:fixed;border-spacing:1mm}
 th{background:#173e33;color:white;padding:1.5mm;text-transform:uppercase;font-size:8pt}
 tr{break-inside:avoid}
 td{vertical-align:top;border:1px solid #95aba4;border-radius:2mm;padding:1.5mm;overflow-wrap:anywhere}
 td:empty{border:none}
 section{display:flex;align-items:center;justify-content:space-between;font:bold 12pt Arial;margin-bottom:1mm}
 strong{font-size:7pt;border:1px solid;border-radius:3mm;padding:0.6mm 1.4mm}
 div{white-space:pre-line}
 .off,.rest{background:#fcd451;color:#171508;font-weight:bold}
 .rest{padding:.5mm;margin-bottom:.6mm}
 .vacation{background:#cbeaff}
 .working{border-color:#248061;background:#effaf5}
 .alert{background:#ffd6cc}
 .personal td{font-size:10pt;height:${Math.floor(158/(cells.length/7))}mm}
 `)
 if(!employee)printRoster(doc,heading,cells.filter(Boolean),names)
 else {
 const head=add(doc.body,'header')
 add(head,'span',heading)
 add(head,'span',employee||'Equipe completa')
 const table=add(doc.body,'table','',employee?'personal':'')
 const labels=add(add(table,'thead'),'tr')
 for(const name of ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'])add(labels,'th',name)
 const body=add(table,'tbody')
 let row
 cells.forEach((day,i)=>{
  if(i%7===0)row=add(body,'tr')
  const cell=add(row,'td')
  if(!day)return
  const bar=add(cell,'section',Number(day.date.slice(-2)))
  if(employee){
   const p=employeeDayStatus(day,employee)
   cell.className=p.conflict?'alert':p.status
   add(bar,'strong',p.conflict?'CONFLITO':({working:'TRABALHO',off:'FOLGA',vacation:'FÉRIAS'})[p.status]||'—')
   add(cell,'div',[...p.roles,p.off?'Folga':'',p.vacation?'Férias':''].filter(Boolean).join(' · ')||'Sem registro')
   return
  }
  const off=[day.off,day.morningOff,day.afternoonOff].filter(v=>v&&v!=='—')
  if(off.length)add(cell,'div','Folga · '+off.join(', '),'rest')
  for(const [key,label] of [['morning','Manhã'],['afternoon','Tarde']]){
   add(cell,'b',label)
   add(cell,'div',shop?day[key+'Shift']||'—':'Caixa '+(day[key+'Cash']||'—')+' · Pista '+(day[key+'Station']||'—'))
  }
  if(day.vacation&&day.vacation!=='—')add(cell,'div','Férias · '+day.vacation,'vacation')
  if(day.support&&day.support!=='—')add(cell,'div','Apoio · '+day.support)
 })
 }
 win.addEventListener('afterprint',()=>setTimeout(()=>frame.remove(),500),{once:true})
 win.focus()
 win.print()
}
function employeeDayStatus(day,name){
 if(day.morningShift===undefined)return postoStatus(day,name)
 const roles=[]
 for(const [k,label] of [['morningShift','Manhã'],['afternoonShift','Tarde'],['support','Apoio']]){
  const names=String(day[k]||'').replace(/^\s*\d+:\d+\s*[–-]\s*\d+:\d+\s+/gm,'').replace(/\s*\*/g,'').replace(/[•/]/g,',')
  if(employeeIsListed(names,name))roles.push(label)
 }
 const vacation=employeeIsListed(day.vacation,name),off=employeeIsListed(day.off,name)||(!vacation&&day.off==='Folga coletiva')
 return {roles,vacation,off,offSlots:[],conflict:roles.length>1||!!(roles.length&&(vacation||off)),status:vacation?'vacation':off?'off':roles.length?'working':'unknown'}
}
function employeeMonthSummary(days,name){
 const all=days.map(d=>employeeDayStatus(d,name))
 return {working:all.filter(x=>x.roles.length).length,off:all.filter(x=>x.off).length,vacation:all.filter(x=>x.vacation).length,conflicts:all.filter(x=>x.conflict).length}
}
function warnings(data,key,shop,week){
 const result=[],cycles=new Map(),sundays=new Map()
 const warn=(type,date,who,tip)=>result.push({type,date,id:[type,date,who].join('|'),message:dateLabel(date)+' · '+who+' — '+tip})
 const missing=v=>!String(v||'').trim()||/^(?:—|-|pendente|a definir|sem cobertura)|confirmar/i.test(v.trim())
 const month=data.months.find(m=>m.key===key)
 if(!month?.days.length)return []
 const full=new Set(month.days.map(d=>d.date)).size===daysInMonth(key)
 const starts=new Set(month.days.map(d=>week(d.date)))
 for(const day of data.months.flatMap(m=>m.days)){
  const date=day.date,start=week(date)
  if(!starts.has(start))continue
  const focus=date.startsWith(key)
  const closed=shop?[day.morningShift,day.afternoonShift].every(v=>/fechad/i.test(v)):[day.morningCash,day.afternoonCash].every(v=>/fechad/i.test(v))
  if(focus&&!closed){
   for(const k of ['morning','afternoon']){
    const label=k==='morning'?'Manhã':'Tarde'
    if(shop){
     if(missing(day[k+'Shift']))warn('coverage',date,label,'Defina a equipe do turno.')
    }else{
     if(missing(day[k+'Cash']))warn('cash',date,label,'Defina quem cobre o caixa.')
     else if(!/fechad/i.test(day[k+'Cash'])&&!data.employees.some(n=>employeeIsListed(day[k+'Cash'],n)))warn('cash',date,label,'Confira o nome indicado para o caixa.')
     if(missing(day[k+'Station']))warn('coverage',date,label,'Confira a cobertura da pista.')
    }
   }
   if(shop&&/confirmar/i.test(day.support))warn('coverage',date,'Apoio','Escolha quem fará a cobertura.')
  }
  for(const name of data.employees){
   const st=employeeDayStatus(day,name)
   const off=st.off||(!st.vacation&&[day.morningOff,day.afternoonOff].some(v=>/^folga coletiva$/i.test(v?.trim())))
   const work=st.roles.length>0
   const conflict=work&&(off||st.vacation)
   if(focus&&!closed){
    if(conflict)warn('conflict',date,name,'Trabalho em '+(st.vacation?'férias':'folga')+' ('+st.roles.join(', ')+'). Confirme a ausência e redistribua o turno.')
    else if(!work&&!off&&!st.vacation)warn('missing',date,name,'Sem registro. Informe turno, folga ou férias.')
    else if(shop&&st.roles.includes('Manhã')&&st.roles.includes('Tarde'))warn('double',date,name,'Confira os dois turnos.')
    if(new Date(date+'T12:00:00Z').getUTCDay()===0&&!st.vacation){
     const list=sundays.get(name)||[]
     list.push({date,off:off&&!work})
     sundays.set(name,list)
    }
   }
   const id=start+'|'+name
   const c=cycles.get(id)||{name,start,n:0,off:0,work:0,skip:false}
   c.n++;c.off+=Number(off);c.work+=Number(work)
   c.skip||=closed||st.vacation||conflict
   if(focus&&!c.date)c.date=date
   cycles.set(id,c)
  }
 }
 for(const c of cycles.values())if(c.n===7&&!c.skip&&(c.off!==2||c.work!==5))
  warn('cycle',c.date,c.name,'Ciclo de '+dateLabel(c.start)+' com '+c.work+' dias de trabalho e '+c.off+' de folga. Revise o 5x2.')
 if(full)for(const [name,list] of sundays){
  const n=list.filter(x=>x.off).length
  if(n!==1)warn('sunday',list[0].date,name,n+' domingos de folga no mês. Revise o rodízio para garantir um por pessoa.')
 }
 return result
}
function newAbsenceConflicts(draft,original){
 const old=new Map((original?.months||[]).flatMap(m=>m.days).map(d=>[d.date,d]))
 const issues=[]
 for(const d of draft.months.flatMap(m=>m.days)){
  const before=old.get(d.date)
  if(before&&JSON.stringify(before)===JSON.stringify(d)&&JSON.stringify(original.employees)===JSON.stringify(draft.employees))continue
  for(const name of draft.employees){
   const p=employeeDayStatus(d,name)
   if(!p.roles.length||!(p.off||p.vacation))continue
   const prev=before&&employeeDayStatus(before,name)
   if(prev&&prev.off===p.off&&prev.vacation===p.vacation&&p.roles.every(r=>prev.roles.includes(r)))continue
   issues.push(name+' em '+dateLabel(d.date))
  }
 }
 return issues
}
const fields=[
 {key:'morningOff',label:'Folgas do rodízio',kind:'off'},
 {key:'morningCash',label:'Caixa'},
 {key:'morningStation',label:'Pista'},
 {key:'afternoonOff',label:'Folgas do rodízio',kind:'off'},
 {key:'afternoonCash',label:'Caixa'},
 {key:'afternoonStation',label:'Pista'},
];
const dateLabel=value=>new Date(value+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'});
const monthLabel=value=>{const [year,month]=value.split('-').map(Number);return new Date(Date.UTC(year,month-1,1)).toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});};
const blankDay=date=>({date,weekday:new Date(date+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'short'}),morningOff:'',morningCash:'',morningStation:'',afternoonOff:'',afternoonCash:'',afternoonStation:'',vacation:''});
const daysInMonth=key=>{const [year,month]=key.split('-').map(Number);return new Date(Date.UTC(year,month,0)).getUTCDate();};
const monthDays=key=>Array.from({length:daysInMonth(key)},(_,i)=>blankDay(`${key}-${String(i+1).padStart(2,'0')}`));
const cleanData=data=>({...data,employees:Array.isArray(data?.employees)?data.employees:[],months:Array.isArray(data?.months)?data.months:[]});

const editableFields=[['morningShift','Turno da manhã · 05:30 às 13:42'],['afternoonShift','Turno da tarde · 13:42 às 21:12'],['off','Folgas'],['vacation','Férias'],['support','Apoio / cobertura']];
const shiftRows=value=>{const lines=String(value||'').split('\n');if(lines.length===1&&!lines[0].trim())return [];if(!lines.length||lines.some(line=>!/^\s*\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}\s+.+$/.test(line)))return null;return lines.map(line=>{const match=line.match(/^(\s*\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}\s+)(.*)$/);return {prefix:match[1],name:match[2]}})};
const nextBreakInterval=(value,shiftKey)=>{const rows=shiftRows(value);if(!rows)return null;const candidates=shiftKey==='morningShift'?['09:00','10:00','11:00','12:00']:['16:00','17:00','18:00','19:00','20:00'];const minutes=time=>{const [h,m]=time.split(':').map(Number);return h*60+m};const start=candidates.find(candidate=>{const from=minutes(candidate),to=from+60;return !rows.some(row=>{const match=row.prefix.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);return match&&from<minutes(match[2])&&to>minutes(match[1])})});return start?`${start}–${String(Number(start.slice(0,2))+1).padStart(2,'0')}:00`:null};
export default function NexusSchedules({companyId,companyName,companyRole,userId,shop=false}){
 const title=shop?'Escala Conveniência':'Escala Posto';
 const [editingDate,setEditingDate]=useState(''),[movingSlot,setMovingSlot]=useState(null),[addingShift,setAddingShift]=useState(null),[newShiftEmployee,setNewShiftEmployee]=useState('');
 const week=date=>shop?addScheduleDays(cycleStartForDate(addScheduleDays(date,2)),-2):cycleStartForDate(date);
 const resetTools=()=>{setEditingDate('');setMovingSlot(null);setAddingShift(null);setNewShiftEmployee('');setConfirmSaveWithWarnings(false)};

 const [schedules,setSchedules]=useState([]),[selectedId,setSelectedId]=useState(''),[monthKey,setMonthKey]=useState(''),[draft,setDraft]=useState(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[editing,setEditing]=useState(false),[newMonth,setNewMonth]=useState(new Date().toISOString().slice(0,7)),[newEmployee,setNewEmployee]=useState(''),[employeeQuery,setEmployeeQuery]=useState(''),[selectedEmployee,setSelectedEmployee]=useState(''),[employeeStatusFilter,setEmployeeStatusFilter]=useState('all'),[confirmSaveWithWarnings,setConfirmSaveWithWarnings]=useState(false),[viewMode,setViewMode]=useState('week'),[weekStart,setWeekStart]=useState(''),[expandedDate,setExpandedDate]=useState('');
 const canManage=['owner','admin'].includes(companyRole);
 const printSchedule=target=>{document.body.dataset.nxsPrint=target;window.addEventListener('afterprint',()=>{delete document.body.dataset.nxsPrint;},{once:true});window.print()};
 const load=async keepId=>{setError('');setLoading(true);try{const {data,error:e}=await supabase.from('nexus_work_schedules').select('id,title,start_date,end_date,schedule_data,updated_at').eq('company_id',companyId).ilike('title',title+'%').order('start_date',{ascending:false});if(e)throw e;const list=data||[];setSchedules(list);const next=keepId&&list.some(s=>s.id===keepId)?keepId:list[0]?.id||'';setSelectedId(next);const chosen=list.find(s=>s.id===next);const cleaned=cleanData(chosen?.schedule_data);setDraft(cleaned);setMonthKey(cleaned.months.find(m=>m.key===monthKey)?.key||cleaned.months[0]?.key||'');}catch(e){setError(e.message||'Não foi possível carregar as escalas.');}finally{setLoading(false)}};
 useEffect(()=>{let live=true;(async()=>{try{const {data,error:e}=await supabase.from('nexus_work_schedules').select('id,title,start_date,end_date,schedule_data,updated_at').eq('company_id',companyId).ilike('title',title+'%').order('start_date',{ascending:false});if(e)throw e;const list=data||[];if(!live)return;setSchedules(list);const first=list[0];setSelectedId(first?.id||'');const cleaned=cleanData(first?.schedule_data);setDraft(cleaned);setMonthKey(cleaned.months[0]?.key||'');}catch(e){if(live)setError(e.message||'Não foi possível carregar as escalas.');}finally{if(live)setLoading(false)}})();return()=>{live=false}},[companyId]);
 const [pending,setPending]=useState(null);
 const persisted=schedules.find(s=>s.id===selectedId)||null;
 const selected=pending?.plan||persisted;
 useEffect(()=>{
   if(!selected?.end_date||editing)return;
   const end=new Date(selected.end_date.slice(0,7)+'-01T00:00:00Z');
   end.setUTCMonth(end.getUTCMonth()+1);
   setNewMonth(end.toISOString().slice(0,7));
 },[selected?.end_date,editing]);
 const currentMonth=draft?.months.find(m=>m.key===monthKey)||null;
 const allScheduleDays=useMemo(()=>draft?.months.flatMap(month=>month.days||[]).sort((a,b)=>a.date.localeCompare(b.date))||[],[draft]);
 const monthWeekStarts=useMemo(()=>[...new Set((currentMonth?.days||[]).map(day=>week(day.date)))].sort(),[currentMonth]);
 const activeWeekStart=monthWeekStarts.includes(weekStart)?weekStart:monthWeekStarts[0]||'';
 const activeWeekIndex=monthWeekStarts.indexOf(activeWeekStart);
 const activeWeekEnd=activeWeekStart?addScheduleDays(activeWeekStart,6):'';
 const selectedWeekDays=useMemo(()=>activeWeekStart?allScheduleDays.filter(day=>day.date>=activeWeekStart&&day.date<=activeWeekEnd):[],[allScheduleDays,activeWeekStart,activeWeekEnd]);
 const calendarCells=useMemo(()=>{const days=currentMonth?.days||[];if(!days.length)return [];const first=new Date(days[0].date+'T00:00:00Z');const offset=(first.getUTCDay()+6)%7;const cells=[...Array(offset).fill(null),...days];while(cells.length%7)cells.push(null);return cells;},[currentMonth]);
 const visibleDays=useMemo(()=>{let rows=viewMode==='week'?selectedWeekDays:(currentMonth?.days||[]);if(editingDate)return allScheduleDays.filter(d=>d.date===editingDate);if(selectedEmployee){rows=rows.filter(day=>{const status=employeeDayStatus(day,selectedEmployee);return status.status!=='unknown'&&(employeeStatusFilter==='all'||status.status===employeeStatusFilter);});}if(!employeeQuery.trim())return rows;const q=employeeQuery.trim().toLocaleLowerCase('pt-BR');return rows.filter(d=>[d.off,d.support,d.morningShift,d.afternoonShift,d.morningOff,d.morningCash,d.morningStation,d.afternoonOff,d.afternoonCash,d.afternoonStation,d.vacation].some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(q)));},[editingDate,currentMonth,selectedWeekDays,viewMode,employeeQuery,selectedEmployee,employeeStatusFilter]);
 const [review,setReview]=useState(false)
 const allReviews=useMemo(()=>review&&!editing&&draft?draft.months.map(m=>({key:m.key,items:warnings(draft,m.key,shop,week)})):[],[review,editing,draft,shop])
 const scheduleWarnings=useMemo(()=>editing&&draft?warnings(draft,monthKey,shop,week):[],[draft,editing,monthKey,editingDate]);
 const conflictWarnings=scheduleWarnings.filter(w=>w.type==='conflict');
 const attentionWarnings=scheduleWarnings.filter(w=>w.type!=='conflict');
 const selectedEmployeeSummary=selectedEmployee?employeeMonthSummary(currentMonth?.days||[],selectedEmployee):null;
 useEffect(()=>{if(monthWeekStarts.length){setWeekStart(monthWeekStarts[0]);setExpandedDate('');}},[monthKey,selectedId]);
 const chooseSchedule=id=>{const s=schedules.find(x=>x.id===id);setSelectedId(id);setEditing(false);setSelectedEmployee('');setEmployeeStatusFilter('all');setConfirmSaveWithWarnings(false);setMessage('');const data=cleanData(s?.schedule_data);setDraft(data);setMonthKey(data.months[0]?.key||'');};
 const editDay=(date,key,value)=>{setConfirmSaveWithWarnings(false);setDraft(old=>({...old,months:old.months.map(m=>!date.startsWith(m.key)?m:{...m,days:m.days.map(d=>d.date===date?{...d,[key]:value}:d)})}));};
 const updateDay=(date,key,value)=>setDraft(old=>({...old,months:old.months.map(month=>month.key!==monthKey?month:{...month,days:month.days.map(day=>day.date===date?{...day,[key]:value}:day)})}));
 const removeShiftRow=(day,key,index)=>{
  if(!canManage||busy||!shop||!editing)return;
  const rows=shiftRows(day[key]);
  if(!rows?.[index])return;
  const shift=key==='morningShift'?'da manhã':'da tarde';
  if(!window.confirm(`Excluir ${rows[index].name} do turno ${shift} de ${dateLabel(day.date)}? A pessoa continuará cadastrada na equipe.`))return;
  updateDay(day.date,key,rows.filter((_,i)=>i!==index).map(r=>r.prefix+r.name).join('\n'));
  setMovingSlot(null);setAddingShift(null);setNewShiftEmployee('');setConfirmSaveWithWarnings(false);setError('');
 };
 const moveShiftRow=(date,key,index,direction)=>setDraft(old=>({...old,months:old.months.map(month=>month.key!==monthKey?month:{...month,days:month.days.map(day=>{if(day.date!==date)return day;const rows=shiftRows(day[key]),next=index+direction;if(!rows||next<0||next>=rows.length)return day;[rows[index].name,rows[next].name]=[rows[next].name,rows[index].name];return {...day,[key]:rows.map(row=>row.prefix+row.name).join('\n')}})})}));
 const transferShiftPerson=(date,sourceKey,sourceIndex,targetKey)=>{const day=currentMonth?.days.find(item=>item.date===date),source=shiftRows(day?.[sourceKey]),target=shiftRows(day?.[targetKey]);if(!source||!target||!source[sourceIndex])return;const person=source[sourceIndex],interval=nextBreakInterval(day[targetKey],targetKey);if(!interval){setError('Não há um intervalo livre de uma hora neste turno.');return}if(target.some(row=>row.name.trim().toLocaleLowerCase('pt-BR')===person.name.trim().toLocaleLowerCase('pt-BR'))){setError('Essa pessoa já está no turno de destino.');return}source.splice(sourceIndex,1);target.push({prefix:`${interval} `,name:person.name});target.sort((a,b)=>a.prefix.localeCompare(b.prefix));setDraft(old=>({...old,months:old.months.map(month=>month.key!==monthKey?month:{...month,days:month.days.map(item=>item.date===date?{...item,[sourceKey]:source.map(row=>row.prefix+row.name).join('\n'),[targetKey]:target.map(row=>row.prefix+row.name).join('\n')}:item)})}));setMovingSlot(null);setError('')};
 const addPersonToShift=()=>{if(!addingShift||!newShiftEmployee)return;const day=currentMonth?.days.find(item=>item.date===addingShift.date),rows=shiftRows(day?.[addingShift.key]);if(!rows)return;const interval=nextBreakInterval(day[addingShift.key],addingShift.key);if(!interval){setError('Não há um intervalo livre de uma hora neste turno.');return}if(rows.some(row=>row.name.trim().toLocaleLowerCase('pt-BR')===newShiftEmployee.trim().toLocaleLowerCase('pt-BR'))){setError('Essa pessoa já aparece neste turno.');return}const all=[...rows,{prefix:`${interval} `,name:newShiftEmployee}].sort((a,b)=>a.prefix.localeCompare(b.prefix));updateDay(addingShift.date,addingShift.key,all.map(row=>row.prefix+row.name).join('\n'));setAddingShift(null);setNewShiftEmployee('');setError('')};
 const moveEmployee=(name,direction)=>setDraft(old=>{const employees=[...(old?.employees||[])],index=employees.indexOf(name),next=index+direction;if(index<0||next<0||next>=employees.length)return old;[employees[index],employees[next]]=[employees[next],employees[index]];return {...old,employees}});
 const save=async(forceWarnings=false)=>{if(!selected||!canManage||busy)return;const blocked=newAbsenceConflicts(draft,persisted?.schedule_data);if(blocked.length){setError('Corrija trabalho em dia de folga ou férias antes de salvar. '+blocked.slice(0,5).join(' • '));setConfirmSaveWithWarnings(false);return}if(scheduleWarnings.length&&!forceWarnings){setConfirmSaveWithWarnings(true);requestAnimationFrame(()=>document.getElementById(shop?'shop-warnings':'station-warnings')?.scrollIntoView({block:'center'}));return;}setBusy(true);setError('');setMessage('');setConfirmSaveWithWarnings(false);try{const changes={schedule_data:draft,updated_at:new Date().toISOString()};
 if(pending)Object.assign(changes,{start_date:selected.start_date,end_date:selected.end_date,title:selected.title});
 const table=supabase.from('nexus_work_schedules');
 const {data:saved,error:e}=!persisted
 ?await table.insert({...changes,company_id:companyId,created_by:userId||(await supabase.auth.getUser()).data.user.id}).select('id').single()
 :await table.update(changes).eq('company_id',companyId).eq('id',selected.id).eq('updated_at',selected.updated_at).select('id').single();if(e?.code==='PGRST116')throw Error('A escala mudou ou você perdeu acesso. Confira suas alterações antes de recarregar.');if(e)throw e;resetTools();setEditing(false);setMessage('Escala salva com sucesso.');setPending(null);await load(saved.id);}catch(e){setError(e.message||'Não foi possível salvar a escala.');}finally{setBusy(false)}};
 const createMonth=async(e,mode='blank')=>{e?.preventDefault?.();if(!canManage||busy||!newMonth)return;setBusy(true);setError('');setMessage('');try{const month=mode==='suggested'?suggestMonthFromCycle(draft,newMonth):{key:newMonth,label:monthLabel(newMonth),notes:[],days:monthDays(newMonth)};if(draft?.months.some(m=>m.key===newMonth)){setMonthKey(newMonth);setMessage('Esse mês já existe na escala. Abra Editar escala para alterá-lo.');return}if(shop){month.days=month.days.map(d=>d.morningShift!==undefined?d:{date:d.date,weekday:d.weekday,morningShift:'',afternoonShift:'',off:'',support:'',vacation:''});month.notes.push('Tarde das 13:00 às 21:12.')}const months=[...(draft?.months||[]),month].sort((a,b)=>a.key.localeCompare(b.key));
 const start_date=months[0].days[0]?.date||months[0].key+'-01';
 const last=months[months.length-1];
 const end_date=last.days[last.days.length-1]?.date;
 const label=k=>monthLabel(k).replace(' de ',' ').replace(/^./,x=>x.toUpperCase());
 const prefix=selected?.title.split(' · ')[0]||title;
 const parts=selected?.title.split(' · ')||[];
 const heading=parts.length>1?parts.slice(0,-1).join(' · '):prefix.replace(/ (janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}.*$/i,'');
 const range=label(months[0].key)+(months.length>1?' a '+label(last.key):'');
 setPending({previous:monthKey,plan:{...selected,id:selected?.id||'draft',title:heading+' · '+range,start_date,end_date}});
 setDraft({...cleanData(draft),months});
 setMonthKey(newMonth);resetTools();setSelectedEmployee('');setEmployeeQuery('');setEmployeeStatusFilter('all');setExpandedDate('');setViewMode('list');
 setMessage('Rascunho de '+monthLabel(newMonth)+'. Salve para incluir o mês na escala ou descarte para voltar.');
 setEditing(true);}catch(e){setError(e.message||'Não foi possível criar a escala.');}finally{setBusy(false)}};
 const addEmployee=()=>{const name=newEmployee.trim();if(!name||!draft)return;setDraft(old=>({...old,employees:[...new Set([...old.employees,name])]}));setNewEmployee('');};
 const discard=()=>{if(!selected)return;setDraft(cleanData(persisted?.schedule_data));if(pending)setMonthKey(pending.previous);setPending(null);resetTools();setEditing(false);setMessage('');setError('');};

 useEffect(()=>setConfirmSaveWithWarnings(false),[draft])
 function changeStation(day,key,name,dir){
  const other=key==='morningStation'?'afternoonStation':'morningStation'
  function parse(k){
   const [line,...extra]=(day[k]||'').split('\n')
   const names=line.replace(/^\d+\s*•\s*/,'').split(', ').filter(x=>x&&x!=='—')
   if(names.some(x=>!draft.employees.includes(x)))return null
   return {names,write:()=>editDay(day.date,k,[names.length?names.length+' • '+names.join(', '):'',...extra].join('\n'))}
  }
  const from=parse(key),to=parse(other)
  if(!from||(!dir&&!to))return setError('Ajuste a lista de nomes no campo de pista antes de alterar o turno.')
  const a=from.names,i=a.indexOf(name)
  if(dir==='remove'){
   if(!canManage||!editing||busy||shop||i<0)return
   const shift=key==='morningStation'?'manhã':'tarde'
   if(!window.confirm(`Excluir ${name} da pista no turno da ${shift} de ${dateLabel(day.date)}? A pessoa continuará cadastrada na equipe.`))return
   a.splice(i,1)
   setError('')
  }
  else if(dir===2)a.push(name)
  else if(!dir){if(to.names.includes(name))return;a.splice(i,1);to.names.push(name);to.write()}
  else if(a[i+dir])[a[i],a[i+dir]]=[a[i+dir],a[i]]
  from.write()
 }

 return <section className="nexus-schedules-print space-y-4 min-w-0">
  <style jsx global>{`@media screen{
 .hydra-week{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(440px,45%)),1fr));align-items:start}
 .hydra-day.panel{container:daycard / inline-size;overflow-wrap:break-word;word-break:normal;min-width:0}
 .hydra-day.hydra-open{grid-column:1/-1}
 .hydra-day .hydra-shifts,.hydra-day .hydra-notes{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
 .hydra-day :is(label,button,h3,p,span,div){min-width:0;word-break:normal;overflow-wrap:break-word}
 .hydra-day :is(button,select,textarea){max-width:100%}
 .hydra-day button{min-height:38px}
 .hydra-day .hydra-notes>label:not(:first-child){border:1px solid var(--nx-line);border-radius:10px;padding:12px}
 .hydra-day .hydra-heading{display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;justify-content:space-between}
 .hydra-day .hydra-hours,.hydra-day .hydra-time{white-space:nowrap;font-variant-numeric:tabular-nums}
 .hydra-day .hydra-hours{font-size:13px;font-weight:500}
 .hydra-day .hydra-break{display:flex;gap:4px 16px;flex-wrap:wrap;align-items:baseline;line-height:1.5;border-top:1px solid var(--nx-line);padding:9px 0}
 .hydra-day .hydra-break:last-child{padding-bottom:0}
 .hydra-day .hydra-break strong{font-weight:500;flex:1 0 auto;max-width:100%}
 .hydra-day .hydra-time{font-size:13px;color:var(--nx-muted)}
 .hydra-day .hydra-edit-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
 .hydra-day .hydra-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
 .hydra-day .hydra-actions button{white-space:nowrap;min-height:40px!important}
 @container daycard (min-width:640px){.hydra-day .hydra-shifts{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @container daycard (min-width:600px){.hydra-day .hydra-notes{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @container daycard (max-width:420px){.hydra-day .hydra-actions{width:100%;justify-content:flex-start}.hydra-day .hydra-actions button{padding:7px!important}.hydra-day .hydra-edit{width:100%;min-height:44px}}
}@media print{.nxs-print-day{display:block!important}@page{size:landscape;margin:12mm}body *{visibility:hidden!important}body[data-nxs-print="posto"] .nexus-schedules-print,body[data-nxs-print="posto"] .nexus-schedules-print *,body[data-nxs-print="convenience"] .nexus-convenience-print,body[data-nxs-print="convenience"] .nexus-convenience-print *{visibility:visible!important}body[data-nxs-print="posto"] .nexus-schedules-print,body[data-nxs-print="convenience"] .nexus-convenience-print{position:absolute!important;inset:0!important;width:100%!important;padding:0!important;margin:0!important;color:#111!important;background:#fff!important;font-size:10pt!important}.nexus-schedules-print .panel,.nexus-schedules-print article,.nexus-schedules-print article>div,.nexus-schedules-print article label,.nexus-convenience-print .panel,.nexus-convenience-print article,.nexus-convenience-print article>div,.nexus-convenience-print article label{color:#111!important;background:#fff!important;border-color:#999!important;box-shadow:none!important;break-inside:avoid}.nexus-schedules-print .small,.nexus-schedules-print p,.nexus-schedules-print h2,.nexus-schedules-print h3,.nexus-schedules-print h4,.nexus-schedules-print span,.nexus-convenience-print .small,.nexus-convenience-print p,.nexus-convenience-print h2,.nexus-convenience-print h3,.nexus-convenience-print h4,.nexus-convenience-print span{color:#111!important}.nexus-schedules-print .nxs-no-print,.nexus-convenience-print .nxs-no-print,.nexus-schedules-print button,.nexus-convenience-print button,.nexus-schedules-print input,.nexus-convenience-print input,.nexus-schedules-print select,.nexus-convenience-print select,.nexus-schedules-print textarea,.nexus-convenience-print textarea{display:none!important}.nexus-schedules-print .nxs-print-header,.nexus-convenience-print .nxs-print-header{display:block!important}.nexus-schedules-print .grid,.nexus-convenience-print .grid{gap:8px!important}.nexus-schedules-print article,.nexus-convenience-print article{padding:10px!important}.nexus-schedules-print .text-slate-950,.nexus-convenience-print .text-slate-950{color:#111!important}}`}</style>
  <div className="panel p-4 nxs-no-print"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold flex items-center gap-2"><CalendarDays size={21}/>{title}</h2><p className="small mt-1">Consulte e organize folgas, turnos, {shop?"intervalos, apoio":"caixa, pista"} e férias por dia.</p></div><div className="flex flex-wrap gap-2">{selected&&currentMonth&&!editing&&<>
<button className="secondary flex items-center gap-2" onClick={()=>printMonth(calendarCells,title+' · '+monthLabel(monthKey),'',shop,draft.employees)}><Printer size={17}/>Imprimir mês · Equipe em 1 folha</button>
{selectedEmployee&&<button className="secondary flex items-center gap-2" onClick={()=>printMonth(calendarCells,title+' · '+monthLabel(monthKey),selectedEmployee,shop,draft.employees)}><Printer size={17}/>Calendário de {selectedEmployee}</button>}
{viewMode!=='month'&&<button className="secondary flex items-center gap-2" onClick={()=>printSchedule('posto')}><Printer size={17}/>{viewMode==='week'?'Imprimir semana':'Imprimir lista'}</button>}
</>}{canManage&&<button className="primary flex items-center gap-2" onClick={()=>setEditing(true)} disabled={!selected||editing||busy}><CalendarDays size={17}/>Editar escala</button>}</div></div>{!canManage&&<p className="small mt-3">Acesso somente para consulta. Proprietários e administradores podem editar escalas.</p>}</div>
  {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-nexus-300">{message}</p>}
  {loading?<div className="panel small">Carregando escalas…</div>:<>
   <div className="panel p-4 space-y-4 nxs-no-print"><div className="grid md:grid-cols-2 gap-3"><label className="text-sm">Escala<select className="field mt-1 w-full" disabled={editing} value={selected?.id||""} onChange={e=>chooseSchedule(e.target.value)}>{!schedules.length&&!pending&&<option value="">Nenhuma escala cadastrada</option>}{pending&&!persisted&&<option value="draft">{selected.title}</option>}{schedules.map(s=><option key={s.id} value={s.id}>{s.id===selected?.id?selected.title:s.title}</option>)}</select></label>{selected&&<label className="text-sm">Mês<select className="field mt-1 w-full" disabled={editing} value={monthKey} onChange={e=>setMonthKey(e.target.value)}>{draft.months.map(m=><option key={m.key} value={m.key}>{m.label||monthLabel(m.key)}</option>)}</select></label>}</div>
    {selected&&<><div className="grid sm:grid-cols-3 gap-3"><div className="rounded-lg border border-[var(--nx-line)] p-3"><p className="small">Período</p><p className="font-semibold mt-1">{new Date(selected.start_date+'T12:00:00').toLocaleDateString('pt-BR')} a {new Date(selected.end_date+'T12:00:00').toLocaleDateString('pt-BR')}</p></div><div className="rounded-lg border border-[var(--nx-line)] p-3"><p className="small">Funcionários na escala</p><p className="font-semibold mt-1">{draft.employees.length}</p></div><div className="rounded-lg border border-[var(--nx-line)] p-3"><p className="small">Dias neste mês</p><p className="font-semibold mt-1">{currentMonth?.days.length||0}</p></div></div><details open><summary className="cursor-pointer flex items-center gap-2 font-semibold"><UserRound size={17}/>Funcionários desta escala ({draft.employees.length})<span className="small font-normal">Toque em um nome para filtrar</span></summary><div className="flex flex-wrap gap-2 mt-3">{draft.employees.map(name=><button type="button" key={name} aria-pressed={selectedEmployee===name} onClick={()=>{setSelectedEmployee(old=>old===name?'':name);setEmployeeStatusFilter('all')}} className={`rounded-full border px-3 py-1 text-sm transition-colors ${selectedEmployee===name?'border-amber-300 bg-amber-300 font-semibold text-slate-950':'border-[var(--nx-line)] hover:border-amber-300'}`}>{name}</button>)}</div>{editing&&<div className="flex flex-wrap gap-2 mt-3"><input className="field flex-1 min-w-48" placeholder="Adicionar funcionário à lista" value={newEmployee} onChange={e=>setNewEmployee(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addEmployee()}}}/><button type="button" className="secondary flex items-center gap-1" onClick={addEmployee}><Plus size={16}/>Adicionar</button></div>}</details>{editing&&selectedEmployee&&<div className="flex gap-2"><button className="secondary" onClick={()=>moveEmployee(selectedEmployee,-1)}>↑ Subir nome</button><button className="secondary" onClick={()=>moveEmployee(selectedEmployee,1)}>↓ Descer nome</button></div>}
    {selectedEmployee&&<div className="rounded-lg border border-[var(--nx-line)] p-3 space-y-3"><div><strong>{selectedEmployee}</strong><span className="small"> — mostrando somente dias com folga, turno ou férias registrados.</span></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2"><span className="small block">Trabalhando</span><strong>{selectedEmployeeSummary.working}</strong></div><div className="rounded-md border border-amber-300 bg-amber-300 p-2 text-slate-950"><span className="block text-xs">Folgas</span><strong>{selectedEmployeeSummary.off}</strong></div><div className="rounded-md border border-sky-400/40 bg-sky-500/10 p-2"><span className="small block">Férias</span><strong>{selectedEmployeeSummary.vacation}</strong></div><div className={`rounded-md border p-2 ${selectedEmployeeSummary.conflicts?'border-red-400 bg-red-500/10':'border-[var(--nx-line)]'}`}><span className="small block">Conflitos</span><strong>{selectedEmployeeSummary.conflicts}</strong></div></div><div className="flex flex-wrap gap-2">{[['all','Todos'],['working','Trabalhando'],['off','Folgas'],['vacation','Férias']].map(([key,label])=><button type="button" key={key} aria-pressed={employeeStatusFilter===key} onClick={()=>setEmployeeStatusFilter(key)} className={`secondary !px-3 !py-1.5 ${employeeStatusFilter===key?'!border-amber-300 !text-amber-200':''}`}>{label}</button>)}<button type="button" className="small underline px-2" onClick={()=>setSelectedEmployee('')}>Limpar filtro</button></div><p className="small">Resumo de {currentMonth?.label||monthLabel(monthKey)}.</p></div>}
    {currentMonth?.notes?.length>0&&<details><summary className="cursor-pointer font-semibold">Observações da escala</summary><ul className="list-disc pl-5 mt-2 space-y-1 small">{currentMonth.notes.map((n,i)=><li key={i}>{n}</li>)}</ul></details>}
    <div className="flex flex-wrap items-center gap-2"><input className="field min-w-48 flex-1" placeholder="Filtrar dias por funcionário ou anotação" value={employeeQuery} onChange={e=>setEmployeeQuery(e.target.value)}/><span className="small">{visibleDays.length} dias exibidos</span><div className="flex flex-wrap rounded-lg border border-[var(--nx-line)] p-1" role="group" aria-label="Visualização da escala"><button type="button" aria-pressed={viewMode==='month'} className={`inline-flex items-center gap-1 rounded px-3 py-1.5 text-sm ${viewMode==='month'?'bg-nexus-900 text-white':''}`} onClick={()=>{setViewMode('month');setExpandedDate('')}}><CalendarDays size={16}/>Mês</button><button type="button" aria-pressed={viewMode==='week'} className={`inline-flex items-center gap-1 rounded px-3 py-1.5 text-sm ${viewMode==='week'?'bg-nexus-900 text-white':''}`} onClick={()=>{setViewMode('week');setExpandedDate('')}}><CalendarRange size={16}/>Semana</button><button type="button" aria-pressed={viewMode==='list'} className={`inline-flex items-center gap-1 rounded px-3 py-1.5 text-sm ${viewMode==='list'?'bg-nexus-900 text-white':''}`} onClick={()=>{setViewMode('list');setExpandedDate('')}}><List size={16}/>Lista</button></div></div>
    {!editingDate&&viewMode==='week'&&activeWeekStart&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--nx-line)] p-2"><button type="button" className="secondary !px-3 !py-2" aria-label="Semana anterior" disabled={activeWeekIndex<=0} onClick={()=>{setWeekStart(monthWeekStarts[activeWeekIndex-1]);setExpandedDate('')}}><ChevronLeft size={18}/></button><p className="text-sm font-semibold">{dateLabel(activeWeekStart)} a {dateLabel(activeWeekEnd)} <span className="small font-normal">· ciclo {shop?'segunda a domingo':'quarta a terça'}</span></p><button type="button" className="secondary !px-3 !py-2" aria-label="Próxima semana" disabled={activeWeekIndex>=monthWeekStarts.length-1} onClick={()=>{setWeekStart(monthWeekStarts[activeWeekIndex+1]);setExpandedDate('')}}><ChevronRight size={18}/></button></div>}
    <div className="flex flex-wrap gap-2"><span className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-300 px-3 py-1 text-xs font-semibold text-slate-950"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-slate-950"/>Folga</span><span className="inline-flex items-center gap-2 rounded-full border border-emerald-400 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">Turno de trabalho</span><span className="inline-flex items-center gap-2 rounded-full border border-sky-400 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-200">Férias</span></div>
    {editing&&<div id={shop?'shop-warnings':'station-warnings'} className={`nxs-no-print rounded-lg border p-3 ${scheduleWarnings.length?'border-amber-400 bg-amber-400/10':'border-emerald-500/30 bg-emerald-500/5'}`}><p className="font-semibold">{scheduleWarnings.length?`O HYDRA encontrou ${scheduleWarnings.length} ponto(s) para revisar.`:'Nenhum conflito de folga ou turno encontrado neste mês.'}</p>{conflictWarnings.length>0&&<div className="mt-3 rounded-md border border-red-400/40 bg-red-500/5 p-3"><p className="font-semibold text-red-200">Conflitos</p><ul className="mt-1 max-h-64 overflow-y-auto list-disc space-y-1 pl-5 text-sm">{conflictWarnings.map(w=><li key={w.id}>{w.message}</li>)}</ul></div>}{attentionWarnings.length>0&&<div className="mt-3 rounded-md border border-amber-400/40 p-3"><p className="font-semibold text-amber-200">Avisos para revisar</p><ul className="mt-1 max-h-64 overflow-y-auto list-disc space-y-1 pl-5 text-sm">{attentionWarnings.map(w=><li key={w.id}>{w.message}</li>)}</ul></div>}{confirmSaveWithWarnings&&<div className="mt-3 rounded-md border border-amber-400/50 p-3"><p className="text-sm">Revise os avisos. Novos conflitos de trabalho com folga ou férias bloqueiam o salvamento.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" className="secondary" onClick={()=>setConfirmSaveWithWarnings(false)}>Voltar e revisar</button><button type="button" className="primary" onClick={()=>save(true)} disabled={busy}>Salvar mesmo assim</button></div></div>}</div>}
    </>}
   </div>
   {selected&&currentMonth&&!editing&&<div className="nxs-no-print panel p-4">
 <button className="secondary" aria-expanded={review} onClick={()=>setReview(!review)}>{review?'Fechar revisão':'Revisar todos os meses'}</button>
 {review&&<div className="mt-3 space-y-2"><p className="small">Confira os avisos antes de editar. Ciclos completos que atravessam dois meses aparecem nos dois. A revisão usa a meta de um domingo de folga por pessoa em cada mês completo.</p>
 {allReviews.map(m=><details key={m.key}><summary className="cursor-pointer py-2">{monthLabel(m.key)} · {m.items.filter(w=>w.type==='conflict').length} conflitos · {m.items.filter(w=>w.type!=='conflict').length} avisos</summary>
 <ul className="max-h-72 overflow-y-auto text-sm space-y-2">{m.items.map(w=><li key={w.id}>{w.type==='conflict'&&<strong>Conflito · </strong>}{w.message}</li>)}</ul></details>)}</div>}
 </div>}
   {selected&&currentMonth&&<><div className="nxs-print-header mb-3 hidden"><h1 className="text-2xl font-bold">{selected.title}</h1><p>{selectedEmployee?`Funcionário: ${selectedEmployee} · `:''}{currentMonth.label||monthLabel(monthKey)}{viewMode==='week'&&activeWeekStart?` · ${dateLabel(activeWeekStart)} a ${dateLabel(activeWeekEnd)}`:''}</p><hr className="my-2"/></div>
    {viewMode==='month'&&<div className="overflow-x-auto pb-2 nxs-no-print"><div className="min-w-[840px]"><div className="grid grid-cols-7 gap-2 mb-2">{['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(name=><div className="px-2 py-1 text-center text-xs font-semibold uppercase tracking-wide text-[var(--nx-muted)]" key={name}>{name}</div>)}</div><div className="grid grid-cols-7 gap-2">{calendarCells.map((day,index)=>{if(!day)return <div key={`empty-${index}`} aria-hidden="true"/>;const person=selectedEmployee?employeeDayStatus(day,selectedEmployee):null;const filtered=visibleDays.some(item=>item.date===day.date);const off=[day.off,day.morningOff,day.afternoonOff].filter(value=>String(value||'').trim()&&value!=='—');const selected=expandedDate===day.date;const tint=person?.conflict?'border-red-400 bg-red-500/10':person?.status==='off'?'border-amber-300 bg-amber-300 text-slate-950':person?.status==='vacation'?'border-sky-400 bg-sky-500/10':person?.roles?.length?'border-emerald-400 bg-emerald-500/5':'border-[var(--nx-line)]';return <button type="button" key={day.date} onClick={()=>setExpandedDate(old=>old===day.date?'':day.date)} aria-pressed={selected} aria-label={`${dateLabel(day.date)}${off.length?`, folga: ${off.join(', ')}`:''}`} className={`min-h-32 rounded-lg border p-2 text-left transition-colors hover:border-nexus-400 ${tint} ${selected?'ring-2 ring-nexus-400':''} ${!filtered?'opacity-60':''}`}><div className="flex items-center justify-between gap-1"><strong className="text-sm">{Number(day.date.slice(-2))}</strong>{person&&<span className="rounded-full border border-current px-1.5 py-0.5 text-[10px] font-bold">{person.status==='off'?'FOLGA':person.status==='vacation'?'FÉRIAS':person.status==='working'?'TRABALHO':'—'}</span>}</div>{selectedEmployee?<div className="mt-2 space-y-1 text-xs"><p className="line-clamp-2">{person.roles.length?person.roles.join(', '):person.off?'Folga '+person.offSlots.join(' e '):person.vacation?'Férias':'Sem registro'}</p>{person.conflict&&<span className="font-bold">Conflito de turno</span>}</div>:<div className="mt-2 space-y-1 text-xs"><p className="line-clamp-2"><strong>Folga:</strong> {off.join(', ')||'—'}</p>{shop?<p className="whitespace-pre-line">{day.morningShift}<br/>{day.afternoonShift}</p>:<><p className="truncate" title={`Caixa manhã: ${day.morningCash||'—'}; tarde: ${day.afternoonCash||'—'}`}><strong>Caixa:</strong> {day.morningCash||'—'} / {day.afternoonCash||'—'}</p><p className="truncate" title={`Pista manhã: ${day.morningStation||'—'}; tarde: ${day.afternoonStation||'—'}`}><strong>Pista:</strong> {day.morningStation||'—'} / {day.afternoonStation||'—'}</p></>}{day.vacation&&day.vacation!=='—'&&<p className="truncate font-semibold text-sky-200">Férias: {day.vacation}</p>}</div>}</button>})}</div></div><p className="small mt-2">Selecione um dia para abrir ou editar os detalhes.</p></div>}
    {viewMode==='month'&&expandedDate&&<p className="nxs-no-print small">Detalhes de {dateLabel(expandedDate)}</p>}
    {<div className={viewMode==='week'?'hydra-week':'space-y-3'}>{visibleDays.map(day=>{
 const hide=viewMode==='month'&&!editingDate&&day.date!==expandedDate?'hidden nxs-print-day ':'';
 const editingThisDay=editing&&(!editingDate||editingDate===day.date)&&day.date.startsWith(monthKey);
 const controls=canManage&&!editing&&day.date.startsWith(monthKey)&&<button className="secondary hydra-edit" onClick={()=>{setEditingDate(day.date);setEditing(true);setExpandedDate(day.date)}}>Editar dia</button>;
 if(shop){const movingRows=movingSlot?.date===day.date?shiftRows(day[movingSlot.key]):null,movingName=movingRows?.[movingSlot?.index]?.name||'';return <article className={hide+(editingThisDay||expandedDate===day.date?"hydra-open ":"")+"hydra-day panel min-w-0 space-y-3 p-4"} key={day.date}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold capitalize">{dateLabel(day.date)}</h3>{day.support&&day.support!=='Equipe suficiente'&&<span className={`rounded-full border px-3 py-1 text-xs font-semibold ${/confirmar/i.test(day.support)?'border-amber-300 bg-amber-300 text-slate-950':'border-sky-400/50 bg-sky-500/10 text-sky-200'}`}>{/confirmar/i.test(day.support)?'Apoio a confirmar':day.support.startsWith('Intermediário ')?'Turno intermediário':'Precisa de apoio'}</span>}</div><div className="hydra-shifts">{editableFields.slice(0,2).map(([key,label])=><label className="block rounded-lg border border-emerald-400/30 bg-emerald-500/5 p-3 text-sm" key={key}><span className="font-semibold hydra-heading"><span>{label.split(' · ')[0]}</span><span className="hydra-hours">{key==="afternoonShift" && currentMonth?.notes?.some(n=>n.includes("Tarde das 13:00 às 21:12")) ? "13:00 às 21:12" : label.split(" · ")[1]}</span></span>{editingThisDay&&shiftRows(day[key])?<><details><summary>Editar horários e nomes</summary><textarea className="field w-full" value={day[key]} onChange={e=>updateDay(day.date,key,e.target.value)}/></details> <div className="mt-2 space-y-2">{shiftRows(day[key]).map((row,index)=><div key={`${row.prefix}-${index}`} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--nx-line)] p-2"><span className="small">{row.prefix.trim()}</span><button type="button" className="rounded-full border border-emerald-300/50 bg-emerald-500/10 px-3 py-1.5 font-medium">{row.name}</button><span className="ml-auto hydra-actions"><button type="button" className="secondary !min-h-8 !px-2" aria-label={`Mover ${row.name} para cima`} title="Mover para cima" onClick={()=>moveShiftRow(day.date,key,index,-1)} disabled={index===0}><ArrowUp size={14}/></button><button type="button" className="secondary !min-h-8 !px-2" aria-label={`Mover ${row.name} para baixo`} title="Mover para baixo" onClick={()=>moveShiftRow(day.date,key,index,1)} disabled={index===shiftRows(day[key]).length-1}><ArrowDown size={14}/></button><button type="button" className="secondary flex !min-h-8 items-center gap-1 !px-2" aria-label={`Mover ${row.name} para o outro turno`} title="Mover de turno" onClick={()=>setMovingSlot({date:day.date,key,index})}><ArrowLeftRight size={14}/><span className="hidden sm:inline">Mover</span></button><button type="button" className="secondary inline-flex !min-h-8 items-center gap-1 !px-2 !text-red-400 hover:!bg-red-500/10" aria-label={`Excluir ${row.name} deste turno`} title="Excluir deste turno" disabled={busy} onClick={()=>removeShiftRow(day,key,index)}><Trash2 size={14}/>Excluir</button></span>{movingSlot?.date===day.date&&movingSlot.key!==key&&<div className="mt-2 space-y-2 rounded-lg border border-sky-300/50 bg-sky-500/10 p-3"><p className="text-xs text-sky-100">Mover <strong>{movingName}</strong> para o turno {key==='morningShift'?'da manhã':'da tarde'}. Ela sairá do turno atual e o HYDRA calculará automaticamente a pausa dela.</p><p className="small">Intervalo previsto: {nextBreakInterval(day[key],key)||'não há faixa livre de uma hora'}</p><div className="flex flex-wrap gap-2"><button type="button" className="primary min-h-9 px-3 text-xs" onClick={()=>transferShiftPerson(day.date,movingSlot.key,movingSlot.index,key)}>Mover e calcular intervalo</button><button type="button" className="secondary min-h-9 px-3 text-xs" onClick={()=>setMovingSlot(null)}>Cancelar</button></div></div>}</div>)}</div>{editingThisDay&&<div className="mt-3"><button type="button" className="secondary flex min-h-9 items-center gap-2 px-3 text-sm" onClick={()=>{setAddingShift({date:day.date,key});setNewShiftEmployee('');setError('')}}><Plus size={15}/>Adicionar pessoa neste turno</button>{addingShift?.date===day.date&&addingShift.key===key&&<div className="mt-2 space-y-2 rounded-lg border border-[var(--nx-line)] p-3"><label className="block text-xs">Pessoa<select className="field mt-1 w-full" value={newShiftEmployee} onChange={e=>setNewShiftEmployee(e.target.value)}><option value="">Selecione uma pessoa</option>{draft.employees.filter(name=>!shiftRows(day[key]).some(row=>row.name.trim().toLocaleLowerCase('pt-BR')===name.trim().toLocaleLowerCase('pt-BR'))).map(name=><option key={name} value={name}>{name}</option>)}</select></label><p className="small">Intervalo calculado automaticamente: {nextBreakInterval(day[key],key)||'não há faixa livre de uma hora'}</p><div className="flex flex-wrap gap-2"><button type="button" className="primary flex min-h-9 items-center gap-2 px-3 text-sm" onClick={addPersonToShift}><Plus size={14}/>Adicionar ao turno</button><button type="button" className="secondary min-h-9 px-3 text-sm" onClick={()=>setAddingShift(null)}>Cancelar</button></div></div>}</div>}{movingSlot?.date===day.date&&movingSlot.key===key&&<p className="small rounded-lg border border-sky-300/40 bg-sky-500/10 p-2">Informe o novo horário no outro turno. A pessoa sairá deste turno.</p>}</>:editingThisDay?<textarea className="field mt-2 min-h-24 w-full" value={day[key]||''} onChange={e=>updateDay(day.date,key,e.target.value)} placeholder="Horários e nomes"/>:shiftRows(day[key])?.length?<span className="block mt-2">{shiftRows(day[key]).map((row,i)=><span key={i} className="hydra-break"><span className="hydra-time">{row.prefix.trim()}</span><strong>{row.name}</strong></span>)}</span>:<p className="mt-2 whitespace-pre-line small">{day[key]||'Sem turno registrado'}</p>}</label>)}</div><div className="hydra-notes">{editableFields.slice(2).map(([key,label])=><label className={`block text-sm ${key==='off'?'rounded-lg border border-amber-300 bg-amber-300 p-3 text-slate-950':''}`} key={key}><span className="font-semibold">{label}</span>{editingThisDay?<textarea className="field mt-2 min-h-16 w-full" value={day[key]||''} onChange={e=>updateDay(day.date,key,e.target.value)} placeholder={key==='off'?'Nomes ou folga coletiva':'Observação'}/>:<p className={`mt-1 whitespace-pre-line small ${key==='off'?'!font-bold !text-slate-950':''}`}>{day[key]||'—'}</p>}</label>)}</div>{controls}</article>}

    const personStatus=selectedEmployee?employeeDayStatus(day,selectedEmployee):null;
    const compactWeek=!editingThisDay&&viewMode==='week'&&expandedDate!==day.date;
    const statusClass=personStatus?.conflict?'border-red-400 bg-red-500/15 text-red-200':personStatus?.status==='off'?'border-amber-300 bg-amber-300 text-slate-950':personStatus?.status==='vacation'?'border-sky-400 bg-sky-500/15 text-sky-200':'border-emerald-400 bg-emerald-500/10 text-emerald-200';
    const statusLabel=personStatus?.conflict?'Atenção: folga/férias e turno':personStatus?.status==='off'?'Folga':personStatus?.status==='vacation'?'Férias':personStatus?.roles?.length?'Trabalhando — '+personStatus.roles.join(', '):'Trabalhando';
    return <article className={hide+(editingThisDay||expandedDate===day.date?"hydra-open ":"")+"hydra-day panel min-w-0 p-4 space-y-3"} key={day.date}>
     <div className="flex flex-wrap justify-between items-center gap-2">
      {viewMode==='week'?<button type="button" className="flex items-center gap-2 text-left font-semibold" onClick={()=>setExpandedDate(old=>old===day.date?'':day.date)} aria-expanded={!compactWeek}>
       <h3 className="capitalize">{dateLabel(day.date)}</h3><ChevronDown size={17} className={compactWeek?'':'rotate-180'}/>
      </button>:<h3 className="font-semibold capitalize">{dateLabel(day.date)}</h3>}
      <div className="flex flex-wrap items-center gap-2">
       {personStatus&&<span className={'rounded-full border px-3 py-1 text-xs font-semibold '+statusClass}>{statusLabel}</span>}
       {day.vacation&&day.vacation!=='—'&&<span className="rounded-full border border-sky-400/50 bg-sky-500/10 px-3 py-1 text-xs text-sky-200">Férias: {day.vacation}</span>}
      </div>
     </div>
     {compactWeek?<div className="grid grid-cols-1 gap-2">
      {[['Manhã','morningOff','morningCash','morningStation'],['Tarde','afternoonOff','afternoonCash','afternoonStation']].map(([shift,off,cash,station])=><div key={shift} className="space-y-1 rounded-lg border border-[var(--nx-line)] p-3">
       <h4 className="font-semibold">{shift}</h4>
       <p className="rounded-md border border-amber-300 bg-amber-300 px-2 py-1 text-sm font-semibold text-slate-950"><span className="font-bold">Folga:</span> {day[off]||'—'}</p>
       <div className="rounded-md border border-emerald-400/30 bg-emerald-500/5 px-2 py-1 text-sm"><span className="font-semibold text-emerald-200">Caixa:</span> {day[cash]||'—'}<p className="mt-1 whitespace-pre-line"><span className="font-semibold text-emerald-200">Pista:</span> {day[station]||'—'}</p></div>
      </div>)}
      <button type="button" className="small flex items-center justify-center gap-1 py-1 underline" onClick={()=>setExpandedDate(day.date)}>Ver detalhes do dia <ChevronDown size={14}/></button>
     </div>:<><div className="hydra-shifts">{[['Manhã',fields.slice(0,3)],['Tarde',fields.slice(3,6)]].map(([shift,group])=><div className="rounded-lg border border-[var(--nx-line)] p-3 space-y-3" key={shift}><h4 className="font-semibold">{shift}</h4>{group.map(f=>{const key=f.key;return <label className={'block text-sm '+(f.kind==='off'?'rounded-lg border border-amber-300 bg-amber-300 p-3 text-slate-950':'')} key={key}><span className={'font-semibold '+(f.kind==='off'?'text-slate-950':'')}>{f.label}{f.kind==='off'&&<span className="ml-2 rounded-full bg-slate-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">Folga</span>}</span>{editingThisDay&&key.endsWith('Station')&&<div className="my-2 space-y-2">{String(day[key]||'').split('\n')[0].replace(/^\d+\s*•\s*/,'').split(', ').filter(n=>draft.employees.includes(n)).map(name=><div key={name} className="hydra-edit-row border-b border-[var(--nx-line)] py-2"><strong>{name}</strong><span className="hydra-actions">{[-1,1,0].map(dir=><button type="button" className="secondary" key={dir} onClick={()=>changeStation(day,key,name,dir)}>{dir===0?'Mover para '+(key==='morningStation'?'tarde':'manhã'):dir<0?'↑':'↓'}</button>)}<button type="button" className="secondary inline-flex items-center gap-1 !text-red-400 hover:!bg-red-500/10" aria-label={`Excluir ${name} da pista neste turno`} disabled={busy} onClick={()=>changeStation(day,key,name,'remove')}><Trash2 size={14}/>Excluir</button></span></div>)}<select className="field w-full" value="" onChange={e=>changeStation(day,key,e.target.value,2)}><option value="">Adicionar pessoa neste turno</option>{draft.employees.filter(n=>!employeeDayStatus(day,n).roles.length).map(n=><option key={n}>{n}</option>)}</select></div>}{editingThisDay?<textarea className={'field mt-2 w-full min-h-14 '+(f.kind==='off'?'border-amber-600 bg-amber-50 text-slate-950 placeholder:text-slate-500':'')} value={day[key]||''} onChange={e=>editDay(day.date,key,e.target.value)} placeholder="Nome(s), horário ou observação"/>:<p className={'mt-1 whitespace-pre-line '+(f.kind==='off'?'font-semibold text-slate-950':'small')}>{day[key]||'Sem folga registrada'}</p>}</label>})}</div>)}</div>{editingThisDay&&<label className="block text-sm">Férias / observação do dia<textarea className="field mt-1 w-full min-h-12" value={day.vacation||''} onChange={e=>editDay(day.date,'vacation',e.target.value)} placeholder="Férias, feriado ou posto fechado"/></label>}</>}
{controls}</article>;
   })}</div>}
</>}


   {!selected&&<div className="panel p-4"><h3 className="font-semibold">Nenhuma escala de {title} cadastrada para {companyName||'esta empresa'}</h3><p className="small mt-1">Crie uma escala mensal em branco. A lista de funcionários será aproveitada da escala existente quando houver.</p>{canManage&&<form onSubmit={createMonth} className="mt-4 flex flex-wrap items-end gap-3"><label className="text-sm">Mês da escala<input className="field mt-1 block" type="month" value={newMonth} onChange={e=>setNewMonth(e.target.value)}/></label><button className="primary flex items-center gap-2" disabled={busy||!newMonth}><Plus size={17}/>{busy?'Criando…':'Criar escala mensal'}</button></form>}</div>}
   {selected&&canManage&&<div className="nxs-no-print flex flex-wrap gap-2">{editing?<><button className="primary flex items-center gap-2" onClick={()=>save()} disabled={busy}><Save size={17}/>{busy?'Salvando…':pending?'Salvar mês':editingDate?'Salvar dia':'Salvar alterações'}</button><button className="secondary flex items-center gap-2" onClick={discard} disabled={busy}><RotateCcw size={16}/>{pending?"Descartar mês":"Descartar"}</button></>:<div className="flex flex-wrap items-end gap-2"><label className="text-sm">Adicionar mês à escala<input className="field mt-1 block" type="month" value={newMonth} onChange={e=>setNewMonth(e.target.value)}/></label><button type="button" className="secondary flex items-center gap-2" onClick={e=>createMonth(e,'blank')} disabled={busy||!newMonth}><Plus size={16}/>{busy?'Criando…':'Criar mês em branco'}</button><button type="button" className="primary flex items-center gap-2" onClick={e=>createMonth(e,'suggested')} disabled={busy||!newMonth||!draft?.months.some(m=>m.days?.length)}><CalendarRange size={16}/>{busy?'Preparando…':'Sugerir mês pelo ciclo 5x2'}</button></div>}</div>}
  </>}
 </section>;
}
