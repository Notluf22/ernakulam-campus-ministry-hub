const ALLOWED_POSTER_MIME_TYPES = [
  'image/webp',
  'image/jpeg',
  'image/png',
] as const;
const MAX_POSTER_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB pre-compression limit
const MAX_POSTER_UPLOAD_BYTES = 262_144; // 256 KB bucket limit

export interface CompressedPosterResult {
  blob: Blob;
  file: File;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
}

const TARGET_BYTES = 200 * 1024; // 200 KB target
const MAX_DIMENSION = 1280;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Client-side Canvas resize + WebP compression helper targeting <= 200 KB.
 * Falls back to JPEG if WebP encoding is unsupported in the browser.
 */
export async function compressPosterImage(file: File): Promise<CompressedPosterResult> {
  if (
    !ALLOWED_POSTER_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_POSTER_MIME_TYPES)[number],
    )
  ) {
    throw new Error('Only JPG, PNG, or WebP images are supported.');
  }

  if (file.size > MAX_POSTER_INPUT_BYTES) {
    throw new Error('Image is too large. Please pick a file under 5 MB.');
  }

  const img = await loadImageElement(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
  let width = Math.max(1, Math.round(img.naturalWidth * scale));
  let height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const drawAtSize = (w: number, h: number) => {
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
  };

  drawAtSize(width, height);

  // Test WebP support; fall back to JPEG if needed
  let mimeType = 'image/webp';
  let probe = await canvasToBlob(canvas, mimeType, 0.82);
  if (!probe || probe.type !== 'image/webp') {
    mimeType = 'image/jpeg';
    probe = await canvasToBlob(canvas, mimeType, 0.82);
  }
  if (!probe) {
    throw new Error('Failed to encode poster image.');
  }

  let bestBlob = probe;
  const qualities = [0.78, 0.68, 0.58, 0.48, 0.38];
  for (const q of qualities) {
    if (bestBlob.size <= TARGET_BYTES) break;
    const candidate = await canvasToBlob(canvas, mimeType, q);
    if (candidate) bestBlob = candidate;
  }

  // If still above target, progressively shrink dimensions
  let shrinkStep = 0;
  while (bestBlob.size > TARGET_BYTES && shrinkStep < 3) {
    shrinkStep += 1;
    width = Math.max(320, Math.round(width * 0.78));
    height = Math.max(320, Math.round(height * 0.78));
    drawAtSize(width, height);
    const candidate = await canvasToBlob(canvas, mimeType, 0.62);
    if (candidate) bestBlob = candidate;
  }

  if (bestBlob.size > MAX_POSTER_UPLOAD_BYTES) {
    throw new Error('Compressed image still exceeds 256 KB limit. Try a simpler image.');
  }

  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-');
  const outFile = new File([bestBlob], `${baseName || 'poster'}.${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });

  return {
    blob: bestBlob,
    file: outFile,
    width,
    height,
    sizeBytes: bestBlob.size,
    mimeType,
  };
}
