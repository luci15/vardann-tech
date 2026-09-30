import { Download } from "lucide-react";
import { company } from "@/lib/content";

// Site-wide floating brochure control. A plain link to the company-profile
// PDF that opens in a new tab: a real <a href> works the same on desktop,
// Android and iPhone, with no JavaScript between the tap and the file.
//
// This replaced a lead-capture modal that validated a name, email and phone
// and then triggered the download from script. The modal never sent those
// details anywhere, and a scripted download is exactly what mobile browsers
// are most likely to block or quietly open somewhere unexpected.
export default function BrochureFloatingButton() {
  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      <a
        href={company.brochureHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Open the company brochure (PDF, opens in a new tab)"
        className="group relative flex items-center gap-2.5 rounded-full border border-white/20 bg-vblue px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(0,87,164,0.4)] transition-all duration-300 hover:scale-105 hover:bg-vblue-hover focus:outline-none focus-visible:ring-4 focus-visible:ring-vblue/30 active:scale-95"
      >
        {/* Subtle pulse aura */}
        <span
          aria-hidden="true"
          className="absolute -inset-1 rounded-full bg-sky-400/20 blur-md transition-all group-hover:bg-sky-400/40"
        />

        <span
          aria-hidden="true"
          className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:bg-white/25"
        >
          <Download className="h-4 w-4" />
        </span>

        <span className="relative font-medium tracking-wide">Brochure</span>

        <span aria-hidden="true" className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
        </span>
      </a>
    </div>
  );
}
