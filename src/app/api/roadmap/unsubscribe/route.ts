import { NextRequest, NextResponse } from "next/server";
import { unsubscribeStudentByEmail } from "@/lib/student-auth";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = (body.email ?? "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    await unsubscribeStudentByEmail(email);
    return NextResponse.json({
      ok: true,
      message: `${email} has been unsubscribed from all optional MailVet emails.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to process unsubscribe request." },
      { status: 400 }
    );
  }
}
