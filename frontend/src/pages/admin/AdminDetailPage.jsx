import LocalizedText from '../../components/LocalizedText';
import AccountRecoveryDialog from '../../components/AccountRecoveryDialog';
import { apiError } from '../../utils/apiError';
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, FileText, Printer } from 'lucide-react';
import { SkeletonList } from '../../components/LoadingState';
import { adminAction, adminGet, downloadFile } from '../../api/admin';
import AdminShell from './AdminShell';
import { label, value } from './AdminListPage';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import ConfirmActionModal from '../../components/ConfirmActionModal';
export default function AdminDetailPage({ kind }) {
  const [recovery,setRecovery]=useState(false);
  const [fileBusy,setFileBusy]=useState(null);
  const { id } = useParams();
  const [data,setData] = useState(null), [error,setError] = useState(''), [action,setAction] = useState(null);
  useEffect(()=>{ let active=true; setData(null); setError(''); adminGet(`${kind}/${id}`).then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(apiError(e, 'Unable to load record.'));});return()=>{active=false;}; },[kind,id]);
  const perform = async body => { const d = kind==='invoices' ? await adminAction(`${kind}/${id}/status`,{ paymentStatus:action },'patch') : await adminAction(`${kind}/${id}/${action}`,body); setData(d); };
  const file = async (doc,view) => { setError(''); setFileBusy(doc.id); try { await downloadFile(`/admin/doctors/${id}/documents/${doc.id}?download=${!view}`,doc.originalFileName,view); } catch (e) { setError(e.message || 'Could not open the document.'); } finally { setFileBusy(null); } };
  return <AdminShell title={kind==='invoices'?'Consultation Receipt':'Account Review'}>
    <Link to={`/admin/${kind}`} className="inline-flex min-h-[36px] w-fit items-center gap-1.5 rounded-md text-sm font-semibold text-brand-700 hover:underline"><ChevronLeft size={15} aria-hidden="true" /><LocalizedText text="Back to list" /></Link>
    {error && <p role="alert" className="rounded-lg border border-danger-600/20 bg-danger-50 p-4 text-sm text-danger-700">{error}</p>}
    {!data ? !error && <SkeletonList rows={3} label="Loading details…" /> : <>
      <section id="admin-receipt" className="rounded-panel border border-line bg-white p-5 sm:p-6">
        <p className="eyebrow">{kind==='invoices'?data.invoiceNumber:label(kind.replace(/s$/,''))}</p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-slate-950">{kind==='invoices'?'Arogya Rural — Consultation Receipt':data.name}</h2>
        <div className="my-3 flex flex-wrap gap-2">{['verificationStatus','accountStatus','paymentStatus'].filter(k=>data[k]).map(k=><Badge key={k} label={data[k]} variant={data[k]} />)}</div>
        {(kind === 'doctors' ? [
          ['Basic Account',['name','email','createdAt','accountStatus']],
          ['Professional Profile',['specialization','qualification','experienceYears','consultationFee']],
          ['Medical Registration',['medicalCouncilName','medicalCouncilRegistrationNumber','registrationState','registrationYear']],
          ['Verification Information',['verificationStatus','verificationSubmittedAt','verifiedAt','verifiedBy','internalRegistrationId','verificationNote','verificationSourceUrl','rejectionReason']],
          ['Platform Activity',['totalSchedules','upcomingSchedules','totalAppointments','bookedAppointments','completedAppointments','cancelledAppointments','totalMedicalRecords']]
        ] : [['Details',Object.keys(data).filter(key=>!['documents','metadata'].includes(key))]]).map(([title,keys])=><section key={title} className="mt-5 grid gap-3 border-t border-line pt-5 lg:grid-cols-[13rem_1fr] lg:gap-8"><h3 className="text-sm font-semibold text-slate-950"><LocalizedText text={title} /></h3><dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">{keys.map(key=><div key={key} className="min-w-0"><dt className="text-xs font-medium uppercase tracking-wide text-slate-500"><LocalizedText text={label(key)} /></dt><dd className={`mt-0.5 break-words text-sm font-medium ${data[key]===null||data[key]===undefined||data[key]===''?'text-slate-400':'text-slate-900'}`}>{value(data[key])}</dd></div>)}</dl></section>)}
        <p className="mt-5 text-sm text-slate-500">Arogya Rural Provider ID is an internal platform identifier and is not a government medical registration number.</p>
      </section>
      {data.documents && <section className="rounded-panel border border-line bg-white p-5"><h2 className="mb-1 text-lg font-semibold text-slate-950"><LocalizedText text="Verification documents" /></h2><p className="mb-3 text-sm text-slate-500">Doctor authenticity is manually reviewed using submitted professional information and documents. No automatic government-registry verification.</p>{data.documents.length ? data.documents.map(doc=><div key={doc.id} className="flex flex-wrap items-center gap-3 border-t border-line py-3"><FileText size={18} className="text-slate-400" aria-hidden="true" /><span className="min-w-0 flex-1 break-words text-sm"><span className="font-semibold text-slate-900">{doc.documentType}</span> · {doc.originalFileName} <span className="text-slate-500">· {Math.ceil(doc.fileSize/1024)} KB</span></span><Button variant="secondary" size="sm" disabled={fileBusy !== null} loading={fileBusy === doc.id} onClick={()=>file(doc,true)}><LocalizedText text="View" /></Button><Button variant="secondary" size="sm" disabled={fileBusy !== null} onClick={()=>file(doc,false)}><LocalizedText text="Download" /></Button></div>):<p><LocalizedText text="No documents uploaded." /></p>}</section>}
      {data.futureBookedAppointments>0 && <div className="rounded-lg border border-warning-600/25 bg-warning-50 p-4 text-sm text-warning-700">This doctor has {data.futureBookedAppointments} future booked appointments. <Link className="font-semibold underline" to={`/admin/appointments?doctorId=${id}&status=booked`}>Review appointments</Link>. Suspension preserves these appointments.</div>}
      <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-2 rounded-panel border border-line bg-white/95 p-3 shadow-lift backdrop-blur print:hidden lg:bottom-4"><p className="mr-auto px-1 text-sm font-semibold text-slate-700"><LocalizedText text="Actions" /></p>
        {["doctors","patients"].includes(kind)&&<Button variant="secondary" onClick={()=>setRecovery(true)}><LocalizedText text="Reset account password" /></Button>}
        {kind==='doctors' && data.verificationStatus==='pending' && <><Button onClick={()=>setAction('verify')}><LocalizedText text="Approve Doctor" /></Button><Button variant="danger" onClick={()=>setAction('reject')}><LocalizedText text="Reject Doctor" /></Button></>}
        {kind!=='invoices' && <Button variant={data.accountStatus==='active'?'danger':'primary'} onClick={()=>setAction(data.accountStatus==='active'?'suspend':'reactivate')}>{data.accountStatus==='active'?'Suspend Account':'Reactivate Account'}</Button>}
        {kind==='invoices' && <><Button variant="secondary" icon={Printer} onClick={()=>window.print()}><LocalizedText text="Print / Save as PDF" /></Button>{['paid','unpaid','waived'].filter(s=>s!==data.paymentStatus).map(s=><Button key={s} onClick={()=>setAction(s)}>Mark {s}</Button>)}</>}
      </div>
      {recovery&&<AccountRecoveryDialog kind={kind} id={id} onClose={()=>setRecovery(false)}/>}
      {action && <ConfirmActionModal title={label(action)} requireReason={action==='reject'} review={action==='verify'} message={action==='suspend'?`Suspend this account? Existing appointments and history will be retained.${data.futureBookedAppointments ? ` There are ${data.futureBookedAppointments} future booked appointments.` : ''}`:`Confirm ${action} for ${data.name || data.invoiceNumber}?`} onConfirm={perform} onClose={()=>setAction(null)} />}
    </>}
  </AdminShell>;
}
