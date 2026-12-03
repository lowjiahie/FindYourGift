"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QR({ value, size = 220, label }: { value: string; size?: number; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, color: { dark: "#0f3d2e", light: "#ffffff" } }).then((u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [value, size]);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimise
    <img src={src} width={size} height={size} alt={label} className="rounded-xl bg-white" />
  ) : (
    <div style={{ width: size, height: size }} className="rounded-xl bg-white/80" role="img" aria-label={label} />
  );
}
