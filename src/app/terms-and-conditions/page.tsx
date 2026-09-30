import type { Metadata } from "next";
import LegalDocument from "@/components/legal/LegalDocument";
import { termsAndConditions } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms & Conditions | Vardann Tech and Engg LLP",
  description:
    "The terms on which the Vardann Tech and Engg LLP website may be used, and how its product, service and training information should be read.",
};

export default function TermsAndConditionsPage() {
  return (
    <LegalDocument
      doc={termsAndConditions}
      other={{ label: "Privacy Policy", href: "/privacy-policy" }}
    />
  );
}
