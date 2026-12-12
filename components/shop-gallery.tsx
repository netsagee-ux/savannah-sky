'use client';

import {useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Expand, X} from 'lucide-react';

const photos = [
  {src: '/savannah-sky-nail-equipment.jpg', alt: 'Savannah Sky nail lamp, e-file and dust collector', width: 1541, height: 1020},
  {src: '/savannah-sky-nail-lamp.jpg', alt: 'Savannah Sky nail lamp with its lights on', width: 1112, height: 1415},
  {src: '/savannah-sky-e-file.jpg', alt: 'Savannah Sky electric nail file and handpiece', width: 1091, height: 1442},
  {src: '/savannah-sky-dust-collector.jpg', alt: 'Savannah Sky nail dust collector', width: 1312, height: 1199},
];

export default function ShopGallery() {
  const viewer = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  function step(direction: number) {
    setIndex(i => (i + direction + photos.length) % photos.length);
  }
  return <div className="shop-gallery" role="group" aria-label="Savannah Sky equipment">
    {photos.map((photo, i) => <button key={photo.src} type="button" aria-haspopup="dialog"
      aria-label={'Enlarge photo of ' + photo.alt} onClick={() => { setIndex(i); viewer.current?.showModal(); }}>
      <img {...photo} />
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
        <img {...photos[index]} />
        <div className="shop-viewer-controls">
          <button type="button" aria-label="Previous photo" onClick={() => step(-1)}><ArrowLeft size={20}/></button>
          <span aria-live="polite">{index + 1} / {photos.length}</span>
          <button type="button" aria-label="Next photo" onClick={() => step(1)}><ArrowRight size={20}/></button>
        </div>
      </div>
    </dialog>
  </div>;
}
