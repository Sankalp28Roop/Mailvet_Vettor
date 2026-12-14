import { NextRequest, NextResponse } from "next/server";
import { getStudentRoadmaps, saveStudentRoadmaps } from "@/lib/roadmap-store";
import {
  clearStudentCookie,
  deleteStudentAccount,
  findStudentByEmail,
  getStudentFromRequest,
} from "@/lib/student-auth";

export async function GET(req: NextRequest) {
  const student = getStudentFromRequest(req);
  if (!student) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const [account, roadmaps] = await Promise.all([
    findStudentByEmail(student.email),
    getStudentRoadmaps(student.id),
  ]);

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    account: account
      ? {
          id: account.id,
          email: account.email,
          name: account.name,
          dob: account.dob ?? account.dateOfBirth ?? null,
          age_verified: Boolean(account.age_verified),
          parent_consent: Boolean(account.parent_consent),
          parent_email: account.parent_email ?? null,
          consent_timestamp: account.consent_timestamp ?? null,
          marketingOptIn: Boolean(account.marketingOptIn),
          createdAt: account.createdAt,
        }
      : student,
    roadmaps,
  });
}

export async function DELETE(req: NextRequest) {
  const student = getStudentFromRequest(req);
  if (!student) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  await saveStudentRoadmaps(student.id, []);
  await deleteStudentAccount(student.email);

  const res = NextResponse.json({ deleted: true });
  clearStudentCookie(res);
  return res;
}
