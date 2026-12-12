'use client';

import {useEffect, useRef, useState} from 'react';
import type {FrontPhoto} from '@/lib/shop-front';
import {maxStoredShopPhotoBytes} from '@/lib/editor-form';
import {maxImageMB, prepareImageFile} from './prepare-shop-photo';
import {submitEditorForm} from './submit-editor-form';
import './shop-front-editor.css';

const endpoint='/api/shop/front';
const positions=['Main photograph', 'Left photograph', 'Centre photograph', 'Right photograph'];

export default function ShopFrontEditor({setBusy}:{setBusy:(busy:boolean)=>void}) {
  const [photos,setPhotos]=useState<FrontPhoto[]>([]);
  const [loadError,setLoadError]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [saved,setSaved]=useState('');
  const [slot,setSlot]=useState(0);
  const [working,setWorking]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(endpoint,{cache:'no-store',signal:controller.signal}).then(async response=>{
      if(!response.ok)throw Error();
      const data=await response.json() as {photos?:FrontPhoto[]};
      if(!Array.isArray(data.photos)||data.photos.length!==4)throw Error();
      if(!controller.signal.aborted){setPhotos(data.photos);setLoadError('');}
    }).catch(()=>{if(!controller.signal.aborted)setLoadError('Unable to load shop photos.');});
    return ()=>controller.abort();
  },[refresh]);
  return <section className="admin-section front-editor">
    <div className="shop-admin-title"><h2>Shop front</h2><a className="underlink" href="/shop" target="_blank" rel="noopener">View shop</a></div>
    <p>Choose a photo to replace. The main photograph also appears on the home page. Product listings and stock stay the same.</p>
    {loadError?<p role="alert">{loadError} <button className="underlink" onClick={()=>setRefresh(r=>r+1)}>Reload photos</button></p>:
      !photos.length?<p role="status">Loading photos…</p>:<>
      <div className="front-choices" role="group" aria-label="Shop photo position">
        {photos.map((photo,i)=><button type="button" key={i} disabled={working} aria-pressed={slot===i}
          onClick={()=>{setSlot(i);setSaved('');}}>
          <img src={photo.src} alt="" />{positions[i]}
        </button>)}
      </div>
      <p role="status" className="status-message">{saved}</p>
      <FrontForm key={slot+'-'+photos[slot].version} photo={photos[slot]} slot={slot}
        working={working} lock={busy=>{setWorking(busy);setBusy(busy);}}
        reload={message=>{setSaved(message);setPhotos([]);setRefresh(r=>r+1);}} />
    </>}
  </section>;
}

function FrontForm({photo,slot,working,lock,reload}:{
  photo:FrontPhoto;slot:number;working:boolean;lock:(value:boolean)=>void;reload:(message:string)=>void;
}) {
  const sending=useRef(false);
  const [selected,setSelected]=useState<File>();
  const [preview,setPreview]=useState('');
  const [error,setError]=useState('');
  const [restore,setRestore]=useState(false);
  const [conflict,setConflict]=useState(false);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);

  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(sending.current||(!selected&&!restore))return;
    const fields=new FormData(e.currentTarget);
    sending.current=true;
    lock(true);setError('');
    try {
      fields.set('slot',String(slot));fields.set('version',photo.version);
      fields.set('action',restore?'restore':'replace');
      if(!restore&&selected)fields.set('photo',await prepareImageFile(selected,maxStoredShopPhotoBytes));
      const {response,result}=await submitEditorForm(endpoint,fields);
      if(response.status===409)setConflict(true);
      if(!response.ok)throw Error(result.error||'The photo could not be saved.');
      reload(positions[slot]+(restore?' restored.':' published.'));
    } catch(err) {
      setError((err as Error).message||'The photo could not be saved. Try again.');
    } finally {
      sending.current=false;lock(false);
    }
  }
  return <form className="form front-form" onSubmit={submit}>
    <img className="front-preview" src={selected&&preview?preview:photo.src} alt={selected?'Selected replacement':photo.alt} />
    <fieldset disabled={working} className="shop-fields">
      <h3>{positions[slot]}</h3>
      {restore?<p>Restore the original photograph? This will replace the current shop image.</p>:<>
        <label>Choose a replacement
          <input type="file" accept="image/jpeg,image/png,image/webp" required onChange={e=>{
            const file=e.currentTarget.files?.[0];
            const tooLarge=file&&file.size>maxImageMB*1024*1024;
            setError(tooLarge?'Choose a photo up to '+maxImageMB+' MB.':'');
            setSelected(tooLarge?undefined:file);setPreview(file&&!tooLarge?URL.createObjectURL(file):'');
          }}/>
          <small>JPG, PNG or WebP up to {maxImageMB} MB. A landscape photo works best in the main position.</small>
        </label>
        <label>Image description<input name="alt" required maxLength={150} placeholder="Briefly describe the new photo" defaultValue={photo.alt}/></label>
      </>}
      {error&&<p role="alert">{error}</p>}
      {conflict?<button className="button outline" type="button" onClick={()=>reload('')}>Reload gallery</button>:
        <div className="shop-admin-actions">
          <button className="button" disabled={working||(!restore&&!selected)}>{working?'Saving…':restore?'Confirm restore':'Publish photo'}</button>
          {photo.version&&<button className="underlink" type="button" onClick={()=>{setRestore(!restore);setSelected(undefined);setPreview('');setError('');}}>{restore?'Cancel':'Restore original'}</button>}
        </div>}
    </fieldset>
  </form>;
}
