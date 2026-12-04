import { NextRequest, NextResponse } from "next/server";
import { createOrder, getDb, type CreateOrderInput } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  return NextResponse.json({
    orders: db.orders,
    settings: db.settings,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateOrderInput;
    const order = await createOrder(body);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal membuat pesanan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
