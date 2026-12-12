import { NextRequest, NextResponse } from "next/server";
import {
  clearStudentCookie,
  createStudentAccount,
  findStudentByEmail,
  getStudentFromRequest,
  setStudentCookie,
  verifyPassword,
} from "@/lib/student-auth";

export async function GET(req: NextRequest) {
  const student = getStudentFromRequest(req);
  return NextResponse.json({ student });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "login" | "register" | "logout";
      email?: string;
      name?: string;
      password?: string;
    };

    if (body.action === "logout") {
      const res = NextResponse.json({ student: null });
      clearStudentCookie(res);
      return res;
    }

    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const name = (body.name ?? "").trim();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    if (body.action === "register") {
      const existing = await findStudentByEmail(email);
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }
      const created = await createStudentAccount(email, name, password);
      const publicStudent = {
        id: created.id,
        email: created.email,
        name: created.name,
      };
      const res = NextResponse.json({ student: publicStudent }, { status: 201 });
      setStudentCookie(res, publicStudent);
      return res;
    }

    // Default: login
    const existing = await findStudentByEmail(email);
    if (!existing || !verifyPassword(password, existing.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const publicStudent = {
      id: existing.id,
      email: existing.email,
      name: existing.name,
    };
    const res = NextResponse.json({ student: publicStudent });
    setStudentCookie(res, publicStudent);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Authentication request failed." },
      { status: 400 }
    );
  }
}
