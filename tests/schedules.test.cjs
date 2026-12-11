const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const home=read('src/pages/index.js');
const screen=read('src/components/NexusSchedules.jsx');
const convenience=read('src/components/NexusConvenienceSchedule.jsx');
const migration=read('supabase/migrations/20261210170525_nexus_work_schedules.sql');
const insights=read('src/lib/scheduleInsights.mjs');

test('Escalas aparece como módulo próprio e abre sua tela',()=>{
 assert.match(home,/\['schedules-folder','Escalas',CalendarDays\]/);
 assert.match(home,/\['schedules','Escala Posto',CalendarDays\]/);
 assert.match(home,/\['schedules-convenience','Escala Conveniência',CalendarDays\]/);
 assert.match(home,/<NexusSchedules\b/);
 assert.match(home,/<NexusConvenienceSchedule\b/);
 assert.match(home,/aria-controls="nexus-schedule-subnav"/);
});

test('Posto e conveniência consultam escalas separadas por empresa e prefixo',()=>{
 assert.match(screen,/ilike\('title','Escala Posto%'/);
 assert.match(screen,/Escala Posto/);
 assert.doesNotMatch(screen,/<NexusConvenienceSchedule\b/);
 assert.match(convenience,/Escala Conveniência/);
 assert.match(convenience,/ilike\('title','Escala Conveniência%'/);
 assert.match(convenience,/morningShift/);
 assert.match(convenience,/afternoonShift/);
});

test('Leitura e gravação das escalas filtram pela empresa ativa',()=>{
 assert.equal((screen.match(/\.eq\('company_id',companyId\)/g)||[]).length,3);
 assert.match(screen,/from\('nexus_work_schedules'\)/);
});

test('Membros consultam; apenas proprietários e administradores alteram escalas',()=>{
 assert.match(migration,/for select to authenticated/);
 assert.match(migration,/m\.role in \('owner', 'admin'\)/);
 assert.match(migration,/enable row level security/);
 assert.doesNotMatch(migration,/for delete/);
 assert.match(screen,/const canManage=\['owner','admin'\]\.includes\(companyRole\)/);
});

test('Escala mensal é preparada com dias e períodos vazios, sem criar turnos automáticos',()=>{
 assert.match(screen,/monthDays=key=>/);
 assert.match(screen,/morningStation:''/);
 assert.match(screen,/afternoonStation:''/);
 assert.match(screen,/mode==='suggested'\?suggestMonthFromCycle\(draft,newMonth\)/);
 assert.match(screen,/Criar mês em branco/);
 assert.match(screen,/Sugerir mês pelo ciclo 5x2/);
 assert.match(insights,/export function suggestMonthFromCycle/);
});

test('Nomes de funcionários permitem filtrar dias e escolher folga, turno ou férias',()=>{
 assert.match(screen,/aria-pressed=\{selectedEmployee===name\}/);
 assert.match(screen,/employeeStatusFilter==='all'\|\|status\.status===employeeStatusFilter/);
 assert.match(screen,/\['all','Todos'\],\['working','Trabalhando'\],\['off','Folgas'\],\['vacation','Férias'\]/);
 assert.match(insights,/export function employeeDayStatus/);
});

test('Validador da escala avisa sobre folga no mesmo dia de um turno',()=>{
 assert.match(insights,/status\.conflict/);
 assert.match(insights,/também para trabalhar/);
});

test('Validador sinaliza mais de duas folgas no ciclo de quarta a terça',()=>{
 assert.match(insights,/entry\.count<=2/);
 assert.match(insights,/quarta a terça/);
 assert.match(screen,/Salvar mesmo assim/);
});

test('A escala oferece semana, lista, navegação e detalhes por dia',()=>{
 assert.match(screen,/viewMode==='week'/);
 assert.match(screen,/viewMode==='month'/);
 assert.match(screen,/Selecione um dia para abrir ou editar os detalhes/);
 assert.match(screen,/min-w-\[840px\]/);
 assert.match(screen,/aria-label="Semana anterior"/);
 assert.match(screen,/aria-label="Próxima semana"/);
 assert.match(screen,/Ver detalhes do dia/);
});

test('Alertas do assistente separam conflitos de avisos para revisar',()=>{
 assert.match(screen,/Conflitos/);
 assert.match(screen,/Avisos para revisar/);
});

test('Escala permite imprimir ou salvar PDF e oculta controles da página',()=>{
 assert.match(screen,/Imprimir \/ PDF/);
 assert.match(screen,/window\.print\(\)/);
 assert.match(screen,/@media print/);
 assert.match(screen,/nxs-print-header/);
});

test('Assistente sinaliza turnos sem responsável',()=>{
 assert.match(insights,/type:'coverage'/);
 assert.match(screen,/Avisos para revisar/);
});

test('Conveniência permite editar e salvar um único dia sem liberar para todos',()=>{
 assert.match(convenience,/Editar dia/);
 assert.match(convenience,/editingDate===day\.date/);
 assert.match(convenience,/Salvar dia/);
 assert.match(convenience,/Cancelar/);
 assert.match(convenience,/setEditingDate\(day\.date\)/);
 assert.match(convenience,/\.eq\('company_id',companyId\)\.eq\('id',selected\.id\)/);
});

test('Equipe da conveniência pode reorganizar nomes com controles para celular',()=>{
 assert.match(convenience,/Equipe da conveniência \(\{employeeCount\}\)/);
 assert.match(convenience,/Mover \$\{name\} para cima/);
 assert.match(convenience,/Mover \$\{name\} para baixo/);
 assert.match(convenience,/const moveEmployee=\(name,direction\)/);
 assert.match(convenience,/employees\[index\],employees\[next\]/);
 assert.match(convenience,/Toque em um nome e use as setas para mudar a ordem/);
});

test('Nomes em folga têm contraste forte sobre o cartão amarelo',()=>{
 assert.match(convenience,/key==='off'\?'!font-bold !text-slate-950'/);
});

test('Editor do dia mostra funcionários dos turnos como botões reposicionáveis',()=>{
 assert.match(convenience,/const shiftRows=value=>/);
 assert.match(convenience,/Mover \$\{row\.name\} para cima/);
 assert.match(convenience,/Mover \$\{row\.name\} para baixo/);
 assert.match(convenience,/const moveShiftRow=\(date,key,index,direction\)/);
 assert.match(convenience,/shiftRows\(day\[key\]\)/);
 assert.match(convenience,/rows\[index\]\.name,rows\[next\]\.name/);
 assert.match(convenience,/row\.prefix\+row\.name/);
 assert.match(convenience,/Mover de turno/);
 assert.match(convenience,/Mover e calcular intervalo/);
 assert.match(convenience,/const transferShiftPerson=\(date,sourceKey,sourceIndex,targetKey\)/);
 assert.match(convenience,/source\.splice\(sourceIndex,1\)/);
 assert.match(convenience,/const nextBreakInterval=\(value,shiftKey\)/);
 assert.match(convenience,/\['09:00','10:00','11:00','12:00'\]/);
 assert.match(convenience,/\['16:00','17:00','18:00','19:00','20:00'\]/);
 assert.match(convenience,/Intervalo previsto:/);
 assert.match(convenience,/Adicionar pessoa neste turno/);
 assert.match(convenience,/Adicionar ao turno/);
 assert.match(convenience,/Intervalo calculado automaticamente:/);
 assert.match(convenience,/const addPersonToShift=\(\)/);
});
