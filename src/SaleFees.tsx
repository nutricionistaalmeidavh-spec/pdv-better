import React,{useEffect,useState} from 'react';
import {Percent,Plus,Pencil,Trash2,Check} from 'lucide-react';
import {money,parseFixed} from '../shared/domain.mjs';
import {normalizeFeePresets} from '../shared/sale-fees.mjs';

const decimal=(value:number)=>(value/100).toFixed(2).replace('.',',');
export function FeeSettings(){
 const [presets,setPresets]=useState<SaleFeePreset[]>([]);
 const [name,setName]=useState(''),[rate,setRate]=useState('0,00'),[fixed,setFixed]=useState('0,00');
 const [editing,setEditing]=useState<string|null>(null);
 const [loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{
  let live=true;
  window.pdv.storeProfileGet().then(p=>{if(live){setPresets(p.feePresets||[]);setLoaded(true);}})
    .catch(e=>{if(live)setError(String(e?.message||e));});
  return ()=>{live=false;};
 },[]);
 function reset(){setName('');setRate('0,00');setFixed('0,00');setEditing(null);}
 async function save(next:SaleFeePreset[]){
  if(!loaded||busy)return false;
  setBusy(true);setError('');setNotice('');
  try{
   const clean=normalizeFeePresets(next);
   const profile=await window.pdv.storeProfileGet();
   if(JSON.stringify(profile.feePresets||[])!==JSON.stringify(presets)){
    setPresets(profile.feePresets||[]);
    throw new Error('O cadastro mudou em outro terminal. Confira e tente novamente.');
   }
   const result=await window.pdv.storeProfileSet({name:profile.name,document:profile.document,address:profile.address,feePresets:clean,expectedFeePresets:presets});
   setPresets(result.feePresets||[]);setNotice('Cadastro salvo. Vendas anteriores não foram alteradas.');return true;
  }catch(e){setError(String(e?.message||e));return false;}
  finally{setBusy(false);}
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();
  try{
   const entry={id:editing||crypto.randomUUID(),name,rateBps:parseFixed(rate,2,'Percentual'),fixedCents:parseFixed(fixed,2,'Valor fixo')};
   const next=editing?presets.map(p=>p.id===editing?entry:p):[...presets,entry];
   if(await save(next))reset();
  }catch(e){setError(String(e?.message||e));}
 }
 return <div className="settings-grid"><div className="panel settings-block">
  <h2><Percent size={19}/> Taxas e juros</h2>
  <p>Cadastre plataformas, maquininhas ou juros. No fechamento, escolha quais taxas vincular e se cada uma será repassada ao cliente ou registrada apenas nos relatórios.</p>
  <form className="commerce-form" onSubmit={e=>void submit(e)}>
   <label className="settings-label">Nome da taxa<input required maxLength={80} value={name} placeholder="Ex.: iFood, 99Food, juros de cartão" onChange={e=>setName(e.target.value)}/></label>
   <label className="settings-label">Percentual (%)<input inputMode="decimal" required value={rate} onChange={e=>setRate(e.target.value)}/></label>
   <label className="settings-label">Valor fixo por venda (R$)<input inputMode="decimal" required value={fixed} onChange={e=>setFixed(e.target.value)}/></label>
   <p className="settings-tip">Percentual sobre o valor dos produtos após os descontos, mais o valor fixo. As taxas não incidem umas sobre as outras.</p>
   <button type="submit" className="primary" disabled={!loaded||busy||!name.trim()}>{editing?<Check size={16}/>:<Plus size={16}/>} {editing?'Salvar alteração':'Cadastrar taxa'}</button>
   {editing&&<button type="button" className="secondary" disabled={busy} onClick={reset}>Cancelar edição</button>}
  </form>
  {error&&<p role="alert" className="form-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </div><div className="panel settings-block">
  <h2>Taxas cadastradas</h2>
  {!presets.length&&<p>Nenhuma taxa cadastrada.</p>}
  {presets.map(p=><div className="settings-info" key={p.id}>
   <strong>{p.name}</strong><p>{decimal(p.rateBps)}% + {money(p.fixedCents)}</p>
   <button type="button" className="secondary" aria-label={'Editar '+p.name} disabled={busy} onClick={()=>{setEditing(p.id);setName(p.name);setRate(decimal(p.rateBps));setFixed(decimal(p.fixedCents));}}><Pencil size={16}/></button>{' '}
   <button type="button" className="secondary" aria-label={'Remover '+p.name} disabled={busy} onClick={()=>{if(window.confirm('Remover esta taxa para novas vendas? O histórico será preservado.'))void save(presets.filter(x=>x.id!==p.id)).then(ok=>{if(ok&&editing===p.id)reset();});}}><Trash2 size={16}/></button>
  </div>)}
 </div></div>;
}
