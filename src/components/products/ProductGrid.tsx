"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Eye, Mail, X } from "lucide-react";
import { company, type Product } from "@/lib/content";

// Order follows the brochure's own "Our Products" page sequence (tube
// probes → transducers/cables/accessories → ultrasonic test blocks → MPI
// kits → welded specimens → PWHT), not alphabetical — so the grouped page
// reads the same way the source document does. Any category not listed
// here (shouldn't happen, but content.ts isn't statically constrained to
// this list) falls back to appearing after these, alphabetically.
const CATEGORY_ORDER = [
  "Tube Inspection",
  "Probe Accessories",
  "Accessories",
  "Calibration Standards",
  "Conventional NDT",
  "Welded Specimens",
  "Inspection Equipment",
  "Metallography",
  "Post Weld Heat Treatment",
];

function groupByCategory(products: Product[]) {
  const byCategory = new Map<string, Product[]>();
  products.forEach((p) => {
    const bucket = byCategory.get(p.category) ?? [];
    bucket.push(p);
    byCategory.set(p.category, bucket);
  });

  const known = CATEGORY_ORDER.filter((c) => byCategory.has(c));
  const rest = [...byCategory.keys()].filter((c) => !CATEGORY_ORDER.includes(c)).sort();

  return [...known, ...rest].map((category) => ({
    category,
    items: byCategory.get(category)!,
  }));
}

// Cards show only a small gist (image, category, name) — the eye button
// opens a modal with the full description/spec, per the client's request
// to keep the grid itself scannable rather than dense with text. Products
// are grouped under their category as a heading, matching how the
// company's own brochure organizes them, rather than one flat grid.
export default function ProductGrid({ products }: { products: Product[] }) {
  const [active, setActive] = useState<Product | null>(null);
  // Selected gallery photo, tied to the product it was picked on, so every
  // newly opened product starts on its main photo without a reset effect.
  const [pick, setPick] = useState<{ id: string; i: number } | null>(null);
  const groups = groupByCategory(products);
  const photos = active ? [active.image, ...(active.gallery ?? [])] : [];
  const shown = active && pick?.id === active.id ? pick.i : 0;
  const setShown = (i: number) => active && setPick({ id: active.id, i });

  // Deep link support: /products#<product-id> scrolls to the card (via the
  // anchor id below) and opens its detail modal, so cards on the homepage
  // can point at a specific product instead of the whole page.
  useEffect(() => {
    const openFromHash = () => {
      const id = window.location.hash.slice(1);
      if (!id) return;
      const match = products.find((p) => p.id === id);
      if (match) setActive(match);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [products]);

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active]);

  return (
    <>
      <div className="space-y-14">
        {groups.map((group) => (
          <div key={group.category}>
            <h2 className="mb-6 font-display text-2xl text-navy sm:text-3xl">
              {group.category}
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((p) => (
                <div
                  key={p.id}
                  id={p.id}
                  onClick={() => setActive(p)}
                  className="group relative scroll-mt-28 cursor-pointer overflow-hidden rounded-2xl border border-vblue/10 bg-white shadow-sm transition-colors hover:border-vblue/50"
                >
                  <div className="relative aspect-square w-full">
                    <Image
                      src={p.image}
                      alt={p.name}
                      fill
                      sizes="(max-width: 768px) 90vw, 30vw"
                      className="object-contain p-6"
                    />
                    <button
                      type="button"
                      onClick={() => setActive(p)}
                      aria-label={`View details for ${p.name}`}
                      className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-vblue shadow-md backdrop-blur transition-all hover:bg-vblue hover:text-white"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="p-7 pt-0">
                    <p className="text-eyebrow text-[0.62rem] text-vblue">{p.category}</p>
                    <h3 className="mt-1.5 font-heading text-lg font-bold text-navy">{p.name}</h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {active && (
          <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-navy/60 backdrop-blur-sm px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActive(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={active.name}
              className="relative grid w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white shadow-2xl sm:grid-cols-2 [scrollbar-width:thin]"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setActive(null)}
                aria-label="Close"
                className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-navy shadow-md transition-colors hover:bg-lightblue focus:outline-none"
              >
                <X className="h-4 w-4" />
              </button>

              {/* White panel: product photos are shot/cleaned on pure white. */}
              <div className="flex flex-col bg-white">
                <div className="relative aspect-square w-full sm:aspect-auto sm:flex-1 min-h-[220px]">
                  <Image
                    src={photos[shown] ?? active.image}
                    alt={active.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="object-contain p-6 sm:p-8"
                  />
                </div>
                {photos.length > 1 && (
                  <div className="flex flex-wrap justify-center gap-2 px-4 pb-4">
                    {photos.map((src, i) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setShown(i)}
                        aria-label={`Show photo ${i + 1} of ${photos.length}`}
                        aria-pressed={i === shown}
                        className={`relative h-12 w-12 cursor-pointer overflow-hidden rounded-lg border bg-white transition-colors ${
                          i === shown ? "border-vblue ring-1 ring-vblue" : "border-vblue/15 hover:border-vblue/50"
                        }`}
                      >
                        <Image src={src} alt="" fill sizes="48px" className="object-contain p-1" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-center p-6 sm:p-8">
                <p className="text-eyebrow text-[0.62rem] text-vblue">{active.category}</p>
                <h3 className="mt-2 font-display text-xl sm:text-2xl text-navy">{active.name}</h3>
                <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-body">{active.description}</p>
                <p className="mt-3 text-[0.78rem] leading-snug tracking-normal text-steel italic">
                  {active.spec}
                </p>
                {active.deliveryNote && (
                  <p className="mt-2 text-[0.78rem] leading-snug tracking-normal text-steel italic">
                    {active.deliveryNote}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  {/* Per-product enquiry, per the correction list — the
                      subject line carries the product name so an enquiry
                      arrives already identified. */}
                  <a
                    href={`mailto:${company.email}?subject=${encodeURIComponent(
                      `Enquiry: ${active.name}`,
                    )}&body=${encodeURIComponent(
                      `I would like more information about the ${active.name}.`,
                    )}`}
                    className="inline-flex w-fit items-center gap-2 rounded-full bg-vblue px-5 py-2.5 text-eyebrow text-[0.65rem] text-white transition-colors hover:bg-navy"
                  >
                    <Mail className="h-4 w-4" />
                    Enquire About This Product
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setActive(null);
                      window.dispatchEvent(new CustomEvent("open-brochure-modal"));
                    }}
                    className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-vblue bg-white px-5 py-2.5 text-eyebrow text-[0.65rem] text-vblue transition-colors hover:bg-lightblue"
                  >
                    <Download className="h-4 w-4" />
                    Download Brochure
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
