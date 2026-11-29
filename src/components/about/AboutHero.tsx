"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { company } from "@/lib/content";

const GlobalGlobe = dynamic(() => import("@/components/sections/GlobalGlobe"), {
  ssr: false,
  loading: () => null,
});

// Distinct from the shared PageHeader used on Services/Products/Contact —
// About gets its own editorial split hero so the interactive globe (moved
// here from the cramped 300px slot it used to share with the stats row)
// has real room to read as a feature, not an afterthought.
export default function AboutHero() {
  const reduceMotion = useReducedMotion();
  // True once the WebGL globe has actually mounted. Until then (or if WebGL is
  // blocked/unavailable) the static glowing orb below stays visible, so the
  // hero never shows an empty right-hand side.
  const [globeReady, setGlobeReady] = useState(false);
  const handleGlobeReady = useCallback(() => setGlobeReady(true), []);
  const handleGlobeLost = useCallback(() => setGlobeReady(false), []);
  // Start the WebGL globe only once the browser is idle, after the hero text
  // and glow have painted. Booting Three.js (shader compile, texture upload)
  // synchronously during hydration is what blocked the main thread on load.
  const [mountGlobe, setMountGlobe] = useState(false);
  useEffect(() => {
    const start = () => setMountGlobe(true);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 400);
    return () => window.clearTimeout(id);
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
          {/* Glow: pure CSS radial gradients (no filter/blur, so it costs
              nothing to paint) — a soft blue halo with a warm gold core,
              always visible behind the globe. */}
          <div
            aria-hidden="true"
            data-glow=""
            className="pointer-events-none absolute -inset-[14%] [background:radial-gradient(circle_at_50%_50%,rgba(0,87,164,0.26)_0%,rgba(56,189,248,0.16)_34%,rgba(248,192,40,0.10)_50%,transparent_68%)]"
          />
          {/* Placeholder orb, shown instantly and kept as the fallback when WebGL
              is unavailable; fades out once the live globe has drawn its first
              frame. It slowly turns (CSS only, compositor-driven) so the hero is
              never a frozen picture while the 3D globe is still compiling. */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-[9%] overflow-hidden rounded-full bg-[#eaedf2] shadow-[0_0_60px_rgba(0,87,164,0.35)] transition-opacity duration-700 ${
              globeReady ? "opacity-0" : "opacity-100"
            }`}
            data-orb=""
          >
            {/* Two copies of the (horizontally seamless) world map side by side;
                sliding by exactly one copy loops without a jump. */}
            <div
              className="orb-strip absolute inset-y-0 left-0 w-[460%] [background-image:url('/earth-vector-countries-2k.png')] [background-repeat:repeat-x] [background-size:50%_100%]"
            />
            {/* Sphere shading on top: highlight + darkened limb. */}
            <div className="absolute inset-0 rounded-full [background:radial-gradient(circle_at_32%_28%,rgba(255,255,255,0.55),transparent_42%),radial-gradient(circle_at_50%_50%,transparent_58%,rgba(15,35,60,0.45)_100%)]" />
          </div>
          {mountGlobe && <GlobalGlobe onReady={handleGlobeReady} onLost={handleGlobeLost} />}
        </motion.div>
      </div>
    </section>
  );
}
