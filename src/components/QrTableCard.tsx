"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import type { DiningTable, StoreSettings } from "@/types";

interface QrTableCardProps {
  table: DiningTable;
  settings: StoreSettings;
  onToggleActive: (table: DiningTable) => void;
  onRegenerateToken: (table: DiningTable) => void;
}

export function QrTableCard({
  table,
  settings,
  onToggleActive,
  onRegenerateToken,
}: QrTableCardProps) {
  const [qrUrl, setQrUrl] = useState<string>("");
  const [origin, setOrigin] = useState<string>("");

  useEffect(() => {
    const currentOrigin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3030";
    setOrigin(currentOrigin);
    const targetUrl = `${currentOrigin}/m/${table.qrToken}`;
    QRCode.toDataURL(targetUrl, {
      width: 300,
      margin: 2,
      color: { dark: "#132033", light: "#FFFFFF" },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(""));
  }, [table.qrToken]);

  const handleDownloadTentCard = async () => {
    const targetUrl = `${origin}/m/${table.qrToken}`;
    const qrDataUrl = await QRCode.toDataURL(targetUrl, {
      width: 380,
      margin: 2,
      color: { dark: "#132033", light: "#FFFFFF" },
    });

    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 880;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Warm Ivory Table Tent Card
    ctx.fillStyle = "#F5F1ED";
    ctx.fillRect(0, 0, 640, 880);

    ctx.strokeStyle = "#BC866E";
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 592, 832);

    ctx.fillStyle = "#BC866E";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SELF-ORDER TABLE QR", 320, 86);

    ctx.fillStyle = "#132033";
    ctx.font = "700 38px system-ui, sans-serif";
    ctx.fillText(settings.brandName, 320, 138);

    ctx.fillStyle = "#667586";
    ctx.font = "500 18px system-ui, sans-serif";
    ctx.fillText(`${settings.instagram}  ·  ${settings.address}`, 320, 174);

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(105, 214, 430, 430, 24);
    ctx.fill();

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 130, 239, 380, 380);

      ctx.fillStyle = "#BC866E";
      ctx.beginPath();
      ctx.roundRect(170, 682, 300, 68, 18);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.fillText(`${table.label} · ${table.area}`, 320, 726);

      ctx.fillStyle = "#667586";
      ctx.font = "500 18px system-ui, sans-serif";
      ctx.fillText("Scan dengan kamera HP untuk pesan dari meja", 320, 804);

      const link = document.createElement("a");
      link.download = `QR-${table.label.replace(/\s+/g, "-")}-YunamuCoffee.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = qrDataUrl;
  };

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border bg-ivory-paper p-4 transition ${
        table.isActive ? "border-taupe/80" : "border-taupe/40 opacity-60"
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-navy">{table.label}</h4>
            <p className="text-[11px] text-slatebrand">{table.area}</p>
          </div>
          <button
            type="button"
            onClick={() => onToggleActive(table)}
            aria-label={`Toggle ${table.label}`}
            className={`relative h-5 w-9 rounded-full transition ${
              table.isActive ? "bg-copper" : "bg-taupe"
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                table.isActive ? "left-[18px]" : "left-0.5"
              }`}
            />
          </button>
        </div>

        {/* Clean Warm QR Preview */}
        <div className="mt-3 flex flex-col items-center rounded-xl border border-taupe/60 bg-ivory p-3.5 text-center">
          {qrUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrUrl}
              alt={`QR ${table.label}`}
              className="h-32 w-32 rounded-lg bg-white p-1"
            />
          ) : (
            <div className="h-32 w-32 rounded-lg bg-taupe-tint" />
          )}
          <p className="mt-2 font-mono text-[10px] text-slatebrand">
            /m/{table.qrToken}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleDownloadTentCard}
          className="rounded-xl bg-copper px-3 py-2 text-xs font-semibold text-white transition hover:bg-copper-dark"
        >
          Unduh QR
        </button>
        <Link
          href={`/m/${table.qrToken}`}
          target="_blank"
          className="rounded-xl border border-taupe bg-ivory px-3 py-2 text-center text-xs font-semibold text-navy transition hover:border-copper"
        >
          Buka Link
        </Link>
      </div>

      <button
        type="button"
        onClick={() => onRegenerateToken(table)}
        className="mt-2 w-full rounded-lg py-1 text-[11px] font-medium text-slatebrand hover:text-navy"
      >
        Ganti Token QR
      </button>
    </div>
  );
}
