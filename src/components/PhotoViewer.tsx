"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Palette, X } from "lucide-react";
import { Button, Field } from "@/components/ui";

/** Save any URL or blob as a file. */
export async function downloadFile(src: string | Blob, name: string) {
  const blob = typeof src === "string" ? await (await fetch(src)).blob() : src;
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

const FRAMES = {
  berry: { label: "Christmas red", bg: "#c8102e", ink: "#fff8ec", accent: "#f2c35b" },
  pine: { label: "Pine green", bg: "#0f3d2e", ink: "#fff8ec", accent: "#f2c35b" },
  snow: { label: "Snow white", bg: "#fff8ec", ink: "#0f3d2e", accent: "#c8102e" },
} as const;
type FrameKey = keyof typeof FRAMES;

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the photo"));
    img.src = url;
  });
}

/** Draw the photo into a 1080 x 1350 Christmas card. */
async function render(url: string, frame: FrameKey, title: string, caption: string, name: string) {
  const f = FRAMES[frame];
  const W = 1080, H = 1350, pad = 60, top = 170, size = W - pad * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const serif = css.getPropertyValue("--font-playfair") || "Georgia, serif";
  const hand = css.getPropertyValue("--font-caveat") || "cursive";

  ctx.fillStyle = f.bg;
  ctx.fillRect(0, 0, W, H);
  // little snow dots
  ctx.fillStyle = f.ink;
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 70; i++) {
    ctx.beginPath();
    ctx.arc((i * 151) % W, (i * 97) % H, 3 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = f.ink;
  ctx.textAlign = "center";
  ctx.font = `bold 64px ${serif}`;
  ctx.fillText(title, W / 2, 115, W - 200);
  ctx.font = "64px serif";
  ctx.fillText("🎄", 80, 118);
  ctx.fillText("🎁", W - 80, 118);

  const img = await loadImage(url);
  const s = Math.max(size / img.width, size / img.height);
  const sw = size / s, sh = size / s;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, top, size, size, 28);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, pad, top, size, size);
  ctx.restore();
  ctx.strokeStyle = f.accent;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(pad, top, size, size, 28);
  ctx.stroke();

  ctx.fillStyle = f.ink;
  ctx.font = `bold 76px ${hand}`;
  ctx.fillText(caption || "Merry Christmas!", W / 2, top + size + 95, W - 120);
  ctx.fillStyle = f.accent;
  ctx.font = `600 40px ${hand}`;
  ctx.fillText(`❄  ${name}  ❄`, W / 2, H - 40, W - 120);

  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the picture"))), "image/png"));
}

/** Big view of one photo. Anyone can download it; your own photo can be dressed up first. */
export function PhotoViewer({ url, label, mine, eventName, name, onClose }: {
  url: string; label: string; mine: boolean; eventName: string; name: string; onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [frame, setFrame] = useState<FrameKey>("berry");
  const [caption, setCaption] = useState("Merry Christmas!");
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const blobRef = useRef<Blob | null>(null);

  useEffect(() => {
    if (!editing) return;
    let live = true;
    let href: string | null = null;
    const t = setTimeout(() => {
      render(url, frame, eventName, caption, name).then((b) => {
        if (!live) return;
        blobRef.current = b;
        href = URL.createObjectURL(b);
        setPreview(href);
        setErr(null);
      }).catch((e) => live && setErr(e.message));
    }, 250);
    return () => { live = false; clearTimeout(t); if (href) URL.revokeObjectURL(href); };
  }, [editing, url, frame, caption, eventName, name]);

  async function save() {
    setBusy(true);
    try {
      if (editing && blobRef.current) await downloadFile(blobRef.current, `${name.replace(/\W+/g, "-")}-christmas.png`);
      else await downloadFile(url, `${name.replace(/\W+/g, "-")}.jpg`);
    } catch {
      setErr("Download failed. Long-press the photo to save it instead.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04100c]/90 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}
        className="pop flex max-h-[94dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-3xl bg-cream p-4 text-ink">
        <div className="flex items-center justify-between">
          <p className="font-hand text-2xl">{name}</p>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center"><X size={22} aria-hidden="true" /></button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- photo or generated preview */}
        <img src={editing && preview ? preview : url} alt={label} className="max-h-[56dvh] w-full rounded-xl object-contain" />

        {editing && (
          <div className="flex flex-col gap-2.5">
            <div className="flex gap-2" role="radiogroup" aria-label="Frame">
              {(Object.keys(FRAMES) as FrameKey[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={frame === k} onClick={() => setFrame(k)}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border-2 text-[13px] font-semibold ${frame === k ? "border-berry" : "border-transparent"}`}
                  style={{ background: FRAMES[k].bg, color: FRAMES[k].ink }}>
                  {FRAMES[k].label}
                </button>
              ))}
            </div>
            <label htmlFor="pv-caption" className="text-sm font-semibold">Caption</label>
            <Field id="pv-caption" maxLength={40} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </div>
        )}

        {err && <p role="alert" className="text-sm font-semibold text-berry-dark">{err}</p>}
        <Button onClick={save} disabled={busy || (editing && !preview)}>
          <Download size={18} aria-hidden="true" /> {busy ? "Saving…" : editing ? "Download my card" : "Download photo"}
        </Button>
        {mine && (
          <Button variant="line" onClick={() => setEditing(!editing)}>
            <Palette size={18} aria-hidden="true" /> {editing ? "Back to the original" : "Customize it"}
          </Button>
        )}
      </div>
    </div>
  );
}
