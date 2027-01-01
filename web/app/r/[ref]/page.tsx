import type { Metadata } from "next";
import ReceiptClient from "@/components/ReceiptClient";

// Receipt pages carry a private token in the URL: never index them.
export const metadata: Metadata = {
  title: "RingLater receipt",
  robots: { index: false, follow: false },
};

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { ref } = await params;
  const { t } = await searchParams;
  // The token is passed to the client component to call the API; it is never
  // logged or rendered into the page text.
  return <ReceiptClient refCode={ref} token={t ?? ""} />;
}
