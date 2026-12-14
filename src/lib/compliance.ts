export function calculateAge(dob: string): number | null {
  const trimmed = dob.trim();
  if (!trimmed) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;

  const today = new Date();
  let age = today.getUTCFullYear() - parsed.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - parsed.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getUTCDate() < parsed.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

/**
 * India DPDP Act 2023 (Section 9): Users under 18 are minors
 * and require verifiable parental consent before account creation or tracking.
 */
export function isMinor(dob: string): boolean {
  const age = calculateAge(dob);
  if (age === null) return true;
  return age < 18;
}
