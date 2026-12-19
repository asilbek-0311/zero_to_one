import Image, { type ImageProps } from "next/image";
import { MEDIA_ROUTE } from "@/lib/media/rules";

/**
 * next/image for restaurant images. Uploaded images (`/api/media/...`) go
 * through the optimizer; external https links stored by hand are shown as
 * they are (no remotePatterns for arbitrary hosts).
 */
export function MediaImage({ alt, ...props }: ImageProps & { src: string }) {
  return <Image alt={alt} {...props} unoptimized={props.unoptimized ?? !props.src.startsWith(MEDIA_ROUTE)} />;
}
