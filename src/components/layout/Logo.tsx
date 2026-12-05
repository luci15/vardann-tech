import Image from "next/image";

// `logo-color.png` is the approved full-colour logo, for light backgrounds
// (navbar). `logo-footer.png` is the high-contrast version for navy
// backgrounds (footer, preloader): the V mark and all lettering are white, the gold lion is unchanged.
export default function Logo({
  className = "",
  variant = "dark",
}: {
  className?: string;
  variant?: "dark" | "light";
}) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <Image
        src={variant === "light" ? "/logo-color.png" : "/logo-footer.png"}
        alt="Vardann Tech and Engg LLP — Powering Precision Globally"
        width={1057}
        height={254}
        className="h-8 w-auto max-w-[180px] object-contain sm:h-9.5 sm:max-w-[240px] lg:h-11 lg:max-w-[280px]"
        priority
      />
    </span>
  );
}
