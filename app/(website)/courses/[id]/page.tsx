import {parseSchedule,upcomingDates} from '@/lib/course-schedule';
import {directPayPalStatus} from '@/lib/paypal';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ArrowLeft, LockKeyhole, Play, Plus} from 'lucide-react';
import CheckoutButton from '@/components/checkout-button';
import {courseImage} from '@/components/ui';
import QualificationForm from '@/components/qualification-form';
import {qualification} from '@/lib/qualifications';
import {isConversion,accredited,courseFee,durationLabel,type Course} from '@/lib/data';
import {courseInformationColumns,courseInformationDefaults} from '@/lib/course-information';
import {merchantStatus} from '@/lib/sumup';
import {hasCoursePrice} from '@/lib/payments';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {courseEditPath} from '@/lib/staff-navigation';
import {courseCoverKey,db,enrolled,isOwnerEmail,thumbnailVersion} from '@/lib/server';
import './course.css';

export const dynamic='force-dynamic';
type Lesson = {id:string;title:string;has_video:number;has_quiz:number;position:number};

export default async function Detail({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{date?:string}>}) {
  const {id}=await params;
  const initialDate=(await searchParams||{}).date;
  const database=db();
  const authConfigured=Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const [outline,account,merchant,paypal]=await Promise.all([
    database.batch([
      database.prepare(`SELECT c.*,${courseCoverKey} AS cover_key,${courseInformationColumns},(SELECT value FROM settings WHERE id='course-format:'||c.id) AS format,(SELECT value FROM settings WHERE id='course-schedule:'||c.id) AS course_schedule,
        (SELECT value FROM settings WHERE id='cpd:'||c.id) AS cpd FROM courses AS c WHERE c.id=?`).bind(id),
      database.prepare("SELECT id,title,position,(video_key IS NOT NULL AND video_key<>'') AS has_video,(NULLIF(question,'') IS NOT NULL) AS has_quiz FROM course_lessons WHERE course_id=? ORDER BY position,id").bind(id),
    ],'read'),
    getChatGPTUser().then(user=>({user})).catch(()=>null),
    authConfigured?merchantStatus().catch(()=>null):null,
    authConfigured?directPayPalStatus().catch(()=>null):null,
  ]);
  const row=outline[0].results[0] as (Course & {cover_key:string|null}) | undefined;
  if(!row)notFound();
  const {cover_key,...details}=row;
  const course={...details,thumbnail_key:thumbnailVersion(cover_key)};
  const schedule=parseSchedule(course.course_schedule);
  const publicSchedule={...schedule,dates:upcomingDates(schedule)};
  const conversion=isConversion(course);
  // The public outline remains readable while account services recover.
  const viewer=await (async()=>{
    if(!account)return null;
    const {user}=account;
    const owner=user?await isOwnerEmail(user.email):false;
    const access=owner||Boolean(user&&await enrolled(id));
    const proof=conversion&&user&&!access?await qualification(id,user.userId):null;
    return {user,access,proof,owner};
  })().catch(()=>null);
  const access=viewer?.access===true, user=viewer?.user, proof=viewer?.proof;
  if(!course.published && !access)notFound();
  const lessons=outline[1].results as Lesson[];
  const priced=hasCoursePrice(course.price);
  const classroom=course.format!=='online';
  const paymentsOpen=Boolean(classroom && viewer && !access && priced && process.env.APP_ENCRYPTION_KEY && (merchant?.code || paypal));
  const firstLesson=lessons[0];
  const learning=firstLesson?'/learn/'+encodeURIComponent(firstLesson.id):'/dashboard';

  const defaults=courseInformationDefaults(course);
  const outcomes=course.outcomes?.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)??[];
  const list=(items:string[])=><ul>{items.map((item,index)=><li key={index}>{item}</li>)}</ul>;
  const paragraphs=(value?:string|null)=>value?.trim()?<p>{value.trim()}</p>:null;
  const courseContent=outcomes.length?list(outcomes):lessons.length?list(lessons.map(lesson=>lesson.title)):null;
  const duration=durationLabel(course.duration);
  const overview=<>{paragraphs(course.description)}{course.duration && course.duration.trim()!==duration &&
    <p><strong>Duration</strong><br/>{course.duration}</p>}</>;
  const support=accredited(course)||course.access_policy?<>{accredited(course)&&<p>This course is CPD accredited.</p>}{paragraphs(course.access_policy)}</>:null;
  const sections=[
    {label:'Course Overview',body:overview},
    {label:'Who Is This Course For?',body:paragraphs(course.audience||defaults.audience)},
    {label:'Course Content',body:courseContent},
    {label:'What’s Included',body:paragraphs(course.inclusions||defaults.inclusions)},
    {label:'Certification & Support',body:support},
    {label:'Kit Options',body:paragraphs(course.kit_options||defaults.kit_options)},
    {label:'Course Requirements',body:paragraphs(course.requirements||(conversion?'A recognised nail qualification is required before booking.':null))},
    {label:'Where Can This Course Lead?',body:paragraphs(course.progression||defaults.progression)},
  ];

  const detail=<section className="studio-wrap practice-detail">
    <nav className="practice-nav" aria-label="Course navigation">
      <Link className="studio-text-link" href="/courses"><ArrowLeft size={16} aria-hidden="true"/>All courses</Link>
      <a className="practice-jump" href="#enrol">{access?'Your course':classroom?'Dates & booking':'Student access'}<ArrowLeft size={15} aria-hidden="true"/></a>
    </nav>
    <header className="practice-heading">
      <span className="studio-kicker">{classroom?'In-person classroom training':'Online course · coming soon'}</span>
      <h1>{course.title}</h1>
      <p className="practice-meta">
        <span>{conversion?'Conversion · Qualified nail technicians only':course.level==='Beginner'?'Beginner friendly · No previous experience needed':course.level}</span>
        {accredited(course)&&<span className="practice-accreditation">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="9" r="7"/><path d="m9 9 2 2 4-4M7 14l-1 8 6-3 6 3-1-8"/>
          </svg>
          CPD accredited
        </span>}
      </p>
    </header>
    <div className="practice-grid">
      <img className="class-cover" src={courseImage(course)} width={960} height={960} fetchPriority="high" alt="" />
      <aside id="enrol" className="practice-enrol" aria-label="Student enrolment">
        <div className="practice-booking-head">
          <div>
            <span className="studio-kicker">{access||!classroom?'Student access':priced?'Course fee':'Classroom booking'}</span>
            <h2>{access?'Your course':!classroom?'Coming soon':priced?courseFee(course.price!):'Ask about this class'}</h2>
          </div>
          {duration&&<div className="practice-duration"><span className="studio-kicker">Duration</span><strong>{duration}</strong></div>}
        </div>
        {conversion&&!access&&<p>A nail qualification is required. The academy reviews your certificate before you can pay.</p>}
        {classroom&&!access&&<CheckoutButton courseId={id} courseTitle={course.title} canSignIn={Boolean(viewer)} schedule={publicSchedule} scheduled={schedule.dates.length>0} signedIn={Boolean(user)} initialDate={initialDate}
          bookable={paymentsOpen} qualificationRequired={conversion&&proof?.status!=='approved'} paypal={Boolean(paypal)} card={Boolean(merchant?.code)}/>}
        {!viewer?<><p role="status">Your account access couldn’t be checked just now.</p><form method="get" action={'/courses/'+encodeURIComponent(id)+'#enrol'}><button className="underlink" type="submit">Check access again</button></form></>:
          access?<>{viewer.owner?<a className="button" href={courseEditPath(id)}>Edit course</a>:<a className="button" href="/dashboard?view=student">My bookings</a>}{firstLesson&&<a className="underlink" href={learning}>Open supporting materials</a>}</>:
          !classroom?<p>Online courses are coming soon.</p>:
          conversion&&proof?.status!=='approved'?<>
            {user?(proof?.status==='pending'?<p role="status">Your qualification is awaiting review.</p>:<>{proof?.status==='resubmit'&&<p>Please submit a clearer copy of your qualification.</p>}<QualificationForm courseId={id}/></>):null}
          </>:paymentsOpen?null:
          <p>Online booking is currently unavailable. Contact Carla to arrange your place.</p>}
        {classroom&&!access&&<div className="practice-policy">
          <p>Find your joining instructions in My bookings after payment.</p>
          <a className="underlink" href="/payment-policy">Payment options, cancellations and refunds</a>
        </div>}
      </aside>
      <section className="practice-lessons" id="materials" aria-label="Course information">
        <div className="course-information">
          {sections.filter(section=>section.body).map(({label,body})=><details key={label} open={label==='Course Overview'}>
            <summary>{label}<Plus size={18} aria-hidden="true"/></summary>
            <div className="course-information-body">{body}</div>
          </details>)}
        </div>
        {lessons.length>0&&<><h2 className="practice-list-head">{classroom?'Supporting materials':'Course outline'}</h2>
        <ol className="practice-list">{lessons.map((lesson,i)=><li key={lesson.id}><span className="practice-index">{String(i+1).padStart(2,'0')}</span><div>
          {access?<a href={'/learn/'+encodeURIComponent(lesson.id)}>{lesson.title}</a>:<strong>{lesson.title}</strong>}
          <small>{lesson.has_video?'Practice video':lesson.has_quiz?'Knowledge check':'Reading'}</small>
        </div>{access?<Play size={17}/>:<LockKeyhole size={16} aria-label="Locked"/>}</li>)}</ol></>}
      </section>
    </div>
  </section>;
  return detail;
}
