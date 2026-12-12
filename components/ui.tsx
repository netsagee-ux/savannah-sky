import Link from 'next/link';
import CourseLink from './course-link';
import { ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Lightbulb, Play } from 'lucide-react';
import { isConversion,accredited,courseFee,durationLabel,type Course } from '@/lib/data';

type IntroProps = { kicker: string; title: string; text?: string; image?: { src: string; smallSrc?:string; alt: string } };

export function Intro({ kicker, title, text, image }: IntroProps) {
  return (
    <section className={'intro-band' + (image ? ' has-image' : '')}>
      <div className="studio-wrap intro-inner">
        <div><span className="overline">{kicker}</span><h1>{title}</h1>{text && <p>{text}</p>}</div>
        {image && <img src={image.src} srcSet={image.smallSrc ? image.smallSrc+' 480w, '+image.src+' 960w' : undefined}
          sizes="(max-width: 720px) 92vw, 42vw" fetchPriority="high" alt={image.alt} width={780} height={510} />}
      </div>
    </section>
  );
}

// Each fallback is a different piece from the salon portfolio. Staff uploads always take precedence.
const looks: Record<string, string> = {
  'gel-foundations': 'nail-botanical',
  'builder-gel': 'nail-pink-french',
  'nail-art': 'nail-floral',
  'bdba3ef1-ee4b-4bd2-9c46-7c1886e371b5': 'nail-sculpted',
  'f34bb22b-697f-4be7-806a-ea8a6fc69f56': 'salon-mint-tips',
  '7fed4d8e-8b53-4834-b2c7-7df0f8583fbc': 'nail-red',
};
const portfolio = [...Object.values(looks), 'salon-fawn-art'];
export function courseImage(course: Course, index = 0, size = 960) {
  if (course.thumbnail_key) return '/api/course-thumbnail/' + course.id + '?v=' + encodeURIComponent(course.thumbnail_key);
  if (course.thumbnail_id) return '/api/thumbnail/' + course.thumbnail_id;
  const look = looks[course.id] || portfolio[index % portfolio.length];
  if (look === 'nail-pink-french') return '/nail-pink-french.jpg';
  const pixels = look === 'salon-mint-tips' ? (size<=480?640:1200) : size;
  return '/' + look + '-' + pixels + '.webp';
}

// The card already displays the level and format. The detail page retains the full published title.
const cardCopy: Record<string,[string,string,string]> = {
  'gel polish beginner': ["A comprehensive introduction to professional gel polish application, designed to develop the knowledge, practical skills and confidence needed to deliver beautiful, long-lasting results.",
    'Gel Polish','Learn to prepare the nail, apply gel polish and achieve a lasting finish.'],
  'gel polish & builder gel beginner': ["A comprehensive beginner course designed to introduce students to professional builder gel application.",
    'Gel Polish & Builder Gel','Start with gel polish and learn to build shape and structure with builder gel.'],
  'nail art': ["A creative, hands-on course designed to develop your nail art skills and introduce you to modern salon-friendly techniques.",
    'Nail Art','Practise colour work and detailed designs you can use in the salon.'],
  'gel polish & acrylic beginner': ["A comprehensive blended-learning beginner training course designed to introduce students to the professional application of gel polish and acrylic nail enhancements.",
    'Gel Polish & Acrylic','Learn gel polish application and how to create acrylic nail enhancements.'],
  'builder gel conversion': ["A specialist conversion course designed for qualified nail technicians looking to expand their skills and introduce professional builder gel services to their treatment menu.",
    'Builder Gel Conversion','Add builder gel to the services you offer your clients.'],
  'acrylic conversion': ["A specialist one-day conversion course designed for qualified nail technicians looking to expand their skills and introduce professional acrylic nail enhancements to their treatment menu.",
    'Acrylic Conversion','Build on your existing skills and learn to create acrylic enhancements.'],
};

export function CourseCard({course,index=0,priority=false}:{course:Course;index?:number;priority?:boolean}) {
  const image = courseImage(course,index);
  const small = courseImage(course,index,480);
  const mint = image.startsWith('/salon-mint-tips-');
  const [originalLead,title,blurb] = cardCopy[course.title.replace(/\s*\(classroom\)\s*$/i,'').toLowerCase()] || [null,course.title,null];
  // As soon as staff edit a published summary, use their wording.
  const summary = originalLead===course.description ? blurb : course.description;
  const duration = durationLabel(course.duration);
  const level = isConversion(course)?'Conversion':course.level;
  return <CourseLink featured={index<2} className="class-tile" href={'/courses/'+encodeURIComponent(course.id)}>
    <div className="class-photograph">
      <img src={image} srcSet={small===image?undefined:small+' '+(mint?640:480)+'w, '+image+' '+(mint?1200:960)+'w'}
        sizes="(max-width: 620px) 92vw, (max-width: 940px) 45vw, (max-width: 1580px) 30vw, 460px"
        width={720} height={558} loading={priority?'eager':'lazy'} alt="" />
    </div>
    <div className="class-copy">
      <div className="class-meta"><span>{level || 'In person'}</span>
        {accredited(course)&&<span><BadgeCheck size={16} strokeWidth={1.7} aria-hidden="true" />CPD accredited</span>}</div>
      <h3>{title}</h3>
      {summary && <p>{summary}</p>}
      <div className="class-foot">
        <span>{course.preview?'Course preview':course.price!=null?courseFee(course.price):'Enquire'}{duration&&<small>{duration}</small>}</span>
        <span>View course <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" /></span>
      </div>
    </div>
  </CourseLink>;
}

const benefits = [
  { Icon: Play, title: 'Practise without pressure', text: 'Revisit a technique and give yourself time to get comfortable with it.' },
  { Icon: BookOpen, title: 'See your progress', text: 'Your dashboard keeps your booking, class details and supporting materials together.' },
  { Icon: Lightbulb, title: 'Choose your next step', text: 'Check the level, equipment and support on each course page before you begin.' },
];

export function Benefits() {
  return <div className="benefits">{benefits.map(({ Icon, title, text }) =>
    <div key={title}><Icon size={25} strokeWidth={1.4} /><h3>{title}</h3><p>{text}</p></div>
  )}</div>;
}

export function CTA() {
  return (
    <section className="studio-invitation"><div className="studio-wrap">
      <div><span className="overline">Student support</span><h2>Talk to the academy.</h2></div>
      <Link className="studio-button cream" href="/contact">Get in touch <ArrowRight size={17} /></Link>
    </div></section>
  );
}
