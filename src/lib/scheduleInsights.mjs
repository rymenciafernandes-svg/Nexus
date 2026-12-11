const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();

export function employeeIsListed(value,employee){
 const target=normalize(employee);
 if(!target)return false;
 return String(value||'').split(/[\n,]/).flatMap(part=>part.split(/\s+e\s+/i)).some(part=>{
  const name=normalize(part.replace(/^\s*\d+\s*[•.:-]\s*/,'').replace(/^\s*\+\s*/, '').replace(/\s+das\s+\d.*$/i,'').replace(/\s+das\s+.*$/i,'').trim());
  return name===target;
 });
}

export function employeeDayStatus(day,employee){
 const offSlots=[];
 if(employeeIsListed(day?.morningOff,employee))offSlots.push('manhã');
 if(employeeIsListed(day?.afternoonOff,employee))offSlots.push('tarde');
 const roles=[];
 for(const [key,label] of [['morningCash','caixa • manhã'],['morningStation','pista • manhã'],['afternoonCash','caixa • tarde'],['afternoonStation','pista • tarde']]){
  if(employeeIsListed(day?.[key],employee))roles.push(label);
 }
 const vacation=employeeIsListed(day?.vacation,employee);
 const off=offSlots.length>0;
 return {off,offSlots,roles,vacation,conflict:(off||vacation)&&roles.length>0,status:vacation?'vacation':off?'off':roles.length?'working':'unknown'};
}

const dateFromISO=value=>new Date(`${value}T00:00:00Z`);
const formatDate=value=>dateFromISO(value).toLocaleDateString('pt-BR',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});

export function cycleStartForDate(value){
 const date=dateFromISO(value);
 date.setUTCDate(date.getUTCDate()-((date.getUTCDay()-3+7)%7));
 return date.toISOString().slice(0,10);
}

export function addScheduleDays(value,amount){
 const date=dateFromISO(value);date.setUTCDate(date.getUTCDate()+amount);
 return date.toISOString().slice(0,10);
}

export function employeeMonthSummary(days,employee){
 const summary={working:0,off:0,vacation:0,conflicts:0};
 for(const day of days||[]){
  const status=employeeDayStatus(day,employee);
  if(status.roles.length)summary.working++;
  if(status.off)summary.off++;
  if(status.vacation)summary.vacation++;
  if(status.conflict)summary.conflicts++;
 }
 return summary;
}

export function suggestMonthFromCycle(schedule,monthKey){
 const match=/^(\d{4})-(\d{2})$/.exec(monthKey||'');
 if(!match)throw new Error('Escolha um mês válido para gerar a sugestão.');
 const [year,month]=match.slice(1).map(Number);
 const total=new Date(Date.UTC(year,month,0)).getUTCDate();
 const existing=(schedule?.months||[]).flatMap(item=>item.days||[]).filter(day=>/^\d{4}-\d{2}-\d{2}$/.test(day.date)).sort((a,b)=>a.date.localeCompare(b.date));
 if(!existing.length)throw new Error('Não há dias cadastrados para usar como base. Crie uma escala em branco primeiro.');
 const weekday=['dom.','seg.','ter.','qua.','qui.','sex.','sáb.'];
 const days=Array.from({length:total},(_,index)=>{
  const date=`${monthKey}-${String(index+1).padStart(2,'0')}`;
  const target=dateFromISO(date);
  let template=null;
  for(let offset=14;offset<=existing.length*14+370&&!template;offset+=14){
   const sourceDate=addScheduleDays(date,-offset);
   template=existing.find(day=>day.date===sourceDate)||null;
  }
  if(!template){
   const dayOfWeek=target.getUTCDay();
   template=[...existing].reverse().find(day=>dateFromISO(day.date).getUTCDay()===dayOfWeek)||null;
  }
  if(!template)return {date,weekday:weekday[target.getUTCDay()],morningOff:'',morningCash:'',morningStation:'',afternoonOff:'',afternoonCash:'',afternoonStation:'',vacation:''};
  return {...template,date,weekday:weekday[target.getUTCDay()],vacation:''};
 });
 const label=new Date(Date.UTC(year,month-1,1)).toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
 return {key:monthKey,label,notes:['Sugestão baseada na repetição do ciclo de 14 dias. Revise férias, feriados, trocas e cobertura antes de publicar.'],days};
}

export function getScheduleWarnings(schedule,focusedMonthKey){
 const days=(schedule?.months||[]).flatMap(month=>month.days||[]).filter(day=>/^\d{4}-\d{2}-\d{2}$/.test(day.date)).sort((a,b)=>a.date.localeCompare(b.date));
 const focusedDates=new Set((schedule?.months||[]).find(month=>month.key===focusedMonthKey)?.days?.map(day=>day.date)||[]);
 const warnings=[];
 for(const day of days){
  if(!focusedDates.has(day.date))continue;
  for(const [shift,cash,station] of [['manhã','morningCash','morningStation'],['tarde','afternoonCash','afternoonStation']]){
   const closed=value=>/fechad[oa]s?/i.test(String(value||''));
   if(closed(day[cash])&&closed(day[station]))continue;
   for(const [role,key] of [['Caixa',cash],['Pista',station]])if(!String(day[key]||'').trim())warnings.push({id:`coverage:${day.date}:${shift}:${role}`,type:'coverage',date:day.date,message:`${shift[0].toUpperCase()+shift.slice(1)} de ${formatDate(day.date)} está sem responsável de ${role}.`});
  }
  for(const employee of schedule?.employees||[]){
   const status=employeeDayStatus(day,employee);
   if(status.conflict){
    const reason=status.vacation?'férias':'folga';
    warnings.push({id:`conflict:${day.date}:${employee}`,type:'conflict',date:day.date,message:`${employee} está marcado para ${reason} e também para trabalhar (${status.roles.join(', ')}) em ${formatDate(day.date)}.`});
   }
  }
 }
 const offByCycle=new Map();
 for(const day of days){
  const cycleKey=cycleStartForDate(day.date);
  for(const employee of schedule?.employees||[]){
   const status=employeeDayStatus(day,employee);
   if(!status.off)continue;
   const key=`${cycleKey}:${employee}`;
   const entry=offByCycle.get(key)||{employee,cycleKey,count:0,focusedDates:[]};
   entry.count++;
   if(focusedDates.has(day.date))entry.focusedDates.push(day.date);
   offByCycle.set(key,entry);
  }
 }
 for(const entry of offByCycle.values()){
  if(entry.count<=2||!entry.focusedDates.length)continue;
  const end=addScheduleDays(entry.cycleKey,6);
  warnings.push({id:`weekly:${entry.cycleKey}:${entry.employee}`,type:'extra-rest',date:entry.focusedDates[0],message:`${entry.employee} já tem ${entry.count} folgas no ciclo de ${formatDate(entry.cycleKey)} a ${formatDate(end)} (quarta a terça). Confira antes de adicionar outra.`});
 }
 return warnings.sort((a,b)=>a.date.localeCompare(b.date)||a.message.localeCompare(b.message,'pt-BR'));
}
