import sharp from 'sharp';
import {revalidatePath} from 'next/cache';
import {admin} from '@/lib/server';
import {sameSiteOrigin} from '@/lib/request-origin';
import {shopDatabase} from '@/lib/shop-schema';
import {frontPhotos,originalPhotos} from '@/lib/shop-front';
import {FormSubmissionError,maxStoredShopPhotoBytes,readEditorForm} from '@/lib/editor-form';
import {imageContentType} from '@/lib/video-security';

const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const validSlot=(slot:unknown):slot is string=>typeof slot==='string' && /^[0-3]$/.test(slot);

export async function GET(req:Request) {
  const slot=new URL(req.url).searchParams.get('slot');
  if(slot===null){
    if(!await admin())return reply({error:'Staff access required.'},403);
    return reply({photos:await frontPhotos()});
  }
  if(!validSlot(slot))return new Response(null,{status:404});
  const d=await shopDatabase();
  const photo=await d.prepare('SELECT bytes FROM shop_front_photos WHERE slot=?').bind(Number(slot)).first<{bytes:ArrayBuffer}>();
  if(!photo){
    return new Response(null,{status:307,headers:{Location:originalPhotos[Number(slot)].src,'Cache-Control':'no-store'}});
  }
  return new Response(new Uint8Array(photo.bytes),{headers:{'Content-Type':'image/webp','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=0, must-revalidate'}});
}

export async function POST(req:Request) {
  if(!sameSiteOrigin(req)||!await admin())return reply({error:'Sign in to your staff account to edit shop photos.'},403);
  try {
    const form=await readEditorForm(req);
    const slot=form.get('slot'), version=form.get('version'), action=form.get('action');
    if(!validSlot(slot)||typeof version!=='string'||!['replace','restore'].includes(String(action)))
      return reply({error:'Choose a shop photo and try again.'},400);
    const d=await shopDatabase();
    let result;
    if(action==='restore'){
      if(!version)return reply({error:'This is already the original photograph.'},400);
      result=await d.prepare('DELETE FROM shop_front_photos WHERE slot=? AND version=?').bind(Number(slot),version).run();
    }else{
      const file=form.get('photo'), alt=String(form.get('alt')||'').trim();
      if(!alt||alt.length>150)return reply({error:'Add a short photo description of up to 150 characters.'},400);
      if(!(file instanceof File)||!file.size||file.size>maxStoredShopPhotoBytes)
        return reply({error:'Select a photo and allow it to finish preparing.'},400);
      const source=new Uint8Array(await file.arrayBuffer());
      if(!imageContentType(source))return reply({error:'Choose a JPG, PNG or WebP image.'},400);
      // Decode the image, apply its phone orientation and strip metadata before publication.
      const image=await sharp(source,{limitInputPixels:64000000}).rotate()
        .resize(1920,1920,{fit:'inside',withoutEnlargement:true})
        .webp({quality:89}).toBuffer({resolveWithObject:true}).catch(()=>null);
      if(!image||image.data.length>maxStoredShopPhotoBytes)
        return reply({error:'This photo could not be prepared. Try a smaller JPG, PNG or WebP.'},400);
      const data=[alt,image.info.width,image.info.height,crypto.randomUUID(),image.data,Number(slot)];
      result=await (version
        ?d.prepare('UPDATE shop_front_photos SET alt=?,width=?,height=?,version=?,bytes=? WHERE slot=? AND version=?').bind(...data,version)
        :d.prepare('INSERT OR IGNORE INTO shop_front_photos(alt,width,height,version,bytes,slot) VALUES(?,?,?,?,?,?)').bind(...data)
      ).run();
    }
    if(!result.meta.changes)return reply({error:'This photo changed in another tab. Reload the gallery to see the latest version.'},409);
    revalidatePath('/shop');
    if(slot==='0')revalidatePath('/');
    return reply({ok:true});
  }catch(e){
    if(e instanceof FormSubmissionError)return reply({error:e.message},e.status);
    return reply({error:'Could not confirm this change. Check the gallery before trying again.'},503);
  }
}
