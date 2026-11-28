"use client";

import { useEffect, useState } from "react";
import Logo from "./Logo";
import { PRELOADER_SEEN_KEY } from "./preloader-gate";

const FADE_MS = 300;
// Brief brand flash only. It used to wait for the window `load` event (every
// image on the page) and for at least 900ms, which held a blank navy screen
// over the site for 1-4s on every visit and made the whole site feel slow.
// Content is server-rendered, so there is nothing to wait for.
const VISIBLE_MS = 250;

// Deliberately CSS transitions + a timeout-driven unmount rather than
// Framer Motion's AnimatePresence: an exit animation's completion callback
// is rAF-scheduled, and rAF is throttled or paused in background tabs — a
// full-screen overlay that only unmounts once its animation finishes can
// strand a user on a blank screen. Nothing here depends on a frame firing.
export default function Preloader() {
  const [mounted, setMounted] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let unmountTimer: ReturnType<typeof setTimeout> | undefined;

    const dismiss = () => {
      setFading(true);
      unmountTimer = setTimeout(() => setMounted(false), FADE_MS);
    };

    // Remember this session has seen the preloader. The inline script in
    // layout.tsx reads this flag before first paint to hide the overlay on
    // refreshes of any page except the home page.
    try {
      sessionStorage.setItem(PRELOADER_SEEN_KEY, "1");
    } catch {
      /* storage blocked — preloader just shows each time */
    }

    const fadeTimer = setTimeout(dismiss, VISIBLE_MS);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(unmountTimer);
    };
  }, []);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`preloader-root fixed inset-0 z-[200] flex flex-col items-center justify-center bg-navy transition-opacity duration-300 ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className={`transition-all duration-300 ease-out ${fading ? "opacity-0" : "opacity-100"}`}>
        <Logo className="h-10 sm:h-12" />
      </div>
      <div className="mt-6 h-px w-40 overflow-hidden bg-white/10">
        <div className="preloader-bar h-full w-full bg-gold/80" />
      </div>
    </div>
  );
}
