import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Clock3, ArrowLeft, Download, RefreshCw, HeartHandshake, AlertCircle, LoaderCircle } from 'lucide-react';
import { getDonationPage, completeDemoPayment, downloadDonationReceipt, getDonationStatus } from '../services/donationService';
import './DonationResult.css';

const money = n => Number(n || 0).toLocaleString('en-IN', { style:'currency', currency:'INR', minimumFractionDigits:0,maximumFractionDigits:2 });
export default function DonationResult() {
  const [params] = useSearchParams(); const location = useLocation(); const reference = params.get('reference') || ''; const token = reference ? sessionStorage.getItem(`kps-donation-${reference}`) : '';
  const [donation,setDonation] = useState(null); const [error,setError] = useState(''); const [loading,setLoading] = useState(true); const [checking,setChecking] = useState(false); const [receiptBusy,setReceiptBusy] = useState(false); const [demoBusy,setDemoBusy] = useState(false);
  async function refresh(signal) { if (!reference || !token) { setError('This donation result link is invalid or its secure access has expired.'); setLoading(false); return; } try { const result = await getDonationStatus(reference,token,signal); if (!signal?.aborted) { setDonation(result.donation); setError(''); } } catch(e) { if (!signal?.aborted) setError(e.message || 'Payment verification is temporarily unavailable.'); } finally { if (!signal?.aborted) { setLoading(false); setChecking(false); } } }
  useEffect(()=>{ const controller=new AbortController(); refresh(controller.signal); return ()=>controller.abort(); },[reference,token]);
  useEffect(()=>{ if (!donation || !['pending','processing'].includes(donation.status)) return; let active=true; let count=0; let timer; const poll=async()=>{ if(!active || count>=5)return; count++; try { const r=await getDonationStatus(reference,token); if(active){setDonation(r.donation); setError(''); if(['pending','processing'].includes(r.donation.status)) timer=setTimeout(poll,Math.min(30000,3000*count));} } catch { if(active && count<5) timer=setTimeout(poll,Math.min(30000,3000*count)); } }; timer=setTimeout(poll,3000); return()=>{active=false;clearTimeout(timer);}; },[donation?.status,reference,token]);
  async function check(){setChecking(true);await refresh();}
  async function resolveDemo(outcome){setDemoBusy(true);setError('');try{const result=await completeDemoPayment({reference,accessToken:token,outcome});setDonation(result.donation);}catch(e){setError(e.message);}finally{setDemoBusy(false);}}
  async function receipt(){setReceiptBusy(true);try{const blob=await downloadDonationReceipt(reference,token);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${reference}-receipt.pdf`;a.click();URL.revokeObjectURL(url);}catch(e){setError(e.message);}finally{setReceiptBusy(false);}}
  const [heading, setHeading] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getDonationPage(controller.signal).then(page => setHeading(page.supporting?.thankYou || '')).catch(() => {});
    return () => controller.abort();
  }, []);
  const status=donation?.status; const success=['successful','partially_refunded','refunded'].includes(status); const failed=['failed','cancelled','expired'].includes(status); const pending=['pending','processing'].includes(status);
  const [draft] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem('kps-checkout'));
      return stored?.reference === reference ? stored : null;
    } catch { return null; }
  });
  useEffect(() => {
    if (!draft || (!success && !(failed && donation?.provider === 'demo'))) return;
    if (JSON.parse(sessionStorage.getItem('kps-checkout'))?.reference === reference) sessionStorage.removeItem('kps-checkout');
  }, [draft, success, failed, donation?.provider, reference]);
  if(loading)return <main className="don-result"><div className="don-result-card"><LoaderCircle className="don-result-spin" size={38}/><h1>Checking your donation</h1><p>Please wait while we retrieve the verified transaction status.</p></div></main>;
  if(error && !donation) {
    const invalid = !reference || !token;
    return <main className="don-result"><div className="don-result-card"><AlertCircle size={42}/><span className="don-eyebrow">{invalid ? 'SECURE ACCESS' : 'PAYMENT VERIFICATION'}</span><h1>{invalid ? 'Result unavailable' : 'Verification temporarily unavailable'}</h1><p>{error}{!invalid && ' Your payment status is unchanged. Please try again shortly. Do not make another payment while this transaction remains unresolved.'}</p>{!invalid && <button className="don-result-primary" disabled={checking} onClick={check}><RefreshCw size={18}/>{checking?'Checking…':'Refresh payment status'}</button>}<Link className="don-result-secondary" to="/donate">Return to donation page</Link></div></main>;
  }
  const Icon=success?CheckCircle2:failed?XCircle:Clock3;
  const confirmationText = status === 'processing'
    ? 'Your payment is authorized but not yet captured. We will mark it successful only after Razorpay confirms capture. Please do not make another payment while this transaction remains uncertain.'
    : 'We are still waiting for confirmation. This page checks again automatically for a short time. Please do not make another payment while this transaction remains uncertain.';
  const outcomeText = status === 'cancelled' ? 'Checkout was closed before a payment was confirmed. No successful payment is recorded for this attempt.' : 'The payment was not confirmed as successful. Return to the donation page only when it is safe to start a new attempt.';
  return <main className="don-result"><div className="don-result-card"><div className={`don-result-icon ${success?'is-success':failed?'is-failed':'is-pending'}`}><Icon size={42}/></div><span className="don-eyebrow">{donation?.mode==='demo'?'DEMO PAYMENT':donation?.mode==='test'?'RAZORPAY TEST PAYMENT':'KIND PET SOUL'}</span><h1>{status==='successful'?(heading || 'Thank You for Your Kindness'):status==='partially_refunded'?'Part of Your Donation Was Refunded':status==='refunded'?'Donation Refunded':status==='failed'?'Payment Unsuccessful':status==='cancelled'?'Checkout Cancelled':status==='expired'?'Payment Session Expired':status==='processing'?'Payment Awaiting Capture':'Awaiting Payment Confirmation'}</h1><p>{success?'Your contribution has been verified and confirmed. Thank you for supporting our work.':failed?outcomeText:confirmationText}</p><div className="don-result-details"><div><span>Donation amount</span><strong>{money(donation?.amount)}</strong></div><dl><div><dt>Purpose</dt><dd>{donation?.purposeLabel}</dd></div><div><dt>Donation reference</dt><dd>{donation?.reference}</dd></div><div><dt>Payment status</dt><dd>{status?.replaceAll('_',' ')}</dd></div>{donation?.paidAt&&<div><dt>Payment date</dt><dd>{new Date(donation.paidAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})}</dd></div>}{donation?.refunds?.length>0&&<div><dt>Refunded</dt><dd>{money(donation.refunds.filter(row => row.status === 'processed').reduce((n,r)=>n+(r.amount||0),0))}</dd></div>}</dl></div>
    {error&&<p className="don-result-error" role="alert">{error}{pending && ' Your payment status is unchanged. Use the refresh button below to try again.'}</p>}{success&&<button className="don-result-primary" disabled={receiptBusy} onClick={receipt}><Download size={18}/>{receiptBusy?'Preparing receipt…':'Download receipt'}</button>}{pending&&<><button className="don-result-primary" disabled={checking} onClick={check}><RefreshCw size={18}/>{checking?'Checking…':'Check payment status'}</button>{donation?.mode==='demo'&&<div className="don-result-demo-controls"><p>Demo testing: resolve this pending transaction without making a real payment.</p><button disabled={demoBusy} onClick={()=>resolveDemo('success')}>Simulate successful payment</button><button disabled={demoBusy} onClick={()=>resolveDemo('failed')}>Simulate failed payment</button><button disabled={demoBusy} onClick={()=>resolveDemo('cancelled')}>Cancel demo transaction</button></div>}</>}{pending && draft && donation.provider === 'razorpay' && status === 'pending' && <Link className="don-result-secondary" to="/donate">Resume existing checkout</Link>}{failed&&<Link className="don-result-primary" to="/donate" state={{draft:draft?.draft || location.state?.draft,selected:draft?.selected ?? location.state?.selected,custom:draft?.custom ?? location.state?.custom}}><HeartHandshake size={18}/>Return to donation</Link>}<Link className="don-result-secondary" to="/"><ArrowLeft size={17}/> Return to home</Link></div></main>;
}
