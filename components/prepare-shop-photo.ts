import {maxEditorFileBytes, maxShopPhotoMB, maxStoredShopPhotoBytes} from '@/lib/editor-form';
import {imageContentType} from '@/lib/video-security';

export const maxImageMB = maxShopPhotoMB;

/** Validate the original and fit the destination's storage limit without cropping. */
export async function prepareImageFile(file: File, maxOutputBytes: number): Promise<File> {
  if (!file.size || file.size > maxImageMB * 1024 * 1024) {
    throw Error(`Choose a photo up to ${maxImageMB} MB. Your edits are still here.`);
  }

  const image = new Image();
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const type = imageContentType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
    if (!type) throw Error();
    // Browser image decoding applies phone EXIF orientation before drawing.
    image.src = url;
    await image.decode();
    const {naturalWidth: width, naturalHeight: height} = image;
    if (!width || !height) throw Error();
    if (file.size <= maxOutputBytes) return file;
    const context = canvas.getContext('2d');
    if (!context) throw Error();
    // WebP preserves transparency. Browsers without a WebP encoder return PNG.
    const format = type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const longest = Math.max(width, height);
    for (let edge = Math.min(2048, longest); edge >= 1; edge = Math.floor(edge * 0.75)) {
      canvas.width = Math.max(1, Math.round(width * edge / longest));
      canvas.height = Math.max(1, Math.round(height * edge / longest));
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, format, 0.9));
      if (blob && blob.size && blob.size <= maxOutputBytes) {
        const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
        return new File([blob], 'photo.' + extension, {type: blob.type});
      }
      if (edge <= 680) break;
    }
    throw Error();
  } catch {
    throw Error('Could not prepare this photo. Try another JPG, PNG or WebP. Your edits are still here.');
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}

/** Empty file controls preserve existing covers, even on a text-only edit. */
export async function prepareEditorThumbnail(form: FormData, field: 'courseThumbnail' | 'thumbnail') {
  const file = form.get(field);
  if (!(file instanceof File) || (!file.size && !file.name)) return;
  form.set(field, await prepareImageFile(file, maxEditorFileBytes));
}

export async function prepareShopPhoto(form: FormData) {
  const file = form.get('photo');
  if (!(file instanceof File) || file.size <= maxStoredShopPhotoBytes) return;
  const photo = await prepareImageFile(file, maxStoredShopPhotoBytes);
  form.set('photo', photo, photo.name.replace(/^photo\./, 'product.'));
}
