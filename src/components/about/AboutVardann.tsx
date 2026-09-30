"use client";

import { motion, useReducedMotion } from "framer-motion";
import { aboutVardann } from "@/lib/content";

// Takes the slot the Leadership section used to occupy, after the timeline.
// Heading and body sit in two columns on desktop so the approved copy reads
// as an editorial statement rather than a stack of paragraphs; the purpose
// line closes it as a pull-quote.
export default function AboutVardann() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="section-divider bg-white/70 py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-6 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          <div>
            <p className="text-eyebrow text-[0.72rem] text-vblue">{aboutVardann.label}</p>
            <h2 className="mt-2 font-display text-[2.15rem] leading-[1.08] tracking-tight text-navy sm:text-[2.9rem]">
              {aboutVardann.headline.lead}{" "}
              <span className="text-vblue italic">{aboutVardann.headline.accent}</span>
            </h2>
          </div>

          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
            whileInView={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col gap-5"
          >
            {aboutVardann.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-base leading-relaxed text-body">
                {paragraph}
              </p>
            ))}
          </motion.div>
        </div>

        <p className="mt-10 max-w-3xl border-l-2 border-gold pl-5 font-display text-xl leading-snug text-navy sm:text-2xl">
          {aboutVardann.purpose}
        </p>
      </div>
    </section>
  );
}
