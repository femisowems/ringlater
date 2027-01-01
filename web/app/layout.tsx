import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RingLater — tap a number, pick when it rings",
  description:
    "RingLater turns a tapped phone number into a scheduled call with a receipt both sides can confirm, reschedule, or cancel.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
