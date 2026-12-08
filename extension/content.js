function setNativeValue(el, value) {
  if (!el || !value) return false;
  const proto =
    el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor && descriptor.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function findMatchingInput(keywords) {
  const fields = Array.from(
    document.querySelectorAll("input:not([type=hidden]):not([type=file]), textarea")
  );
  for (const field of fields) {
    const labelText = field.labels?.[0]?.innerText || "";
    const haystack = [
      field.name,
      field.id,
      field.placeholder,
      field.getAttribute("aria-label"),
      labelText,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (keywords.some((kw) => haystack.includes(kw))) {
      return field;
    }
  }
  return null;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "MAILVET_AUTOFILL" || !message.bundle) {
    return;
  }

  const bundle = message.bundle;
  const candidate = bundle.candidate || {};
  let filledCount = 0;

  const mappings = [
    [["full name", "fullname", "name"], candidate.name],
    [["email", "e-mail"], candidate.email],
    [["phone", "mobile", "tel"], candidate.phone],
    [["linkedin"], candidate.linkedin],
    [["github", "portfolio", "website"], candidate.github],
    [
      ["cover", "why", "summary", "additional", "note", "message"],
      bundle.coverNote || bundle.tailoredSummary,
    ],
  ];

  for (const [keywords, value] of mappings) {
    if (!value) continue;
    const target = findMatchingInput(keywords);
    if (target && !target.value) {
      if (setNativeValue(target, value)) {
        filledCount += 1;
      }
    }
  }

  // Never auto-click Submit; pause for user confirmation.
  sendResponse({ filledCount });
});
