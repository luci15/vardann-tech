"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { company } from "@/lib/content";
import { probeWebGL } from "@/lib/probe-webgl";

const GlobalGlobe = dynamic(() => import("@/components/sections/GlobalGlobe"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-transparent" />,
});

// Identical globe drawn with the plain 2D canvas: used automatically on any
// device where WebGL is missing, crashed, software-only or too slow.
const GlobeFallback2D = dynamic(() => import("@/components/sections/GlobeFallback2D"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-transparent" />,
});

// Distinct from the shared PageHeader used on Services/Products/Contact —
// About gets its own editorial split hero so the interactive globe (moved
// here from the cramped 300px slot it used to share with the stats row)
// has real room to read as a feature, not an afterthought.
export default function AboutHero() {
  const reduceMotion = useReducedMotion();
  // Which globe to show. The device is probed on a background thread first, so a
  // wedged/crashed GPU can never freeze the page: "probing" -> "3d" (real WebGL
  // globe) or "2d" (identical globe drawn on the CPU).
  const [globeMode, setGlobeMode] = useState<"probing" | "3d" | "2d">("probing");
  const handleGlobeFail = useCallback(() => setGlobeMode("2d"), []);
  useEffect(() => {
    let cancelled = false;
    probeWebGL().then((result) => {
      if (!cancelled) setGlobeMode(result === "bad" ? "2d" : "3d");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="relative overflow-hidden pt-16 pb-14 sm:pt-20 sm:pb-20">
      {/* Blueprint grid, same construction as the homepage hero and the CTA
          band. The radial mask is centred below the section's top edge on
          purpose: an unmasked `inset-0` grid would terminate hard against
          the transparent navbar strip and reintroduce the seam line there. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-90 [background-image:linear-gradient(rgba(0,87,164,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(0,87,164,0.12)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_75%_62%_at_42%_58%,black,transparent)]"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 lg:grid-cols-[1fr_0.9fr] lg:gap-6 lg:px-10">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 22 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="text-eyebrow inline-flex items-center gap-2 rounded-full border border-vblue/25 bg-white px-3.5 py-1.5 text-[0.62rem] text-vblue">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            About Us
          </span>

          <h1 className="mt-5 font-display text-[2.9rem] leading-[1.05] tracking-tight text-navy sm:text-[3.6rem]">
            Company <span className="text-vblue italic">Profile.</span>
          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-body sm:text-lg">
            {company.rebranding}
          </p>
        </motion.div>

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto aspect-square w-full max-w-[440px] lg:max-w-none"
        >
          {globeMode === "3d" && <GlobalGlobe onFail={handleGlobeFail} />}
          {globeMode === "2d" && <GlobeFallback2D />}
        </motion.div>
      </div>
    </section>
  );
}
