const test=require('node:test'),assert=require('node:assert/strict')
test('Pesquisa do cabeçalho usa o menu, aceita siglas e ignora acentos',async()=>{
 const {findModules}=await import('../src/lib/moduleSearch.mjs')
 const sections=[{label:'Gestão',items:[['schedules-folder','Escalas'],['schedules-convenience','Escala Conveniência'],['purchase-order','Gerador de Ordens de Compra'],['fuel-quality','Registro de Análises de Qualidade']]}]
 const ids=q=>findModules(sections,q).map(r=>r.id)
 assert.deepEqual(ids(' OC '),['purchase-order'])
 assert.deepEqual(ids('conveniencia escala'),['schedules-convenience'])
 assert.deepEqual(ids('boletim'),['fuel-quality'])
 assert.equal(ids('').length,3)
 assert.deepEqual(ids('inexistente'),[])
})
