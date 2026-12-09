import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {listOffice, officeCache, signal, workspace} from '../../lib/workspace';

const Files = createContext(null);
export const useFiles = () => useContext(Files);

export function WorkspaceFiles({userId, companyId, material, children}) {
  const cache = useMemo(() => officeCache(userId, companyId, material), [userId, companyId, material]);
  const [local, setLocal] = useState([]), [cloud, setCloud] = useState([]), [error, setError] = useState('');
  const mounted = useRef(false), sequence = useRef(0), localSequence = useRef(0);
  const localRefresh = useCallback(async () => {
    const which = ++localSequence.current;
    try {
      const copy = await cache.list();
      if (mounted.current && which === localSequence.current) setLocal(copy);
    } catch { if (mounted.current) setError('Não foi possível ler uma cópia protegida neste navegador.'); }
  }, [cache]);
  const refresh = useCallback(async () => {
    const which = ++sequence.current;
    try {
      const items = await listOffice(companyId);
      if (mounted.current && which === sequence.current) { setCloud(items); setError(''); }
    } catch (e) { if (mounted.current) setError(e.message); }
  }, [companyId]);
  const announce = () => signal('nx-cloud-change', cache.scope);
  async function save(file, revision = 0) {
    const clean = {...file, name:file.name.trim(), folder:(file.folder || 'Geral').trim() || 'Geral'};
    if (!clean.name || clean.name.length > 160) throw new Error('Informe um título de até 160 caracteres.');
    if (new Blob([JSON.stringify(clean)]).size > 485000) throw new Error('O arquivo excede 480 KB. Reduza o texto ou o tamanho das imagens.');
    let localOk = true;
    try { await cache.write(clean, revision, true); } catch { localOk = false; }
    let saved;
    try { saved = await workspace(companyId, 'save_file', {file:clean, revision}); }
    catch (e) {
      if (!localOk) throw new Error('Falha ao gravar na nuvem e no navegador. Exporte o rascunho. ' + e.message);
      return {revision, pending:true, message:'Cópia local pendente de sincronização. ' + e.message};
    }
    if (saved.conflict) return {revision, conflict:true, message:'A versão da nuvem mudou. Reabra a versão atual ou salve seu rascunho como uma cópia.'};
    try { await cache.write(clean, saved.revision, false); } catch { localOk = false; }
    announce();
    return {revision:saved.revision, message:localOk ? 'Salvo na nuvem e neste navegador.' : 'Salvo na nuvem. O navegador está sem espaço para a cópia local.'};
  }
  async function open(id, preferCloud = false) {
    let copy;
    try { copy = await cache.get(id); } catch { /* A remote copy can still be opened. */ }
    if (copy?.dirty && !preferCloud) return copy;
    try {
      const remote = await workspace(companyId, 'file', {id});
      if (remote) return remote;
      if (preferCloud) throw new Error('O arquivo foi removido da nuvem.');
    } catch (e) { if (!copy || preferCloud) throw e; }
    if (!copy) throw new Error('Arquivo indisponível.');
    return copy;
  }
  async function removeCloud(id, revision) {
    const res = await workspace(companyId, 'delete_file', {id, revision});
    if (res.conflict) throw new Error('O arquivo mudou. Atualize antes de excluir.');
    announce();
  }
  useEffect(() => {
    mounted.current = true;
    cache.migrate().catch(e => setError(e.message)).finally(localRefresh);
    refresh();
    const onLocal = e => { if (e.detail === cache.scope) localRefresh(); };
    const onCloud = e => { if (e.detail === cache.scope) refresh(); };
    const storage = e => { if (!e.key || e.key.startsWith(cache.prefix)) localRefresh(); };
    const visible = () => { if (document.visibilityState === 'visible') refresh(); };
    let syncing = false;
    const online = async () => {
      if (syncing) return;
      syncing = true;
      try {
        for (const copy of await cache.list()) {
          if (!mounted.current) break;
          if (copy.dirty) await save(copy.file, copy.revision);
        }
      } catch (e) { if (mounted.current) setError(e.message); }
      finally { syncing = false; if (mounted.current) refresh(); }
    };
    window.addEventListener('nx-office-change', onLocal);
    window.addEventListener('nx-cloud-change', onCloud);
    window.addEventListener('storage', storage);
    window.addEventListener('online', online);
    document.addEventListener('visibilitychange', visible);
    return () => {
      mounted.current = false; ++sequence.current; ++localSequence.current;
      window.removeEventListener('nx-office-change', onLocal); window.removeEventListener('nx-cloud-change', onCloud);
      window.removeEventListener('storage', storage); window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [cache, localRefresh, refresh]);
  const entries = new Map(cloud.map(item => [item.id, {...item, cloud:true}]));
  for (const copy of local) {
    const previous = entries.get(copy.file.id);
    entries.set(copy.file.id, {...(!previous || copy.dirty ? copy.file : previous),
      id:copy.file.id, revision:previous?.revision ?? copy.revision, cloud:Boolean(previous), local:true, dirty:copy.dirty});
  }
  return <Files.Provider value={{entries:[...entries.values()], cloud, local, error, refresh, save, open,
    removeCloud, cache, companyId}}>{children}</Files.Provider>;
}
