import type { StaticImageData } from "next/image";
import armchair from "@/assets/3d/armchair.webp";
import bell from "@/assets/3d/bell.webp";
import borscht from "@/assets/3d/borscht.webp";
import cake from "@/assets/3d/cake.webp";
import calendar from "@/assets/3d/calendar.webp";
import cloche from "@/assets/3d/cloche.webp";
import croissant from "@/assets/3d/croissant.webp";
import khinkali from "@/assets/3d/khinkali.webp";
import pasta from "@/assets/3d/pasta.webp";
import phone from "@/assets/3d/phone.webp";
import pin from "@/assets/3d/pin.webp";
import plate from "@/assets/3d/plate.webp";
import plov from "@/assets/3d/plov.webp";
import shashlik from "@/assets/3d/shashlik.webp";
import simit from "@/assets/3d/simit.webp";
import sushi from "@/assets/3d/sushi.webp";
import table from "@/assets/3d/table.webp";
import teapot from "@/assets/3d/teapot.webp";

/** Our own 3D renders (design/3d). Transparent WebP, never stretched or recoloured. */
export const OBJECTS = {
  armchair,
  bell,
  borscht,
  cake,
  calendar,
  cloche,
  croissant,
  khinkali,
  pasta,
  phone,
  pin,
  plate,
  plov,
  shashlik,
  simit,
  sushi,
  table,
  teapot,
} satisfies Record<string, StaticImageData>;

export type ObjectName = keyof typeof OBJECTS;
