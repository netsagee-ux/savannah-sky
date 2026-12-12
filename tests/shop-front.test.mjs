import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {compile,moduleUrl} from './compile-fixture.mjs';

test('only staff can publish a valid shop front image, resolve conflicts and restore originals',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'academy-front-'));
  const env={TURSO_DATABASE_URL:'file:'+join(directory,'fixture.sqlite'),TURSO_AUTH_TOKEN:'fixture'};
  const previous=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
  Object.assign(process.env,env);
  globalThis.frontInvalidations=[];
  t.after(async()=>{
    for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
    delete globalThis.frontInvalidations;
    delete globalThis.frontEditor;
    await rm(directory,{recursive:true,force:true});
  });
  const adapter=await compile('lib/vercel-database.ts',{'@libsql/client':import.meta.resolve('@libsql/client')});
  const database=(await import(adapter)).database();
  await database.prepare('CREATE TABLE settings(id TEXT PRIMARY KEY,value TEXT)').run();
  const server=moduleUrl('export {database as db} from '+JSON.stringify(adapter)+';export const admin=async()=>globalThis.frontEditor');
  const schema=await compile('lib/shop-schema.ts',{'./server':server});
  const front=await compile('lib/shop-front.ts',{'./shop-schema':schema});
  const {originalPhotos,frontPhotos}=await import(front);
  const route=await import(await compile('app/api/shop/front/route.ts',{
    sharp:import.meta.resolve('sharp'),'next/cache':moduleUrl('export const revalidatePath=path=>globalThis.frontInvalidations.push(path)'),
    '@/lib/server':server,'@/lib/shop-schema':schema,'@/lib/shop-front':front,
    '@/lib/request-origin':await compile('lib/request-origin.ts',{}),'@/lib/video-security':await compile('lib/video-security.ts',{}),
  }));
  const {encodeEditorForm}=await import(await compile('lib/editor-form.ts',{}));
  const site='https://example.test',path='/api/shop/front';
  const get=(url=path)=>route.GET(new Request(site+url));
  const photo=new File([await readFile('public/savannah-sky-nail-lamp.jpg')],'lamp.jpg',{type:'image/jpeg'});
  const post=async(fields,origin=site)=>{
    const form=new FormData();
    for(const [key,value] of Object.entries({slot:'0',action:'replace',version:'',...fields}))form.set(key,value);
    return route.POST(new Request(site+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:await encodeEditorForm(form)}));
  };
  const fields={photo,alt:'Lamp on the table'};
  assert.equal((await get()).status,403);
  assert.equal((await post(fields)).status,403);
  globalThis.frontEditor=true;
  assert.equal((await post(fields,'https://other.test')).status,403);
  assert.equal((await post({...fields,slot:'4'})).status,400);
  assert.equal((await get(path+'?slot=-1')).status,404);
  assert.equal((await post({...fields,alt:' '})).status,400);
  assert.equal((await post({...fields,photo:new File(['bad image'],'bad.jpg',{type:'image/jpeg'})})).status,400);
  assert.equal(originalPhotos.length,4);
  assert.deepEqual((await (await get()).json()).photos,originalPhotos);
  assert.deepEqual(globalThis.frontInvalidations,[]);
  assert.equal((await post(fields)).status,200);
  assert.deepEqual(globalThis.frontInvalidations,['/shop','/']);
  const photos=await frontPhotos();
  assert.deepEqual(photos.slice(1),originalPhotos.slice(1));
  const [main]=photos;
  assert.ok(main.version);
  assert.equal(main.alt,fields.alt);
  assert.equal(main.bytes,undefined);
  assert.equal((await post(fields)).status,409);
  assert.equal((await post({action:'restore',version:'stale'})).status,409);
  globalThis.frontEditor=false;
  const image=await get(main.src);
  assert.equal(image.headers.get('Content-Type'),'image/webp');
  const info=await sharp(Buffer.from(await image.arrayBuffer())).metadata();
  assert.deepEqual([info.format,info.width,info.height,info.exif],['webp',1112,1415,undefined]);
  assert.equal((await post({action:'restore',version:main.version})).status,403);
  globalThis.frontEditor=true;
  assert.equal((await post({...fields,version:main.version,alt:'Updated photo'})).status,200);
  const [changed]=await frontPhotos();
  assert.notEqual(changed.src,main.src);
  assert.equal((await post({action:'restore',version:changed.version})).status,200);
  const restored=await get(main.src);
  assert.equal(restored.status,307);
  assert.equal(restored.headers.get('Location'),originalPhotos[0].src);
  assert.deepEqual(await frontPhotos(),originalPhotos);
});
