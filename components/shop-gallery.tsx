'use client';

import {useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Expand, X} from 'lucide-react';

import type {FrontPhoto} from '@/lib/shop-front';

export default function ShopGallery({photos}:{photos:FrontPhoto[]}) {
  const columns=photos.slice(1).map(p=>'minmax(0,'+ Math.max(.55, Math.min(1.6,p.width/p.height))+'fr)').join(' ');
  const viewer = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  function step(direction: number) {
    setIndex(i => (i + direction + photos.length) % photos.length);
  }
  return <div className="shop-gallery" style={{gridTemplateColumns:columns}} role="group" aria-label="Savannah Sky equipment">
    {photos.map(({src,alt,width,height}, i) => <button key={src} type="button" aria-haspopup="dialog"
      aria-label={'Enlarge photo of ' + alt} onClick={() => { setIndex(i); viewer.current?.showModal(); }}>
      <img src={src} alt={alt} width={width} height={height} style={{maxHeight:i===0?'min(65vh, 540px)':'250px',objectFit:'contain'}} />
      {i === 0 && <span className="shop-expand"><Expand size={17} aria-hidden="true" /></span>}
    </button>)}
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
