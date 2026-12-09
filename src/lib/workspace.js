import {supabase} from './supabase';

export async function workspace(company, action, data = {}) {
  const response = await supabase.rpc('nexus_workspace', {p_company: company, p_action: action, p_data: data});
  if (response.error) {
    if (response.error.code === '42501') signal('nx-workspace-locked', company);
    throw new Error(response.error.message || 'Não foi possível consultar o servidor.');
  }
  return response.data;
}

export function signal(event, scope) {
  window.dispatchEvent(new CustomEvent(event, {detail: scope}));
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

export function officeCache(user, company, material) {
  const scope = user + ':' + company;
  const prefix = 'nx-office-v2:' + scope + ':';
  const raw = Uint8Array.from(material.match(/../g), value => parseInt(value, 16));
  const key = crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const aad = new TextEncoder().encode(scope);
  async function write(file, revision, dirty) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const json = new TextEncoder().encode(JSON.stringify({file, revision, dirty}));
    const bytes = await crypto.subtle.encrypt({name:'AES-GCM', iv, additionalData:aad}, await key, json);
    localStorage.setItem(prefix + file.id, bytesToBase64(iv) + '.' + bytesToBase64(new Uint8Array(bytes)));
    signal('nx-office-change', scope);
  }
  async function get(id) {
    const record = localStorage.getItem(prefix + id);
    if (!record) return null;
    const parts = record.split('.').map(part => Uint8Array.from(atob(part), c => c.charCodeAt(0)));
    const buffer = await crypto.subtle.decrypt({name:'AES-GCM', iv:parts[0], additionalData:aad}, await key, parts[1]);
    return JSON.parse(new TextDecoder().decode(buffer));
  }
  async function list() {
    const entries = await Promise.all(Object.keys(localStorage).filter(k => k.startsWith(prefix)).map(k => get(k.slice(prefix.length))));
    return entries.filter(Boolean);
  }
  async function migrate() {
    const oldKey = 'nx-office:' + scope;
    const original = localStorage.getItem(oldKey);
    if (!original) return;
    const legacy = JSON.parse(original);
    for (const file of legacy) {
      if (!file.id || !file.type) throw new Error('Revise a cópia local antiga antes de migrar.');
      if (!localStorage.getItem(prefix + file.id)) await write(file, 0, true);
    }
    if (localStorage.getItem(oldKey) === original) localStorage.removeItem(oldKey);
  }
  function remove(id) { localStorage.removeItem(prefix + id); signal('nx-office-change', scope); }
  return {scope, prefix, write, get, list, migrate, remove};
}

export async function listOffice(company) {
  const files = [];
  for (let offset = 0;; offset += 100) {
    const page = await workspace(company, 'files', {offset});
    files.push(...page);
    if (page.length < 100) return files;
  }
}

export const WIDGET_ID = '00000000-0000-4000-8000-000000000001';
export const defaultWidgets = ['files', 'notes', 'calendar', 'today'];
export function blankFile(type) {
  return {id:crypto.randomUUID(), type, name:'Sem título', folder:'Geral', body:'', cells:{}, date:'',
    rowCount:20, colCount:8, pinned:false, reminder:null};
}
export function localDateInput(value) {
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
