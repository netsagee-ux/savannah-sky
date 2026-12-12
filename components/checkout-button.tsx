'use client';
import {useNavigationAction} from '@/hooks/use-navigation-action';
import {useState} from 'react';
import {courseDateLabel,type CourseSchedule} from '@/lib/course-schedule';

type BookingProps = {
  courseId: string; courseTitle: string; schedule?: CourseSchedule; scheduled?: boolean; initialDate?: string;
  signedIn?: boolean; canSignIn?: boolean; qualificationRequired?: boolean; bookable?: boolean; paypal?: boolean; card?: boolean;
};

export default function CheckoutButton({courseId,courseTitle,paypal=false,card=true,schedule,scheduled=false,signedIn=true,canSignIn=true,initialDate='',bookable=true,qualificationRequired=false}:BookingProps){
  const {busy,begin,finish}=useNavigationAction();
  const [error,setError]=useState('');
  const [dateId,setDateId]=useState(schedule?.dates.some(row=>row.id===initialDate&&row.status==='available')?initialDate:'');
  const hasOpenDate=schedule?.dates.some(row=>row.status==='available');
  const unavailable=scheduled&&!hasOpenDate;
  const selectedDate=schedule?.dates.find(row=>row.id===dateId&&row.status==='available');
  const needsDate=scheduled&&!selectedDate;
  const returnPath='/courses/'+encodeURIComponent(courseId)+(selectedDate?'?date='+encodeURIComponent(selectedDate.id):'')+'#enrol';
  const signIn='/sign-in?redirect_url='+encodeURIComponent(returnPath);
  const ask=(topic:string)=>'/contact?topic='+topic+'&course='+encodeURIComponent(courseTitle)+'#ask';
  function chooseDate(value:string){
    setDateId(value);
    setError('');
    // Keep the selection through a refresh after a student submits their qualification.
    const url=new URL(window.location.href);
    if(value) url.searchParams.set('date',value);
    else url.searchParams.delete('date');
    window.history.replaceState(null,'',url);
  }
  async function start(provider:'sumup'|'paypal'){
    if(needsDate||unavailable)return;
    if(!begin())return;
    setError('');
    try {
      const response=await fetch('/api/checkout',{method:'POST',signal:AbortSignal.timeout?.(45000),headers:{'Content-Type':'application/json'},body:JSON.stringify({courseId,provider,dateId})});
      if(response.status===401){location.assign(signIn);return;}
      const result=await response.json() as {path?:string;error?:string};
      if(!response.ok||!result.path)throw Error(result.error||'Please try again.');
      location.assign(result.path);
    } catch(e){setError((e as Error).message);finish();}
  }
  return <div className="course-booking-options">
    {schedule&&<><label htmlFor="course-date">Course date availability</label>
      <select id="course-date" value={selectedDate?.id||''} disabled={busy||!schedule.dates.length} aria-describedby="course-date-help" onChange={e=>chooseDate(e.target.value)}>
        <option value="">{hasOpenDate?'Choose your preferred date':schedule.dates.length?'All listed dates are fully booked':scheduled?'No upcoming dates listed':'Arrange a date with Carla'}</option>
        {schedule.dates.map(row=><option key={row.id} value={row.id} disabled={row.status==='full'}>{courseDateLabel(row)}{row.status==='full'?' · Fully booked':''}</option>)}
      </select>
      {selectedDate&&<p className="course-availability-note">{courseDateLabel(selectedDate)}</p>}
      {schedule.message&&<p className="course-availability-note">{schedule.message}</p>}
      <p id="course-date-help">{unavailable?'Ask Carla when the next class is available.':!scheduled?'Agree a date with Carla before paying.':bookable?'Your preferred date is saved with your booking. Carla will confirm your place.':'Contact Carla to check availability and arrange your booking.'}</p></>}
    {(!hasOpenDate||!bookable)&&<a className="underlink" href={ask('availability')}>{hasOpenDate?'Ask about booking this class':'Ask about course dates'}</a>}
    {qualificationRequired&&!signedIn&&canSignIn&&<a className="button" href={signIn}>Sign in to submit qualification</a>}
    {bookable&&!unavailable&&!qualificationRequired&&(!signedIn?<a className="button" href={signIn}>Sign in to book</a>:<>
      {card&&<button className="button" type="button" aria-busy={busy} disabled={busy||needsDate} onClick={()=>start('sumup')}>{busy?'Opening checkout…':paypal?'Pay by card':'Continue to payment'}</button>}
      {paypal&&<button className="button outline" type="button" disabled={busy||needsDate} onClick={()=>start('paypal')}>Pay with PayPal</button>}</>)}
    <a className="underlink" href={ask('instalments')}>Ask about payment plans</a>
    {error&&<p role="alert">{error}</p>}
  </div>;
}
