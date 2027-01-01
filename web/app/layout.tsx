import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://ringlater.starterdev.com"),
  title: "RingLater — Tap a number. Pick when it rings.",
  description:
    "RingLater turns a tapped phone number into a choice: call now, in 15/30/60 minutes, or book — with a text receipt and private manage link both sides keep.",
  openGraph: {
    title: "RingLater — Tap a number. Pick when it rings.",
    description:
      "Call now, in 15/30/60, or book. A receipt both sides keep; confirm, reschedule, cancel or edit from either end.",
    url: "https://ringlater.starterdev.com",
    siteName: "RingLater",
    type: "website",
  },
  twitter: { card: "summary", title: "RingLater", description: "Tap a number. Pick when it rings." },
  robots: { index: true, follow: true },
};

const themeScript = `(function(){try{var t=localStorage.getItem('ringlater-theme');if(t!=='dark'&&t!=='light'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
