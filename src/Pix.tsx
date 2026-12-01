import React,{useEffect,useMemo,useState} from 'react';
import {QrCode,Copy,Check} from 'lucide-react';
import bwipjs from '@bwip-js/browser';
import {buildPixPayload,normalizePixConfig} from '../shared/pix.mjs';
import {isStoreProfileReady} from '../shared/first-access.mjs';
import {money} from '../shared/domain.mjs';
type PixConfig={type:string;key:string;name:string;city:string};
const blank:PixConfig={type:'email',key:'',name:'',city:''};
const errorText=(error:any)=>String(error?.message||error||'Operação indisponível');
export function PixSettings(){
  const [profile,setProfile]=useState<{name:string;document:string;address:string;updated_at?:string|null;pixConfig?:PixConfig|null}|null>(null);
  const [form,setForm]=useState<PixConfig>(blank);
  const [enabled,setEnabled]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let active=true;
    window.pdv.storeProfileGet().then(value=>{
      if(!active)return;setProfile(value);setEnabled(!!value.pixConfig);
      setForm(value.pixConfig||{...blank,name:value.name||''});
    }).catch(e=>{if(active)setError(errorText(e));});
    return ()=>{active=false;};
  },[]);
  const ready=isStoreProfileReady(profile);
  const save=async()=>{
    if(!profile||busy)return;
    setBusy(true);setError('');setNotice('');
    try{
      const pixConfig=enabled?normalizePixConfig(form):null;
      if(enabled&&!window.confirm('Confirme que a chave pertence à conta da loja. O PDV não consulta o banco. Salvar configuração Pix?'))return;
      const latest=await window.pdv.storeProfileGet();
      const base=isStoreProfileReady(latest)?latest:profile;
      const saved=await window.pdv.storeProfileSet({name:base.name,document:base.document,address:base.address,pixConfig});
      setProfile(saved);setForm(saved.pixConfig||blank);setNotice(enabled?'Configuração Pix salva. Confira o beneficiário no aplicativo bancário antes de usar.':'QR Code Pix desativado.');
    }catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  };
  return <div className="settings-grid"><div className="panel settings-block">
    <h2><QrCode size={19}/> Recebimento por Pix</h2>
    <p>O QR Code é gerado localmente com o valor Pix de cada venda. O dinheiro vai para a chave cadastrada; a confirmação continua manual.</p>
    {!profile&&!error&&<p role="status">Carregando configuração…</p>}
    {profile&&<>
      {!ready&&<><p>Complete o cadastro do estabelecimento para salvar a configuração.</p>
        <label className="settings-label">Nome da loja<input value={profile.name} onChange={e=>setProfile({...profile,name:e.target.value})}/></label>
        <label className="settings-label">CPF/CNPJ da loja<input value={profile.document} onChange={e=>setProfile({...profile,document:e.target.value})}/></label>
        <label className="settings-label">Endereço da loja<input value={profile.address} onChange={e=>setProfile({...profile,address:e.target.value})}/></label>
      </>}
      <label className="settings-label"><span>Gerar QR Code Pix no caixa</span><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/></label>
      {enabled&&<>
        <label className="settings-label">Tipo da chave Pix<select value={form.type} onChange={e=>setForm({...form,type:e.target.value,key:''})}>
          <option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="phone">Telefone</option><option value="email">E-mail</option><option value="random">Chave aleatória</option>
        </select></label>
        <label className="settings-label">Chave Pix<input autoComplete="off" value={form.key} onChange={e=>setForm({...form,key:e.target.value})}/></label>
        <label className="settings-label">Nome do beneficiário (até 25 caracteres)<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label className="settings-label">Cidade (até 15 caracteres)<input value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
      </>}
      <button className="primary" type="button" disabled={busy} onClick={()=>void save()}><Check size={16}/> Salvar Pix</button>
    </>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    <p>Sem integração bancária. Tarifas da conta, se houver, dependem do banco. A chave não é verificada pelo PDV.</p>
  </div></div>;
}
export function PixPayment({amountCents,config,loading,error:loadError,txid}:{amountCents:number;config:PixConfig|null;loading:boolean;error:string;txid:string}){
  const [copied,setCopied]=useState('');
  const result=useMemo(()=>{
    if(!config||amountCents<=0)return {payload:'',image:'',error:''};
    try{
      const payload=buildPixPayload(config,amountCents,txid);
      const svg=bwipjs.toSVG({bcid:'qrcode',text:payload,scale:4,padding:16,backgroundcolor:'FFFFFF',eclevel:'M'});
      return {payload,image:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),error:''};
    }catch(e){return {payload:'',image:'',error:errorText(e)};}
  },[config,amountCents,txid]);
  if(loading)return <p role="status">Carregando configuração Pix…</p>;
  if(loadError)return <p role="alert">Não foi possível carregar a configuração Pix. Confira o recebimento manualmente.</p>;
  if(!config)return <p>QR Code Pix não configurado. O recebimento manual permanece disponível.</p>;
  if(!amountCents)return <p>Confira os valores da venda e dos pagamentos para gerar o QR Code Pix.</p>;
  if(result.error)return <p className="form-error" role="alert">{result.error}</p>;
  return <div className="settings-info" style={{display:'grid',justifyItems:'center',gap:8,padding:12}}>
    <h3>Pix — {money(amountCents)}</h3>
    <img alt="QR Code Pix para pagamento" src={result.image} width={220} height={220} style={{maxWidth:'100%',height:'auto',background:'#fff',imageRendering:'pixelated'}}/>
    <strong>{config.name}</strong>
    <p>Confira beneficiário e valor no banco. Aguardando confirmação manual do recebimento.</p>
    <label className="form-field" style={{width:'100%'}}>Pix Copia e Cola
      <input readOnly value={result.payload} onFocus={e=>e.target.select()}/>
    </label>
    <button className="secondary" type="button" onClick={async()=>{
      try{await navigator.clipboard.writeText(result.payload);setCopied(result.payload);}
      catch{setCopied('error');}
    }}><Copy size={16}/> Copiar Pix</button>
    {copied===result.payload&&<span role="status">Código copiado.</span>}
    {copied==='error'&&<span role="status">Selecione e copie o código no campo acima.</span>}
  </div>;
}
