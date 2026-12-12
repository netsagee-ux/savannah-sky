import assert from 'node:assert/strict';
import {test} from 'node:test';
import {access} from 'node:fs/promises';
import {renderToStaticMarkup} from 'react-dom/server';
import {compile,moduleUrl} from './compile-fixture.mjs';

const data=await compile('lib/data.ts',{});
const {durationLabel}=await import(data);
const {CourseCard,courseImage}=await import(await compile('components/ui.tsx',{
  'next/link':moduleUrl('export default ({children})=>children;'),
  './course-link':moduleUrl('export default ({children})=>children;'),
  'lucide-react':moduleUrl('export const ArrowRight=()=>null, ArrowUpRight=()=>null, BadgeCheck=()=>null, BookOpen=()=>null, Lightbulb=()=>null, Play=()=>null;'),
  '@/lib/data':data,
}));

test('the six academy courses have distinct portfolio covers and keep staff photos first',async()=>{
  const ids=['gel-foundations','builder-gel','nail-art','bdba3ef1-ee4b-4bd2-9c46-7c1886e371b5','f34bb22b-697f-4be7-806a-ea8a6fc69f56','7fed4d8e-8b53-4834-b2c7-7df0f8583fbc'];
  for (const width of [480,960]) {
    const paths=ids.map(id=>courseImage({id},0,width));
    assert.equal(new Set(paths).size,6);
    await Promise.all(paths.map(path=>access('public'+path)));
  }
  assert.equal(courseImage({id:'builder-gel',thumbnail_key:'version'}),'/api/course-thumbnail/builder-gel?v=version');
  assert.equal(courseImage({id:'nail-art',thumbnail_id:'lesson'}),'/api/thumbnail/lesson');
});

test('a short duration keeps the entire fee area readable without guessing an ambiguous schedule',()=>{
  assert.equal(durationLabel('3 days of in-person training. Further study required.'),'3 days');
  assert.equal(durationLabel('1 day'),'1 day');
  for (const d of ['3 days or 4 evenings','1 week + 2 days','To be arranged',null,'']) assert.equal(durationLabel(d),'');
});

test('staff changes to course description, fee and CPD status take precedence in the catalogue',()=>{
  const course={id:'nail-art',title:'Nail Art',description:'A new class description.',level:'Beginner',duration:'1 day',price:17850,cpd:0};
  const html=renderToStaticMarkup(CourseCard({course}));
  assert.match(html,/A new class description/);
  assert.match(html,/£178\.50/);
  assert.match(html,/1 day/);
  assert.doesNotMatch(html,/CPD accredited/);
  assert.match(renderToStaticMarkup(CourseCard({course:{...course,cpd:1}})),/CPD accredited/);
});
