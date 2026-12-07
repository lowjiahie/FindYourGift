"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

/**
 * Pull a code out of a scanned QR. Our QR codes hold a link such as
 * https://site/play?tab=gift&t=HOLLY-123, but a bare code works too.
 */
export function codeFromScan(text: string, param: "t" | "c"): string {
  const raw = text.trim();
  try {
    const url = new URL(raw);
    return (url.searchParams.get(param) ?? "").trim().toUpperCase();
  } catch {
    return raw.toUpperCase();
  }
}

/**
 * Camera QR scanner inside the website, so players never leave the app.
 * Works in iPhone Safari too (no BarcodeDetector needed).
 */
export function Scanner({ onResult, hint }: { onResult: (text: string) => void; hint: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const done = useRef(onResult);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    done.current = onResult;
  }, [onResult]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    function tick() {
      if (stopped) return;
      const video = videoRef.current;
      if (video && ctx && video.readyState >= 2 && video.videoWidth) {
        const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (hit?.data) {
          stopped = true;
          stream?.getTracks().forEach((t) => t.stop());
          navigator.vibrate?.(80);
          done.current(hit.data);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability check
      setError("This browser can't open the camera. Type the code instead.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = s;
        video.play().catch(() => {});
        frame = requestAnimationFrame(tick);
      })
      .catch(() => setError("Camera blocked. Allow camera access in your browser settings, or type the code instead."));

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error) return <p role="alert" className="rounded-lg bg-berry/10 p-3 text-sm font-semibold text-berry-dark">{error}</p>;
  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      <video ref={videoRef} muted playsInline className="aspect-square w-full object-cover" aria-label={hint} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-2xl border-4 border-gold/90 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
      <p className="absolute inset-x-0 bottom-2 text-center text-sm font-semibold text-white drop-shadow">{hint}</p>
    </div>
  );
}
