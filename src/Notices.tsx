import React,{useEffect,useRef} from 'react';
import {createNotices} from './notice-ui.js';
import './notice-ui.css';

// O popup só abre no Painel. Na frente de caixa e nas demais telas fica apenas o ícone.
export function Notices({view,role,onError}:{view:string;role:string;onError:(message:string)=>void}){
  const host=useRef<HTMLSpanElement>(null);
  const current=useRef({view,onError});
  current.current={view,onError};
  useEffect(()=>{
    const bridge=window.pdv?.announcements;
    if(!host.current||!bridge)return;
    const notices=createNotices({
      host:host.current,bridge,
      manager:()=>role==='Administrador',
      canPopup:()=>current.current.view==='dashboard'&&!document.querySelector('[role="dialog"]:not(.notice-panel),[aria-modal="true"],.guided-tour-invite'),
      onError:message=>current.current.onError(message)
    });
    return ()=>notices.stop();
  },[role]);
  return <span className="notice-host" ref={host}/>;
}
