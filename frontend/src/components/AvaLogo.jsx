import React from "react";
import { LOGO_URL } from "@/constants/testIds";

/**
 * Hand-tuned SVG of the Ava floral mandala — crisp at any size.
 * Composed of three layers of teardrop / leaf petals.
 */
export function AvaIcon({ size = 28, className = "", color = "#D4A857" }) {
  // Petal path: pointed tip at y=8, base at center (32,32)
  // Outer petals — long teardrops
  const outerPetal = "M 32 32 C 22 26, 22 14, 32 6 C 42 14, 42 26, 32 32 Z";
  // Middle petals — medium teardrops
  const midPetal = "M 32 32 C 24 28, 24 18, 32 12 C 40 18, 40 28, 32 32 Z";
  // Inner petals — small teardrops
  const innerPetal = "M 32 32 C 28 30, 28 24, 32 20 C 36 24, 36 30, 32 32 Z";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke={color}
      strokeWidth="1.4"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
      data-testid="ava-icon"
      aria-label="Ava Finance OS"
    >
      {/* 8 outer petals every 45° */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={`o-${a}`} d={outerPetal} transform={`rotate(${a} 32 32)`} />
      ))}
      {/* 4 middle petals at cardinal positions, offset 22.5° to interleave */}
      {[22.5, 112.5, 202.5, 292.5].map((a) => (
        <path key={`m-${a}`} d={midPetal} transform={`rotate(${a} 32 32)`} />
      ))}
      {/* 4 inner rosette petals at cardinals */}
      {[0, 90, 180, 270].map((a) => (
        <path key={`i-${a}`} d={innerPetal} transform={`rotate(${a} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="1.2" fill={color} stroke="none" />
    </svg>
  );
}

/**
 * Wordmark for light surfaces.
 */
export function AvaWordmark({ height = 36 }) {
  return (
    <div className="inline-flex items-center gap-2.5" style={{ height }} data-testid="ava-wordmark">
      <AvaIcon size={height} />
      <span className="font-display text-stone-900" style={{ fontSize: height * 0.55, lineHeight: 1 }}>
        Ava Finance OS
      </span>
    </div>
  );
}

/**
 * Wordmark for dark surfaces.
 */
export function AvaWordmarkOnDark({ height = 72 }) {
  return (
    <div className="inline-flex items-center gap-3" style={{ height }} data-testid="ava-wordmark-dark">
      <AvaIcon size={height} color="#E8B968" />
      <span className="font-display text-stone-100" style={{ fontSize: height * 0.45, lineHeight: 1 }}>
        Ava Finance OS
      </span>
    </div>
  );
}

/**
 * Legacy alias for older imports.
 */
export function AvaLogo({ className = "h-9 w-9" }) {
  // Reads height in tailwind units (1 unit = 0.25rem = 4px). h-9 = 36px.
  const m = /h-(\d+)/.exec(className);
  const size = m ? parseInt(m[1], 10) * 4 : 36;
  return <AvaIcon size={size} className={className} />;
}

export function AvaAvatar({ size = 36, withHalo = false, online = false }) {
  return (
    <div className="relative inline-flex" data-testid="ava-avatar">
      <div
        className={`rounded-full flex items-center justify-center ${withHalo ? "ava-halo" : ""}`}
        style={{
          width: size,
          height: size,
          background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
        }}
      >
        <AvaIcon size={size * 0.66} color="#B8923A" />
      </div>
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
      )}
    </div>
  );
}

// Keep LOGO_URL exported for potential use (e.g., favicon)
export { LOGO_URL };
