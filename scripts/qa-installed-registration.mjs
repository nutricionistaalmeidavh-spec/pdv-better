import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {_electron as electron} from 'playwright';
import {openCatalog} from '../electron/db.mjs';

const dir=process.env.PDV_TEST_USER_DATA,exe=process.env.PDV_TEST_APP_EXECUTABLE;
if(!dir||!exe)throw Error('Configure o executável instalado e um perfil exclusivo de QA.');
mkdirSync(dir,{recursive:true});
const dbPath=join(dir,'pdv-better.sqlite');
const seed=openCatalog(dbPath);
seed.authBootstrap({name:'Admin QA',password:'SenhaQA2026!'},'terminal-qa-ficticio');
seed.save('products',{code:'QA-PRESERVADO',name:'Produto fictício preservado',unit:'UN',sale_price_cents:'9,90'});
seed.close();
let app;
try{
  app=await electron.launch({executablePath:exe,env:{...process.env,PDV_TEST_SMOKE:'1'},timeout:45000});
  const page=await app.firstWindow();
  await page.getByRole('heading',{name:'Libere o PDV Plus'}).waitFor({timeout:30000});
  await assert.rejects(()=>page.evaluate(()=>window.pdv.authStatus()),/Confirme seu e-mail/);
  await assert.rejects(()=>page.evaluate(()=>window.pdv.list('products')),/Confirme seu e-mail/);
  await app.close();app=null;
  const read=openCatalog(dbPath);
  try{
    assert.equal(read.authStatus().setupRequired,false);
    assert.equal(read.list('products').some(p=>p.code==='QA-PRESERVADO'),true);
  }finally{read.close();}
  console.log('NSIS: cadastro obrigatório, login/IPC bloqueados e dados anteriores preservados.');
}finally{
  if(app)await app.close();
  // Diretório fornecido pelo workflow, limpo pelo runner.
}
