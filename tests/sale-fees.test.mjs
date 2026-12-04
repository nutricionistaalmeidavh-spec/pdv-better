import test from 'node:test';
import assert from 'node:assert/strict';
import {openCatalog} from '../electron/db.mjs';
import {calculateSaleFees,normalizeFeePresets,allocateFeeCents} from '../shared/sale-fees.mjs';
const company={name:'Loja Teste',document:'12345678901',address:'Rua Central 100'};
const presets=[{id:'ifood',name:'iFood',rateBps:2000,fixedCents:100},{id:'juros',name:'Juros',rateBps:0,fixedCents:500}];
test('taxas unificadas: repasse, custo interno, arredondamento e múltiplos cadastros',()=>{
 const result=calculateSaleFees(10000,presets,[{id:'ifood',passed:true},{id:'juros',passed:false}]);
 assert.equal(result.total_cents,12100);
 assert.equal(result.fee_total_cents,2600);
 assert.equal(result.fee_passed_cents,2100);
 assert.equal(result.net_revenue_cents,9500);
 assert.equal(calculateSaleFees(101,[{id:'a',name:'A',rateBps:5000,fixedCents:0}],[{id:'a',passed:true}]).fee_total_cents,51);
 assert.deepEqual(allocateFeeCents([1,1,1],5),[2,2,1]);
 assert.throws(()=>normalizeFeePresets([{...presets[0],rateBps:10001}]));
 assert.throws(()=>calculateSaleFees(100,presets,[{id:'missing',passed:true}]),/taxa/i);
 assert.throws(()=>calculateSaleFees(100,presets,[{id:'ifood',passed:true},{id:'ifood',passed:false}]));
});
test('venda preserva taxa histórica, pagamento, cancelamento e relatório sem movimentação fictícia',()=>{
 const db=openCatalog(':memory:');
 try{
  db.saveStoreProfile({...company,feePresets:presets});
  const p=db.save('products',{name:'Pedido',unit:'UN',sale_price_cents:'100,00',stock_milli:'5'});
  db.openSession({openingCashCents:0});
  const draft={items:[{id:p.id,quantityMilli:1000}],fees:[{id:'ifood',passed:true},{id:'juros',passed:false}]};
  const quote=db.quoteSale(draft);
  assert.equal(quote.total_cents,12100);
  assert.equal(quote.lines[0].payment_net_cents,12100);
  const input={...draft,key:'fee-order',fees:quote.fees.map(f=>({id:f.id,passed:f.passed,expectedCents:f.amount_cents})),payments:[{method:'cash',amountCents:12100}]};
  const sale=db.checkout(input);
  assert.equal(sale.fee_total_cents,2600);
  assert.equal(sale.fees[0].name,'iFood');
  assert.equal(db.checkout(input).id,sale.id);
  assert.equal(db.getCurrentSession().expected_cash_cents,12100);
  assert.equal(db.report().net_revenue_cents,9500);
  assert.equal(db.report().fee_breakdown.length,2);
  db.saveStoreProfile({...company,feePresets:[{...presets[0],rateBps:1000},presets[1]]});
  assert.equal(db.getSale(sale.id).fee_total_cents,2600);
  assert.throws(()=>db.checkout({...input,key:'stale'}),/taxa/i);
  db.cancelSale(sale.id);
  assert.equal(db.report().fee_total_cents,0);
  assert.equal(db.getCurrentSession().expected_cash_cents,0);
 }finally{db.close();}
});
test('taxa não repassada não modifica cobrança; treinamento não entra em relatórios',()=>{
 const db=openCatalog(':memory:');
 try{
  db.saveStoreProfile({...company,feePresets:presets});
  const p=db.save('products',{name:'Pedido',unit:'UN',sale_price_cents:'100,00',stock_milli:'4'});
  db.openSession({openingCashCents:0});
  const draft={items:[{id:p.id,quantityMilli:1000}],fees:[{id:'ifood',passed:false,expectedCents:2100}],payments:[{method:'pix',amountCents:10000}]};
  const sale=db.checkout({...draft,key:'absorbed'});
  assert.equal(sale.total_cents,10000);
  assert.equal(sale.fee_passed_cents,0);
  assert.equal(db.report().net_revenue_cents,7900);
  assert.equal(db.financeOverview().margin.net_margin_cents,7900);
  db.checkout({...draft,key:'training',training:true});
  assert.equal(db.report().fee_total_cents,2100);
 }finally{db.close();}
});

test('repasse concilia pagamento misto por produto, rateio e relatórios',()=>{
 const db=openCatalog(':memory:');
 try{
  db.saveStoreProfile({...company,feePresets:presets});
  const a=db.save('products',{name:'A',unit:'UN',sale_price_cents:'40,00',stock_milli:'2'});
  const b=db.save('products',{name:'B',unit:'UN',sale_price_cents:'60,00',stock_milli:'2'});
  db.openSession({openingCashCents:0});
  const draft={items:[{id:a.id,quantityMilli:1000},{id:b.id,quantityMilli:1000}],fees:[{id:'ifood',passed:true}]};
  const quote=db.quoteSale(draft);
  assert.deepEqual(quote.lines.map(x=>x.payment_net_cents),[4840,7260]);
  const sale=db.checkout({...draft,key:'split',fees:[{id:'ifood',passed:true,expectedCents:2100}],payments:[{method:'cash',amountCents:4840},{method:'pix',amountCents:7260}],itemPayments:[{productId:a.id,method:'cash',amountCents:4840},{productId:b.id,method:'pix',amountCents:7260}]});
  const rows=db.reportItems().rows;
  assert.equal(rows.reduce((n,r)=>n+r.net_cents,0),10000);
  assert.equal(rows.reduce((n,r)=>n+r.payment_net_cents,0),12100);
  assert.equal(rows.reduce((n,r)=>n+r.fee_total_cents,0),2100);
  assert.equal(db.getCurrentSession().expected_cash_cents,4840);
  assert.equal(sale.total_cents,12100);
 }finally{db.close();}
});
test('edição de cadastro preserva taxas e impede sobrescrita concorrente',()=>{
 const db=openCatalog(':memory:');
 try{
  db.saveStoreProfile({...company,feePresets:presets});
  db.saveStoreProfile({...company,name:'Loja renomeada'});
  assert.deepEqual(db.getStoreProfile().feePresets,presets);
  db.saveStoreProfile({...company,feePresets:[presets[0]],expectedFeePresets:presets});
  assert.throws(()=>db.saveStoreProfile({...company,feePresets:[],expectedFeePresets:presets}),/taxas mudou/);
  assert.deepEqual(db.getStoreProfile().feePresets,[presets[0]]);
 }finally{db.close();}
});
