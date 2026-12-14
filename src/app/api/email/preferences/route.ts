import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateUnsubscribeRecord,
  markUnsubscribedByEmail,
  markUnsubscribedByToken,
  resubscribeEmail,
} from "@/lib/email-preferences";
import { findStudentByEmail } from "@/lib/student-auth";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!token) {
    return NextResponse.json(
      { error: "Missing unsubscribe token." },
      { status: 400 }
    );
  }
  const updated = await markUnsubscribedByToken(token);
  if (!updated) {
    return NextResponse.json(
      { error: "Invalid or expired unsubscribe token." },
      { status: 404 }
    );
  }
  return NextResponse.json({
    ok: true,
    email: updated.email,
    unsubscribed: true,
    message: `You have been unsubscribed (${updated.email}).`,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      subscribed?: boolean;
    };
    const email = (body.email ?? "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const record =
      body.subscribed === true
        ? await resubscribeEmail(email)
        : await markUnsubscribedByEmail(email);

    // Sync student marketingOptIn if account exists
    const student = await findStudentByEmail(email);
    if (student) {
      student.marketingOptIn = Boolean(body.subscribed);
    }

    const ensured = await getOrCreateUnsubscribeRecord(email);

    return NextResponse.json({
      ok: true,
      email: record.email,
      subscribed: !record.unsubscribed_at,
      token: ensured.token,
      message: record.unsubscribed_at
        ? `You have been unsubscribed (${record.email}).`
        : `${record.email} has been re-subscribed to optional study reminders.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update email preferences." },
      { status: 400 }
    );
  }
}
