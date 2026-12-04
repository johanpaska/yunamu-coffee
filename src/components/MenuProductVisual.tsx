import React from "react";
import type { MenuItem } from "@/types";

/**
 * Curated per-item flavor-matched background hex colors (full-bleed cards & detail stage).
 * Tuned to harmonize with Yunamu Coffee's Warm Ivory (#F5F1ED) canvas & Deep Navy (#132033) ink.
 */
const ITEM_COLOR_MAP: Record<string, string> = {
  // 1. COFFEE
  "menu-01": "#DEC6B0", // Espresso — rich espresso crema
  "menu-02": "#D6BCA4", // Americano — roasted dark coffee amber
  "menu-03": "#EADBC8", // Cappuccino — velvety milk foam
  "menu-04": "#EFE3D2", // Caffe Latte — silky steamed oat milk
  "menu-05": "#E8C5B0", // Kominamu — signature copper caramel
  "menu-06": "#EED0AA", // Caramel Macchiato — golden caramel drizzle
  "menu-07": "#DEC4AE", // Baileys Coffee — Irish cream mocha
  "menu-08": "#E4C19E", // Kopi Susu Aren — warm palm sugar gula aren
  "menu-09": "#ECD3B2", // Salted Caramel — salted toffee butter
  "menu-10": "#ECE0CD", // Kopi-Ko — classic light milk coffee
  "menu-11": "#E2BFA9", // Kopi YNM — signature house copper

  // 2. MANUAL BREW
  "menu-12": "#E9CEB4", // Japanese / V60 — luminous amber pour-over
  "menu-13": "#E4CEBA", // Vietnam Drip — condensed milk mocha
  "menu-14": "#DAC3AF", // Tubruk — dark roasted Nusantara bean
  "menu-15": "#F0E2A3", // Kopi Lemon — fresh zesty citrus lemon

  // 3. NON COFFEE
  "menu-16": "#C7D8A1", // Matcha Creamy — ceremonial matcha green
  "menu-17": "#D4BCB4", // Dark Choco — velvety dark cocoa
  "menu-18": "#F4CAA2", // Secret Orange — sunlit mandarin orange
  "menu-19": "#DEC4B4", // Choco Flavour — creamy milk chocolate
  "menu-20": "#D8BEB2", // Choco Baileys — truffle cocoa cream
  "menu-21": "#B9DCF0", // Blue Paradise — sky curacao blue
  "menu-22": "#EFE0A2", // Lemon Tea — honey lemon gold

  // 4. MOCKTAIL
  "menu-23": "#EFBDC2", // Tipsy Horny — ruby crimson berry
  "menu-24": "#D2E3A6", // Get High — sparkling lime citrus
  "menu-25": "#F2BAC4", // Berry Kiwas — vibrant strawberry berry
  "menu-26": "#D4C4EB", // Magic Purple — butterfly pea violet
  "menu-27": "#F5C49F", // Summer Punch — tropical sunset orange
  "menu-28": "#ECC7A4", // Kasadespos — botanical amber peach
  "menu-29": "#F4CAD5", // Rose Virginity — delicate rose petal pink
  "menu-30": "#B4DFE4", // Blue Ocean — turquoise ocean breeze

  // 5. MAIN COURSE
  "menu-31": "#ECC1B0", // Nasi Gila — spicy savory terracotta
  "menu-32": "#EBDDC2", // Nasi Goreng — golden wok rice
  "menu-33": "#EABFB0", // Nasi Goreng Chili Oil — glossy chili oil
  "menu-34": "#E5D8BF", // Sop Iga / Buntut — warm spiced broth
  "menu-35": "#EDE0C4", // Mie Goreng / Rebus — savory golden noodle

  // 6. RICE BOWL
  "menu-36": "#ECBDB0", // Chicken Chili Oil — fiery chili glaze
  "menu-37": "#D3DFC2", // Chicken Sambal Matah — fresh lemongrass & lime
  "menu-38": "#E7D9C2", // Chicken Salt & Pepper — toasted garlic pepper
  "menu-39": "#F0E5C9", // Chicken Creamy — silky butter cream
  "menu-40": "#EBB8AC", // Beef Mercon — bold mercon chili
  "menu-41": "#D6E0C6", // Beef Sambal Matah — Balinese herb green

  // 7. PASTA
  "menu-42": "#F1E5C6", // Spaghetti Carbonara — parmesan cream
  "menu-43": "#E9DFB4", // Spaghetti Aglio'olio — olive oil & garlic

  // 8. LIGHT MEAL
  "menu-44": "#F2DEA4", // Keju Aroma — melted cheddar gold
  "menu-45": "#F3E1A8", // Pisang Keju — sweet banana cheese butter
  "menu-46": "#EEDEB9", // Enoki Crispy — golden crispy batter
  "menu-47": "#E8D5BC", // Tahu Lada Garam — crispy tofu & chili
  "menu-48": "#EBDCC0", // Jamur Crispy — crunchy oyster mushroom
  "menu-49": "#F2E0A6", // French Fries — golden potato fry
  "menu-50": "#ECE0B4", // French Fries Aglio'olio — garlic herb fries
};

