// Browser-only. Downscales/recompresses a photo before upload, since a full-resolution phone
// photo can exceed the ~4.5MB request body limit Vercel enforces on serverless functions -
// a risk that's much higher for a single photo framing several ticket cards at once, since
// that needs more pixels to stay readable than a photo of just one.
export async function compressImageFile(file: File, maxDimension = 2200, quality = 0.85): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, width, height);

  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  // Never trade a smaller original for a bigger re-encode (e.g. a already-small/compressed photo).
  if (!blob || blob.size >= file.size) return file;

  return new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' });
}
