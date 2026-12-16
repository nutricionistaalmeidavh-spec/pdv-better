import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {announcementChannels} from '../shared/announcements.mjs';
const {createAnnouncementsService,registerAnnouncementsIpc,POPUP_INTERVAL_MS}=createRequire(import.meta.url)('../electron/announcements-service.cjs');
const id=n=>'aviso-00000000-0000-4000-8000-00000000000'+n;
const notice=(n,kind='OFFER')=>({id:id(n),kind,title:'Aviso '+n,body:'Mensagem',popup:true,publishedAt:'2026-12-15T10:00:00.000Z',endsAt:null});
function setup(t,{offline=false}={}){
  const dir=mkdtempSync(join(tmpdir(),'plus-avisos-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const ctx={time:Date.parse('2026-12-16T12:00:00Z'),requests:[],opened:[],role:'Administrador',trusted:true,handlers:new Map()};
  ctx.service=createAnnouncementsService({product:'PDV_PLUS',productName:'PDV Plus',version:'0.6.10',endpoint:'https://central.example',
    statePath:join(dir,'announcements.json'),countUsage:true,now:()=>ctx.time,openExternal:async url=>{ctx.opened.push(url);},
    fetchImpl:async url=>{ctx.requests.push(String(url));if(offline)throw new Error('offline');return Response.json({announcements:[notice(1),notice(2,'INFO')]});}});
  registerAnnouncementsIpc({ipcMain:{handle:(name,run)=>ctx.handlers.set(name,run)},service:ctx.service,
    isTrustedSender:()=>ctx.trusted,isManager:()=>ctx.role==='Administrador'});
  ctx.call=(name,input)=>ctx.handlers.get(announcementChannels[name])({},input);
  return ctx;
}
test('avisos: oferta segue o perfil real do operador, não o que a tela informa',async t=>{
  const c=setup(t);
  assert.equal((await c.call('state')).items.length,2);
  c.role='Caixa';
  assert.deepEqual((await c.call('state',{manager:true})).items.map(x=>x.id),[id(2)]);
  assert.deepEqual(c.requests,['https://central.example/v1/announcements?product=PDV_PLUS&version=0.6.10&first=1']);
});
test('avisos: sem login ou de outra janela, nada é entregue',async t=>{
  const c=setup(t);c.trusted=false;
  assert.equal(c.handlers.size,Object.keys(announcementChannels).length);
  for(const name of Object.keys(announcementChannels))await assert.rejects(c.call(name,{}),/nao autorizada/);
});
test('avisos: popup único por aviso, no máximo um por semana',async t=>{
  const c=setup(t);
  assert.equal((await c.call('state')).popupId,id(1));
  await c.call('popup',{id:id(1)});
  assert.equal((await c.call('state')).popupId,null);
  c.time+=POPUP_INTERVAL_MS;assert.equal(c.service.snapshot({manager:true}).popupId,id(2));
});
test('avisos: interesse abre o WhatsApp fixo e nenhuma contagem é enviada',async t=>{
  const c=setup(t);await c.call('state');await c.call('interest',{id:id(1)});
  assert.match(c.opened[0],/^https:\/\/wa\.me\/5516982338805\?text=/);
  assert.equal(c.requests.length,1);
});
test('avisos: sem internet a tela recebe lista vazia',async t=>{
  assert.deepEqual(await setup(t,{offline:true}).call('state'),{items:[],unread:0,popupId:null,offersEnabled:true});
});
test('avisos: popup restrito ao Painel',()=>{
  assert.match(readFileSync(new URL('../src/Notices.tsx',import.meta.url),'utf8'),/view==='dashboard'&&!document\.querySelector/);
});
