import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  PLAN_CATALOG,
  saveEntitlement,
  setEntitlementCookie,
} from "@/lib/entitlements";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      plan?: "sprint" | "pro";
      email?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      demoMode?: boolean;
    };

    const planId = body.plan;
    const email = (body.email ?? "").trim();

    if (planId !== "sprint" && planId !== "pro") {
      return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email required." }, { status: 400 });
    }

    const isDemoEnv = process.env.PAYMENT_DEMO_MODE === "true";
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    let paymentId = body.razorpay_payment_id?.trim() || "";

    if (body.demoMode && isDemoEnv) {
      paymentId = paymentId || `pay_demo_${Date.now()}`;
    } else {
      if (!keySecret) {
        return NextResponse.json(
          { error: "RAZORPAY_KEY_SECRET is not configured." },
          { status: 500 }
        );
      }

      const orderId = body.razorpay_order_id?.trim() || "";
      const signature = body.razorpay_signature?.trim() || "";
      if (!orderId || !paymentId || !signature) {
        return NextResponse.json(
          { error: "Missing Razorpay payment verification fields." },
          { status: 400 }
        );
      }

      const expectedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      const sigBuf = Buffer.from(signature);
      const expBuf = Buffer.from(expectedSignature);
      if (
        sigBuf.length !== expBuf.length ||
        !crypto.timingSafeEqual(sigBuf, expBuf)
      ) {
        return NextResponse.json(
          { error: "Invalid Razorpay payment signature." },
          { status: 400 }
        );
      }
    }

    const plan = PLAN_CATALOG[planId];
    const expiresAt = new Date(
      Date.now() + plan.durationDays * 24 * 60 * 60 * 1000
    ).toISOString();

    saveEntitlement({
      email,
      plan: planId,
      expiresAt,
      razorpayPaymentId: paymentId,
      createdAt: new Date().toISOString(),
    });

    const response = NextResponse.json({
      verified: true,
      plan: planId,
      email,
      expiresAt,
      paymentId,
    });

    setEntitlementCookie(response, {
      email,
      plan: planId,
      expiresAt,
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Payment verification failed.",
      },
      { status: 500 }
    );
  }
}
