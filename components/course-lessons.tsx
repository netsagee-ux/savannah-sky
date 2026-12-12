"use client";
import {courseEditPath} from '@/lib/staff-navigation';
import LessonPhotos from './lesson-photos';
import {maxImageMB} from './prepare-shop-photo';
import QuizEditor from './quiz-editor';
import {readQuiz} from '@/lib/lesson-quiz';
import {useState, type FormEvent} from 'react';

type Lesson = {
  id:string; source_id:string; assigned_courses:string; revision:string; course_id:string; title:string; position:number; body:string; video_key:string|null;
  photos_json?:string; video_url:string|null; thumbnail_key:string|null; question:string|null; options:string|null; answer:number|null;
};
type CourseOption = {id:string;title:string};
type ReusableLesson = {id:string;title:string;course_title:string};
type Props = {
  courses:CourseOption[]; reusableLessons:ReusableLesson[]; lessons:Lesson[]; selected:string; onSelect:(id:string)=>void;
  directUpload:boolean; busy:boolean; status:string; save:(event:FormEvent<HTMLFormElement>,action:string)=>Promise<boolean>;
};

function CourseSelection({courses,lesson,current}:{courses:CourseOption[];lesson:Lesson|null;current:string}) {
  const previous=lesson?.assigned_courses||'[]';
  const [selection,setSelection]=useState<string[]>(()=>lesson?JSON.parse(previous):[current]);
  return <fieldset className="lesson-course-selection">
    <legend>Use this lesson in</legend>
    <p>Choose the courses that should include this lesson. Changes to its content appear in every selected course.</p>
    <input type="hidden" name="assignmentCourses" value="1"/>
    <input type="hidden" name="previousCourses" value={previous}/>
    {courses.map((course,index)=>{
      const fixed=!lesson&&course.id===current;
      return <label key={course.id}>
        {fixed&&<input type="hidden" name="assignedCourse" value={current}/>}
        <input type="checkbox" name="assignedCourse" value={course.id} checked={selection.includes(course.id)}
          disabled={fixed} required={index===0&&!selection.length}
          onChange={e=>setSelection(e.target.checked?[...selection,course.id]:selection.filter(id=>id!==course.id))}/>
        <span>{course.title}{course.id===current&&<small>Current course</small>}</span>
      </label>;
    })}
  </fieldset>;
}

