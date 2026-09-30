import type { Metadata } from "next";
import LegalDocument from "@/components/legal/LegalDocument";
import { privacyPolicy } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy | Vardann Tech and Engg LLP",
  description:
    "How Vardann Tech and Engg LLP collects, uses and protects the information you share through its website and contact form.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument
      doc={privacyPolicy}
      other={{ label: "Terms & Conditions", href: "/terms-and-conditions" }}
    />
  );
}
