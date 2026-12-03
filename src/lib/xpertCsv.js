import Papa from 'papaparse';

const clean = (v) => String(v ?? '').trim();
const numeric = (v) => {
  const s = clean(v).replace(/\s/g, '');
  if (!s) return null;
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
};
const headerAt = (row) => row.findIndex((v) => /^c[oó]digo$/i.test(clean(v))) >= 0 && row.some((v) => /^produto$/i.test(clean(v)));
const field = (row, columns, key) => clean(row[columns[key]]);
const locate = (row) => {
  const cols = {};
  row.forEach((v, i) => {
    const x = clean(v).toLowerCase().replace(/[.\s]/g, '');
    if (x === 'código' || x === 'codigo') cols.code = i;
    if (x === 'códalter' || x === 'codalter') cols.alternative_code = i;
    if (x === 'códbarra' || x === 'codbarra') cols.barcode = i;
    if (x === 'produto') cols.name = i;
    if (x === 'quantidade') cols.quantity = i;
    if (x === 'contagem') cols.counted = i;
    if (x === 'diferença' || x === 'diferenca') cols.difference = i;
  });
  return cols;
};
export function parseXpertCsv(text) {
  const parsed = Papa.parse(text, { header: false, skipEmptyLines: false });
  const byCode = new Map();
  const errors = [];
  let columns = null;
  let headers = 0;
  parsed.data.forEach((row, i) => {
    if (headerAt(row)) { columns = locate(row); headers++; return; }
    if (!columns) return;
    const code = field(row, columns, 'code');
    const name = field(row, columns, 'name').replace(/\.{5,}.*/, '').trim();
    if (!code || !name || /^total|^empresa:/i.test(name)) return;
    if (!/^[\w./-]{1,60}$/.test(code)) return;
    const quantity = numeric(field(row, columns, 'quantity'));
    if (quantity === null || quantity < 0) { errors.push(`Linha ${i + 1}: quantidade inválida para ${code}`); return; }
    const item = { code, name, alternative_code: field(row, columns, 'alternative_code'), barcode: field(row, columns, 'barcode'), quantity, counted: numeric(field(row, columns, 'counted')), difference: numeric(field(row, columns, 'difference')) };
    if (byCode.has(code)) { errors.push(`Linha ${i + 1}: código duplicado ${code} (não importado novamente)`); return; }
    byCode.set(code, item);
  });
  if (!headers) throw new Error('Cabeçalho XPERT não encontrado. Confira o formato do relatório.');
  if (!byCode.size) throw new Error('Nenhum produto válido encontrado.');
  return { items: [...byCode.values()], errors, headers };
}
export async function readXpertFile(file) {
  const bytes = await file.arrayBuffer();
  let text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(bytes);
  return parseXpertCsv(text);
}
