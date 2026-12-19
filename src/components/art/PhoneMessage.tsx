"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import bubble from "@/assets/3d/phone-bubble.webp";
import screen from "@/assets/3d/phone-screen.webp";

/**
 * The phone from design/3d in two layers: the confirmation pops out of the
 * screen once, when the card scrolls into view. Without JavaScript it is just there.
 */
export function PhoneMessage({ sizes, className = "" }: { sizes: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"still" | "waiting" | "pop">("still");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Already in view on arrival: leave the finished picture alone.
        setState((now) => (entry.isIntersecting ? (now === "waiting" ? "pop" : now) : now === "still" ? "waiting" : now));
      },
      { threshold: 0.7 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`relative drop-shadow-object ${className}`} style={{ aspectRatio: `${screen.width} / ${screen.height}` }}>
      <Image src={screen} alt="" fill sizes={sizes} draggable={false} className="pointer-events-none select-none" />
      <Image
        src={bubble}
        alt=""
        fill
        sizes={sizes}
        draggable={false}
        className={`pointer-events-none origin-[26%_86%] select-none ${state === "waiting" ? "opacity-0" : ""} ${state === "pop" ? "animate-pop" : ""}`}
      />
    </div>
  );
}
