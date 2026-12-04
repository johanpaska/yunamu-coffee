"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import type { Order, StoreSettings } from "@/types";
import { formatRupiah } from "@/lib/format";
import { YunamuLogo } from "./YunamuLogo";
import { DigitalReceipt } from "./DigitalReceipt";
import {
  IconArrowLeft,
  IconCheck,
  IconClock,
  IconCounter,
  IconPlus,
} from "./YunamuIcons";

interface OrderPayload {
  order: Order;
  settings: StoreSettings;
  tableToken: string | null;
}

const STEPS = [
  { key: "PAID", label: "Diterima" },
  { key: "PREPARING", label: "Dibuat" },
  { key: "READY_TO_SERVE", label: "Siap Antar" },
  { key: "COMPLETED", label: "Selesai" },
];

const STATUS_INDEX: Record<string, number> = {
  PENDING_PAYMENT: -1,
  PAID: 0,
  PREPARING: 1,
  READY_TO_SERVE: 2,
  COMPLETED: 3,
  CANCELLED: -2,
};

export function OrderTrackerView({ orderCode }: { orderCode: string }) {
  const [payload, setPayload] = useState<OrderPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrisDataUrl, setQrisDataUrl] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number>(900);

  const fetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderCode)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Pesanan tidak ditemukan.");
      const json = (await res.json()) as OrderPayload;
      setPayload(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat status pesanan.");
    } finally {
      setLoading(false);
    }
  }, [orderCode]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  // Serverless-safe live polling (3s) so status updates immediately on Cloudflare Workers
  useEffect(() => {
    const timer = setInterval(() => {
      fetchOrder();
    }, 3000);
    return () => clearInterval(timer);
  }, [fetchOrder]);

  useEffect(() => {
    const qris = payload?.order.qrisPayload;
    if (qris && payload?.order.paymentStatus === "PENDING") {
      QRCode.toDataURL(qris, {
        width: 280,
        margin: 2,
        color: { dark: "#132033", light: "#FFFFFF" },
      })
        .then(setQrisDataUrl)
        .catch(() => setQrisDataUrl(null));
    }
  }, [payload?.order.qrisPayload, payload?.order.paymentStatus]);

  useEffect(() => {
    const expiresAt = payload?.order.expiresAt;
    if (!expiresAt || payload?.order.paymentStatus !== "PENDING") return;
    const tick = () => {
      const left = Math.max(
        0,
        Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)
      );
      setCountdownSec(left);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [payload?.order.expiresAt, payload?.order.paymentStatus]);

  const handleSimulateQrisPay = async () => {
    setSimulating(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderCode)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_payment" }),
      });
      if (res.ok) {
        await fetchOrder();
      }
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory text-navy">
        <YunamuLogo size={54} className="animate-pulse" />
        <p className="mt-3 font-heading text-xs font-bold uppercase tracking-widest text-slatebrand">
          Memuat #{orderCode}...
        </p>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center text-charcoal">
        <h1 className="font-display text-2xl font-extrabold text-navy">
          Pesanan Tidak Ditemukan
        </h1>
        <p className="mt-1 text-sm text-slatebrand">{error}</p>
        <Link
          href="/"
          className="mt-5 rounded-full bg-navy px-6 py-2.5 font-heading text-sm font-bold text-ivory"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const { order, settings, tableToken } = payload;
  const activeStepIdx = STATUS_INDEX[order.status] ?? -1;
  const minsLeft = String(Math.floor(countdownSec / 60)).padStart(2, "0");
  const secsLeft = String(countdownSec % 60).padStart(2, "0");

  return (
    <div className="min-h-screen bg-ivory pb-16 text-charcoal">
      {/* Top Bar */}
      <header className="no-print border-b border-taupe/80 bg-ivory px-4 py-3.5">
        <div className="mx-auto flex max-w-lg items-center justify-between">
          <Link
            href={tableToken ? `/m/${tableToken}` : "/"}
            className="inline-flex items-center gap-1.5 rounded-full border border-taupe bg-ivory-paper px-3.5 py-2 font-heading text-xs font-bold text-navy hover:border-navy"
          >
            <IconArrowLeft className="h-3.5 w-3.5" /> Menu
          </Link>
          <div className="text-center">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-copper-dark">
              Status Pesanan
            </p>
            <h1 className="font-heading text-sm font-bold text-navy">
              #{order.orderCode} · {order.tableLabel}
            </h1>
          </div>
          <button
            type="button"
            onClick={fetchOrder}
            className="rounded-full border border-taupe bg-ivory-paper px-3 py-2 font-heading text-[11px] font-bold text-navy hover:border-navy"
          >
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-6 px-4 pt-6">
        {/* === PENDING PAYMENT: QRIS SIMULASI === */}
        {order.status === "PENDING_PAYMENT" && order.paymentMethod === "QRIS" && (
          <section className="no-print overflow-hidden rounded-3xl border border-taupe bg-ivory-paper shadow-xs">
            <div className="flex items-center justify-between border-b border-taupe/70 bg-taupe-tint px-5 py-4">
              <span className="font-display text-lg font-bold text-navy">
                Pembayaran QRIS
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-copper px-3 py-1 text-xs font-bold tabular-nums text-white">
                <IconClock className="h-3.5 w-3.5" /> {minsLeft}:{secsLeft}
              </span>
            </div>

            <div className="p-6 text-center">
              <p className="text-xs text-slatebrand">Total Pembayaran</p>
              <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-navy">
                {formatRupiah(order.grandTotal)}
              </p>

              <div className="mx-auto mt-5 inline-flex flex-col items-center rounded-2xl border border-taupe bg-white p-4">
                {qrisDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrisDataUrl}
                    alt="QRIS Yunamu Coffee"
                    className="h-56 w-56 rounded-xl"
                  />
                ) : (
                  <div className="flex h-56 w-56 items-center justify-center text-xs text-slatebrand">
                    Generating QRIS...
                  </div>
                )}
                <p className="mt-2 font-heading text-[10px] font-bold tracking-wider text-navy">
                  NMID: ID1026YUNAMUCOFFEE · BANDUNG
                </p>
              </div>

              {qrisDataUrl && (
                <div className="mt-3">
                  <a
                    href={qrisDataUrl}
                    download={`QRIS-${order.orderCode}.png`}
                    className="font-heading text-xs font-bold text-copper-dark underline underline-offset-4 hover:text-navy"
                  >
                    Simpan Gambar QRIS
                  </a>
                </div>
              )}

              <div className="mt-5 rounded-2xl bg-taupe-tint p-4 text-left">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-copper-dark">
                  Mode Simulasi Demo QRIS
                </p>
                <p className="mt-1 text-xs text-charcoal/80">
                  Klik tombol di bawah untuk mensimulasikan pembayaran QRIS berhasil &
                  langsung mengirim order ke Dashboard Admin / Bar & Kitchen.
                </p>
                <button
                  type="button"
                  disabled={simulating}
                  onClick={handleSimulateQrisPay}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-navy px-4 py-3 font-heading text-sm font-bold text-ivory transition hover:bg-copper disabled:opacity-50"
                >
                  <IconCheck className="h-4 w-4" />
                  {simulating
                    ? "Memverifikasi Pembayaran..."
                    : "Simulasikan Pembayaran QRIS Berhasil"}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* === PENDING PAYMENT: BAYAR DI KASIR === */}
        {order.status === "PENDING_PAYMENT" && order.paymentMethod === "CASH_COUNTER" && (
          <section className="no-print overflow-hidden rounded-3xl border border-taupe bg-ivory-paper p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-taupe-soft text-navy">
              <IconCounter className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-navy">
              Silakan Bayar di Kasir
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slatebrand">
              Tunjukkan kode pesanan di bawah ini ke kasir Yunamu Coffee. Pesanan
              langsung diproses begitu kasir mengonfirmasi.
            </p>

            <div className="mt-5 rounded-2xl border border-copper/40 bg-taupe-tint px-6 py-5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-copper-dark">
                Kode Antrean Kasir
              </p>
              <p className="mt-1 font-display text-4xl font-bold tracking-wider text-navy">
                #{order.orderCode}
              </p>
              <p className="mt-2 text-sm font-bold tabular-nums text-copper-dark">
                {formatRupiah(order.grandTotal)} · {order.tableLabel}
              </p>
            </div>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-taupe-tint px-4 py-2 font-heading text-xs font-bold text-navy">
              <span className="h-2 w-2 animate-ping rounded-full bg-copper" />
              Menunggu konfirmasi kasir...
            </div>
          </section>
        )}

        {/* === CANCELLED === */}
        {order.status === "CANCELLED" && (
          <section className="no-print rounded-2xl border border-[#A63D2F]/30 bg-[#A63D2F]/10 p-5 text-center">
            <h2 className="font-display text-xl font-extrabold text-[#A63D2F]">
              Pesanan Dibatalkan
            </h2>
            <p className="mt-1 text-xs text-charcoal">
              Pesanan #{order.orderCode} telah dibatalkan.
            </p>
          </section>
        )}

        {/* === LIVE PROGRESS STEPPER === */}
        {activeStepIdx >= 0 && (
          <section className="no-print rounded-3xl border border-taupe bg-ivory-paper p-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2E7D5B]/15 px-2.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-[#2E7D5B]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2E7D5B]" />
                  Live Update
                </span>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold text-navy">
                  {order.status === "PAID" && "Pesanan Diterima"}
                  {order.status === "PREPARING" && "Sedang Dibuat"}
                  {order.status === "READY_TO_SERVE" && `Siap Diantar ke ${order.tableLabel}`}
                  {order.status === "COMPLETED" && "Pesanan Selesai Diantar"}
                </h2>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy font-display text-base font-extrabold text-copper-light">
                {order.tableLabel.replace("Meja ", "")}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2">
              {STEPS.map((step, idx) => {
                const done = idx <= activeStepIdx;
                const current = idx === activeStepIdx;
                return (
                  <div key={step.key} className="flex flex-col items-center text-center">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full font-heading text-xs font-bold transition ${
                        current
                          ? "bg-copper text-white ring-4 ring-copper/25"
                          : done
                          ? "bg-navy text-ivory"
                          : "bg-taupe-soft text-slatebrand"
                      }`}
                    >
                      {done ? <IconCheck className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <p
                      className={`mt-1.5 font-heading text-[11px] font-bold ${
                        done ? "text-navy" : "text-slatebrand"
                      }`}
                    >
                      {step.label}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Itemized progress */}
            <div className="mt-5 space-y-2 border-t border-taupe/70 pt-4">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-taupe-tint/80 px-3.5 py-2.5 text-xs"
                >
                  <span className="truncate font-heading font-bold text-charcoal">
                    {item.quantity}x {item.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-heading text-[10px] font-bold ${
                      item.itemStatus === "SERVED"
                        ? "bg-[#2E7D5B]/15 text-[#2E7D5B]"
                        : item.itemStatus === "READY"
                        ? "bg-navy text-ivory"
                        : item.itemStatus === "PREPARING"
                        ? "bg-copper/20 text-copper-dark"
                        : "bg-taupe/60 text-slatebrand"
                    }`}
                  >
                    {item.itemStatus === "QUEUED" && "Antre"}
                    {item.itemStatus === "PREPARING" && "Dibuat"}
                    {item.itemStatus === "READY" && "Siap Antar"}
                    {item.itemStatus === "SERVED" && "Diantar"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* === DIGITAL RECEIPT === */}
        <section>
          <DigitalReceipt order={order} settings={settings} showActions />
        </section>

        {/* === ADD-ON ORDER CTA === */}
        {tableToken && (
          <div className="no-print text-center">
            <Link
              href={`/m/${tableToken}`}
              className="inline-flex items-center gap-2 rounded-full border border-navy bg-ivory-paper px-6 py-3 font-heading text-sm font-bold text-navy transition hover:bg-navy hover:text-ivory"
            >
              <IconPlus className="h-4 w-4" />
              Pesan Tambahan dari {order.tableLabel}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
