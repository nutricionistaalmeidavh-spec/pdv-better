import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { normalizePixConfig, buildPixPayload, crc16, pixPaymentCents } from '../shared/pix.mjs';
import { createStoreProfile } from '../electron/store-profile.mjs';
import bwipjs from 'bwip-js';

const config={type:'email',key:'loja@example.com',name:'Loja São José',city:'Ribeirão Preto'};
const company={name:'Loja Exemplo',document:'12345678901',address:'Rua Central 100'};
function fields(text){
  const out={}; for(let i=0;i<text.length;){const id=text.slice(i,i+2),n=Number(text.slice(i+2,i+4));out[id]=text.slice(i+4,i+4+n);i+=4+n;}return out;
}
test('CRC16 CCITT-FALSE vetor de referência',()=>assert.equal(crc16('123456789'),'29B1'));
test('BR Code estático contém chave, centavos exatos, recebedor, cidade e CRC',()=>{
  const payload=buildPixPayload(config,8750,'VENDA123');
  const data=fields(payload);
  assert.equal(data['00'],'01');
  assert.equal(fields(data['26'])['00'],'br.gov.bcb.pix');
  assert.equal(fields(data['26'])['01'],config.key);
  assert.equal(data['53'],'986');assert.equal(data['54'],'87.50');
  assert.equal(data['58'],'BR');assert.equal(data['59'],'LOJA SAO JOSE');assert.equal(data['60'],'RIBEIRAO PRETO');
  assert.equal(fields(data['62'])['05'],'VENDA123');
  assert.equal(data['63'],crc16(payload.slice(0,-4)));
  assert.match(bwipjs.toSVG({bcid:'qrcode',text:payload,scale:4,padding:16}),/<svg/);
});
test('normaliza formatos de chave e rejeita chave ou valor inválido',()=>{
  assert.equal(normalizePixConfig({...config,type:'phone',key:'(16) 99999-9999'}).key,'+5516999999999');
  assert.equal(normalizePixConfig({...config,type:'cpf',key:'529.982.247-25'}).key,'52998224725');
  assert.equal(normalizePixConfig({...config,type:'random',key:'123e4567-e12b-12d1-a456-426655440000'}).key,'123e4567-e12b-12d1-a456-426655440000');
  assert.throws(()=>normalizePixConfig({...config,key:'bad'}));
  assert.throws(()=>normalizePixConfig({...config,type:'cpf',key:'00000000000'}));
  assert.throws(()=>buildPixPayload(config,0));
  assert.throws(()=>buildPixPayload(config,1.5));
  assert.throws(()=>buildPixPayload(config,100,'invalid txid'));
});
test('pagamento misto gera somente a parcela Pix; treinamento não gera cobrança',()=>{
  const rows=[{method:'cash',amount:'10,00'},{method:'pix',amount:'15,25'}];
  assert.equal(pixPaymentCents(2525,rows,false),1525);
  assert.equal(pixPaymentCents(2525,rows,true),0);
  assert.equal(pixPaymentCents(2600,rows,false),0);
  assert.equal(pixPaymentCents(2525,[{method:'pix',amount:'invalid'}],false),0);
});
test('migra perfil existente, preserva Pix ao editar dados e permite desativar',()=>{
  const db=new DatabaseSync(':memory:');
  try{
    db.exec("CREATE TABLE store_profile(id INTEGER PRIMARY KEY,name TEXT NOT NULL,document TEXT NOT NULL,address TEXT NOT NULL,updated_at TEXT NOT NULL); INSERT INTO store_profile VALUES(1,'Loja Exemplo','12345678901','Rua Central 100','2025-01-01')");
    let store=createStoreProfile(db);
    assert.equal(store.getStoreProfile().pixConfig,null);
    store.saveStoreProfile({...company,pixConfig:config});
    store=createStoreProfile(db);
    assert.deepEqual(store.getStoreProfile().pixConfig,normalizePixConfig(config));
    store.saveStoreProfile({...company,name:'Novo nome'});
    assert.equal(store.getStoreProfile().pixConfig.key,config.key);
    assert.throws(()=>store.saveStoreProfile({...company,pixConfig:{...config,key:'bad'}}));
    assert.equal(store.getStoreProfile().pixConfig.key,config.key);
    store.saveStoreProfile({...company,pixConfig:null});
    assert.equal(store.getStoreProfile().pixConfig,null);
  }finally{db.close();}
});
