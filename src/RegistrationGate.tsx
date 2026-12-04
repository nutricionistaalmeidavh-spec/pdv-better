import {useEffect,useState,type ReactNode} from 'react';

type Status={active:boolean;installationId?:string};
type Registration={
  status:()=>Promise<Status>;
  request:(input:{email:string})=>Promise<boolean>;
  confirm:(input:{email:string;code:string})=>Promise<Status>;
};
export function RegistrationGate({children}:{children:ReactNode}){
  const api=(window as Window&{pdvRegistration?:Registration}).pdvRegistration;
  const [status,setStatus]=useState<Status>();
  const [email,setEmail]=useState('');
  const [code,setCode]=useState('');
  const [sent,setSent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const refresh=()=>api?.status().then(s=>{setStatus(s);setError('');}).catch(()=>setError('Não foi possível consultar o cadastro local.'));
  useEffect(()=>{void refresh();},[]);
  if(status?.active)return <>{children}</>;
  if(!status)return <main className="registration-card"><p role="status">{error||'Conferindo cadastro…'}</p>{error&&<button onClick={()=>void refresh()}>Tentar novamente</button>}</main>;
  async function submit(event:{preventDefault:()=>void},resend=false){
    event.preventDefault();
    if(!api||busy)return;
    setBusy(true);setError('');
    const request=!sent||resend;
    try{
      if(request){if(!await api.request({email}))throw new Error('Não foi possível confirmar o envio.');setSent(true);setCode('');}
      else setStatus(await api.confirm({email,code}));
    }catch(e){
      const message=e instanceof Error?e.message:'';
      setError(message.replace(/^Error invoking remote method '[^']+': Error: /,'')||'Cadastro indisponível. Confira a internet e tente novamente.');
    }finally{setBusy(false);}
  }
  return <main className="registration-card">
    <h1>Libere o PDV Plus</h1>
    <p>Confirme seu e-mail para liberar este computador. É gratuito e não altera seus dados nem seu login local. Depois de confirmar, pode usar sem internet.</p>
    <form onSubmit={e=>void submit(e)}>
      <label>E-mail<input type="email" autoComplete="email" maxLength={254} required value={email} disabled={busy||sent} onChange={e=>setEmail(e.target.value)} /></label>
      {sent&&<><p role="status">Confira sua caixa de entrada e a pasta de spam. O código vale por 15 minutos.</p>
      <label>Código de confirmação<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} disabled={busy} onChange={e=>setCode(e.target.value)} /></label></>}
      <button type="submit" disabled={busy}>{busy?'Aguarde…':sent?'Confirmar e-mail':'Enviar código'}</button>
      {sent&&<div><button type="button" disabled={busy} onClick={e=>void submit(e,true)}>Reenviar código</button>{' '}
      <button type="button" disabled={busy} onClick={()=>{setSent(false);setError('');setCode('');}}>Trocar e-mail</button></div>}
    </form>
    {error&&<p role="alert">{error}</p>}
    <small>A Central recebe o identificador desta instalação, a versão e o horário de cada abertura em que consegue se conectar. Não recebe produtos nem vendas.</small>
    <p><small>ID para suporte: {status.installationId}</small></p>
  </main>;
}
