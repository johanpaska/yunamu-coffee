import { NextRequest, NextResponse } from "next/server";
import { getDb, updateSettings } from "@/lib/store";
import type { StoreSettings } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  return NextResponse.json({ settings: db.settings });
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<StoreSettings>;
    const settings = await updateSettings(body);
    return NextResponse.json({ settings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memperbarui pengaturan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
