import { CTA } from '@/components/ui';
import Catalog from '@/components/catalog';
import { catalog } from '@/lib/server';
import { courseSummary, type Course } from '@/lib/data';

export const revalidate = 60;
export const metadata = { title: 'Nail training courses' };

export default async function Courses() {
  let courses:Course[]=[];
  let unavailable=false;
  try {
    const published = await catalog();
    courses = (published as Course[]).map(course=>({...course,description:courseSummary(course.description)}));
  } catch { unavailable=true; }
  return (
    <>
      <header className="training-head">
        <div className="studio-wrap">
          <span className="academy-eyeline">In person with Carla</span>
          <h1>Nail training <em>courses</em></h1>
          <p>Find your first class or add a new technique to your salon menu.</p>
        </div>
      </header>
      <section className="studio-wrap class-directory" aria-label="Browse courses">
        {unavailable?<div className="empty"><h2>The course list is temporarily unavailable.</h2><a className="underlink" href="/courses">Try again</a></div>:<Catalog courses={courses} />}
        <p className="class-format">All current courses are taught in the salon. Online classes are coming soon.</p>
      </section>
      <CTA />
    </>
  );
}
