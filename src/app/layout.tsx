import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";
import { InitialLoadOverlay } from "@/components/InitialLoadOverlay";
import "./globals.css";

const INTRO_BOOTSTRAP = `
(function () {
  var root = document.documentElement;
  try {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var seen = false;
    try { seen = !!window.sessionStorage.getItem("briefready-intro-seen"); } catch (error) {}
    if (!reduce && !seen) {
      root.dataset.intro = "show";
      root.dataset.introStarted = String(Math.round(performance.now()));
    } else {
      root.dataset.intro = "skip";
    }
  } catch (error) {
    root.dataset.intro = "skip";
  }
})();
`;

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  weight: ["400", "500", "600"],
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BriefReady — Evidence-backed project briefs",
  description:
    "Turn informal or incomplete client project requests into structured, evidence-backed, editable project briefs without inventing requirements.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${newsreader.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOTSTRAP }} />
      </head>
      <body className="min-h-screen bg-canvas text-ink antialiased">
        {children}
        <InitialLoadOverlay />
      </body>
    </html>
  );
}
