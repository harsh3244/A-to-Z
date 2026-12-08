export const MAX_PRODUCT_IMAGES = 4;
export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB before compression
export const MAX_IMAGE_DATA_URL_LENGTH = 280000; // ~210 KB binary JPEG, fits comfortably in Firestore & localStorage
export const MAX_EXTERNAL_IMAGE_URL_LENGTH = 2000;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export interface ImageFileMeta {
  type: string;
  size: number;
  name?: string;
}

export function validateImageFileMeta(file: ImageFileMeta): string | null {
  const mime = (file.type || '').toLowerCase();
  const hasImageExtension =
    typeof file.name === 'string' && /\.(jpe?g|png|webp|gif|avif)$/i.test(file.name.trim());

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime) && !(mime === '' && hasImageExtension)) {
    return 'Please choose a valid image file (JPG, PNG, WebP, or GIF).';
  }
  if (file.size <= 0) {
    return 'Selected image file appears to be empty.';
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return 'Image file is too large. Please choose a photo under 10 MB.';
  }
  return null;
}

export function isValidImageSource(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) {
    return (
      /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) &&
      trimmed.length <= MAX_IMAGE_DATA_URL_LENGTH
    );
  }
  if (trimmed.startsWith('/')) {
    return trimmed.length <= MAX_EXTERNAL_IMAGE_URL_LENGTH && !trimmed.includes('..');
  }
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed.length <= MAX_EXTERNAL_IMAGE_URL_LENGTH;
  }
  return false;
}

export function sanitizeImageUrl(src: string): string {
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    return trimmed.length <= MAX_IMAGE_DATA_URL_LENGTH ? trimmed : '';
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed.slice(0, MAX_EXTERNAL_IMAGE_URL_LENGTH);
  }
  return '';
}

export function sanitizeProductImages(images: string[] | undefined, fallbackPrimary: string): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const candidates = [...(images || []), fallbackPrimary];

  for (const raw of candidates) {
    const clean = sanitizeImageUrl(raw || '');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
      if (result.length >= MAX_PRODUCT_IMAGES) break;
    }
  }
  return result;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension = 900
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxDimension, height: maxDimension };
  }
  if (width <= maxDimension && height <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxDimension / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    img.src = src;
  });
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 900,
  initialQuality = 0.82
): Promise<string> {
  const validationError = validateImageFileMeta(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  // Compress via offscreen canvas so uploaded photos stay crisp and lightweight
  try {
    const img = await loadImageElement(rawDataUrl);
    const { width, height } = computeScaledDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxDimension
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (rawDataUrl.length <= MAX_IMAGE_DATA_URL_LENGTH) return rawDataUrl;
      throw new Error('Unable to process image in this browser.');
    }

    // Fill white background before JPEG export so transparent PNGs look clean
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = initialQuality;
    let compressed = canvas.toDataURL('image/jpeg', quality);

    while (compressed.length > MAX_IMAGE_DATA_URL_LENGTH && quality > 0.4) {
      quality = Number((quality - 0.12).toFixed(2));
      compressed = canvas.toDataURL('image/jpeg', quality);
    }

    if (compressed.length > MAX_IMAGE_DATA_URL_LENGTH) {
      // Second pass at smaller resolution if still above limit
      const smaller = computeScaledDimensions(width, height, 600);
      canvas.width = smaller.width;
      canvas.height = smaller.height;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, smaller.width, smaller.height);
      ctx.drawImage(img, 0, 0, smaller.width, smaller.height);
      compressed = canvas.toDataURL('image/jpeg', 0.72);
    }

    if (compressed.length <= MAX_IMAGE_DATA_URL_LENGTH) {
      return compressed;
    }
  } catch {
    if (isValidImageSource(rawDataUrl)) {
      return rawDataUrl;
    }
  }

  throw new Error('Photo could not be compressed small enough. Please choose a smaller image.');
}
