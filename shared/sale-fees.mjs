// Taxas e juros compartilham um único cadastro; valores em centavos e taxas em pontos-base.
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id);
function cents(value,label){
 if(!Number.isSafeInteger(value)||value<0)throw new Error(label+': valor inválido.');
 return value;
}
export function normalizeFeePresets(input){
 if(!Array.isArray(input)||input.length>100)throw new Error('Cadastre até 100 taxas.');
 const ids=new Set(),names=new Set();
 return input.map(f=>{
  const name=typeof f?.name==='string'?f.name.trim():'';
  if(!validId(f?.id)||ids.has(f.id)||!name||name.length>80||/[\x00-\x1f\x7f]/.test(name)||names.has(name.toLowerCase()))throw new Error('Cadastro de taxa inválido ou duplicado.');
  const rateBps=cents(f.rateBps,'Percentual da taxa'),fixedCents=cents(f.fixedCents,'Valor fixo da taxa');
  if(rateBps>10000||(!rateBps&&!fixedCents))throw new Error('Informe uma taxa positiva de até 100% e/ou valor fixo.');
  ids.add(f.id);names.add(name.toLowerCase());
  return {id:f.id,name,rateBps,fixedCents};
 });
}
export function normalizeFeeSelections(input=[]){
 if(!Array.isArray(input)||input.length>100)throw new Error('Seleção de taxas inválida.');
 const ids=new Set();
 return input.map(f=>{
  if(!validId(f?.id)||ids.has(f.id)||typeof f.passed!=='boolean')throw new Error('Seleção de taxa inválida ou duplicada.');
  ids.add(f.id);
  return {id:f.id,passed:f.passed,...(f.expectedCents===undefined?{}:{expectedCents:cents(f.expectedCents,'Taxa esperada')})};
 });
}
export function calculateSaleFees(baseCents,presets=[],selections=[]){
 cents(baseCents,'Base da venda');
 const byId=new Map(normalizeFeePresets(presets).map(f=>[f.id,f]));
 let total=0,passed=0;
 const fees=normalizeFeeSelections(selections).map(selection=>{
  const f=byId.get(selection.id);
  if(!f)throw new Error('Taxa não cadastrada ou removida. Confira a seleção.');
  const amount_cents=cents(Number((BigInt(baseCents)*BigInt(f.rateBps)+5000n)/10000n+BigInt(f.fixedCents)),'Taxa calculada');
  if(selection.expectedCents!==undefined&&selection.expectedCents!==amount_cents)throw new Error('A taxa mudou. Volte ao fechamento e confira os valores.');
  total=cents(total+amount_cents,'Total de taxas');
  if(selection.passed)passed=cents(passed+amount_cents,'Taxas repassadas');
  return {...f,passed:selection.passed,amount_cents};
 });
 const total_cents=cents(baseCents+passed,'Total da venda');
 return {fees,base_cents:baseCents,total_cents,fee_total_cents:total,fee_passed_cents:passed,net_revenue_cents:total_cents-total};
}
// Rateio estável de qualquer acréscimo/custo, inclusive quando excede a base.
export function allocateFeeCents(weights,amount){
 cents(amount,'Rateio da taxa');
 if(!Array.isArray(weights)||!weights.length)throw new Error('Itens inválidos para rateio.');
 const sum=weights.reduce((n,w)=>n+BigInt(cents(w,'Base do item')),0n);
 if(sum===0n){if(amount)throw new Error('Base de rateio inválida.');return weights.map(()=>0);}
 const parts=weights.map(w=>Number(BigInt(w)*BigInt(amount)/sum));
 let remaining=amount-parts.reduce((n,w)=>n+w,0);
 const order=weights.map((w,i)=>({i,rest:BigInt(w)*BigInt(amount)%sum})).sort((a,b)=>a.rest===b.rest?a.i-b.i:a.rest>b.rest?-1:1);
 for(const {i} of order){if(!remaining)break;parts[i]++;remaining--;}
 return parts;
}
