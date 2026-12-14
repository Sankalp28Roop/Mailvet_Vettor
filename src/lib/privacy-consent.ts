export type ConsentStatus = "accepted" | "rejected" | "unset";

export interface PrivacyConsentState {
  status: ConsentStatus;
  analyticsEnabled: boolean;
  sessionReplayEnabled: false; // Always OFF (CIPA compliance)
  maskAllInputs: true;
  maskText: true;
  isMinorLocked: boolean;
  updatedAt: string | null;
}

const CONSENT_STORAGE_KEY = "mailvet_privacy_consent_v1";
export const CONSENT_CHANGED_EVENT = "mailvet-privacy-consent-changed";

export const DEFAULT_PRIVACY_CONSENT: PrivacyConsentState = {
  status: "unset",
  analyticsEnabled: false,
  sessionReplayEnabled: false,
  maskAllInputs: true,
  maskText: true,
  isMinorLocked: false,
  updatedAt: null,
};

export function loadPrivacyConsent(): PrivacyConsentState {
  if (typeof window === "undefined") return DEFAULT_PRIVACY_CONSENT;
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_PRIVACY_CONSENT;
    const parsed = JSON.parse(raw) as Partial<PrivacyConsentState>;
    const isMinorLocked = Boolean(parsed.isMinorLocked);
    const status: ConsentStatus =
      parsed.status === "accepted" || parsed.status === "rejected"
        ? parsed.status
        : "unset";

    return {
      status,
      analyticsEnabled:
        !isMinorLocked && status === "accepted" && Boolean(parsed.analyticsEnabled),
      sessionReplayEnabled: false,
      maskAllInputs: true,
      maskText: true,
      isMinorLocked,
      updatedAt: parsed.updatedAt ?? null,
    };
  } catch {
    return DEFAULT_PRIVACY_CONSENT;
  }
}

export function savePrivacyConsent(
  status: Exclude<ConsentStatus, "unset">,
  options?: { analyticsEnabled?: boolean; isMinorLocked?: boolean }
): PrivacyConsentState {
  const existing = loadPrivacyConsent();
  const isMinorLocked = options?.isMinorLocked ?? existing.isMinorLocked;
  const analyticsEnabled =
    !isMinorLocked &&
    status === "accepted" &&
    (options?.analyticsEnabled ?? true);

  const next: PrivacyConsentState = {
    status,
    analyticsEnabled,
    sessionReplayEnabled: false,
    maskAllInputs: true,
    maskText: true,
    isMinorLocked,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function lockMinorTracking(): PrivacyConsentState {
  return savePrivacyConsent("rejected", {
    analyticsEnabled: false,
    isMinorLocked: true,
  });
}
