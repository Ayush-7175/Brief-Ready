import type { AnalysisResult, RawAnalysisProposal } from "./schema";
import { validateAnalysisProposal } from "./evidence";

export interface SampleRequest {
  id: string;
  label: string;
  shortDesc: string;
  text: string;
  /**
   * Used ONLY when the user explicitly clicks "Preview sample analysis"
   * (e.g. without an OpenAI API key configured). Always badged clearly as sample mode.
   */
  sampleProposal: RawAnalysisProposal;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "ecommerce",
    label: "Vague e-commerce brief",
    shortDesc: "Classic short client email from the spec",
    text: `Build me a modern e-commerce website quickly with payment functionality.
It should look professional and have everything a customer needs.`,
    sampleProposal: {
      projectOverview:
        "Build an e-commerce website with payment functionality. Design direction, delivery timeline, page count, payment provider, and supporting features remain to be confirmed.",
      confirmed: [
        {
          id: "conf-ecommerce",
          item: "E-commerce website",
          detail: "Core deliverable explicitly requested.",
          category: "deliverable",
          evidence: "e-commerce website",
        },
        {
          id: "conf-payments",
          item: "Payment functionality",
          detail: "Site must support payments.",
          category: "feature",
          evidence: "payment functionality",
        },
      ],
      unclear: [
        {
          id: "unc-modern",
          item: "Design direction",
          evidence: "modern",
          reason:
            "\"Modern\" is subjective and provides no visual references, layout style, or brand guidelines.",
          risk: "medium",
          riskRationale:
            "Misaligned design expectations commonly cause rework during review rounds.",
          question:
            "What does \"modern\" look like to you? Please share 2–3 reference websites or brand guidelines.",
        },
        {
          id: "unc-quickly",
          item: "Delivery timeline",
          evidence: "quickly",
          reason: "No calendar deadline, launch window, or milestone dates are specified.",
          risk: "high",
          riskRationale:
            "Schedule feasibility dictates architecture, staffing, and whether phasing is needed.",
          question: "What specific target launch date or delivery window does \"quickly\" refer to?",
        },
        {
          id: "unc-professional",
          item: "Visual quality standard",
          evidence: "look professional",
          reason: "No concrete polish criteria or acceptance standard is defined.",
          risk: "low",
          riskRationale: "Usually resolved once reference designs and brand assets are shared.",
          question:
            "Do you already have a logo, color palette, and typography, or should design assets be scoped separately?",
        },
        {
          id: "unc-everything",
          item: "Customer-facing feature scope",
          evidence: "everything a customer needs",
          reason:
            "Open-ended phrase that does not define specific features (e.g., search, cart, wishlists, order tracking).",
          risk: "high",
          riskRationale:
            "Unlimited feature expectations create the highest risk of scope creep and dispute.",
          question:
            "Which exact customer features must be included at launch (for example: cart, search, filters, reviews, order tracking, or guest checkout)?",
        },
      ],
      missing: [
        {
          id: "miss-provider",
          item: "Payment provider",
          reason: "No gateway (such as Stripe, Razorpay, or PayPal) is specified.",
          risk: "high",
          riskRationale:
            "Gateway choice determines fees, currencies, compliance requirements, and integration effort.",
          question: "Which payment provider and currencies should be supported?",
        },
        {
          id: "miss-catalog-size",
          item: "Product catalog size & variants",
          reason: "The request does not state how many products, categories, or variants exist.",
          risk: "high",
          riskRationale:
            "A 10-product store vs. a 2,000-SKU catalog requires very different admin and data setups.",
          question:
            "Roughly how many products will be listed at launch, and do they have variants (size, color, etc.)?",
        },
        {
          id: "miss-pages",
          item: "Number of pages",
          reason: "No page count or sitemap is listed (e.g., home, catalog, product detail, FAQ, policy).",
          risk: "medium",
          riskRationale: "Page count directly impacts design, build, and QA effort.",
          question: "Which pages need to be included in the initial build?",
        },
        {
          id: "miss-auth",
          item: "Customer accounts & login",
          reason: "The message does not state whether login or guest checkout is in scope.",
          risk: "medium",
          riskRationale:
            "Adding authentication and account history introduces security and database requirements.",
          question: "Do customers need accounts/login, or is guest checkout sufficient for launch?",
        },
        {
          id: "miss-content",
          item: "Content & product image ownership",
          reason: "Does not specify who provides copy, descriptions, pricing, and photography.",
          risk: "medium",
          riskRationale: "Missing client content is one of the most frequent launch blockers.",
          question: "Will you supply all product descriptions, images, and legal/policy copy?",
        },
        {
          id: "miss-acceptance",
          item: "Acceptance criteria",
          reason: "Does not define what constitutes a completed and accepted delivery.",
          risk: "low",
          riskRationale: "Clear sign-off criteria prevent open-ended post-build revisions.",
          question: "How will we verify and sign off on launch readiness (e.g., live test checkout on mobile and desktop)?",
        },
      ],
    },
  },
  {
    id: "saas-landing",
    label: "SaaS marketing site",
    shortDesc: "Partial scope with brand mention and vague goals",
    text: `Hey, we need a clean 5-page marketing website for our B2B analytics tool (Northbeam Lite) before our investor demo next month.
It must include a pricing page, a book-a-demo form that emails sales@example.com, and mobile responsiveness. Copy is mostly ready in Google Docs. Make it fast and SEO-friendly so we can start getting signups right away.`,
    sampleProposal: {
      projectOverview:
        "Build a 5-page mobile-responsive marketing website for Northbeam Lite, including a pricing page and a book-a-demo form sending inquiries to sales@example.com. Exact deadline, performance/SEO targets, and form/CMS specifics remain to be confirmed.",
      confirmed: [
        {
          id: "conf-5pages",
          item: "5-page marketing website",
          detail: "Explicit page count stated for Northbeam Lite.",
          category: "deliverable",
          evidence: "5-page marketing website",
        },
        {
          id: "conf-pricing",
          item: "Pricing page",
          detail: "Included among the required pages.",
          category: "feature",
          evidence: "pricing page",
        },
        {
          id: "conf-demo-form",
          item: "Book-a-demo form emailing sales@example.com",
          detail: "Lead form routing explicitly named.",
          category: "feature",
          evidence: "book-a-demo form that emails sales@example.com",
        },
        {
          id: "conf-responsive",
          item: "Mobile responsiveness",
          detail: "Explicitly requested layout requirement.",
          category: "constraint",
          evidence: "mobile responsiveness",
        },
        {
          id: "conf-copy",
          item: "Existing copy draft in Google Docs",
          detail: "Client states copy is mostly ready.",
          category: "responsibility",
          evidence: "Copy is mostly ready in Google Docs",
        },
      ],
      unclear: [
        {
          id: "unc-clean",
          item: "Visual direction",
          evidence: "clean",
          reason: "Subjective design descriptor without visual references or design system.",
          risk: "medium",
          riskRationale: "Design revisions can jeopardize the tight pre-demo schedule.",
          question: "Do you have existing brand guidelines or 2–3 reference sites showing what \"clean\" means to your team?",
        },
        {
          id: "unc-next-month",
          item: "Exact launch date",
          evidence: "before our investor demo next month",
          reason: "No specific calendar date is provided for the investor demo or content freeze.",
          risk: "high",
          riskRationale: "A hard external event requires an exact cutoff date for QA and deployment.",
          question: "What is the exact date of the investor demo, and when should the site be live before it?",
        },
        {
          id: "unc-fast",
          item: "Performance target",
          evidence: "fast",
          reason: "No measurable metric (e.g., Core Web Vitals or Lighthouse threshold) is stated.",
          risk: "low",
          riskRationale: "Setting a target avoids ambiguous post-launch speed disputes.",
          question: "Do you have a specific speed target (for example, Lighthouse Performance ≥ 90 on mobile)?",
        },
        {
          id: "unc-seo",
          item: "SEO scope",
          evidence: "SEO-friendly",
          reason: "Does not specify whether this means basic meta tags/sitemap or full keyword strategy and schema.",
          risk: "medium",
          riskRationale: "Technical basics vs. ongoing SEO optimization differ significantly in scope.",
          question: "Does \"SEO-friendly\" mean foundational setup (meta tags, Open Graph, sitemap) or also keyword research and structured content?",
        },
      ],
      missing: [
        {
          id: "miss-pages-list",
          item: "Remaining 4 page definitions",
          reason: "Only the pricing page is named out of the 5 pages requested.",
          risk: "high",
          riskRationale: "Different page types (e.g., interactive demo vs. static About page) vary widely in effort.",
          question: "Besides Pricing, what are the other 4 pages?",
        },
        {
          id: "miss-cms",
          item: "CMS / self-editing requirement",
          reason: "Not stated whether marketing needs a dashboard to edit text or pricing later.",
          risk: "medium",
          riskRationale: "Integrating a CMS adds setup time and hosting considerations.",
          question: "Do you need a CMS to edit copy/pricing yourselves, or is developer-managed content acceptable for launch?",
        },
        {
          id: "miss-hosting",
          item: "Domain & hosting ownership",
          reason: "No mention of existing domain registrar, hosting platform, or email-sending service.",
          risk: "medium",
          riskRationale: "Deployment and DNS access are required before the demo deadline.",
          question: "Do you already have a domain and hosting account, or should we deploy on a new host under your account?",
        },
      ],
    },
  },
  {
    id: "mobile-chat",
    label: "Messy chat message",
    shortDesc: "Informal Slack/WhatsApp style request",
    text: `Need a simple internal app for our warehouse team to scan barcodes and log stock updates on their phones. Should sync with our sheet if possible and be super easy to use with minimal training. Hoping to roll out ASAP, maybe start with 1 warehouse first.`,
    sampleProposal: {
      projectOverview:
        "Build a mobile internal tool for warehouse staff to scan barcodes and log stock updates, potentially rolling out to 1 warehouse initially. Platform, spreadsheet sync details, user access, and launch date remain to be confirmed.",
      confirmed: [
        {
          id: "conf-internal-app",
          item: "Internal mobile app for warehouse team",
          detail: "Target users and device context explicitly named.",
          category: "deliverable",
          evidence: "internal app for our warehouse team",
        },
        {
          id: "conf-barcode",
          item: "Barcode scanning & stock update logging",
          detail: "Primary functional action requested.",
          category: "feature",
          evidence: "scan barcodes and log stock updates",
        },
      ],
      unclear: [
        {
          id: "unc-sheet-sync",
          item: "Spreadsheet synchronization",
          evidence: "sync with our sheet if possible",
          reason: "Conditional wording (\"if possible\") does not confirm whether sync is required, which platform, or one-way vs. two-way.",
          risk: "high",
          riskRationale: "Two-way real-time sync is much more complex than one-way logging or CSV export.",
          question: "Is spreadsheet sync required for launch? If yes, is it Google Sheets or Excel, and one-way logging or two-way sync?",
        },
        {
          id: "unc-easy",
          item: "Usability expectation",
          evidence: "super easy to use with minimal training",
          reason: "No concrete workflow constraints, device ergonomics, or acceptance test defined.",
          risk: "medium",
          riskRationale: "Warehouse environments often require large tap targets, offline handling, or rapid repeat scans.",
          question: "How many steps should a typical scan-and-update take, and will staff wear gloves or work in low-signal areas?",
        },
        {
          id: "unc-asap",
          item: "Target rollout date",
          evidence: "ASAP",
          reason: "No concrete date or pilot duration is stated.",
          risk: "high",
          riskRationale: "Urgency determines whether a responsive web app (PWA) or native build is viable.",
          question: "What calendar date are you targeting for the pilot rollout?",
        },
        {
          id: "unc-pilot",
          item: "Single-warehouse pilot scope",
          evidence: "maybe start with 1 warehouse first",
          reason: "Tentative wording leaves multi-warehouse architecture unclear.",
          risk: "medium",
          riskRationale: "Multi-location data modeling is much cheaper to design upfront than retrofit.",
          question: "Should the first release support only 1 warehouse, or should the data model accommodate multiple warehouses from day one?",
        },
      ],
      missing: [
        {
          id: "miss-platform",
          item: "Mobile platform (iOS / Android / web)",
          reason: "Does not say whether staff use personal phones, company Androids, iPhones, or a mobile browser.",
          risk: "high",
          riskRationale: "Dictates native app store distribution vs. mobile web/PWA implementation.",
          question: "Which devices will staff use (iOS, Android, or dedicated scanners), and is a mobile web app acceptable?",
        },
        {
          id: "miss-offline",
          item: "Offline mode",
          reason: "Warehouses often have weak Wi-Fi, but offline queuing is not mentioned.",
          risk: "high",
          riskRationale: "Offline conflict resolution adds substantial engineering scope.",
          question: "Do staff need to scan and save updates without internet access?",
        },
        {
          id: "miss-auth",
          item: "User roles & audit trail",
          reason: "No mention of logins, staff attribution, or manager approval permissions.",
          risk: "medium",
          riskRationale: "Stock accuracy often depends on knowing who made each update.",
          question: "Do staff need individual logins to track who logged each stock update?",
        },
      ],
    },
  },
];

export function buildSampleAnalysis(sample: SampleRequest): AnalysisResult {
  return validateAnalysisProposal(sample.text, sample.sampleProposal, {
    name: "Offline Sample Fixture",
    model: "sample-preview-v1",
    analyzedAt: new Date().toISOString(),
    mode: "sample",
  });
}
