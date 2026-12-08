import { NextRequest, NextResponse } from "next/server";
import { PLAN_CATALOG } from "@/lib/entitlements";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      plan?: "sprint" | "pro";
      email?: string;
    };

    const planId = body.plan;
    const email = (body.email ?? "").trim();

    if (planId !== "sprint" && planId !== "pro") {
      return NextResponse.json(
        { error: "Invalid plan selected. Choose 'sprint' or 'pro'." },
        { status: 400 }
      );
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address for your receipt." },
        { status: 400 }
      );
    }

    const plan = PLAN_CATALOG[planId];
    const isDemoMode = process.env.PAYMENT_DEMO_MODE === "true";
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (isDemoMode || (!keyId && !keySecret && isDemoMode)) {
      return NextResponse.json({
        demoMode: true,
        orderId: `order_demo_${Date.now()}`,
        amount: plan.amountPaise,
        currency: "INR",
        plan: plan.id,
        planName: plan.name,
        email,
      });
    }

    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          error:
            "Razorpay keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or enable PAYMENT_DEMO_MODE=true in .env.local.",
        },
        { status: 500 }
      );
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: plan.amountPaise,
        currency: "INR",
        receipt: `mailvet_${plan.id}_${Date.now()}`,
        notes: {
          plan: plan.id,
          email,
        },
      }),
    });

    const rzpData = (await rzpRes.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };

    if (!rzpRes.ok || !rzpData.id) {
      return NextResponse.json(
        {
          error:
            rzpData.error?.description || "Failed to create Razorpay order.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      demoMode: false,
      keyId,
      orderId: rzpData.id,
      amount: rzpData.amount ?? plan.amountPaise,
      currency: rzpData.currency ?? "INR",
      plan: plan.id,
      planName: plan.name,
      email,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Order creation failed.",
      },
      { status: 500 }
    );
  }
}
