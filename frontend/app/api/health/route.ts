import { NextResponse } from "next/server";
import { getVectorIndex } from "@/lib/ragServer";

export async function GET() {
  const index = getVectorIndex();
  return NextResponse.json({
    status: "ok",
    chunks: index.chunks.length,
  });
}