export function getItemBgHex(
  item: Pick<MenuItem, "id" | "categoryId">
): string {
  if (ITEM_COLOR_MAP[item.id]) return ITEM_COLOR_MAP[item.id];
  const fallback: Record<string, string> = {
    "cat-coffee": "#E5CCB6",
    "cat-manual": "#E7CEB5",
    "cat-noncoffee": "#D2DFB4",
    "cat-mocktail": "#D8C9EC",
    "cat-main": "#ECC6B5",
    "cat-ricebowl": "#D9E2C9",
    "cat-pasta": "#EFE4C5",
    "cat-lightmeal": "#F0DFB0",
  };
  return fallback[item.categoryId] || "#E7D8C9";
}

export function getItemImageSrc(
  item: Pick<MenuItem, "id" | "categoryId" | "imageUrl">
): string {
  if (item.imageUrl) return item.imageUrl;

  const match = /^menu-(\d{2})$/.exec(item.id);
  if (match) {
    const num = Number(match[1]);
    if (num >= 1 && num <= 50) {
      return `/images/menu/menu-${match[1]}.png?v=2`;
    }
  }

  const fallbackByCat: Record<string, string> = {
    "cat-coffee": "/images/menu/menu-05.png?v=2",
    "cat-manual": "/images/menu/menu-12.png?v=2",
    "cat-noncoffee": "/images/menu/menu-16.png?v=2",
    "cat-mocktail": "/images/menu/menu-23.png?v=2",
    "cat-main": "/images/menu/menu-31.png?v=2",
    "cat-ricebowl": "/images/menu/menu-36.png?v=2",
    "cat-pasta": "/images/menu/menu-42.png?v=2",
    "cat-lightmeal": "/images/menu/menu-47.png?v=2",
  };
  return fallbackByCat[item.categoryId] || "/images/menu/menu-05.png?v=2";
}

interface MenuProductVisualProps {
  item: Pick<MenuItem, "id" | "categoryId" | "name" | "imageUrl">;
  size?: "card" | "detail" | "banner";
  isAvailable?: boolean;
  className?: string;
}

export function MenuProductVisual({
  item,
  size = "card",
  isAvailable = true,
  className = "",
}: MenuProductVisualProps) {
  const src = getItemImageSrc(item);

  return (
    <div
      className={`relative flex items-center justify-center select-none ${
        !isAvailable ? "grayscale opacity-45" : ""
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={item.name}
        draggable={false}
        className={`object-contain drop-shadow-[0_14px_20px_rgba(19,32,51,0.22)] transition-transform duration-300 ${
          size === "detail"
            ? "h-64 w-64 sm:h-72 sm:w-72"
            : size === "banner"
            ? "h-40 w-40 sm:h-44 sm:w-44"
            : "h-40 w-40 sm:h-44 sm:w-44"
        }`}
      />
    </div>
  );
}
