import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "coalition-hub",
      sdg: "UN SDG 17 — Target 17.17",
      region: process.env.VERCEL_REGION ?? "local",
      supabase_configured: isSupabaseConfigured(),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
