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
 const days=dates.map((date,index)=>({date,morningOff:index<3?'Ana':'',morningCash:'',morningStation:'',afternoonOff:'',afternoonCash:'',afternoonStation:'',vacation:''}));
 const result=getScheduleWarnings({employees:['Ana'],months:[{key:'2027-01',days}]},'2027-01');
 assert.equal(result.length,1);
 assert.match(result[0].message,/Ana já tem 3 folgas no ciclo de 06\/01\/2027 a 12\/01\/2027/);
});

test('Não acusa duas folgas e ignora uma semana fora do mês em edição',async()=>{
 const {getScheduleWarnings}=await import('../src/lib/scheduleInsights.mjs');
 const days=['2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10','2027-01-11','2027-01-12'].map((date,index)=>({date,morningOff:index<2?'Ana':'',vacation:''}));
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
