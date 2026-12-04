import React from "react";

interface YunamuLogoProps {
  size?: number;
  variant?: "circle" | "mark";
  className?: string;
}

export function YunamuLogo({
  size = 44,
  variant = "circle",
  className = "",
}: YunamuLogoProps) {
  const clipId = React.useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Yunamu Coffee Logo"
    >
      {variant === "circle" && <circle cx="50" cy="50" r="50" fill="#132033" />}
      <defs>
        <clipPath id={clipId}>
          <rect x="22" y="22" width="56" height="56" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`} stroke="#BC866E" strokeWidth="4.3" strokeLinejoin="miter">
        {/* Center Y stem + arms */}
        <path d="M50 82 V48 L20 18" />
        <path d="M50 48 L80 18" />

        {/* Nested top V chevrons */}
        <path d="M31 20 L50 39 L69 20" strokeWidth="3.6" />
        <path d="M39 20 L50 31 L61 20" strokeWidth="3.4" />
        <path d="M46 20 L50 24 L54 20" strokeWidth="3.2" />

        {/* Left parallel channels */}
        <path d="M20 29 L41.5 50.5 V82" strokeWidth="3.8" />
        <path d="M20 39.5 L34.5 54 V82" strokeWidth="3.6" />
        <path d="M20 50 L28 58 V82" strokeWidth="3.5" />
        <path d="M20 60.5 L22.5 63 V82" strokeWidth="3.4" />

        {/* Right parallel channels */}
        <path d="M80 29 L58.5 50.5 V82" strokeWidth="3.8" />
        <path d="M80 39.5 L65.5 54 V82" strokeWidth="3.6" />
        <path d="M80 50 L72 58 V82" strokeWidth="3.5" />
        <path d="M80 60.5 L77.5 63 V82" strokeWidth="3.4" />
      </g>
    </svg>
  );
}
