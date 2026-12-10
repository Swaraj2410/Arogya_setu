import { useLocale } from '../state/LocaleContext';
import LocalizedText from './LocalizedText';
import { apiError } from '../utils/apiError';
import React, { useEffect, useState } from 'react';
import api from '../api/client';
import { downloadFile } from '../api/admin';
import Button from './Button';
import Badge from './Badge';
const fields = ['qualification','experienceYears','consultationFee','medicalCouncilName','medicalCouncilRegistrationNumber','registrationState','registrationYear'];
const labels = { qualification:'Qualification', experienceYears:'Experience (years)', consultationFee:'Consultation fee', medicalCouncilName:'Medical council name', medicalCouncilRegistrationNumber:'Claimed medical registration number', registrationState:'Registration state', registrationYear:'Registration year (optional)' };
export default function DoctorVerificationPanel({ onStatus }) {
  const { translate } = useLocale();
  const [specializations,setSpecializations]=useState([]);
  const [data,setData]=useState(null), [form,setForm]=useState({}), [error,setError]=useState(''), [busy,setBusy]=useState(false), [message,setMessage]=useState('');
  const load=async()=>{ const [{data:d},{data:options}]=await Promise.all([api.get('/doctors/verification/me'),api.get('/doctors/verification/specializations')]);setSpecializations(options);setData(d);setForm(d);onStatus?.(d.verificationStatus); };
  useEffect(()=>{load().catch(e=>setError(apiError(e, 'Unable to load verification.')));},[]);
  const run=async(fn,success)=>{setBusy(true);setError('');setMessage('');try{await fn();await load();setMessage(success);}catch(e){setError(apiError(e, e.message || 'Unable to save verification.'));}finally{setBusy(false);}};
  const save=async e=>{e.preventDefault();await run(()=>api.patch('/doctors/verification/me',Object.fromEntries([...fields,'specializationId'].map(k=>[k,['experienceYears','consultationFee','registrationYear','specializationId'].includes(k)?(form[k]===''||form[k]==null?null:Number(form[k])):form[k]]))),'Professional details saved. Submit for review when ready.');};
  const upload=async e=>{const file=e.target.files[0];if(!file)return;const type=e.target.dataset.type;if(file.size>5*1024*1024){setError('Maximum file size is 5 MB.');return;}const body=new FormData();body.append('file',file);body.append('documentType',type);await run(()=>api.post('/doctors/verification/documents',body,{headers:{'Content-Type':'multipart/form-data'}}),'Document uploaded.');e.target.value='';};
  return <section className="space-y-4 rounded-panel border border-line bg-white p-5 sm:p-6">
    <h2 className="text-lg font-semibold text-slate-950"><LocalizedText text="Professional Verification" /></h2>
    {error && <p role="alert" className="text-rose-700">{error}</p>}{message && <p role="status" className="text-green-700">{message}</p>}
    {!data ? (!error && <p><LocalizedText text="Loading verification…" /></p>) : <>
      <Badge label={data.verificationStatus==='pending'?'Verification Pending':data.verificationStatus==='rejected'?'Verification Rejected':'Verified'} variant={data.verificationStatus} />
      {data.verificationStatus==='verified' ? <p><LocalizedText text="Arogya Rural Provider ID:" /> <strong>{data.internalRegistrationId}</strong></p> : <p><LocalizedText text="Your professional details are under review. Village schedule publishing and appointment services will become available after verification." /></p>}
      {data.rejectionReason && <p className="rounded bg-rose-50 p-3"><LocalizedText text="Rejection reason:" /> {data.rejectionReason}</p>}
      <Disclosure collapsed={data.verificationStatus==='verified'}>
      <p className="text-sm text-slate-500"><LocalizedText text="Your claimed medical council registration is reviewed manually. The Provider ID is an internal platform identifier, not a government licence." /></p>
      <ol className="grid gap-2 rounded-lg bg-paper-sunken p-4 text-sm sm:grid-cols-2" aria-label={translate('Verification checklist')}>{[['Account created',true],['Professional details completed',fields.filter(k=>k!=='registrationYear').every(k=>data[k]!==null&&data[k]!==undefined&&data[k]!=='')],['Registration certificate uploaded',data.documents.some(d=>d.documentType==='registration')],['Submitted for review',!!data.verificationSubmittedAt],['Administrator decision',data.verificationStatus!=='pending']].map(([label,done])=><li key={label}>{done?'✓':'○'} <LocalizedText text={label} /></li>)}</ol><p className="text-sm"><LocalizedText text="Submitted:" /> {data.verificationSubmittedAt||<LocalizedText text="Not submitted yet" />}. <LocalizedText text="Saving edits or changing documents requires resubmission. Upload a replacement successfully before removing the previous certificate." /></p>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2"><LocalizedText text="Specialization" /><select required className="field-control mt-1.5 h-11 disabled:bg-paper-sunken" disabled={busy||data.verificationStatus==='verified'} value={form.specializationId||''} onChange={e=>setForm({...form,specializationId:e.target.value})}>{specializations.map(s=><option key={s.id} value={s.id}>{translate(s.name)}</option>)}</select></label>
        {fields.map(key=><label key={key} className="text-sm"><LocalizedText text={labels[key]} /><input className="field-control mt-1.5 h-11 disabled:bg-paper-sunken" disabled={busy||data.verificationStatus==='verified'} required={key!=='registrationYear'} min="0" step={key==='consultationFee'?'0.01':'1'} type={['experienceYears','consultationFee','registrationYear'].includes(key)?'number':'text'} value={form[key]??''} onChange={e=>setForm({...form,[key]:e.target.value})} /></label>)}
        {data.verificationStatus!=='verified' && <Button type="submit" disabled={busy}><LocalizedText text="Save professional details" /></Button>}
      </form>
      <h3 className="font-semibold"><LocalizedText text="Verification documents — PDF, JPG or PNG, up to 5 MB each" /></h3>
      {data.documents.map(doc=><div key={doc.id} className="flex flex-wrap gap-2 border-t py-2"><span className="flex-1">{doc.documentType}: {doc.originalFileName}</span><Button variant="secondary" disabled={busy} onClick={()=>run(()=>downloadFile(`/doctors/verification/documents/${doc.id}`,doc.originalFileName,true),'')}><LocalizedText text="View" /></Button>{data.verificationStatus!=='verified' && <Button variant="danger" disabled={busy} onClick={()=>run(()=>api.delete(`/doctors/verification/documents/${doc.id}`),'Document removed.')}><LocalizedText text="Remove" /></Button>}</div>)}
      {data.verificationStatus!=='verified' && <><div className="grid gap-3 sm:grid-cols-3">{[['registration','Medical registration certificate (required)'],['qualification','Qualification certificate (optional)'],['other','Other professional document (optional)']].map(([type,label])=><label key={type} className="text-sm"><LocalizedText text={label} /><input className="mt-2 block w-full" type="file" data-type={type} accept=".pdf,.jpg,.jpeg,.png" disabled={busy} onChange={upload} /></label>)}</div><Button disabled={busy} onClick={()=>run(()=>api.post('/doctors/verification/submit'),'Submitted for administrator review.')}><LocalizedText text="Submit / Re-submit for Review" /></Button></>}
      </Disclosure>
    </>}
  </section>;
}

// Verified doctors see a compact card; the full details stay one click away (same content and controls).
function Disclosure({ collapsed, children }) {
  if (!collapsed) return <>{children}</>;
  return (
    <details className="group rounded-lg border border-line">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
        <LocalizedText text="View professional details" />
        <span aria-hidden="true" className="text-slate-400 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="space-y-4 border-t border-line p-4">{children}</div>
    </details>
  );
}
