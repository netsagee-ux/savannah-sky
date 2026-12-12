import {db,bucket,enrolled,courseCoverKey} from '@/lib/server';

export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
  const missing=()=>new Response('Not found',{status:404,headers});
  try {
    const {id}=await params;
    const course=await db().prepare(`SELECT c.published,${courseCoverKey} AS cover
      FROM courses c WHERE c.id=?`).bind(id).first<{published:number;cover:string|null}>();
    if(!course?.cover || (!course.published && !await enrolled(id)))return missing();
    const photo=await bucket().get(course.cover);
    if(!photo)return missing();
    photo.writeHttpMetadata(headers);
    return new Response(photo.body,{headers});
  } catch {
    return new Response('Thumbnail unavailable',{status:503,headers});
  }
}
