import React from "react";
import { LOGO_URL } from "@/constants/testIds";

/**
 * The source PNG is 2048×2048 with the wordmark centred. After measuring,
 * the actual logo+text band is roughly 56% wide and 16% tall, ratio ~3.5:1.
 * We render a container with that aspect and scale the image so the band fills it.
 */
const wordmarkBg = {
  backgroundImage: `url(${LOGO_URL})`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "center",
  backgroundSize: "180% auto",
  backgroundColor: "#000",
};

/**
 * Full official wordmark logo (icon + "Ava Finance OS" text).
 */
export function AvaWordmark({ height = 36 }) {
  return (
    <div
      data-testid="ava-wordmark"
      className="rounded-lg overflow-hidden"
      style={{
        ...wordmarkBg,
        height,
        width: height * 3.5,
      }}
      aria-label="Ava Finance OS"
    />
  );
}

/**
 * Wordmark on already-dark backgrounds.
 */
export function AvaWordmarkOnDark({ height = 72 }) {
  return (
    <div
      data-testid="ava-wordmark-dark"
      style={{
        ...wordmarkBg,
        height,
        width: height * 3.5,
        backgroundColor: "transparent",
      }}
      aria-label="Ava Finance OS"
    />
  );
}

/**
 * Floral mandala icon only — crops to the left icon area of the wordmark.
 */
export function AvaLogo({ className = "h-9 w-9" }) {
  return (
    <div className={`${className} relative overflow-hidden rounded-md`}
         data-testid="ava-logo"
         style={{
           backgroundImage: `url(${LOGO_URL})`,
           backgroundRepeat: "no-repeat",
           backgroundPosition: "30% center",
           backgroundSize: "350% auto",
           backgroundColor: "#000",
         }}
         aria-label="Ava Finance OS"
    />
  );
}

export function AvaAvatar({ size = 36, withHalo = false, online = false }) {
  return (
    <div className="relative inline-flex" data-testid="ava-avatar">
      <div
        className={`rounded-full overflow-hidden ${withHalo ? "ava-halo" : ""}`}
        style={{
          width: size,
          height: size,
          backgroundImage: `url(${LOGO_URL})`,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "30% center",
          backgroundSize: "350% auto",
          backgroundColor: "#0a0a0a",
        }}
      />
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
      )}
    </div>
  );
}
