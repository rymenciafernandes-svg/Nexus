'use client';
import {useEffect,useState} from 'react';
import {readAppearance,saveAppearance,themes} from '../lib/appearance';

export default function NexusSettings({companyName,userId}) {
  const [appearance,setAppearance]=useState({theme:'green',density:'comfortable'});
  useEffect(()=>setAppearance(readAppearance(userId)),[userId]);
  function update(settings) {
    setAppearance(settings);
    saveAppearance(userId,settings);
  }
  return <section className="space-y-5">
    <div className="panel"><h2 className="text-xl font-semibold">Configurações do Sistema</h2></div>
    <div className="panel space-y-4">
      <h3 className="font-semibold">Aparência</h3>
      <label className="block text-sm">Tema do Nexus
        <select className="field mt-1 w-full max-w-sm" value={appearance.theme} onChange={e=>update({...appearance,theme:e.target.value})}>
          {Object.entries(themes).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <label className="block text-sm">Espaçamento
        <select className="field mt-1 w-full max-w-sm" value={appearance.density} onChange={e=>update({...appearance,density:e.target.value})}>
          <option value="comfortable">Confortável</option><option value="compact">Compacto</option>
        </select>
      </label>
      <button className="secondary" onClick={()=>update({theme:'green',density:'comfortable'})}>Restaurar aparência padrão</button>
    </div>
    <div className="panel"><h3 className="font-semibold">Empresa selecionada</h3><p className="small mt-2">{companyName||'Nenhuma empresa selecionada'}</p><p className="small mt-2">Cadastro de novos usuários e permissões não é alterado por esta tela.</p></div>
  </section>;
}
