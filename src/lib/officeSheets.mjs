import Papa from 'papaparse';
import {unzipSync, strFromU8} from 'fflate';

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ref = /^[A-Z](?:[1-9][0-9]?|100)$/;
const MAX_BYTES = 2 * 1024 * 1024;
function dimensions(rows, cols) { return {rowCount:Math.max(1, Math.min(100, rows)), colCount:Math.max(1, Math.min(26, cols))}; }

export function sheetEvaluator(cells = {}) {
  const answers = new Map(), active = new Set();
  function evaluate(key) {
    if (!ref.test(key)) return '#REF';
    if (active.has(key)) return '#CICLO';
    if (answers.has(key)) return answers.get(key);
    if (active.size >= 150) return '#LIMITE';
    const text = String(cells[key] ?? '');
    if (!text.startsWith('=')) return text;
    active.add(key);
    const value = formula(text.slice(1).trim().toUpperCase());
    active.delete(key); answers.set(key, value);
    return value;
  }
  function formula(expression) {
    const range = /^(SUM|AVERAGE|MIN|MAX|COUNT)\(([A-Z])(\d{1,3}):([A-Z])(\d{1,3})\)$/.exec(expression);
    if (range) {
      const [,fn,left,from,right,to] = range;
      if (+from < 1 || +to > 100 || +to < +from || left > right) return '#REF';
      const nums = [];
      for (let c = LETTERS.indexOf(left); c <= LETTERS.indexOf(right); c++) {
        for (let r = +from; r <= +to; r++) {
          const v = evaluate(LETTERS[c] + r);
          if (String(v).startsWith('#')) return v;
          if (v !== '' && Number.isFinite(Number(v))) nums.push(Number(v));
        }
      }
      const sum = nums.reduce((a,b) => a+b, 0);
      if (fn === 'SUM') return sum;
      if (fn === 'COUNT') return nums.length;
      if (!nums.length) return 0;
      return fn === 'AVERAGE' ? sum / nums.length : fn === 'MIN' ? Math.min(...nums) : Math.max(...nums);
    }
    if (ref.test(expression)) return evaluate(expression);
    const binary = /^([A-Z]\d+|-?\d+(?:\.\d+)?)\s*([+*/-])\s*([A-Z]\d+|-?\d+(?:\.\d+)?)$/.exec(expression);
    if (!binary) return '#FÓRMULA';
    const operand = token => /^[A-Z]/.test(token) ? evaluate(token) : token;
    const a = operand(binary[1]), b = operand(binary[3]);
    if (String(a).startsWith('#')) return a;
    if (String(b).startsWith('#')) return b;
    const n = Number(a), m = Number(b);
    if (!Number.isFinite(n) || !Number.isFinite(m)) return '#VALOR';
    if (binary[2] === '/') return m === 0 ? '#DIV/0' : n / m;
    return binary[2] === '+' ? n+m : binary[2] === '-' ? n-m : n*m;
  }
  return evaluate;
}

export function parseCsv(text) {
  const result = Papa.parse(text.replace(/^\uFEFF/, ''), {preview:101, delimitersToGuess:[';', ',', '\t', '|']});
  if (result.errors.some(e => e.code !== 'UndetectableDelimiter')) throw new Error('Revise as aspas e os separadores do CSV.');
  const rows = result.data;
  if (rows.length && rows.at(-1).every(x => x === '')) rows.pop();
  const cells = {}; let count = 0;
  rows.slice(0,100).forEach((row,i) => {
    count = Math.max(count, row.length);
    row.slice(0,26).forEach((v,j) => { if (v !== '') cells[LETTERS[j]+(i+1)] = v; });
  });
  return {cells, ...dimensions(rows.length,count), truncated:rows.length>100 || count>26 || result.meta.truncated && rows.length>=100};
}
export function exportCsv(file) {
  const value = sheetEvaluator(file.cells);
  const rows = Array.from({length:file.rowCount || 20}, (_,i) =>
    Array.from(LETTERS.slice(0,file.colCount || 8), col => {
      const v = String(value(col + (i+1)));
      if (/^[\s]*[=+@-]|^[\t\r]/.test(v) && !/^-?\d+(?:[.,]\d+)?$/.test(v)) return "'" + v;
      return v;
    }));
  return '\uFEFF' + Papa.unparse(rows, {delimiter:';', quotes:true});
}

function xml(bytes) {
  if (!bytes) throw new Error('Estrutura de planilha incompleta.');
  const source = strFromU8(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error('XML de planilha inválido.');
  const doc = new DOMParser().parseFromString(source,'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('XML de planilha inválido.');
  return doc;
}
const tags = (root, name) => Array.from(root.getElementsByTagNameNS('*', name));
const textOf = (el, name) => tags(el,name).map(x => x.textContent).join('');
export async function importWorkbook(file) {
  if (!file.size || file.size > MAX_BYTES) throw new Error('Escolha um arquivo de até 2 MB.');
  if (/\.csv$/i.test(file.name)) {
    const buf = await file.arrayBuffer();
    let text;
    try { text = new TextDecoder('utf-8', {fatal:true}).decode(buf); }
    catch { text = new TextDecoder('windows-1252').decode(buf); }
    return [{name:file.name.replace(/\.csv$/i,''), read:() => parseCsv(text)}];
  }
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Escolha um arquivo CSV ou XLSX.');
  let total = 0, entries = 0;
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {filter:item => {
    if (++entries > 2000) throw new Error('O arquivo contém componentes demais.');
    if (!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(item.name)) return false;
    total += item.originalSize;
    if (item.originalSize > 4*1024*1024 || total>12*1024*1024) throw new Error('O conteúdo aberto do XLSX excede 12 MB.');
    return true;
  }});
  const book = xml(zip['xl/workbook.xml']), rels = xml(zip['xl/_rels/workbook.xml.rels']);
  const paths = new Map(tags(rels,'Relationship').filter(r => r.getAttribute('TargetMode') !== 'External')
    .map(r => [r.getAttribute('Id'),r.getAttribute('Target')]));
  const shared = zip['xl/sharedStrings.xml'] ? tags(xml(zip['xl/sharedStrings.xml']),'si').map(el => textOf(el,'t')) : [];
  return tags(book,'sheet').flatMap(sheet => {
    const target = paths.get(sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id') || sheet.getAttribute('r:id'));
    const path = target?.startsWith('/') ? target.slice(1) : 'xl/'+target;
    if (!zip[path]) return [];
    return [{name:sheet.getAttribute('name'), read() {
      const cells={}; let row=1,col=1,truncated=false;
      for (const c of tags(xml(zip[path]),'c')) {
        const key=c.getAttribute('r'), type=c.getAttribute('t'), raw=textOf(c,'v'), f=textOf(c,'f');
        if (!ref.test(key)) { truncated=true; continue; }
        let value;
        if (f) {
          const native = /^([A-Z]\d+|-?\d+(?:\.\d+)?)(\s*[+*/-]\s*([A-Z]\d+|-?\d+(?:\.\d+)?))?$|^(SUM|AVERAGE|COUNT|MIN|MAX)\([A-Z]\d+:[A-Z]\d+\)$/i;
          value = native.test(f) || !raw ? '='+f : raw;
        } else value=type==='s'?shared[+raw] : type==='inlineStr'?textOf(c,'t') : type==='b'?(raw==='1'?'TRUE':'FALSE'):raw;
        if (value === undefined || value === '') continue;
        cells[key]=String(value); row=Math.max(row,+key.slice(1)); col=Math.max(col,LETTERS.indexOf(key[0])+1);
      }
      return {cells, ...dimensions(row,col), truncated};
    }}];
  });
}