export default function CourseLessons({courses,reusableLessons,lessons,selected,onSelect,directUpload,busy,status,save}:Props) {
  const [lesson,setLesson]=useState<Lesson|null>(null);
  const [editorOpen,setEditorOpen]=useState(false);
  const [reuseOpen,setReuseOpen]=useState(false);
  const [version,setVersion]=useState(0);
  const course=courses.find(item=>item.id===selected);
  const list=lessons.filter(item=>item.course_id===selected).sort((a,b)=>a.position-b.position || a.id.localeCompare(b.id));
  const videos=list.filter(item=>item.video_key).length;
  const nextPosition=Math.min(1000,list.reduce((max,item)=>Math.max(max,item.position),0)+1);
  async function submit(event:FormEvent<HTMLFormElement>) {
    if(await save(event,'lesson')) {setEditorOpen(false);setLesson(null);setVersion(value=>value+1);}
  }
  return <section className="admin-section">
    {!editorOpen&&<p className="status-message" role="status">{status}</p>}
    <label className="form">Course workspace<select aria-label="Course workspace" value={course?.id||''} disabled={busy} onChange={e=>onSelect(e.target.value)}>
      <option value="">Choose a course</option>{courses.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
    {!course ? <p>Choose a course to manage its lessons and recordings.</p> : <>
      <div className="library-heading">
        <div><h2>{course.title}</h2><p>{list.length} {list.length===1?'lesson':'lessons'} · {videos} private {videos===1?'video':'videos'}</p></div>
        {!editorOpen && <div className="lesson-actions" inert={busy}><a className="underlink" href={courseEditPath(selected)}>Edit course</a>{reusableLessons.length>0&&<button className="edit-link" type="button" disabled={busy} aria-expanded={reuseOpen} onClick={()=>setReuseOpen(!reuseOpen)}>Use existing lesson</button>}<button className="button" type="button" disabled={busy} onClick={()=>{setReuseOpen(false);setLesson(null);setEditorOpen(true);}}>Add a lesson</button></div>}
      </div>
      {reuseOpen&&!editorOpen&&<form className="form lesson-reuse" onSubmit={async event=>{
        if(await save(event,'linkLesson'))setReuseOpen(false);
      }}>
        <input type="hidden" name="courseId" value={course.id}/>
        <label>Lesson to add<select required name="lessonId" defaultValue="">
          <option value="" disabled>Choose a lesson</option>
          {reusableLessons.map(item=><option key={item.id} value={item.id}>{item.title} · {item.course_title}</option>)}
        </select></label>
        <p>Future edits to this lesson will appear in every course that uses it.</p>
        <button className="button" aria-busy={busy} disabled={busy}>{busy?'Adding…':'Add to this course'}</button>
      </form>}
      {!editorOpen && (list.length ? <ol className="academy-lesson-list">{list.map(item=><li key={item.id}>
        <div><strong>{item.title}</strong>{JSON.parse(item.assigned_courses).length>1&&<small>Shared across {JSON.parse(item.assigned_courses).length} courses</small>}<small>{item.video_key?'Private video':item.body?'Lesson notes':JSON.parse(item.photos_json||'[]').length?'Private lesson photos':'Knowledge check'}{item.question&&(item.video_key||item.body)?' · Knowledge check':''}</small></div>
        <div className="lesson-actions"><button type="button" className="edit-link" disabled={busy} aria-label={'Edit '+item.title} onClick={()=>{setReuseOpen(false);setLesson(item);setEditorOpen(true);}}>Edit</button>
        <a className="underlink" href={'/learn/'+encodeURIComponent(item.id)} aria-label={'Preview '+item.title}>Preview</a></div>
      </li>)}</ol> : <p>Add the first lesson to start your course library.</p>)}
      {editorOpen && <><div className="library-heading"><h3>{lesson?'Edit lesson':'Add a lesson'}</h3>
        <button type="button" disabled={busy} className="edit-link" onClick={()=>setEditorOpen(false)}>Back to lesson list</button></div>
      <form key={lesson?.id||'new-'+version} className="form" aria-busy={busy} onSubmit={submit}>
        <fieldset className="lesson-edit-fields" disabled={busy}>
        {lesson&&<input name="revision" type="hidden" value={lesson.revision}/>}
        <input name="id" type="hidden" value={lesson?.source_id||''}/>
        <input name="courseId" type="hidden" value={course.id}/>
        <div className="form-two">
        <label>Lesson title<input name="title" required maxLength={120} defaultValue={lesson?.title||''}/>
        </label>
        <label>Position in this course<input type="number" name="position" min="0" max="1000" defaultValue={lesson?.position??nextPosition}/>
        </label>
        </div>
        <CourseSelection courses={courses} lesson={lesson} current={course.id}/>
        <label>Lesson notes (optional with photos, video or a quiz)<textarea name="body" rows={6} maxLength={20000} defaultValue={lesson?.body||''}/>
        </label>
        <LessonPhotos lessonId={lesson?.id} photos={JSON.parse(lesson?.photos_json||'[]')}/>
        <div className="notice">
        <strong>Private video hosting</strong>
        <p>New recordings are saved in {directUpload?'private Vercel Blob storage':'the encrypted academy database'}. Students watch here after signing in. MP4 (H.264) is recommended.</p>
        </div>
        <label>Private training video (MP4 or WebM, up to {directUpload?'1 GB':'256 MB'})<input name="video" type="file" accept="video/mp4,video/webm"/>
        </label>
        <label>Public preview thumbnail (JPG, PNG or WebP, up to {maxImageMB} MB)<input name="thumbnail" type="file" accept="image/jpeg,image/png,image/webp"/>
        </label>{lesson?.thumbnail_key&&<div className="admin-thumbnail">
        <img src={'/api/thumbnail/'+lesson.id} alt="Current lesson thumbnail" width={320} height={180}/>
        <label>Existing thumbnail<select name="removeThumbnail">
        <option value="0">Keep (or replace with upload)</option>
        <option value="private">Move to private lesson photos</option>
        <option value="1">Remove thumbnail</option>
        </select>
        </label>
        </div>}<p className="quiet">This preview may appear on the public course listing. Use Private lesson photos for teaching materials.</p>{lesson?.video_key&&<label>Existing uploaded video<select name="removeVideo">
        <option value="0">Keep video (or replace with upload above)</option>
        <option value="1">Remove existing video</option>
        </select>
        </label>}{lesson?.video_url&&!lesson.video_key&&<p>Upload this lesson’s original recording to enable private playback.</p>}<QuizEditor initial={readQuiz(lesson)}/>
        </fieldset>
        <p className="status-message" role="status">{status}</p>{status.includes('staff session')&&<a className="underlink" target="_blank" rel="noreferrer" href="/sign-in">Sign in</a>}
        <button className="button" aria-busy={busy} disabled={busy}>{busy?'Saving lesson…':'Save lesson'}</button></form></>}
    </>}
  </section>;
}
