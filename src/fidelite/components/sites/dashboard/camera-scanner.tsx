"use client";

import jsQR from "jsqr";
import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

// Reads the QR code on a customer's card with the device camera (back camera
// on phones). Uses the browser's built-in detector when there is one, jsQR otherwise.

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

const canUseCamera = () => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices);

// In the home screen web app, the iPhone asks for the camera each time a new stream is requested.
// So the app keeps its stream for the whole session (paused while the camera is closed) and asks once.
let kept: MediaStream | null = null;
let asking: Promise<MediaStream> | null = null;
const live = (s: MediaStream | null) => Boolean(s?.getVideoTracks().some((t) => t.readyState === "live"));

function cameraStream(keep: boolean): Promise<MediaStream> {
  if (keep && live(kept)) {
    kept!.getTracks().forEach((t) => (t.enabled = true));
    return Promise.resolve(kept!);
  }
  if (keep && asking) return asking;
  const request = navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  if (!keep) return request;
  // Two openings in a row (or React's double start in development) share one request.
  asking = request.then(
    (s) => {
      kept = s;
      asking = null;
      return s;
    },
    (err) => {
      asking = null;
      throw err;
    },
  );
  return asking;
}

function releaseStream(s: MediaStream | null, keep: boolean) {
  if (!s) return;
  if (keep && s === kept) s.getTracks().forEach((t) => (t.enabled = false));
  else s.getTracks().forEach((t) => t.stop());
}

/** `autoOpen`: the camera starts with the page and again each time the app comes back on screen, on one stream. */
/** `reopen`: each new value opens the camera again (the next customer, after a scan). */
export function CameraScanner({ onCode, autoOpen = false, reopen = 0 }: { onCode: (code: string) => void; autoOpen?: boolean; reopen?: number }) {
  const [open, setOpen] = useState(() => autoOpen && canUseCamera());
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);

  useEffect(() => {
    onCodeRef.current = onCode;
  }, [onCode]);

  useEffect(() => {
    if (reopen && canUseCamera()) setOpen(true);
  }, [reopen]);

  // Back from another app or from the lock screen: the camera is ready again.
  useEffect(() => {
    if (!autoOpen || !canUseCamera()) return;
    const onVisibility = () => {
      if (document.visibilityState === "visible") setOpen(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [autoOpen]);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    let last = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    const native = Native ? new Native({ formats: ["qr_code"] }) : null;

    const found = (text: string) => {
      stopped = true;
      navigator.vibrate?.(80);
      setOpen(false);
      onCodeRef.current(text.trim());
    };

    const tick = async (t: number) => {
      if (stopped) return;
      const v = video.current;
      // About 6 reads per second is plenty and spares the battery.
      if (v && v.readyState >= 2 && t - last > 160) {
        last = t;
        try {
          if (native) {
            const codes = await native.detect(v);
            if (codes[0]?.rawValue) return found(codes[0].rawValue);
          } else if (ctx) {
            const w = Math.min(640, v.videoWidth);
            const h = Math.round((v.videoHeight / v.videoWidth) * w);
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(v, 0, 0, w, h);
            const qr = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            if (qr?.data) return found(qr.data);
          }
        } catch {
          // A frame that can't be read: try the next one.
        }
      }
      raf = requestAnimationFrame(tick);
    };

    cameraStream(autoOpen)
      .then(async (s) => {
        stream = s;
        if (stopped || !video.current) return releaseStream(s, autoOpen);
        s.getTracks().forEach((t) => (t.enabled = true));
        video.current.srcObject = s;
        await video.current.play().catch(() => undefined);
        raf = requestAnimationFrame(tick);
      })
      .catch((err: Error) => {
        setError(
          err.name === "NotAllowedError"
            ? "Accès à la caméra refusé. Autorisez-le dans les réglages du navigateur, ou tapez le code."
            : "Caméra indisponible sur cet appareil. Tapez le code de la carte.",
        );
        setOpen(false);
      });

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      releaseStream(stream, autoOpen);
    };
  }, [open, autoOpen]);

  if (!open) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (!navigator.mediaDevices) {
              setError("Caméra indisponible ici (le site doit être ouvert en https). Tapez le code de la carte.");
              return;
            }
            setError("");
            setOpen(true);
          }}
          className="flex h-[56px] w-full items-center justify-center gap-[8px] rounded-[18px] bg-bordeaux text-[16px] font-semibold text-cream hover:bg-bordeaux/90"
        >
          <Camera className="size-[20px]" /> Scanner la carte du client
        </button>
        {error && <p className="mt-[8px] text-[13px] font-semibold text-bordeaux">{error}</p>}
      </>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[20px] bg-ink">
      <video ref={video} playsInline muted className="aspect-square w-full object-cover" />
      {/* Aiming frame */}
      <div className="pointer-events-none absolute inset-[18%] rounded-[22px] border-[3px] border-cream/90 shadow-[0_0_0_999px_rgba(32,30,29,0.35)]" />
      <p className="absolute inset-x-0 bottom-[12px] text-center text-[13px] font-semibold text-cream">Visez le QR code de la carte</p>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Fermer la caméra"
        className="absolute top-[10px] right-[10px] flex size-[36px] items-center justify-center rounded-full bg-cream/90 text-ink"
      >
        <X className="size-[18px]" />
      </button>
    </div>
  );
}
