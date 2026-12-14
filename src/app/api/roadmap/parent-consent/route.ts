import { NextRequest, NextResponse } from "next/server";
import {
  decideParentConsent,
  getPendingParentConsent,
} from "@/lib/student-auth";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const record = await getPendingParentConsent(token);
  if (!record) {
    return NextResponse.json(
      { error: "Consent request not found or expired." },
      { status: 404 }
    );
  }
  return NextResponse.json({
    consent: {
      childName: record.childName,
      childEmail: record.childEmail,
      parentName: record.parentName,
      parentEmail: record.parentEmail,
      status: record.status,
      createdAt: record.createdAt,
      decidedAt: record.decidedAt,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      token?: string;
      decision?: "approve" | "reject";
    };
    if (!body.token || (body.decision !== "approve" && body.decision !== "reject")) {
      return NextResponse.json(
        { error: "Invalid consent decision." },
        { status: 400 }
      );
    }

    const { record, account } = await decideParentConsent(
      body.token,
      body.decision
    );
    if (!record) {
      return NextResponse.json(
        { error: "Consent request not found or expired." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      status: record.status,
      childEmail: record.childEmail,
      accountCreated: Boolean(account),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to process parental consent." },
      { status: 400 }
    );
  }
}
