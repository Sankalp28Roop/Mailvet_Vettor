import { NextRequest, NextResponse } from "next/server";
import {
  clearEntitlementCookie,
  getEntitlementContext,
} from "@/lib/entitlements";

export async function GET(request: NextRequest) {
  const context = getEntitlementContext(request);
  const demoMode = process.env.PAYMENT_DEMO_MODE === "true";
  return NextResponse.json({
    ...context,
    freeAnalysesRemaining: Number.isFinite(context.freeAnalysesRemaining)
      ? context.freeAnalysesRemaining
      : null,
    freeTailorRemaining: Number.isFinite(context.freeTailorRemaining)
      ? context.freeTailorRemaining
      : null,
    demoMode,
  });
}

export async function DELETE() {
  const response = NextResponse.json({ cleared: true });
  clearEntitlementCookie(response);
  return response;
}
