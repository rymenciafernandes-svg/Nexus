const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const eachUnits=new Set(['un','und','unid','unidade','unidades','pc','pcs','peca','pecas']);
const packUnits=new Set(['pct','pcte','pacote','pacotes','cx','caixa','caixas','fd','fardo','fardos','cartela','cartelas','kit','kits']);

/** Infer pack contents only from an explicit XML unit conversion or product text. */
export function inferPackCount({description='',commercialUnit='',quantity=0,tributaryUnit='',tributaryQuantity=0}={}){
 const com=normalized(commercialUnit).replace(/[^a-z]/g,'');
 const trib=normalized(tributaryUnit).replace(/[^a-z]/g,'');
 const q=Number(quantity),tq=Number(tributaryQuantity);
 if(packUnits.has(com)&&eachUnits.has(trib)&&q>0&&tq>q){
  const count=tq/q;
  if(Number.isFinite(count)&&count<=10000)return {count,source:'conversão de unidades informada no XML'};
 }
 const text=normalized(description).replace(/[^a-z0-9.,/×x ]/g,' ').replace(/\s+/g,' ').trim();
 const candidates=[
  /\b(\d{1,4})\s*(?:unidades?|unid\.?|unds?|un\b|pecas?|pcs?)\b/,
  /\b(?:pct|pcte|pacotes?|fardos?|fd|caixas?|cx|cartelas?|kits?)\s*(?:com|c\/|de)?\s*(\d{1,4})(?:\s*(?:unidades?|unid\.?|unds?|un\b|pecas?|pcs?))?\b/,
  /\b(\d{1,3})\s*[x×]\s*\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|lt)\b/
 ];
 for(const pattern of candidates){const match=text.match(pattern),count=Number(match?.[1]);if(Number.isInteger(count)&&count>1&&count<=10000)return {count,source:'descrição do produto no XML'};}
 return null;
}
