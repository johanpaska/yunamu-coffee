"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Printer } from "lucide-react";
import type { Order, StoreSettings } from "@/types";
import { formatDateTimeID, formatRupiah } from "@/lib/format";
import { YunamuLogo } from "./YunamuLogo";

interface DigitalReceiptProps {
  order: Order;
  settings: StoreSettings;
  showActions?: boolean;
}

export function DigitalReceipt({
  order,
  settings,
  showActions = true,
}: DigitalReceiptProps) {
  const [copied, setCopied] = useState(false);

  const handleSavePdf = () => {
    const win = window.open("", "_blank", "width=420,height=740");
    if (!win) {
      window.print();
      return;
    }

    const itemsHtml = order.items
      .map((item) => {
        const mods = item.modifiers.map((m) => m.optionName).join(", ");
        return `
          <div style="margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;font-weight:600;font-size:13px;">
              <span>${item.quantity}x ${item.name}</span>
              <span style="font-family:monospace;">${formatRupiah(item.unitPrice * item.quantity)}</span>
            </div>
            ${mods ? `<div style="font-size:11px;color:#667586;padding-left:16px;">${mods}</div>` : ""}
            ${item.notes ? `<div style="font-size:11px;color:#9A654E;font-style:italic;padding-left:16px;">Catatan: ${item.notes}</div>` : ""}
          </div>
        `;
      })
      .join("");

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Struk ${order.orderCode} - ${settings.brandName}</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
    body { background:#F5F1ED; margin:0; padding:24px; color:#252A32; display:flex; justify-content:center; }
    .card { width:100%; max-width:340px; background:#fff; border-radius:20px; padding:24px; border:1px solid #D6C5B9; }
    .center { text-align:center; }
    .divider { border-top:1px dashed #D6C5B9; margin:14px 0; }
    .row { display:flex; justify-content:space-between; font-size:12px; margin-bottom:5px; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:700; letter-spacing:0.04em; }
    .paid { background:#E7F5EE; color:#2E7D5B; }
    .pending { background:#FEF4E4; color:#C98A2E; }
    @media print {
      body { background:#fff; padding:0; }
      .card { border:none; max-width:100%; }
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="center">
      <div style="font-weight:800;font-size:18px;color:#132033;letter-spacing:0.06em;">${settings.brandName.toUpperCase()}</div>
      <div style="font-size:11px;color:#667586;margin-top:2px;">${settings.address}</div>
      <div style="font-size:11px;color:#BC866E;font-weight:600;margin-top:2px;">${settings.instagram}</div>
      <div style="margin-top:10px;">
        <span class="badge ${order.paymentStatus === "PAID" ? "paid" : "pending"}">
          ${order.paymentStatus === "PAID" ? "LUNAS" : "MENUNGGU PEMBAYARAN"} • ${order.paymentMethod === "QRIS" ? "QRIS" : "KASIR"}
        </span>
      </div>
    </div>
    <div class="divider"></div>
    <div class="row"><span style="color:#667586;">No. Order</span><strong>#${order.orderCode}</strong></div>
    <div class="row"><span style="color:#667586;">Meja / Area</span><strong>${order.tableLabel} (${order.areaName})</strong></div>
    <div class="row"><span style="color:#667586;">Pelanggan</span><strong>${order.customerName}</strong></div>
    <div class="row"><span style="color:#667586;">Waktu</span><span>${formatDateTimeID(order.createdAt)}</span></div>
    <div class="divider"></div>
    ${itemsHtml}
    <div class="divider"></div>
    <div class="row"><span style="color:#667586;">Subtotal</span><span>${formatRupiah(order.subtotal)}</span></div>
    <div class="row"><span style="color:#667586;">Pajak PB1 (${order.taxRatePercent}%)</span><span>${formatRupiah(order.taxAmount)}</span></div>
    ${order.serviceAmount > 0 ? `<div class="row"><span style="color:#667586;">Service (${order.serviceRatePercent}%)</span><span>${formatRupiah(order.serviceAmount)}</span></div>` : ""}
    <div class="row" style="font-size:15px;font-weight:800;color:#132033;margin-top:8px;">
      <span>TOTAL</span>
      <span style="font-family:monospace;">${formatRupiah(order.grandTotal)}</span>
    </div>
    <div class="divider"></div>
    <div class="center" style="font-size:11px;color:#667586;">
      Terima kasih telah berkunjung ke ${settings.brandName}!<br/>
      Simpan struk digital ini sebagai bukti pembayaran.
    </div>
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`);
    win.document.close();
  };

  const handleCopySummary = async () => {
    const lines = [
      `*STRUK DIGITAL — ${settings.brandName.toUpperCase()}*`,
      `Order: #${order.orderCode} (${order.tableLabel})`,
      `Nama: ${order.customerName}`,
      `Status: ${order.paymentStatus === "PAID" ? "LUNAS" : "BELUM BAYAR"} (${order.paymentMethod === "QRIS" ? "QRIS" : "Kasir"})`,
      `---`,
      ...order.items.map(
        (i) =>
          `${i.quantity}x ${i.name} (${formatRupiah(i.unitPrice * i.quantity)})${
            i.modifiers.length ? ` [${i.modifiers.map((m) => m.optionName).join(", ")}]` : ""
          }`
      ),
      `---`,
      `Subtotal: ${formatRupiah(order.subtotal)}`,
      `Pajak PB1 (${order.taxRatePercent}%): ${formatRupiah(order.taxAmount)}`,
      ...(order.serviceAmount > 0
        ? [`Service (${order.serviceRatePercent}%): ${formatRupiah(order.serviceAmount)}`]
        : []),
      `*TOTAL: ${formatRupiah(order.grandTotal)}*`,
      `${settings.address} • ${settings.instagram}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const isPaid = order.paymentStatus === "PAID";

  return (
    <div className="print-only-receipt mx-auto w-full max-w-md text-charcoal">
      <div className="overflow-hidden rounded-t-[28px] bg-white shadow-xl">
        {/* Top Brand Strip — Warm Ivory Paper (Zero Navy Block!) */}
        <div className="border-b border-dashed border-taupe bg-ivory px-6 py-5 text-center">
          <div className="mx-auto mb-2.5 flex justify-center">
            <YunamuLogo size={46} />
          </div>
          <h3 className="font-display text-2xl font-bold tracking-tight text-navy">
            {settings.brandName}
          </h3>
          <p className="mt-0.5 text-xs text-slatebrand">{settings.address}</p>
          <p className="text-xs font-semibold text-copper-dark">{settings.instagram}</p>
        </div>

        {/* Receipt Body */}
        <div className="px-6 py-5">
          <div className="mb-4 flex items-center justify-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide ${
                isPaid
                  ? "bg-[#E7F5EE] text-[#2E7D5B]"
                  : "bg-[#FEF4E4] text-[#C98A2E]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isPaid ? "bg-[#2E7D5B]" : "bg-[#C98A2E]"
                }`}
              />
              {isPaid ? "LUNAS" : "MENUNGGU PEMBAYARAN"} ·{" "}
              {order.paymentMethod === "QRIS" ? "QRIS" : "BAYAR DI KASIR"}
            </span>
          </div>

          <div className="space-y-1.5 border-y border-dashed border-taupe py-3.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slatebrand">No. Order</span>
              <span className="font-mono font-bold text-navy">#{order.orderCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slatebrand">Meja / Area</span>
              <span className="font-semibold text-charcoal">
                {order.tableLabel} · {order.areaName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slatebrand">Atas Nama</span>
              <span className="font-semibold text-charcoal">{order.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slatebrand">Waktu Pesan</span>
              <span className="font-mono tabular-nums text-charcoal">
                {formatDateTimeID(order.createdAt)}
              </span>
            </div>
          </div>

          <div className="space-y-3 border-b border-dashed border-taupe py-4">
            {order.items.map((item) => (
              <div key={item.id} className="text-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-charcoal">
                    <span className="mr-1.5 inline-block font-mono text-copper-dark">
                      {item.quantity}x
                    </span>
                    {item.name}
                  </span>
                  <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-navy">
                    {formatRupiah(item.unitPrice * item.quantity)}
                  </span>
                </div>
                {item.modifiers.length > 0 && (
                  <p className="mt-0.5 pl-6 text-xs text-slatebrand">
                    {item.modifiers.map((m) => m.optionName).join(" · ")}
                  </p>
                )}
                {item.notes && (
                  <p className="mt-0.5 pl-6 text-xs italic text-copper-dark">
                    Catatan: {item.notes}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-4 text-xs">
            <div className="flex justify-between text-slatebrand">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatRupiah(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slatebrand">
              <span>Pajak Restoran (PB1 {order.taxRatePercent}%)</span>
              <span className="font-mono tabular-nums">{formatRupiah(order.taxAmount)}</span>
            </div>
            {order.serviceAmount > 0 && (
              <div className="flex justify-between text-slatebrand">
                <span>Service Charge ({order.serviceRatePercent}%)</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(order.serviceAmount)}
                </span>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between border-t border-taupe/70 pt-3 text-base font-extrabold text-navy">
              <span>TOTAL</span>
              <span className="font-mono tabular-nums">{formatRupiah(order.grandTotal)}</span>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-slatebrand">
            Terima kasih telah memesan di <strong>{settings.brandName}</strong>.
            <br />
            Struk digital ini sah tanpa tanda tangan.
          </p>
        </div>
      </div>

      {/* Serrated bottom */}
      <div className="h-2.5 w-full rounded-b-xl bg-white/95 opacity-90" />

      {showActions && (
        <div className="no-print mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={handleSavePdf}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-navy px-5 py-3.5 font-heading text-sm font-bold text-ivory shadow-sm transition hover:bg-copper active:scale-[0.99]"
          >
            <Download className="h-4 w-4 text-copper-light" />
            Simpan Struk (PDF)
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            className="flex items-center justify-center gap-1.5 rounded-full border border-taupe bg-ivory-paper px-4 py-3 font-heading text-xs font-bold text-navy transition hover:border-navy"
            title="Salin teks struk"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#2E7D5B]" />
                <span className="text-[#2E7D5B]">Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slatebrand" />
                <span className="hidden sm:inline">Salin</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleSavePdf}
            className="hidden sm:flex items-center justify-center rounded-full border border-taupe bg-ivory-paper px-3.5 py-3 text-navy transition hover:border-navy"
            title="Print / PDF"
          >
            <Printer className="h-4 w-4 text-slatebrand" />
          </button>
        </div>
      )}
    </div>
  );
}
