// Jornada real: Playwright + Electron + IPC + SQLite isolado; sem mock, sem pagamento externo.
import assert from 'node:assert/strict';
import {_electron as electron} from 'playwright';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {money,parseFixed} from '../shared/domain.mjs';
const dir=mkdtempSync(join(tmpdir(),'pdv-fees-qa-'));
const executable=process.env.PDV_TEST_APP_EXECUTABLE;
const evidence=join(process.cwd(),'qa-artifacts','sale-fees',executable?'installed':'source');
mkdirSync(evidence,{recursive:true});
let app,page;
const errors=[],checks=[];
const api=(method,...args)=>page.evaluate(({method,args})=>window.pdv[method](...args),{method,args});
const nav=name=>page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name,exact:true});
const dialog=()=>page.getByRole('dialog',{name:'Receber venda'});
const receipt=()=>page.getByRole('dialog',{name:'Comprovante não fiscal da venda'});
const checkFee=name=>dialog().getByRole('checkbox',{name:new RegExp('^'+name+' —')});
const mode=name=>dialog().getByRole('combobox',{name:'Aplicação de '+name});
const amount=()=>dialog().getByRole('textbox',{name:'Valor de pagamento 1'});
const confirm=()=>dialog().getByRole('button',{name:'Confirmar e concluir venda'});
const clean=text=>String(text).replace(/\s/g,'');
async function shot(name,locator){
  if(locator)await locator.screenshot({path:join(evidence,name+'.png'),timeout:15000});
  else await page.screenshot({path:join(evidence,name+'.png'),timeout:15000});
}
function passed(id){checks.push(id);console.log('PASS '+id);}
async function waitMoney(locator,cents){
  await locator.waitFor({timeout:15000});
  const wanted=clean(money(cents));
  const handle=await locator.elementHandle();
  try{await page.waitForFunction(({element,wanted})=>element.textContent.replace(/\s/g,'')===wanted,{element:handle,wanted},{timeout:15000});}
  finally{await handle.dispose();}
  assert.equal(clean(await locator.innerText()),wanted);
}
async function waitAmount(cents){
  await page.waitForFunction(({wanted})=>{
    const input=document.querySelector('input[aria-label="Valor de pagamento 1"]');
    if(!input)return false;
    const value=Number(input.value.replace(',','.'));
    return Number.isFinite(value)&&Math.round(value*100)===wanted;
  },{wanted:cents},{timeout:15000});
  assert.equal(parseFixed(await amount().inputValue(),2,'Pagamento'),cents);
}
const metric=(label)=>dialog().locator('.payment-summary > div').filter({has:page.getByText(label,{exact:true})}).locator('strong');
const reportMetric=(label)=>page.locator('.report-grid .stat').filter({has:page.getByText(label,{exact:true})}).locator('.report-number');
async function configure(name,rate,fixed,editing=false){
  await page.getByRole('textbox',{name:'Nome da taxa',exact:true}).fill(name);
  await page.getByRole('textbox',{name:'Percentual (%)',exact:true}).fill(rate);
  await page.getByRole('textbox',{name:'Valor fixo por venda (R$)',exact:true}).fill(fixed);
  await page.getByRole('button',{name:editing?'Salvar alteração':'Cadastrar taxa',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Cadastro salvo. Vendas anteriores não foram alteradas.'}).waitFor({timeout:15000});
  await page.getByRole('button',{name:'Editar '+name,exact:true}).waitFor();
  // Aguarda o reset real do formulário para não disputar com a próxima operação.
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('input')).some(i=>i.placeholder==='Ex.: iFood, 99Food, juros de cartão'&&i.value===''));
}
async function startSale(){
  const search=page.getByRole('textbox',{name:'Pesquisar ou ler código de barras'});
  await search.fill('TAXA-QA-01');await search.press('Enter');
  await page.locator('.cashier-item').filter({hasText:'Pedido Taxas QA'}).waitFor();
  await page.locator('.cashier-payment-panel').getByRole('button',{name:/Receber pagamento/}).click();
  await dialog().waitFor();
  await waitAmount(10000);
  await checkFee('iFood QA').waitFor();
}
async function finishSale(total){
  await confirm().click();
  await receipt().waitFor({timeout:20000});
  await waitMoney(receipt().locator('.receipt-total strong'),total);
}
async function closeReceipt(){
  await receipt().getByRole('button',{name:'Concluir',exact:true}).click();
  await receipt().waitFor({state:'hidden'});
}
async function openReport(){
  await nav('Relatórios').click();
  await page.getByRole('heading',{name:'Relatório gerencial acumulado'}).waitFor();
  const details=page.locator('.super-report-details');
  if(!(await details.getAttribute('open')!==null))await details.locator('summary').click();
}
async function checkReport(expected){
  const r=await api('report');
  for(const [key,value] of Object.entries(expected))assert.equal(r[key],value,key);
  await waitMoney(reportMetric('Taxas e juros registrados'),expected.fee_total_cents);
  await waitMoney(reportMetric('Taxas repassadas ao cliente'),expected.fee_passed_cents);
  await waitMoney(reportMetric('Taxas não repassadas'),expected.fee_absorbed_cents);
  await waitMoney(reportMetric('Receita estimada após taxas'),expected.net_revenue_cents);
  return r;
}
try{
  app=await electron.launch({...(executable?{executablePath:executable}:{}),args:executable?[]:['.'],
    env:{...process.env,PDV_TEST_SMOKE:'1',PDV_TEST_USER_DATA:dir},timeout:45000});
  page=await app.firstWindow();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  await page.getByRole('heading',{name:'PDV Plus',exact:true}).waitFor({timeout:30000});
  await page.getByRole('textbox',{name:'Nome do administrador'}).fill('Administrador Taxas QA');
  await page.locator('.auth-form input[type="password"]').nth(0).fill('SenhaTaxasQA2026!');
  await page.locator('.auth-form input[type="password"]').nth(1).fill('SenhaTaxasQA2026!');
  await page.getByRole('button',{name:'Criar administrador'}).click();
  await page.getByRole('heading',{name:'Bem-vindo ao PDV Plus'}).waitFor({timeout:30000});
  await api('storeProfileSet',{name:'Loja QA',document:'12345678901',address:'Rua Teste 100'});
  await nav('Dispositivos e rede').click();
  await page.getByRole('tab',{name:'Taxas e juros',exact:true}).click();
  await configure('iFood QA','20,00','1,00');
  await configure('99Food QA','0,00','5,00');
  const config=(await api('storeProfileGet')).feePresets;
  assert.deepEqual(config.map(({name,rateBps,fixedCents})=>({name,rateBps,fixedCents})),[
    {name:'iFood QA',rateBps:2000,fixedCents:100},{name:'99Food QA',rateBps:0,fixedCents:500}]);
  await shot('01-cadastro-taxas');passed('T01 cadastro pela interface e persistência');
  const product=await api('save','products',{name:'Pedido Taxas QA',code:'TAXA-QA-01',unit:'UN',sale_price_cents:'100,00',cost_price_cents:'40,00',stock_milli:'5'});
  await api('sessionOpen',{openingCashCents:0});
  await nav('Frente de caixa').click();
  await startSale();
  await checkFee('iFood QA').check();
  await waitMoney(metric('Total final do cliente'),12100);
  await waitAmount(12100);
  await mode('iFood QA').selectOption('record');
  await waitMoney(metric('Total final do cliente'),10000);
  await waitMoney(metric('Taxas não repassadas'),2100);
  await waitAmount(10000);
  await mode('iFood QA').selectOption('passed');
  await waitAmount(12100);
  await checkFee('99Food QA').check();
  await mode('99Food QA').selectOption('record');
  await waitMoney(metric('Total final do cliente'),12100);
  await waitMoney(metric('Taxas repassadas'),2100);
  await waitMoney(metric('Taxas não repassadas'),500);
  await waitAmount(12100);
  await shot('02-fechamento-repasse',dialog().locator('.payment-inputs').filter({has:page.getByRole('heading',{name:'Taxas e juros (opcional)',exact:true})}));
  assert.equal((await api('salesList')).length,0);
  passed('T02 alternância repasse e registro, total automático e múltiplas taxas');
  await dialog().getByRole('button',{name:'Cancelar',exact:true}).click();
  await dialog().waitFor({state:'hidden'});
  assert.equal((await api('salesList')).length,0);
  assert.equal((await api('sessionCurrent')).expected_cash_cents,0);
  assert.equal((await api('list','products')).find(p=>p.id===product.id).stock_milli,5000);
  passed('T03 cancelar fechamento não registra cobrança nem estoque');
  // O carrinho permanece aberto depois de cancelar o diálogo.
  await page.locator('.cashier-payment-panel').getByRole('button',{name:/Receber pagamento/}).click();
  await waitAmount(10000);
  await checkFee('iFood QA').check();
  await checkFee('99Food QA').check();
  await mode('99Food QA').selectOption('record');
  await waitMoney(metric('Total final do cliente'),12100);
  await waitAmount(12100);
  await dialog().getByRole('button',{name:/Dividir pagamento/}).click();
  await dialog().getByRole('combobox',{name:'Forma de pagamento 2'}).selectOption('pix');
  await amount().fill('71,00');
  await dialog().getByRole('textbox',{name:'Valor de pagamento 2'}).fill('49,99');
  assert.equal(await confirm().isEnabled(),false,'Um centavo a menos deve bloquear venda');
  await dialog().getByRole('textbox',{name:'Valor de pagamento 2'}).fill('50,00');
  await dialog().getByRole('button',{name:'Confirmar e concluir venda',exact:true}).waitFor();
  await shot('03-pagamento-misto',dialog().locator('.payment-inputs').filter({has:page.getByRole('heading',{name:'Formas de pagamento',exact:true})}));
  await finishSale(12100);
  assert.equal(await receipt().getByText('iFood QA (acréscimo)',{exact:true}).count(),1);
  assert.equal(await receipt().getByText(/99Food QA/).count(),0,'Custo interno não aparece ao cliente');
  await shot('04-comprovante-repasse',receipt());
  const sales=await api('salesList');assert.equal(sales.length,1);
  const first=await api('saleGet',sales[0].id);
  assert.equal(first.total_cents,12100);assert.equal(first.fee_total_cents,2600);assert.equal(first.fee_passed_cents,2100);
  assert.deepEqual(Object.fromEntries(first.payments.map(p=>[p.method,p.amount_cents])),{cash:7100,pix:5000});
  assert.equal((await api('sessionCurrent')).expected_cash_cents,7100);
  await closeReceipt();passed('T04 pagamento misto, centavo faltante, comprovante e caixa reais');
  await startSale();
  await checkFee('iFood QA').check();
  await mode('iFood QA').selectOption('record');
  await waitMoney(metric('Taxas não repassadas'),2100);
  await waitMoney(metric('Total final do cliente'),10000);
  await waitAmount(10000);
  await shot('05-fechamento-sem-repasse',dialog().locator('.payment-inputs').filter({has:page.getByRole('heading',{name:'Taxas e juros (opcional)',exact:true})}));
  await finishSale(10000);
  assert.equal(await receipt().getByText(/iFood QA/).count(),0);
  await shot('06-comprovante-sem-repasse',receipt());
  const secondId=(await api('salesList')).find(s=>s.id!==first.id).id;
  const second=await api('saleGet',secondId);
  assert.equal(second.fee_total_cents,2100);assert.equal(second.fee_passed_cents,0);
  assert.equal(second.net_revenue_cents,7900);
  assert.equal((await api('sessionCurrent')).expected_cash_cents,17100);
  assert.equal((await api('list','products')).find(p=>p.id===product.id).stock_milli,3000);
  await closeReceipt();passed('T05 venda sem repasse, comprovante e caixa');
  await openReport();
  const totals=await checkReport({sales_count:2,sales_total_cents:22100,fee_total_cents:4700,fee_passed_cents:2100,fee_absorbed_cents:2600,net_revenue_cents:17400});
  assert.equal(totals.fee_breakdown.find(f=>f.name==='iFood QA').total_cents,4200);
  assert.equal(totals.fee_breakdown.find(f=>f.name==='99Food QA').total_cents,500);
  await waitMoney(reportMetric('Taxas registradas — iFood QA'),4200);
  await waitMoney(reportMetric('Taxas registradas — 99Food QA'),500);
  await shot('07-relatorio-taxas',page.locator('.report-grid'));passed('T06 relatório visível conciliado e agrupado por plataforma');
  await nav('Dispositivos e rede').click();
  await page.getByRole('tab',{name:'Taxas e juros',exact:true}).click();
  await page.getByRole('button',{name:'Editar iFood QA',exact:true}).click();
  await configure('iFood QA','10,00','0,00',true);
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Remover 99Food QA',exact:true}).click();
  await page.getByRole('button',{name:'Remover 99Food QA',exact:true}).waitFor({state:'hidden'});
  assert.equal((await api('storeProfileGet')).feePresets.length,1);
  assert.equal((await api('saleGet',first.id)).fee_total_cents,2600);
  await nav('Vendas').click();
  const row=page.getByRole('row').filter({hasText:first.id.slice(0,8)});
  await row.getByRole('button',{name:'Comprovante'}).click();
  await receipt().waitFor();
  await waitMoney(receipt().locator('.receipt-total strong'),12100);
  await waitMoney(receipt().locator('.receipt-sum').filter({hasText:'iFood QA (acréscimo)'}).locator('strong'),2100);
  await shot('08-historico-apos-edicao',receipt());
  await closeReceipt();passed('T07 edição e remoção não alteram venda histórica');
  page.once('dialog',d=>d.accept());
  await row.getByRole('button',{name:'Cancelar venda'}).click();
  await page.getByRole('status').filter({hasText:'Venda cancelada e estoque restaurado.'}).waitFor();
  assert.equal((await api('saleGet',first.id)).status,'cancelled');
  assert.equal((await api('sessionCurrent')).expected_cash_cents,10000);
  assert.equal((await api('list','products')).find(p=>p.id===product.id).stock_milli,4000);
  await openReport();
  await checkReport({sales_count:1,sales_total_cents:10000,fee_total_cents:2100,fee_passed_cents:0,fee_absorbed_cents:2100,net_revenue_cents:7900});
  await shot('09-relatorio-apos-cancelamento',page.locator('.report-grid'));
  passed('T08 cancelamento restaura caixa/estoque e exclui taxas dos indicadores');
  assert.deepEqual(errors,[],'Erros no renderer');
  writeFileSync(join(evidence,'resultado.json'),JSON.stringify({status:'ok',checks,rendererErrors:errors,executable:executable?'installed':'source'},null,2));
  console.log('QA_SALE_FEES_OK: '+checks.length+' cenários na interface real');
}catch(error){
  console.error('QA_SALE_FEES_FAILED',error);
  if(page)await shot('failure').catch(()=>{});
  writeFileSync(join(evidence,'resultado.json'),JSON.stringify({status:'failed',checks,rendererErrors:errors,error:String(error?.stack||error)},null,2));
  process.exitCode=1;
}finally{
  await app?.close().catch(()=>{});
  rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:150});
}
