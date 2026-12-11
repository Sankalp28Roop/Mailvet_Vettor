"use client";

import {
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { compareFacesClient } from "@/lib/face-verify";
import type { LocalFaceVerification } from "@/lib/local-vault";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".webp"];

interface PhotoVerifyPanelProps {
  photoDataUrl: string;
  onPhotoChange: (dataUrl: string, fileName?: string | null) => void;
  verification: LocalFaceVerification | null;
  onVerificationChange: (val: LocalFaceVerification | null) => void;
}

export function PhotoVerifyPanel({
  photoDataUrl,
  onPhotoChange,
  verification,
  onVerificationChange,
}: PhotoVerifyPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [mismatchState, setMismatchState] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const handlePhotoFile = (file: File) => {
    setPanelError(null);
    setMismatchState(false);
    const lower = file.name.toLowerCase();
    if (!ALLOWED_EXT.some((ext) => lower.endsWith(ext))) {
      setPanelError(
        "Unsupported image format. Please upload a .jpg, .png, or .webp file."
      );
      return;
    }
    if (file.size === 0) {
      setPanelError("The selected photograph is empty.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPanelError("Photograph exceeds the 2 MB size limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onPhotoChange(reader.result, file.name);
        onVerificationChange(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const openWebcam = async () => {
    setPanelError(null);
    setMismatchState(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setPanelError(
        "Webcam API is not supported in this browser or requires HTTPS / localhost."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setPanelError(
        "Camera permission was denied or no webcam was found. Allow camera access to verify your identity locally."
      );
      stopCamera();
    }
  };

  const captureAndVerify = async () => {
    if (!videoRef.current || !photoDataUrl) return;
    setPanelError(null);
    setIsVerifying(true);

    try {
      const video = videoRef.current;
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const captureDataUrl = canvas.toDataURL("image/jpeg", 0.92);

      // Immediately stop camera stream after capture
      stopCamera();

      const res = await compareFacesClient(photoDataUrl, captureDataUrl, 0.55);

      if (res.verified) {
        setMismatchState(false);
        onVerificationChange({
          verified: true,
          confidencePercent: res.confidencePercent,
          descriptor: res.descriptor,
          verifiedAt: new Date().toISOString(),
        });
      } else {
        setMismatchState(true);
        onVerificationChange(null);
      }
    } catch (err) {
      stopCamera();
      setPanelError(
        err instanceof Error ? err.message : "Face verification failed."
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <section className="flex flex-col rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-2xl shadow-black/40 transition hover:border-[#E5C158]/35 sm:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              Panel 3 — Candidate Photograph &amp; Webcam Verification
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              Processed 100% locally in your browser — never uploaded to any
              server.
            </p>
          </div>
        </div>

        {/* Status Badge */}
        {verification?.verified ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Identity Verified Locally ({verification.confidencePercent}%)
          </span>
        ) : mismatchState ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-950/40 px-3 py-1 text-xs font-semibold text-rose-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            Face Mismatch — Pro Access Locked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C158]/35 bg-[#141417] px-3 py-1 text-xs font-medium text-[#E5C158]">
            Pending Verification
          </span>
        )}
      </div>

      {/* Inline Webcam Box */}
      {cameraOpen ? (
        <div className="flex flex-col items-center rounded-xl border border-[#E5C158]/40 bg-[#141417] p-4">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="aspect-video w-full max-w-sm rounded-xl border border-[#26262B] bg-black object-cover"
          />
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void captureAndVerify()}
              disabled={isVerifying}
              className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs font-semibold text-[#09090B] transition disabled:opacity-60"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Matching Face Locally...
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5" />
                  Capture &amp; Verify
                </>
              )}
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2 text-xs font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
            >
              Cancel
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
            if (f) handlePhotoFile(f);
          }}
          onClick={() => {
            if (!photoDataUrl) fileInputRef.current?.click();
          }}
          className={`flex min-h-[210px] flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
            isDragging
              ? "border-[#E5C158]/60 bg-[#18181B]"
              : photoDataUrl
                ? "border-[#26262B] bg-[#141417]"
                : "cursor-pointer border-[#2A2A30] bg-[#141417] hover:border-[#E5C158]/35"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handlePhotoFile(f);
              e.target.value = "";
            }}
          />

          {photoDataUrl ? (
            <div className="flex w-full flex-col items-center gap-3.5 sm:flex-row sm:justify-between">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoDataUrl}
                  alt="Candidate Photograph"
                  className="h-28 w-28 rounded-xl border border-[#E5C158]/35 bg-black object-cover"
                />
                <div className="text-left">
                  <p className="text-sm sm:text-[15px] font-medium text-[#FAFAFA]">
                    Candidate Photo Ready
                  </p>
                  <p className="mt-1 text-xs sm:text-sm text-[#A1A1AA]">
                    {verification?.verified
                      ? "Face descriptor bound to your local Pro session."
                      : "Verify live via webcam to bind Pro access to your face."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {mismatchState ? (
                  <button
                    type="button"
                    onClick={() => void openWebcam()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-950/50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Capture
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void openWebcam()}
                    disabled={isVerifying}
                    className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3.5 py-2 text-xs font-semibold text-[#09090B] transition disabled:opacity-60"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      <>
                        <Camera className="h-3.5 w-3.5" />
                        {verification?.verified
                          ? "Re-Verify Webcam"
                          : "Verify Live via Webcam"}
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onPhotoChange("", null);
                    onVerificationChange(null);
                    setMismatchState(false);
                    setPanelError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-2 text-xs font-medium text-[#A1A1AA] transition hover:border-rose-500/40 hover:text-rose-300"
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
                  Drop candidate photograph, or{" "}
                  <span className="text-[#E5C158] underline decoration-[#E5C158]/40 underline-offset-4">
                    browse
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Supports <span className="font-mono text-[#FAFAFA]">.jpg</span>,{" "}
                  <span className="font-mono text-[#FAFAFA]">.png</span>,{" "}
                  <span className="font-mono text-[#FAFAFA]">.webp</span> &bull;
                  Max 2 MB
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {!cameraOpen && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#26262B] bg-[#141417] px-4 py-3">
          <div className="text-xs sm:text-sm text-[#A1A1AA]">
            {photoDataUrl
              ? verification?.verified
                ? "Live webcam match confirmed."
                : "Ready for live webcam comparison."
              : "Step 1: Upload a photo above • Step 2: Verify live via webcam."}
          </div>
          <button
            type="button"
            onClick={() => {
              if (!photoDataUrl) {
                setPanelError(
                  "Please upload your candidate photograph above first, then click Verify Live via Webcam."
                );
                return;
              }
              void openWebcam();
            }}
            disabled={isVerifying}
            className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs sm:text-sm font-semibold text-[#09090B] transition disabled:opacity-60"
          >
            <Camera className="h-4 w-4" />
            {verification?.verified
              ? "Re-Verify via Webcam"
              : "Verify Live via Webcam"}
          </button>
        </div>
      )}

      {panelError && (
        <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-950/25 px-3 py-2 text-xs text-rose-200">
          {panelError}
        </p>
      )}
    </section>
  );
}
