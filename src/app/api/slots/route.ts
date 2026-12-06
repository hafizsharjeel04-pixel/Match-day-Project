import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const court = request.nextUrl.searchParams.get("court");
  const date = request.nextUrl.searchParams.get("date");
  if (!court || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "court and date are required" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_court_slots", { p_court: court, p_date: date });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ slots: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
