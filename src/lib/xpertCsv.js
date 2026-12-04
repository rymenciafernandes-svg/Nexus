import Papa from 'papaparse';

const clean = (v) => String(v ?? '').trim();
const validBarcode = (v) => { const s=clean(v); return /^\\d{8,14}$/.test(s) ? s : ''; };
const numeric = (v) => {
  const s = clean(v).replace(/\s/g, '');
  if (!s) return null;
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
};
const headerAt = (row) => row.findIndex((v) => /^c[oó]digo$/i.test(clean(v))) >= 0 && row.some((v) => /^produto$/i.test(clean(v)));
const field = (row, columns, key) => columns[key] === undefined ? '' : clean(row[columns[key]]);
const locate = (row) => {
  const cols = {};
  row.forEach((v, i) => {
    const x = clean(v).toLowerCase().replace(/[.\s]/g, '');
    if (x === 'código' || x === 'codigo') cols.code = i;
    if (x === 'códalter' || x === 'codalter') cols.alternative_code = i;
    if (x === 'códbarra' || x === 'codbarra') cols.barcode = i;
    if (x === 'produto') cols.name = i;
    if (['categoria','grupo','grupodeproduto','grupodeprodutos','subgrupo','departamento','seção','secao'].includes(x)) cols.category = i;
    const normalized = x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_-]/g,'');
    if (['custo','custounitario','precocusto','precocompra','valorcusto','vlcusto','vlrcusto'].includes(normalized)) cols.cost = i;
    if (['preco','precovenda','precodevenda','valorvenda','vlvenda','vlrvenda','vendavarejo'].includes(normalized)) cols.price = i;
    if (x === 'quantidade' || x === 'qtde') cols.quantity = i;
    if (x === 'saldo') cols.balance = i;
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
  let currentCategory = '';
  let countingLayout = false;
  parsed.data.forEach((row, i) => {
    if (headerAt(row)) { columns = locate(row); countingLayout = columns.quantity !== undefined && columns.balance !== undefined && row.some(v=>/^qtde\s*$/i.test(clean(v))); headers++; return; }
    if (columns && !countingLayout && columns.category === undefined) {
      const cells=row.map(clean).filter(Boolean);
      const marker=cells.find(v=>/^(?:categoria|grupo|subgrupo|departamento|seção|secao)\s*:/i.test(v));
      if(marker && cells.length<=3){currentCategory=marker.replace(/^[^:]+:\s*/,'').trim().slice(0,100);return;}
    }
    if (!columns) return;
    if (countingLayout) {
      const marker=clean(row[0]).toLowerCase();
      if(marker==='grupo:') { const entries=row.map((v,j)=>({v:clean(v),j})).filter(x=>x.v && x.j>0); const label=entries.find(x=>!/^[0-9]+$/.test(x.v)); if(label)currentCategory=label.v.slice(0,100); return; }
      if(/^empresa:|^sub-grupo:|^artigo:/.test(marker)) return;
      const code=clean(row[0]);
      if(!/^\d{1,60}$/.test(code)) return;
      const name=clean(row[9]) || clean(row[8]) || clean(row[3]);
      if(!name) return;
      const quantity=numeric(clean(row[21]) || clean(row[19]) || clean(row[13]) || clean(row[24]));
      if(quantity===null || quantity<0){errors.push('Linha '+(i+1)+': quantidade inválida para '+code);return;}
      if(byCode.has(code)){errors.push('Linha '+(i+1)+': código duplicado '+code);return;}
      byCode.set(code,{code,name,quantity,category:currentCategory,barcode:([4,3,1].map(j=>validBarcode(row[j])).find(Boolean)||''),alternative_code:'',cost:null,price:null,counted:null,difference:null});
      return;
    }
    const code = field(row, columns, 'code');
    const name = field(row, columns, 'name').replace(/\.{5,}.*/, '').trim();
    if (!code || !name || /^total|^empresa:/i.test(name)) return;
    if (!/^[\w./-]{1,60}$/.test(code)) return;
    const quantity = numeric(field(row, columns, 'quantity'));
    if (quantity === null || quantity < 0) { errors.push(`Linha ${i + 1}: quantidade inválida para ${code}`); return; }
    const costRaw=field(row,columns,'cost'),priceRaw=field(row,columns,'price');
    const cost=numeric(costRaw),price=numeric(priceRaw);
    if ((costRaw&&(cost===null||cost<0))||(priceRaw&&(price===null||price<0))){errors.push(`Linha ${i+1}: custo ou preço inválido para ${code} (produto não importado)`);return;}
    const item = { code, name, cost, price, alternative_code: field(row, columns, 'alternative_code'), barcode: validBarcode(field(row, columns, 'barcode')), quantity, category:(columns.category!==undefined?field(row,columns,'category'):currentCategory).slice(0,100), counted: numeric(field(row, columns, 'counted')), difference: numeric(field(row, columns, 'difference')) };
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
