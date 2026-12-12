'use client';
import {maxImageMB,prepareImageFile} from './prepare-shop-photo';
import {submitEditorForm} from './submit-editor-form';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
export default function QualificationForm({courseId}:{courseId:string}){
  const router=useRouter(),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  return <form className="form" onSubmit={async e=>{e.preventDefault();const data=new FormData(e.currentTarget);setBusy(true);
    try{
      const file=data.get('proof');
      if(file instanceof File&&file.size>2*1024*1024){
        if(file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf'))throw Error('Choose a PDF up to 2 MB.');
        data.set('proof',await prepareImageFile(file,2*1024*1024));
      }
      const {response:r,result}=await submitEditorForm('/api/qualifications',data);if(!r.ok)throw Error(result.error||'Could not submit the qualification.');
      setMessage('Qualification submitted for review.');router.refresh();}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}}>
    <input type="hidden" name="courseId" value={courseId}/><input type="hidden" name="action" value="submit"/>
    <label>Proof of your nail qualification<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} name="proof" required/></label><small>JPG, PNG or WebP up to {maxImageMB} MB, or PDF up to 2 MB. Large photos are resized automatically.</small>
    <button className="button" disabled={busy}>{busy?'Submitting…':'Submit for review'}</button><p role="status">{message}</p></form>;
}
