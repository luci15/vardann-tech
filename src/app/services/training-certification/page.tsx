import type { Metadata } from "next";
import { serviceMeta, trainingGroups } from "@/lib/content";
import ServiceHero from "@/components/services/ServiceHero";
import MethodSection from "@/components/services/MethodSection";
import ServiceNav from "@/components/services/ServiceNav";
import CinematicCta from "@/components/services/CinematicCTA";

const meta = serviceMeta.find((s) => s.id === "training-certification")!;

export const metadata: Metadata = {
  title: "NDT Training | Vardann Tech and Engg LLP",
  description:
    "NDT training that combines theory with practical sessions to support examination and qualification preparation. Certification requirements depend on the applicable employer written practice or certification scheme.",
};

export default function TrainingCertificationPage() {
  return (
    <>
      <ServiceHero
        number={meta.number}
        title={meta.title}
        subtitle={meta.subtitle}
        headline={meta.headline}
        visualLabel={meta.heroVisualLabel}
        icon={meta.icon}
        image={meta.heroImage}
        codes={meta.eyebrow.split(" · ")}
        badge="NDT Level I, II & III Training"
      />

      {/* A touch warmer than the inspection pages — this discipline is
          about people rather than equipment. */}
      <section className="section-divider bg-white/70 py-12 sm:py-16">
        <div className="mx-auto max-w-3xl px-6 text-center lg:px-10">
          <p className="text-lg leading-relaxed text-navy sm:text-xl">{meta.intro}</p>
        </div>
      </section>

      <div className="bg-continuous-light">
        {trainingGroups.map((group) => (
          <MethodSection key={group.title} group={group} />
        ))}
      </div>

      <ServiceNav currentId={meta.id} />

      <CinematicCta
        eyebrow="NDT Training"
        headline="Build the expertise your team needs."
        supporting="Talk to our team about NDT courses, practical sessions and training requirements."
        visualLabel="NDT training session"
        icon={meta.icon}
        image={meta.ctaImage}
      />
    </>
  );
}
