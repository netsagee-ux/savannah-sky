import {maxShopPhotoMB, maxStoredShopPhotoBytes} from '@/lib/editor-form';
import {imageContentType} from '@/lib/video-security';

/** Keep the original input and all draft fields intact if preparation fails. */
export async function prepareShopPhoto(form: FormData) {
  const file = form.get('photo');
  if (!(file instanceof File) || file.size <= maxStoredShopPhotoBytes) return;
  if (file.size > maxShopPhotoMB * 1024 * 1024) {
    throw Error(`Choose a product photo up to ${maxShopPhotoMB} MB. Your edits are still here.`);
  }

  const image = new Image();
  const canvas = document.createElement('canvas');
  const url = URL.createObjectURL(file);
  try {
    const type = imageContentType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
    if (!type) throw Error();
    // Browser image decoding applies phone EXIF orientation before drawing.
    image.src = url;
    await image.decode();
    const {naturalWidth: width, naturalHeight: height} = image;
    const context = canvas.getContext('2d');
    if (!context || !width || !height) throw Error();
    // WebP preserves transparency. Browsers without a WebP encoder return PNG.
    const format = type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const longest = Math.max(width, height);
    for (let edge = Math.min(2048, longest); edge >= 1; edge = Math.floor(edge * 0.75)) {
      canvas.width = Math.max(1, Math.round(width * edge / longest));
      canvas.height = Math.max(1, Math.round(height * edge / longest));
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, format, 0.9));
      if (blob && blob.size && blob.size <= maxStoredShopPhotoBytes) {
        const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
        form.set('photo', blob, 'product.' + extension);
        return;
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
