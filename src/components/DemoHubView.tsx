"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { DiningTable, MenuItem, StoreSettings } from "@/types";
import { formatRupiah } from "@/lib/format";
import { YunamuLogo } from "./YunamuLogo";
import { getItemBgHex, MenuProductVisual } from "./MenuProductVisual";
import {
  IconArrowRight,
  IconArrowUpRight,
  IconPlus,
} from "./YunamuIcons";

const SIGNATURE_HIGHLIGHTS: Pick<
  MenuItem,
  "id" | "categoryId" | "name" | "description" | "basePrice"
>[] = [
  {
    id: "menu-05",
    categoryId: "cat-coffee",
    name: "Kominamu",
    description: "Kopi susu creamy racikan signature Yunamu.",
    basePrice: 27000,
  },
  {
    id: "menu-16",
    categoryId: "cat-noncoffee",
    name: "Matcha Creamy",
    description: "Ceremonial matcha dengan susu lembut.",
    basePrice: 25000,
  },
  {
    id: "menu-23",
    categoryId: "cat-mocktail",
    name: "Tipsy Horny",
    description: "Sparkling mocktail citrus & berry segar.",
    basePrice: 25000,
  },
  {
    id: "menu-36",
    categoryId: "cat-ricebowl",
    name: "Chicken Chili Oil",
    description: "Ayam crispy berbalut chili oil rumahan.",
    basePrice: 25000,
  },
];

