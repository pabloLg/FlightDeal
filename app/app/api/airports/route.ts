import { NextResponse } from "next/server";

import { searchAirports } from "@/src/domain/sources/airports";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json({ airports: searchAirports(q, 20) });
}
