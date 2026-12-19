import { MAX_IMAGE_EDGE } from "./rules";

/**
 * Browser-side image preparation: decode, scale the long edge down to
 * MAX_IMAGE_EDGE and re-encode as WebP (JPEG where the browser cannot
 * encode WebP). Re-encoding also strips EXIF, GPS position included.
 */

export interface Size {
  width: number;
  height: number;
}

/** Scale down (never up) so the longer edge is at most `max`. */
export function fitWithin({ width, height }: Size, max: number = MAX_IMAGE_EDGE): Size {
  const long = Math.max(width, height);
  if (long <= max) return { width, height };
  const scale = max / long;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export class ImageDecodeError extends Error {
  constructor() {
    super("The file could not be read as an image");
    this.name = "ImageDecodeError";
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function prepareImage(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ImageDecodeError();
  }
  try {
    const size = fitWithin({ width: bitmap.width, height: bitmap.height });
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new ImageDecodeError();
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const webp = await toBlob(canvas, "image/webp", 0.82);
    // Browsers without a WebP encoder silently return PNG.
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await toBlob(canvas, "image/jpeg", 0.85);
    if (!jpeg) throw new ImageDecodeError();
    return jpeg;
  } finally {
    bitmap.close();
  }
}

/** PUT with upload progress (fetch has no upload progress events). */
export function putWithProgress(
  url: string,
  body: Blob,
  headers: Record<string, string>,
  onProgress: (fraction: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.onabort = () => resolve(false);
    xhr.send(body);
  });
}
