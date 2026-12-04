import {createPublicKey,randomUUID,verify} from 'node:crypto';
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const endpoint='https://pdv-artisys.sistema-artisys.workers.dev/v1/pdv-plus/';
const publicKey=createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',
  x:'R_W6FvCSG1MkA3vnTGUgv18_cJtrmw5kLPPNT9a-bBs',y:'ndo53ee8S7aLg3bg9Dc27hgecSLL8gJTahHzt5Ripjw'}});
export function validPlusReceipt(receipt,installationId,key=publicKey,now=Date.now()){
  const p=receipt?.payload,s=receipt?.signature;
  if(!p||p.product!=='PDV_PLUS'||p.installationId!==installationId||
    typeof p.licenseId!=='string'||!/^license-[a-zA-Z0-9-]{4,100}$/.test(p.licenseId)||
    !Number.isFinite(Date.parse(p.issuedAt))||(p.expiresAt!==null&&(!Number.isFinite(Date.parse(p.expiresAt))||Date.parse(p.expiresAt)<=now))||
    typeof s!=='string'||!/^[-\w]{86}$/.test(s))return false;
  try{return verify('sha256',Buffer.from(JSON.stringify(p)),{key,dsaEncoding:'ieee-p1363'},Buffer.from(s,'base64url'));}catch{return false;}
}
export function createPlusRegistration({folder,required,version,fetcher=fetch,key=publicKey}){
  if(!required)return {status:()=>({active:true}),assertAllowed:()=>{},seen:async()=>{}};
  const idPath=join(folder,'plus-registration-id.txt'),receiptPath=join(folder,'plus-registration.json');
  let id;
  try{id=readFileSync(idPath,'utf8').trim();}catch(error){
    if(error.code!=='ENOENT')throw error;
    id='plus-'+randomUUID();writeFileSync(idPath,id,{mode:0o600,flag:'wx'});
  }
  if(!/^plus-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id))throw Error('Identificador de cadastro local inválido.');
  let revoked=false;
  let receipt;try{receipt=JSON.parse(readFileSync(receiptPath,'utf8'));}catch{}
  const active=()=>!revoked&&validPlusReceipt(receipt,id,key);
  const status=()=>({active:active(),installationId:id});
  let busy=false;
  async function post(route,body,time=16000){
    const response=await fetcher(new URL(route,endpoint),{method:'POST',redirect:'error',signal:AbortSignal.timeout(time),
      headers:{'content-type':'application/json'},body:JSON.stringify({...body,installationId:id})});
    const result=await response.json();
    if(!response.ok)throw Error(typeof result.error==='string'?result.error:'Cadastro indisponível.');
    return result;
  }
  async function submit(route,input){
    if(active())return status();
    if(busy)throw Error('Já existe uma solicitação em andamento.');
    const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
    if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Informe um e-mail válido.');
    const code=typeof input?.code==='string'?input.code.trim():'';
    if(route==='confirm'&&!/^\d{6}$/.test(code))throw Error('Informe o código de 6 dígitos.');
    busy=true;
    try{
      const response=await post(route,route==='confirm'?{email,code}:{email});
      if(route==='request')return response.accepted===true;
      if(!validPlusReceipt(response.receipt,id,key))throw Error('Confirmação da Central inválida. Fale com o suporte.');
      const staged=receiptPath+'.'+randomUUID()+'.tmp';
      writeFileSync(staged,JSON.stringify(response.receipt),{mode:0o600,flag:'wx'});
      renameSync(staged,receiptPath);
      revoked=false;
      receipt=response.receipt;
      return status();
    }finally{busy=false;}
  }
  return {status,assertAllowed(){if(!active())throw Error('Confirme seu e-mail para liberar o PDV Plus.');},
    request:input=>submit('request',input),confirm:input=>submit('confirm',input),
    check:async()=>{
      if(!validPlusReceipt(receipt,id,key))return;
      try{
        const response=await post('check',{receipt},2500);
        if(response.active===false){
          revoked=true;
          const staged=receiptPath+'.'+randomUUID()+'.tmp';
          writeFileSync(staged,'null',{mode:0o600,flag:'wx'});
          renameSync(staged,receiptPath);
          receipt=null;
        }
      }catch{/* preserve última ativação válida quando a central está indisponível */}
    },
    seen:async()=>{try{await post('seen',{version});}catch{/* sem sinal quando offline; nunca bloquear por telemetria */}}
  };
}
