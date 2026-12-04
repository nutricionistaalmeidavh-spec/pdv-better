import React,{useState} from 'react';
import { Printer, X, ReceiptText } from 'lucide-react';
import { money } from '../shared/domain.mjs';
import { paymentMethods } from '../shared/contract.mjs';
const method=(id:string)=>paymentMethods.find(x=>x.id===id)?.label||id;
export function SaleReceipt({sale,onClose}:{sale:any;onClose:()=>void}){
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function print(kind:'receipt'|'receipt-tcp'){
    if(busy||!window.pdv)return;
    setBusy(true);setError('');
    try{await window.pdv.devicePrint({kind,saleId:sale.id});}
    catch(e){setError(String(e?.message||e));}
    finally{setBusy(false);}
  }
  return <div className="modal-backdrop" role="presentation">
    <section className="dialog receipt-dialog glass-payment" role="dialog" aria-modal="true" aria-label="Comprovante não fiscal da venda">
      <header className="dialog-head receipt-actions"><div><div className="eyebrow">{sale.is_training?'SIMULAÇÃO DE TREINAMENTO':'VENDA CONCLUÍDA'}</div><h2>Comprovante</h2></div><button className="secondary" onClick={onClose} aria-label="Fechar comprovante"><X size={16}/>Fechar</button></header>
      <div className="receipt-content">
        <div className="receipt-brand"><ReceiptText size={23}/><h3>PDV Plus</h3><p>{sale.is_training?'SIMULAÇÃO — SEM VALOR FISCAL OU FINANCEIRO':'Comprovante de venda não fiscal'}</p></div>
        <div className="receipt-sep"/>
        <p><strong>Venda:</strong> {sale.id}</p>
        <p><strong>Data:</strong> {new Date(sale.created_at).toLocaleString('pt-BR')}</p>
        <p><strong>Situação:</strong> {sale.is_training?'TREINAMENTO — ':''}{sale.status==='cancelled'?'CANCELADA':'CONCLUÍDA'}</p>
        <div className="receipt-sep"/>
        <table className="receipt-items"><thead><tr><th>Produto</th><th>Qtd.</th><th>Total</th></tr></thead><tbody>
          {(sale.items||[]).map((item:any)=><tr key={item.id}><td>{item.name}<small>{money(item.unit_price_cents)}/{item.unit}</small></td><td>{(item.quantity_milli/1000).toLocaleString('pt-BR',{maximumFractionDigits:3})} {item.unit}</td><td>{money(item.line_total_cents)}</td></tr>)}
        </tbody></table>
        <div className="receipt-sep"/>
        <div className="receipt-sum"><span>Subtotal</span><strong>{money(sale.subtotal_cents)}</strong></div>
        <div className="receipt-sum"><span>Descontos</span><strong>{money(sale.discount_cents)}</strong></div>
        {(sale.fees||[]).filter((f:any)=>f.passed).map((f:any)=><div className="receipt-sum" key={f.id}><span>{f.name} (acréscimo)</span><strong>{money(f.amount_cents)}</strong></div>)}
        <div className="receipt-sum receipt-total"><span>Total</span><strong>{money(sale.total_cents)}</strong></div>
        <div className="receipt-sep"/>
        <strong>Formas de pagamento</strong>
        {(sale.payments||[]).map((p:any)=><div className="receipt-sum" key={p.id}><span>{method(p.method)}</span><span>{money(p.amount_cents)}</span></div>)}
        {sale.change_cents>0&&<div className="receipt-sum"><span>Troco</span><strong>{money(sale.change_cents)}</strong></div>}
        <div className="receipt-sep"/>
        <p className="receipt-disclaimer">{sale.is_training?'SIMULAÇÃO DE TREINAMENTO: não houve pagamento, estoque ou faturamento real. ':''}NÃO É DOCUMENTO FISCAL. Pix e cartão foram registrados manualmente no estabelecimento. Este comprovante não substitui NFC-e, SAT ou cupom fiscal.</p>
      </div>
      {error&&<div className="form-error" role="alert">{error}</div>}
      <footer className="dialog-footer receipt-actions"><button className="secondary" onClick={onClose}>Concluir</button><button className="secondary" disabled={busy||!!sale.is_training} onClick={()=>void print('receipt-tcp')}>ESC/POS rede</button><button className="primary" disabled={busy||!!sale.is_training} onClick={()=>void print('receipt')}><Printer size={16}/>Imprimir no Windows</button></footer>
    </section>
  </div>;
}
