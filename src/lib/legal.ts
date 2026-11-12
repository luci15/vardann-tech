// Legal page copy. Kept out of the page components so the wording can be
// reviewed and amended in one place by whoever signs it off.
//
// Everything in the privacy policy describes what this website actually does
// today: one contact form whose submissions are emailed to the company
// mailboxes, a hosting provider, and no analytics, advertising or cookies.
// If any of that changes - an analytics tool, a CRM, a newsletter - the
// policy must change with it.

import { company, contactDetails } from "@/lib/content";

export type LegalSection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
  /** Paragraphs shown after the list, when the list needs a closing note. */
  after?: string[];
  /** Optional link rendered under the section body. */
  link?: { label: string; href: string };
};

export type LegalDocument = {
  slug: string;
  eyebrow: string;
  title: { lead: string; accent: string };
  subtitle: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

const entity = "VARDANN TECH AND ENGG LLP";
const address = contactDetails.address.lines.join(" ");
const email = contactDetails.emails[0].display;

export const LEGAL_UPDATED = "30 September 2026";

export const privacyPolicy: LegalDocument = {
  slug: "privacy-policy",
  eyebrow: "Legal",
  title: { lead: "Privacy", accent: "Policy." },
  subtitle:
    "What we collect through this website, why we collect it, and the choices you have.",
  updated: LEGAL_UPDATED,
  intro: `This policy explains how ${entity} ("we", "us") handles personal information collected through ${company.website}. It covers visitors who read the site and people who send us an enquiry.`,
  sections: [
    {
      title: "Who we are",
      paragraphs: [
        `${entity}, formerly known as ${company.formerlyKnownAs}, is a limited liability partnership headquartered in Mumbai, India. Our registered office is ${address}`,
        `For any question about this policy or your information, write to ${email}.`,
      ],
    },
    {
      title: "Information we collect",
      paragraphs: ["We collect information in two ways."],
      items: [
        "Information you give us. When you use the contact form we receive your full name, email address, your company name if you choose to give it, and the message you write. If you email or telephone us directly, we receive whatever you choose to share.",
        "Technical information. Like any website, our hosting provider automatically records basic request details such as IP address, browser type, the pages requested and the time of the request. This is used to keep the site running securely and to diagnose faults.",
      ],
      after: [
        "This website does not use advertising cookies, analytics or tracking tools, and it does not ask you to create an account.",
      ],
    },
    {
      title: "How we use your information",
      items: [
        "To read and reply to your enquiry, including quotations and technical questions about our inspection, testing, training and manufacturing work.",
        "To contact you about the enquiry you made, and to continue the business relationship that follows from it.",
        "To protect the website and the contact form from spam and misuse.",
        "To meet legal, accounting and regulatory obligations.",
      ],
      after: [
        "We do not sell your personal information, and we do not use it for marketing unrelated to your enquiry without asking you first.",
      ],
    },
    {
      title: "Who receives your information",
      paragraphs: [
        "Enquiries are read by our own team. To run the website we rely on a small number of service providers who handle information on our behalf and only for that purpose:",
      ],
      items: [
        "An email delivery provider, which carries contact-form submissions from the website to our company mailboxes.",
        "A website hosting provider, which serves the site and keeps its technical logs.",
      ],
      after: [
        "These providers may process information on servers located outside India. We may also disclose information where the law or a competent authority requires it.",
      ],
    },
    {
      title: "How long we keep it",
      paragraphs: [
        "We keep enquiry details for as long as they are needed to deal with your request and any resulting business relationship, and for as long as our legal and accounting obligations require. After that we delete them or remove the details that identify you.",
      ],
    },
    {
      title: "Security",
      paragraphs: [
        "We take reasonable technical and organisational steps to protect the information we hold, including encrypted connections to this website. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.",
      ],
    },
    {
      title: "Your choices",
      paragraphs: ["You can ask us at any time to:"],
      items: [
        "tell you what personal information we hold about you;",
        "correct information that is wrong or out of date;",
        "delete your information, unless we are required to keep it; and",
        "stop contacting you, or withdraw a consent you gave through the contact form.",
      ],
      after: [
        `Write to ${email} and we will respond within a reasonable time.`,
      ],
    },
    {
      title: "Links to other sites",
      paragraphs: [
        "This website links to third-party services such as Instagram, YouTube and Google Maps. They have their own privacy practices, and we are not responsible for them.",
      ],
    },
    {
      title: "Children",
      paragraphs: [
        "This website is aimed at businesses and professionals. It is not directed at children, and we do not knowingly collect information from them.",
      ],
    },
    {
      title: "Changes to this policy",
      paragraphs: [
        "If we change how we handle personal information, we will update this page and the date at the top. Please check it from time to time.",
      ],
    },
  ],
};

export const termsAndConditions: LegalDocument = {
  slug: "terms-and-conditions",
  eyebrow: "Legal",
  title: { lead: "Terms &", accent: "Conditions." },
  subtitle: "The terms on which you may use this website and rely on its content.",
  updated: LEGAL_UPDATED,
  intro: `These terms apply to your use of ${company.website}, operated by ${entity}. By using the website you agree to them. If you do not agree, please do not use it.`,
  sections: [
    {
      title: "About the website",
      paragraphs: [
        `${company.website} describes the inspection, testing, metallography, training and manufacturing services and the engineered products offered by ${entity}. It is provided for general information about our business.`,
      ],
    },
    {
      title: "Information on this website",
      paragraphs: [
        "We work to keep the content accurate, but descriptions, specifications, standards references, images and delivery statements on this website are indicative and may change without notice. Products are shown for illustration and may differ in detail from what is supplied.",
        "Nothing on this website is an offer capable of acceptance. Price, specification, materials, applicable standards and delivery schedule for any product or service are confirmed only in a written quotation or order confirmation issued by us.",
      ],
    },
    {
      title: "Enquiries and quotations",
      paragraphs: [
        "Sending an enquiry through the website, by email or by telephone does not create a contract. A contract arises only when we accept your order in writing, and it is then governed by the terms of that quotation or order.",
      ],
    },
    {
      title: "Standards, traceability and documentation",
      paragraphs: [
        "Our products are manufactured according to applicable technical specifications and customer requirements. Where calibration or dimensional traceability and supporting documentation are available, they are agreed and supplied per order. References on this website to a standard or specification describe the requirements a product may be made to; they are not a statement that every product carries a particular certificate.",
      ],
    },
    {
      title: "Training",
      paragraphs: [
        "Descriptions of training on this website are a summary. Course content, schedules, duration and assessment are confirmed when you book. Training aligned with recommended practices does not by itself certify a person under any scheme; certification is governed by the requirements of the employer or certifying body concerned.",
      ],
    },
    {
      title: "Intellectual property",
      paragraphs: [
        `The content of this website, including text, images, the ${entity} name and logo, and the company brochure, belongs to us or our licensors and is protected by law. You may view it and share the brochure for your own business evaluation. You may not copy, modify, republish or use it commercially without our written permission.`,
      ],
    },
    {
      title: "Acceptable use",
      paragraphs: ["When you use this website you must not:"],
      items: [
        "attempt to gain unauthorised access to the site, its servers or any connected system;",
        "introduce malicious code or interfere with the site's operation;",
        "use automated tools to scrape the site or to submit the contact form in bulk; or",
        "use the contact form to send unlawful, misleading or abusive material.",
      ],
    },
    {
      title: "Links to other sites",
      paragraphs: [
        "Links to third-party websites are provided for convenience. We do not control those sites and are not responsible for their content or practices.",
      ],
    },
    {
      title: "Disclaimer and limit of liability",
      paragraphs: [
        "This website is provided on an \"as is\" and \"as available\" basis. To the fullest extent the law allows, we do not warrant that it will be uninterrupted or error-free, and we are not liable for any indirect or consequential loss arising from your use of it or reliance on its content.",
        "Nothing in these terms excludes or limits any liability that cannot lawfully be excluded or limited.",
      ],
    },
    {
      title: "Privacy",
      paragraphs: [
        "How we handle personal information is set out in our Privacy Policy, which forms part of these terms.",
      ],
      link: { label: "Read the Privacy Policy", href: "/privacy-policy" },
    },
    {
      title: "Governing law",
      paragraphs: [
        "These terms are governed by the laws of India. The courts at Mumbai have exclusive jurisdiction over any dispute arising from them.",
      ],
    },
    {
      title: "Changes to these terms",
      paragraphs: [
        "We may update these terms from time to time. The version on this page, with the date above, is the one that applies.",
      ],
    },
    {
      title: "Contact",
      paragraphs: [
        `Questions about these terms can be sent to ${email}, or by post to ${entity}, ${address}`,
      ],
    },
  ],
};
