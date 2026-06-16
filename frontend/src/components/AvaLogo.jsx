import React from "react";
import { LOGO_URL } from "@/constants/testIds";

export function AvaLogo({ className = "h-9 w-9" }) {
  return (
    <img
      src={LOGO_URL}
      alt="Ava Finance OS"
      className={`${className} object-contain`}
      data-testid="ava-logo"
    />
  );
}

export function AvaWordmark() {
  return (
    <div className="flex items-center gap-2.5" data-testid="ava-wordmark">
      <AvaLogo className="h-8 w-8" />
      <div className="flex flex-col leading-none">
        <span className="font-display text-[19px] tracking-tight text-stone-900">Ava</span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-stone-500 mt-0.5">Finance OS</span>
      </div>
    </div>
  );
}

export function AvaAvatar({ size = 36, withHalo = false, online = false }) {
  return (
    <div className="relative inline-flex" data-testid="ava-avatar">
      <div
        className={`rounded-full bg-amber-50 flex items-center justify-center overflow-hidden ${withHalo ? "ava-halo" : ""}`}
        style={{ width: size, height: size }}
      >
        <img src={LOGO_URL} alt="Ava" className="w-[78%] h-[78%] object-contain" />
      </div>
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
      )}
    </div>
  );
}
