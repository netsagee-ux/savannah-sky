'use client';
import {useState} from 'react';
import {lessonPhotoUrl, maxLessonPhotos, maxPhotoBytes, type LessonPhoto} from '@/lib/lesson-photos';
import {StaffSessionError} from './upload-lesson-video';
import {maxImageMB, prepareImageFile} from './prepare-shop-photo';

type PhotoUpload = {lesson: string; course: string; id: string; photo: File; saved: boolean};
const uploads = new WeakMap<File, PhotoUpload>();

export async function stageLessonPhotos(form: FormData, files: File[], report: (status: string) => void) {
  const lesson = String(form.get('id') || form.get('creationId'));
  const course = String(form.get('courseId'));
  const removed = new Set(form.getAll('removePhoto').map(String));
  const kept = [...form.keys()].filter(key => key.startsWith('caption/') && !removed.has(key.slice(8))).length;
  const moving = form.get('removeThumbnail') === 'private' ? 1 : 0;
  if (kept + moving + files.length > maxLessonPhotos) {
    throw Error(`Use up to ${maxLessonPhotos} private photos per lesson, including existing photos. Remove a photo or choose fewer files.`);
  }
  const captions = form.getAll('newPhotoCaption');
  // Decode one original at a time. Validate the whole selection before sending
  // anything and retain each prepared file and its ID if a later upload fails.
  const pending: PhotoUpload[] = [];
  for (const [index, file] of files.entries()) {
    let upload = uploads.get(file);
    if (upload?.lesson !== lesson || upload.course !== course) {
      report('Preparing private photo ' + (index + 1) + ' of ' + files.length + '…');
      const photo = await prepareImageFile(file, maxPhotoBytes);
      upload = {lesson, course, id: crypto.randomUUID(), photo, saved: false};
      uploads.set(file, upload);
    }
    pending.push(upload);
  }
  const additions: LessonPhoto[] = [];
  for (const [index, upload] of pending.entries()) {
    additions.push({id: upload.id, caption: String(captions[index] || '')});
    if (upload.saved) continue;
    report('Uploading private photo ' + (index + 1) + ' of ' + files.length + '…');
    const params = new URLSearchParams({course, lesson, image: upload.id});
    const response = await fetch('/api/admin/lesson-photos?' + params, {method: 'POST', body: upload.photo});
    if (response.status === 401 || response.status === 403) throw new StaffSessionError();
    const result = await response.json().catch(() => null) as {id?: string; error?: string} | null;
    if (!response.ok || response.redirected || result?.id !== upload.id) {
      throw Error(result?.error || 'Photo upload paused. Please try saving the lesson again.');
    }
    upload.saved = true;
  }
  form.delete('privatePhotos');
  form.delete('newPhotoCaption');
  form.set('addPhotos', JSON.stringify(additions));
}

export default function LessonPhotos({lessonId, photos}: {lessonId?: string; photos: LessonPhoto[]}) {
  const [files, setFiles] = useState<File[]>([]);
  return <fieldset className="private-lesson-photos"><legend>Private lesson photos</legend>
    <p>Add teaching diagrams or step-by-step photos. Academy staff and students enrolled on a selected course can open them.</p>
    {lessonId && photos.map((photo, i) => <div className="lesson-photo-entry" key={photo.id}>
      <img src={lessonPhotoUrl(lessonId, photo.id)} alt={photo.caption || 'Lesson photo ' + (i + 1)} loading="lazy"/>
      <label>Caption<input name={'caption/' + photo.id} defaultValue={photo.caption} maxLength={200}/></label>
      <label className="remove-lesson-photo"><input type="checkbox" name="removePhoto" value={photo.id}/> Remove photo</label>
    </div>)}
    <label>Add photos<input type="file" name="privatePhotos" multiple accept="image/jpeg,image/png,image/webp"
      onChange={e => setFiles(Array.from(e.currentTarget.files || []))}/></label>
    <small>JPG, PNG or WebP. Up to {maxImageMB} MB each and {maxLessonPhotos} photos per lesson. Large photos are resized automatically.</small>
    {files.map((file, index) => <label key={index + '/' + file.name + '/' + file.lastModified}>
      Caption for {file.name} (optional)<input name="newPhotoCaption" maxLength={200}/>
    </label>)}
  </fieldset>;
}
