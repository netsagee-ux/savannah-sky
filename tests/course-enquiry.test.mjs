import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {compile} from './compile-fixture.mjs';

const react={react:import.meta.resolve('react')};
const {default:Checkout}=await import(await compile('components/checkout-button.tsx',{
  ...react,'@/hooks/use-navigation-action':await compile('hooks/use-navigation-action.ts',react),
}));
const {default:Contact}=await import(await compile('components/contact-form.tsx',react));
const courseTitle='Builder Gel & Art',courseId='internal-id';
const date={id:'morning',date:'2099-06-12',start:'10:00',end:'16:00',status:'available',note:''};
const full={...date,id:'afternoon',start:'14:00',status:'full'};
function booking(dates,options={}){
  const html=renderToStaticMarkup(createElement(Checkout,{courseId,courseTitle,scheduled:true,schedule:{dates,message:''},...options}));
  const links=Array.from(html.matchAll(/href="([^"]+)"/g),m=>new URL(m[1].replaceAll('&amp;','&'),'https://academy.example'));
  return {html,links};
}

test('students can ask about manually arranged, expired, full and offline bookings by course title',()=>{
  for(const [dates,options] of [[[],{scheduled:false}],[[],{}],[[full],{}],[[date],{bookable:false}]]){
    const {html,links}=booking(dates,options);
    assert.deepEqual(links.map(url=>url.searchParams.get('topic')),['availability','instalments']);
    for(const link of links){
      assert.equal(link.pathname,'/contact');
      assert.equal(link.hash,'#ask');
      assert.equal(link.searchParams.get('course'),courseTitle);
    }
    if(options.scheduled!==false)assert.doesNotMatch(html,/Continue to payment/);
  }
});

test('valid dates survive the sign-in links for both booking and qualification review',()=>{
  for(const qualificationRequired of [true,false]){
    for(const initialDate of ['morning','afternoon','unknown']){
      const {links}=booking([date,full],{signedIn:false,initialDate,qualificationRequired});
      const signIns=links.filter(url=>url.pathname==='/sign-in');
      assert.equal(signIns.length,1);
      const dateQuery=initialDate==='morning'?'?date=morning':'';
      assert.equal(signIns[0].searchParams.get('redirect_url'),'/courses/'+courseId+dateQuery+'#enrol');
      assert.deepEqual(links.filter(url=>url.pathname==='/contact').map(url=>url.searchParams.get('topic')),['instalments']);
    }
  }
});

test('contact form separates pre-booking questions from existing bookings and payment plan enquiries',()=>{
  const form=topic=>renderToStaticMarkup(createElement(Contact,{course:courseTitle,topic}));
  assert.match(form('availability'),/I’m interested in Builder Gel &amp; Art\. Which dates are available/);
  assert.match(form('dates'),/I’ve booked Builder Gel &amp; Art/);
  assert.match(form('instalments'),/whether a payment plan is available for Builder Gel &amp; Art/);
});
