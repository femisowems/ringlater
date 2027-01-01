import { NextResponse } from "next/server";

// Unknown /api/* paths stay JSON (never the HTML 404 page).
function notFound() {
  return NextResponse.json(
    { error: "not-found", message: "No such RingLater API endpoint." },
    { status: 404 },
  );
}
export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
