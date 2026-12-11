const test=require('node:test');
const assert=require('node:assert/strict');

test('Reconhece nomes sem confundir funcionários com nomes parecidos',async()=>{
 const {employeeIsListed}=await import('../src/lib/scheduleInsights.mjs');
 assert.equal(employeeIsListed('4 • Cristiano Cesar, Davi','Cristiano Cesar'),true);
 assert.equal(employeeIsListed('4 • Cristiano Cesar, Davi','Cristiano'),false);
 assert.equal(employeeIsListed('+ Damião das 07:00 às 11:24','Damiao'),true);
});

test('Identifica folga, turno, férias e conflito no mesmo dia',async()=>{
 const {employeeDayStatus}=await import('../src/lib/scheduleInsights.mjs');
 const day={morningOff:'Ana Clara',morningStation:'2 • Ana Clara, Bruno',vacation:'—'};
 assert.deepEqual(employeeDayStatus(day,'Ana Clara'),{off:true,offSlots:['manhã'],roles:['pista • manhã'],vacation:false,conflict:true,status:'off'});
 assert.equal(employeeDayStatus({afternoonCash:'Bruno',vacation:'Ana Clara'},'Ana Clara').status,'vacation');
});

test('Aponta a terceira folga dentro do ciclo de quarta a terça',async()=>{
 const {getScheduleWarnings}=await import('../src/lib/scheduleInsights.mjs');
 const dates=['2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10','2027-01-11','2027-01-12'];
 const days=dates.map((date,index)=>({date,morningOff:index<3?'Ana':'',morningCash:'Caixa',morningStation:'Pista',afternoonOff:'',afternoonCash:'Caixa',afternoonStation:'Pista',vacation:''}));
 const result=getScheduleWarnings({employees:['Ana'],months:[{key:'2027-01',days}]},'2027-01');
 assert.equal(result.length,1);
 assert.match(result[0].message,/Ana já tem 3 folgas no ciclo de 06\/01\/2027 a 12\/01\/2027/);
});

test('Não acusa duas folgas e ignora uma semana fora do mês em edição',async()=>{
 const {getScheduleWarnings}=await import('../src/lib/scheduleInsights.mjs');
 const days=['2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10','2027-01-11','2027-01-12'].map((date,index)=>({date,morningOff:index<2?'Ana':'',morningCash:'Caixa',morningStation:'Pista',afternoonCash:'Caixa',afternoonStation:'Pista',vacation:''}));
 const result=getScheduleWarnings({employees:['Ana'],months:[{key:'2027-01',days},{key:'2027-02',days:[{date:'2027-02-01',morningOff:'Ana'}]}]},'2027-01');
 assert.equal(result.length,0);
});

test('Calcula resumo mensal do funcionário e mantém o ciclo começando na quarta',async()=>{
 const {cycleStartForDate,employeeMonthSummary}=await import('../src/lib/scheduleInsights.mjs');
 assert.equal(cycleStartForDate('2027-01-06'),'2027-01-06');
 assert.equal(cycleStartForDate('2027-01-12'),'2027-01-06');
 const summary=employeeMonthSummary([
  {morningStation:'2 • Ana',morningOff:'',vacation:''},
  {morningOff:'Ana',morningStation:'',vacation:''},
  {vacation:'Ana',morningStation:'',morningOff:''},
 ],'Ana');
 assert.deepEqual(summary,{working:1,off:1,vacation:1,conflicts:0});
});

test('Gera sugestão mensal repetindo o ciclo de 14 dias e remove férias antigas',async()=>{
 const {suggestMonthFromCycle}=await import('../src/lib/scheduleInsights.mjs');
 const days=Array.from({length:31},(_,i)=>{const date=`2027-01-${String(i+1).padStart(2,'0')}`;return {date,weekday:'',morningOff:i%14===3?'Ana':'',morningCash:i%14===1?'Bruno':'Caixa',morningStation:'Pista',afternoonOff:'',afternoonCash:'Rosana',afternoonStation:'Pista',vacation:i===0?'Ana':''};});
 const month=suggestMonthFromCycle({months:[{key:'2027-01',days}]},'2027-02');
 assert.equal(month.days.length,28);
 assert.equal(month.days[0].morningOff,'Ana');
 assert.equal(month.days[14].morningOff,'Ana');
 assert.equal(month.days[0].vacation,'');
 assert.match(month.notes[0],/Revise férias, feriados, trocas e cobertura/);
});

test('Avisa cobertura ausente e aceita turno fechado',async()=>{
 const {getScheduleWarnings}=await import('../src/lib/scheduleInsights.mjs');
 const days=[{date:'2027-01-06',morningCash:'',morningStation:'',afternoonCash:'Fechado',afternoonStation:'Posto fechado'}];
 const warnings=getScheduleWarnings({employees:[],months:[{key:'2027-01',days}]},'2027-01');
 assert.equal(warnings.filter(w=>w.type==='coverage').length,2);
 assert.ok(warnings.every(w=>w.message.includes('06/01/2027')));
});
