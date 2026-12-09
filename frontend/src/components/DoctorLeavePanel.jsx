import LocalizedText from './LocalizedText';
import React,{useState} from 'react';
import api from '../api/client';
import {apiError} from '../utils/apiError';
import Button from './Button';
import ConfirmActionModal from './ConfirmActionModal';
import {getLocalDateISO} from '../utils/formatters';
export default function DoctorLeavePanel({onChanged}){
 const [form,setForm]=useState({from:'',to:'',reason:'',cancelAffectedAppointments:false}),[preview,setPreview]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[message,setMessage]=useState('');
 const update=patch=>{setForm({...form,...patch});setPreview(null);};
 const inspect=async e=>{e.preventDefault();setBusy(true);setError('');try{setPreview((await api.post('/doctor-leave/preview',form)).data);}catch(e){setError(apiError(e));}finally{setBusy(false);}};
 const apply=async()=>{await api.post('/doctor-leave',form);setPreview(null);setMessage('Leave saved. Affected visits were cancelled and patients notified.');await onChanged?.();};
 return <section className="space-y-3 rounded-lg border bg-white p-5"><h2 className="text-xl font-semibold"><LocalizedText text="Leave and village visit cancellation" /></h2><p><LocalizedText text="Review affected bookings before cancelling a date range. History is retained." /></p>{error&&<p role="alert" className="text-rose-700">{error}</p>}{message&&<p role="status">{message}</p>}<form onSubmit={inspect} className="grid gap-3 sm:grid-cols-2">{['from','to'].map(key=><label key={key}><LocalizedText text={key==='from'?'From':'To'} /><input className="block w-full rounded border p-2" required type="date" min={getLocalDateISO()} value={form[key]} onChange={e=>update({[key]:e.target.value})}/></label>)}<label className="sm:col-span-2"><LocalizedText text="Reason" /><input className="block w-full rounded border p-2" required maxLength={255} value={form.reason} onChange={e=>update({reason:e.target.value})}/></label><Button disabled={busy} type="submit"><LocalizedText text="Preview affected visits" /></Button></form>
 {preview&&<div className="space-y-3 rounded border border-amber-200 bg-amber-50 p-4"><p>{preview.slots} schedules and {preview.appointments.length} booked appointments are affected.</p>{preview.appointments.map(a=><p key={a.id}>#{a.id} · {a.patient} · {a.date} {a.time}</p>)}{preview.appointments.length>0&&<label className="flex gap-2"><input type="checkbox" checked={form.cancelAffectedAppointments} onChange={e=>setForm({...form,cancelAffectedAppointments:e.target.checked})}/><LocalizedText text="I explicitly agree to cancel these bookings and notify the patients." /></label>}<Button variant="danger" disabled={preview.appointments.length>0&&!form.cancelAffectedAppointments} onClick={()=>setConfirm(true)}><LocalizedText text="Confirm leave" /></Button></div>}
 {confirm&&<ConfirmActionModal title="Cancel affected visits" message="This will block publication during this leave period and cancel the reviewed bookings. Historical records will remain." onConfirm={apply} onClose={()=>setConfirm(false)}/>}
 </section>;
}
