// MailVet Browser Privacy & Consent Helper (CIPA / GDPR / DPDP compliant)
// Session replay is permanently disabled; optional analytics require explicit opt-in
// and are strictly blocked for users under 18.
(function (globalScope) {
  var KEY = "mailvet_privacy_consent_v1";

  function getConsent() {
    try {
      var raw = globalScope.localStorage.getItem(KEY);
      if (!raw) {
        return {
          status: "unset",
          analyticsEnabled: false,
          sessionReplayEnabled: false,
          maskAllInputs: true,
          maskText: true,
          isMinorLocked: false,
        };
      }
      var parsed = JSON.parse(raw);
      return {
        status: parsed.status || "unset",
        analyticsEnabled:
          !parsed.isMinorLocked &&
          parsed.status === "accepted" &&
          Boolean(parsed.analyticsEnabled),
        sessionReplayEnabled: false,
        maskAllInputs: true,
        maskText: true,
        isMinorLocked: Boolean(parsed.isMinorLocked),
      };
    } catch {
      return {
        status: "unset",
        analyticsEnabled: false,
        sessionReplayEnabled: false,
        maskAllInputs: true,
        maskText: true,
        isMinorLocked: false,
      };
    }
  }

  globalScope.MailVetPrivacyConsent = {
    getConsent: getConsent,
    canLoadAnalytics: function () {
      var c = getConsent();
      return c.status === "accepted" && c.analyticsEnabled && !c.isMinorLocked;
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
