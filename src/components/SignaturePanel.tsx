"use client";

import {
  Check,
  Eraser,
  PenTool,
  Sparkles,
  Undo2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";

const MAX_SIG_BYTES = 1 * 1024 * 1024; // 1 MB
const ALLOWED_EXT = [".png", ".jpg", ".jpeg", ".webp"];

interface SignaturePanelProps {
  signatureDataUrl: string;
  onSignatureChange: (dataUrl: string, mode?: "draw" | "upload") => void;
}

export function SignaturePanel({
  signatureDataUrl,
  onSignatureChange,
}: SignaturePanelProps) {
  const { t } = useAppLanguage();
  const [mode, setMode] = useState<"draw" | "upload">("draw");
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const strokesRef = useRef<ImageData[]>([]);

  const handleUploadFile = (file: File) => {
    setError(null);
    const lower = file.name.toLowerCase();
    if (!ALLOWED_EXT.some((ext) => lower.endsWith(ext))) {
      setError("Unsupported format. Upload .png, .jpg, or .webp (max 1 MB).");
      return;
    }
    if (file.size === 0) {
      setError("The selected signature file is empty.");
      return;
    }
    if (file.size > MAX_SIG_BYTES) {
      setError("Signature file exceeds the 1 MB size limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onSignatureChange(reader.result, "upload");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAutoCleanBackground = () => {
    if (!signatureDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const brightness = (r + g + b) / 3;
        // Convert light paper backgrounds to transparent and sharpen dark ink
        if (brightness > 195) {
          data[i + 3] = 0;
        } else {
          data[i] = 20;
          data[i + 1] = 20;
          data[i + 2] = 23;
          data[i + 3] = 255;
        }
      }
      ctx.putImageData(imageData, 0, 0);
      onSignatureChange(canvas.toDataURL("image/png"), "upload");
    };
    img.src = signatureDataUrl;
  };

  const getPointerPos = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    strokesRef.current.push(
      ctx.getImageData(0, 0, canvas.width, canvas.height)
    );
    isDrawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);

    const { x, y } = getPointerPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = "#FAFAFA";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getPointerPos(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const prev = strokesRef.current.pop();
    if (prev) {
      ctx.putImageData(prev, 0, 0);
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    strokesRef.current = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    onSignatureChange("", "draw");
  };

  const handleSaveCanvasSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Export dark-ink transparent PNG for light PDF/resume documents
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const srcCtx = canvas.getContext("2d");
    const dstCtx = exportCanvas.getContext("2d");
    if (!srcCtx || !dstCtx) return;

    const imgData = srcCtx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    let hasInk = false;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 10) {
        hasInk = true;
        // Convert crisp white canvas stroke to executive dark ink for PDF export
        d[i] = 15;
        d[i + 1] = 23;
        d[i + 2] = 42;
      }
    }
    if (!hasInk) {
      setError("Draw your signature on the pad before saving.");
      return;
    }
    setError(null);
    dstCtx.putImageData(imgData, 0, 0);
    onSignatureChange(exportCanvas.toDataURL("image/png"), "draw");
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <section className="flex flex-col rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-2xl shadow-black/40 transition hover:border-[#E5C158]/35 sm:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
            <PenTool className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              {t.panels.signatureTitle}
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {t.panels.signatureSub}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-[#26262B] bg-[#141417] p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("draw")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
              mode === "draw"
                ? "border border-[#E5C158]/40 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Draw Signature
          </button>
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
              mode === "upload"
                ? "border border-[#E5C158]/40 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Signature
          </button>
        </div>
      </div>

      {mode === "draw" ? (
        <div className="flex flex-1 flex-col">
          <canvas
            ref={canvasRef}
            width={560}
            height={170}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="h-[170px] w-full touch-none rounded-xl border border-[#2A2A30] bg-[#141417] cursor-crosshair"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
              >
                <Undo2 className="h-3.5 w-3.5 text-[#A1A1AA]" />
                Undo
              </button>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
              >
                <Eraser className="h-3.5 w-3.5 text-[#A1A1AA]" />
                Clear
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveCanvasSignature}
              className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-1.5 text-xs font-semibold text-[#09090B] transition"
            >
              {savedNotice ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Signature Saved
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Save Signature
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleUploadFile(f);
          }}
          onClick={() => {
            if (!signatureDataUrl) fileInputRef.current?.click();
          }}
          className={`flex min-h-[210px] flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
            isDragging
              ? "border-[#E5C158]/60 bg-[#18181B]"
              : signatureDataUrl
                ? "border-[#26262B] bg-[#141417]"
                : "cursor-pointer border-[#2A2A30] bg-[#141417] hover:border-[#E5C158]/35"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadFile(f);
              e.target.value = "";
            }}
          />

          {signatureDataUrl ? (
            <div className="flex w-full flex-col items-center gap-3">
              <div className="rounded-xl border border-[#26262B] bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={signatureDataUrl}
                  alt="Candidate Signature"
                  className="h-16 max-w-[240px] object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoCleanBackground}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#E5C158] transition hover:border-[#E5C158]"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Auto-Clean Background
                </button>
                <button
                  type="button"
                  onClick={() => onSignatureChange("", "upload")}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] hover:border-rose-500/40 hover:text-rose-300"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#26262B] bg-[#18181B] text-[#E5C158]">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-[#FAFAFA]">
                  Drop signature image, or{" "}
                  <span className="text-[#E5C158] underline decoration-[#E5C158]/40 underline-offset-4">
                    browse
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Supports <span className="font-mono text-[#FAFAFA]">.png</span>,{" "}
                  <span className="font-mono text-[#FAFAFA]">.jpg</span>,{" "}
                  <span className="font-mono text-[#FAFAFA]">.webp</span> &bull;
                  Max 1 MB
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {signatureDataUrl && mode === "draw" && (
        <div className="mt-2.5 flex items-center justify-between rounded-lg border border-[#26262B] bg-[#141417] px-3.5 py-2 text-xs text-[#A1A1AA]">
          <span>Saved PNG ready for resume &amp; application packets</span>
          <span className="text-emerald-400">Ready</span>
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-950/25 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}
    </section>
  );
}
