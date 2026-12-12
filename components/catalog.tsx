'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { CourseCard } from './ui';
import { isConversion, type Course } from '@/lib/data';

const courseLevel=(course:Course)=>isConversion(course)?'Conversion':course.level;

export default function Catalog({ courses, featured = false }: { courses: Course[]; featured?: boolean }) {
  const [level, setLevel] = useState('');
  const [query, setQuery] = useState('');
  const levels = ['', ...new Set(courses.map(courseLevel).filter(Boolean))];
  const matches = courses.filter(course => [course.title,course.description,courseLevel(course)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const filtered = matches.filter(course => !level || courseLevel(course) === level);
  const shown = featured && !level ? filtered.slice(0,3) : filtered;
  return (
    <div className="class-browser">
      <div className="class-toolbar">
        <div className="class-tabs" role="group" aria-label="Filter courses by level">
          {levels.map(option => <button type="button" key={option} aria-pressed={level === option} onClick={() => setLevel(option)}>
            {option || (featured?'Featured':'All courses')}
            {!featured && <span aria-hidden="true">{option?matches.filter(c=>courseLevel(c)===option).length:matches.length}</span>}
          </button>)}
        </div>
        {!featured && <label className="class-search"><Search aria-hidden="true" size={18} strokeWidth={1.7} />
          <input type="search" aria-label="Search courses" placeholder="Search courses" value={query} onChange={event => setQuery(event.target.value)} /></label>}
      </div>
      <span className="sr-only" role="status">{shown.length} {shown.length === 1 ? 'course' : 'courses'} shown</span>
      {level==='Conversion' && <p className="class-level-note">For nail technicians who already hold a relevant qualification.</p>}
      {level==='Beginner' && <p className="class-level-note">Start here if you’re new to nails. No previous qualification is needed.</p>}
      <div className="class-grid">{shown.map((course,i) => <CourseCard key={course.id} course={course} index={courses.indexOf(course)} priority={!featured && i<3} />)}</div>
      {!filtered.length && <div className="empty"><h2>No matching courses.</h2><button className="studio-button" onClick={() => { setQuery(''); setLevel(''); }}>Show all courses</button></div>}
    </div>
  );
}
