import { NextRequest, NextResponse } from "next/server";
import { createTable, getDb } from "@/lib/store";
import type { DiningTable } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  return NextResponse.json({ tables: db.tables });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      number: string;
      area: DiningTable["area"];
    };
    if (!body.number?.trim()) {
      return NextResponse.json({ error: "Nomor meja wajib diisi." }, { status: 400 });
    }
    const table = await createTable(body);
    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal membuat meja.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
