'use client';

import { useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Expand, X } from 'lucide-react';
import type { FrontPhoto } from '@/lib/shop-front';

const captions = ['The equipment collection','Nail lamp','Electric nail file','Dust collector'];
export default function ShopGallery({photos,children}:{photos:FrontPhoto[];children:ReactNode}) {
  const viewer = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const columns=photos.slice(1).map(p=>'minmax(0,'+Math.max(.58,Math.min(1.55,p.width/p.height))+'fr)').join(' ');
  function step(direction: number) {
    setIndex(i => (i + direction + photos.length) % photos.length);
  }
  function photoButton(i:number) {
    const {src,alt,width,height,version}=photos[i];
    return <button key={src} type="button" aria-haspopup="dialog" className="shop-print"
      aria-label={'Enlarge photo of ' + alt} onClick={() => { setIndex(i); viewer.current?.showModal(); }}>
      <span className="shop-paper">
        <img src={src} alt={alt} width={width} height={height} fetchPriority={i===0?'high':'auto'} />
        <span className="shop-expand"><Expand size={16} aria-hidden="true" /></span>
      </span>
      {i>0 && <span className="print-label">{version ? alt : captions[i]}</span>}
    </button>;
  }
  return <div className="shop-gallery" role="group" aria-label="Savannah Sky equipment">
    <header className="shop-intro">
      <div className="studio-wrap shop-heading-row">
        <div className="shop-intro-text">{children}</div>
        {photoButton(0)}
      </div>
    </header>
    <section className="studio-wrap shop-collection" id="equipment" aria-labelledby="collection-title">
      <h2 id="collection-title">A closer <em>look</em></h2>
      <div className="shop-pictures" style={{gridTemplateColumns:columns}}>
        {photos.slice(1).map((_,i)=>photoButton(i+1))}
      </div>
    </section>
    <dialog ref={viewer} className="shop-viewer" aria-label="Equipment photos"
      onClick={e => { if (e.target === e.currentTarget) viewer.current?.close(); }}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
      }}>
      <div>
        <button type="button" className="shop-viewer-close" aria-label="Close photo" onClick={() => viewer.current?.close()}><X size={22}/></button>
        <img src={photos[index].src} alt={photos[index].alt} width={photos[index].width} height={photos[index].height} />
        <div className="shop-viewer-controls">
          <button type="button" aria-label="Previous photo" onClick={() => step(-1)}><ArrowLeft size={20}/></button>
          <span aria-live="polite">{index + 1} / {photos.length}</span>
          <button type="button" aria-label="Next photo" onClick={() => step(1)}><ArrowRight size={20}/></button>
        </div>
      </div>
    </dialog>
  </div>;
}
