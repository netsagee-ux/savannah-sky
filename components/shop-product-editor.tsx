'use client';
import {useEffect,useRef,useState} from 'react';
import type {Product} from '@/lib/shop-types';
import {sampleVisibility} from '@/lib/shop-types';
import {maxShopPhotoMB} from '@/lib/editor-form';
export type SaveShop=(action:string,form:FormData)=>Promise<boolean>;
type Category={id:string;name:string};
type Draft={id:string;colour:string;size:string;stock:string;active:boolean;untracked:boolean};
type Selection = {url: string; error: string; loading: boolean};
const photoError = 'Choose a readable JPG, PNG or WebP photo, or clear this selection.';
export default function ShopProductEditor({product,id,categories,busy,save,close}:{product:Product|null;id:string;categories:Category[];busy:boolean;save:SaveShop;close:()=>void}) {
  const input = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [savedPhotoError, setSavedPhotoError] = useState(false);
  const [visibility, setVisibility] = useState(product?.published ?? 0);
  const pendingUrl = selection?.url;
  useEffect(() => () => { if (pendingUrl) URL.revokeObjectURL(pendingUrl); }, [pendingUrl]);
  const savedUrl = product?.has_photo ? '/api/shop/photos/' + product.id + '?v=' + encodeURIComponent(product.updated_at) : '';
  const canSave = !busy && !selection?.loading && !selection?.error;
  function choosePhoto(file?: File) {
    if (!file) {
      if (input.current) input.current.value = '';
      setSelection(null);
      return;
    }
    const error = file.size > maxShopPhotoMB * 1024 * 1024
      ? 'Choose a photo up to ' + maxShopPhotoMB + ' MB, or clear this selection.'
      : !file.size || (file.type && !['image/jpeg','image/png','image/webp'].includes(file.type)) ? photoError : '';
    setSelection({url: error ? '' : URL.createObjectURL(file), loading: !error, error});
  }
  const [rows,setRows]=useState<Draft[]>(()=>product?.variants.length?product.variants.map(v=>({id:v.id,colour:v.colour,size:v.size,stock:v.stock===null?'':String(v.stock),active:!!v.active,untracked:v.stock===null})):
    [{id,colour:'',size:'',stock:'0',active:true,untracked:false}]);
  function update(id:string,values:Partial<Draft>) {setRows(prev=>prev.map(row=>row.id===id?{...row,...values}:row));}
  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSave) return;
    const form=new FormData(e.currentTarget);
    form.set('id',id);form.set('originalVersion',product?.updated_at||'');
    form.set('originalStock',JSON.stringify(product?.variants.map(v=>({id:v.id,stock:v.stock}))||[]));
    form.set('variants',JSON.stringify(rows.map(v=>({id:v.id,colour:v.colour,size:v.size,stock:v.stock===''?null:Number(v.stock),active:Number(v.active)}))));
    if(await save('product',form)) close();
  }
  return <section className="admin-section"><h2>{product?'Edit product':'Add a product'}</h2>
    <form onSubmit={submit} className="form"><fieldset disabled={busy} className="shop-fields">
      <label>Product name<input name="title" required defaultValue={product?.title} maxLength={120}/></label>
      <label>Description<textarea name="description" rows={3} required defaultValue={product?.description} maxLength={1500}/></label>
      <label>Price (£)<input name="price" type="number" min="0.50" max="10000" step="0.01" required defaultValue={product?product.price/100:''}/></label>
      <label>Category<select name="category" defaultValue={product?.category_id||''}><option value="">Uncategorised</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Product photo (up to {maxShopPhotoMB} MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"
        ref={input} onChange={e=>choosePhoto(e.currentTarget.files?.[0])} aria-invalid={!!selection?.error}/>
        <small>JPG, PNG or WebP. Large photos are resized automatically when you save.</small></label>
      {(selection || savedUrl) && <div className="shop-photo-preview">
        {selection ? <>
          {selection.error ? <span role="alert">{selection.error}</span> : <>
            <img key={selection.url} src={selection.url} alt="Selected product photo"
              onLoad={()=>setSelection(current=>current?.url===selection.url ? {...current, loading:false} : current)}
              onError={()=>setSelection(current=>current?.url===selection.url ? {url:'', loading:false, error:photoError} : current)}/>
            <small role="status">{selection.loading ? 'Checking photo…' : 'New photo · save the product to apply it.'}</small>
          </>}
          <button type="button" className="underlink" onClick={()=>choosePhoto()}>{savedUrl ? 'Keep saved photo' : 'Clear selection'}</button>
        </> : savedPhotoError ? <small role="status">The saved photo could not be displayed. You can still edit the product.</small> :
          <><img key={savedUrl} src={savedUrl} alt={'Saved photo of ' + product?.title} onError={()=>setSavedPhotoError(true)}/><small>Saved photo</small></>}
      </div>}
      <label>Shop visibility<select name="published" value={visibility} onChange={e=>setVisibility(Number(e.target.value))}><option value="0">Hidden from shop</option><option value={sampleVisibility}>Public sample · demo checkout</option><option value="1">Show in shop · available to order</option></select>
        {visibility===0 && <small>Only staff can see this draft. Choose “Show in shop” when you’re ready to sell.</small>}</label>
      <div><h3>Stock and variations</h3><p>For a single product, leave colour and size blank. Enter the quantity available to sell for each variation.</p></div>
      {rows.map((v,i)=><fieldset key={v.id} className="shop-variant"><legend>Variation {i+1}</legend>
        <label>Colour<input value={v.colour} maxLength={80} onChange={e=>update(v.id,{colour:e.target.value})}/></label>
        <label>Size<input value={v.size} maxLength={80} onChange={e=>update(v.id,{size:e.target.value})}/></label>
        <label>Available stock<input type="number" min="0" max="1000000" step="1" required={!v.untracked} placeholder={v.untracked?'Currently untracked':undefined} value={v.stock} onChange={e=>update(v.id,{stock:e.target.value})}/></label>
        <label>Variation visibility<select value={v.active?'1':'0'} onChange={e=>update(v.id,{active:e.target.value==='1'})}><option value="1">Show in shop</option><option value="0">Hide variation</option></select></label>
        {v.id!==id&&rows.length>1&&!product?.variants.some(option=>option.id===v.id)&&<button className="underlink" type="button" onClick={()=>setRows(prev=>prev.filter(row=>row.id!==v.id))}>Remove this row</button>}
      </fieldset>)}
      <button className="button outline" type="button" disabled={rows.length>=100} onClick={()=>setRows(prev=>[...prev,{id:crypto.randomUUID(),colour:'',size:'',stock:'0',active:true,untracked:false}])}>Add another variation</button>
      <div className="shop-admin-actions"><button className="button" disabled={!canSave}>{busy?'Saving product…':'Save product'}</button><button type="button" className="button outline" onClick={close}>Cancel</button></div>
    </fieldset></form></section>;
}
