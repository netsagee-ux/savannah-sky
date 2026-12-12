import Link from 'next/link';
import Catalog from './catalog';
import type { Course } from '@/lib/data';

export default function CourseEdit({ courses }: { courses: Course[] }) {
  if (!courses.length) return <p className="course-note">Visit the <Link href="/courses">course directory</Link> for the latest courses and enrolment details.</p>;
  return <Catalog courses={courses} featured />;
}