export function DemoHubView({
  initialSettings,
  initialTables,
  menuCount,
}: {
  initialSettings: StoreSettings;
  initialTables: DiningTable[];
  menuCount: number;
}) {
  const [selectedArea, setSelectedArea] = useState<string>("ALL");

  const firstTableToken = initialTables[0]?.qrToken || "t01-ynm8k2";
  const areas = ["ALL", "Indoor", "Outdoor", "Smoking", "VIP"];
  const visibleTables = initialTables.filter(
    (t) => t.isActive && (selectedArea === "ALL" || t.area === selectedArea)
  );

  return (
    <div className="min-h-screen bg-ivory text-charcoal">
      {/* === ULTRA-CLEAN MINIMAL NAVBAR === */}
      <header className="sticky top-0 z-40 border-b border-taupe/60 bg-ivory/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <YunamuLogo size={34} />
            <span className="text-[15px] font-bold tracking-[-0.02em] text-navy">
              {initialSettings.brandName}
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-slatebrand md:flex">
            <a href="#signature" className="transition hover:text-navy">
              Signature
            </a>
            <a href="#tentang" className="transition hover:text-navy">
              Tentang
            </a>
            <a href="#pesan-meja" className="transition hover:text-navy">
              Pesan Meja
            </a>
            <a href="#lokasi" className="transition hover:text-navy">
              Lokasi
            </a>
          </nav>

          <a
            href="#pesan-meja"
            className="inline-flex items-center gap-1.5 rounded-full bg-copper px-4 py-2 text-xs font-semibold text-white transition hover:bg-copper-dark"
          >
            <span>Pesan Sekarang</span>
            <IconArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* === SECTION 1: MODERN ARCHITECTURAL HERO === */}
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16 lg:pb-24">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-copper-dark">
            {initialSettings.address} · Buka {initialSettings.openingHours}
          </p>

          <h1 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-navy sm:text-6xl">
            Kopi spesialti, mocktail segar, dan dapur hangat di Lodaya.
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-slatebrand sm:text-[15px]">
            Nikmati {menuCount} pilihan menu — dari espresso house-blend hingga
            rice bowl & camilan sore. Cukup pilih meja Anda, pesan lewat HP, dan
            kami antar langsung ke meja.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href={`/m/${firstTableToken}`}
              className="inline-flex items-center gap-2 rounded-full bg-copper px-6 py-3 text-sm font-semibold text-white transition hover:bg-copper-dark"
            >
              <span>Lihat Semua Menu</span>
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#pesan-meja"
              className="inline-flex items-center gap-2 rounded-full border border-taupe bg-ivory-paper px-6 py-3 text-sm font-semibold text-navy transition hover:border-copper"
            >
              Pilih Nomor Meja
            </a>
          </div>
        </div>

        {/* Clean Unencumbered Architectural Photograph */}
        <div className="mt-10 overflow-hidden rounded-[26px] border border-taupe/70 bg-ivory-paper p-1.5 sm:mt-14">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-yunamu.jpg"
            alt="Bar Yunamu Coffee Lodaya Bandung"
            className="aspect-[16/10] w-full rounded-[20px] object-cover object-center sm:aspect-[21/9]"
          />
        </div>
      </section>

      {/* === SECTION 2: SIGNATURE MENU CARDS === */}
      <section
        id="signature"
        className="border-y border-taupe/60 bg-taupe-tint/55 py-16 sm:py-22"
      >
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-copper-dark">
                Pilihan Populer
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-navy sm:text-3xl">
                Signature Yunamu
              </h2>
            </div>

            <Link
              href={`/m/${firstTableToken}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy transition hover:text-copper-dark"
            >
              Lihat {menuCount} menu
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {SIGNATURE_HIGHLIGHTS.map((item) => (
              <Link
                key={item.id}
                href={`/m/${firstTableToken}`}
                style={{ backgroundColor: getItemBgHex(item) }}
                className="group flex flex-col justify-between rounded-[24px] p-3.5 pt-4 text-navy transition hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(19,32,51,0.10)] sm:p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-card text-[24px] tracking-[0.02em] text-navy sm:text-[26px]">
                    {item.name}
                  </h3>
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-copper-dark" />
                </div>

                <div className="my-2 flex h-36 items-center justify-center sm:h-40">
                  <MenuProductVisual
                    item={item}
                    size="card"
                    className="transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-white/90 px-3 py-2 backdrop-blur-sm">
                  <span className="text-[13px] font-bold tabular-nums text-navy">
                    {formatRupiah(item.basePrice)}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-copper text-white transition group-hover:bg-navy">
                    <IconPlus className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* === SECTION 3: TENTANG YUNAMU === */}
      <section id="tentang" className="py-16 sm:py-22">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-3.5 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-taupe/70 bg-ivory-paper p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/cat-coffee.jpg"
                alt="Signature Coffee Yunamu"
                className="aspect-[4/5] h-full w-full rounded-xl object-cover"
              />
            </div>
            <div className="mt-7 overflow-hidden rounded-2xl border border-taupe/70 bg-ivory-paper p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/cat-manual.jpg"
                alt="Manual Brew V60 Yunamu"
                className="aspect-[4/5] h-full w-full rounded-xl object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6 lg:pl-6">
            <p className="text-xs font-medium text-copper-dark">
              Tentang Yunamu
            </p>
            <h2 className="mt-2 text-2xl font-semibold leading-tight tracking-[-0.03em] text-navy sm:text-3xl">
              Dirancang untuk obrolan hangat, kerja fokus, dan kopi yang jujur.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slatebrand">
              Berada di Lodaya, Bandung, Yunamu Coffee menyatukan espresso
              house-blend, seduhan manual, mocktail segar, dan sajian comfort
              kitchen rumahan dalam ruang yang tenang dan nyaman.
            </p>

            <div className="mt-8 grid grid-cols-3 border-y border-taupe/80 py-5">
              <div>
                <p className="font-mono text-2xl font-semibold tracking-tight text-navy">
                  {menuCount}
                </p>
                <p className="mt-0.5 text-xs text-slatebrand">Menu Pilihan</p>
              </div>
              <div className="border-x border-taupe/70 px-4">
                <p className="font-mono text-2xl font-semibold tracking-tight text-copper-dark">
                  08
                </p>
                <p className="mt-0.5 text-xs text-slatebrand">Kategori</p>
              </div>
              <div className="pl-4">
                <p className="font-mono text-2xl font-semibold tracking-tight text-navy">
                  {initialTables.length}
                </p>
                <p className="mt-0.5 text-xs text-slatebrand">Meja QR</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* === SECTION 4: PILIH MEJA SELF-ORDER === */}
      <section id="pesan-meja" className="pb-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="rounded-[28px] border border-taupe/70 bg-ivory-paper p-6 sm:p-9">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-copper-dark">
                  Self-Order dari Meja
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-navy sm:text-3xl">
                  Pilih Nomor Meja Anda
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {areas.map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setSelectedArea(area)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      selectedArea === area
                        ? "bg-copper text-white"
                        : "bg-taupe-tint text-charcoal hover:bg-taupe-soft"
                    }`}
                  >
                    {area === "ALL" ? "Semua" : area}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {visibleTables.map((table) => (
                <Link
                  key={table.id}
                  href={`/m/${table.qrToken}`}
                  className="group flex items-center justify-between rounded-2xl border border-taupe/70 bg-ivory px-4 py-3.5 transition hover:border-copper hover:bg-taupe-tint/60"
                >
                  <div>
                    <p className="font-mono text-lg font-semibold text-navy group-hover:text-copper-dark">
                      {table.number}
                    </p>
                    <p className="text-[11px] text-slatebrand">{table.area}</p>
                  </div>
                  <IconArrowUpRight className="h-4 w-4 text-slatebrand transition group-hover:text-copper-dark" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* === CLEAN MINIMAL FOOTER === */}
      <footer id="lokasi" className="border-t border-taupe/70 bg-ivory py-10">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-5 text-xs text-slatebrand sm:px-8 md:flex-row md:items-center">
          <div className="flex items-center gap-3.5">
            <YunamuLogo size={36} className="shrink-0" />
            <div>
              <p className="text-sm font-semibold text-navy">
                {initialSettings.brandName}
              </p>
              <p className="mt-0.5">
                {initialSettings.address} · {initialSettings.openingHours} ·{" "}
                <span className="font-medium text-copper-dark">
                  {initialSettings.instagram}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <Link
              href="/admin"
              className="font-semibold text-navy transition hover:text-copper-dark"
            >
              Admin & KDS →
            </Link>
            <span>© 2026 {initialSettings.brandName}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
