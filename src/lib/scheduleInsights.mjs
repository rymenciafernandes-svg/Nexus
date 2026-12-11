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

export function getScheduleWarnings(schedule,focusedMonthKey){
 const days=(schedule?.months||[]).flatMap(month=>month.days||[]).filter(day=>/^\d{4}-\d{2}-\d{2}$/.test(day.date)).sort((a,b)=>a.date.localeCompare(b.date));
 const focusedDates=new Set((schedule?.months||[]).find(month=>month.key===focusedMonthKey)?.days?.map(day=>day.date)||[]);
 const warnings=[];
 for(const day of days){
  if(!focusedDates.has(day.date))continue;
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
  const date=dateFromISO(day.date);const cycleStart=new Date(date);cycleStart.setUTCDate(date.getUTCDate()-((date.getUTCDay()-3+7)%7));
  const cycleKey=cycleStart.toISOString().slice(0,10);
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
  const cycleEnd=new Date(`${entry.cycleKey}T00:00:00Z`);cycleEnd.setUTCDate(cycleEnd.getUTCDate()+6);
  const end=cycleEnd.toISOString().slice(0,10);
  warnings.push({id:`weekly:${entry.cycleKey}:${entry.employee}`,type:'extra-rest',date:entry.focusedDates[0],message:`${entry.employee} já tem ${entry.count} folgas no ciclo de ${formatDate(entry.cycleKey)} a ${formatDate(end)} (quarta a terça). Confira antes de adicionar outra.`});
 }
 return warnings.sort((a,b)=>a.date.localeCompare(b.date)||a.message.localeCompare(b.message,'pt-BR'));
}
