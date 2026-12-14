import { NextRequest, NextResponse } from "next/server";
import { calculateAge, isMinor } from "@/lib/compliance";
import { sendComplianceEmail } from "@/lib/email-preferences";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  clearStudentCookie,
  createPendingParentConsent,
  createStudentAccount,
  findStudentByEmail,
  getStudentFromRequest,
  setStudentCookie,
  verifyPassword,
} from "@/lib/student-auth";

export async function GET(req: NextRequest) {
  const student = getStudentFromRequest(req);
  if (!student) {
    return NextResponse.json({ student: null });
  }
  const full = await findStudentByEmail(student.email);
  return NextResponse.json({
    student: {
      ...student,
      age_verified: full?.age_verified ?? false,
      parent_consent: full?.parent_consent ?? false,
      isMinor: full?.dob ? isMinor(full.dob) : false,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "login" | "register" | "logout";
      email?: string;
      name?: string;
      password?: string;
      dateOfBirth?: string;
      marketingOptIn?: boolean;
      parentName?: string;
      parentEmail?: string;
      parentPhone?: string;
    };

    if (body.action === "logout") {
      const res = NextResponse.json({ student: null });
      clearStudentCookie(res);
      return res;
    }

    // Rate limiting on login / signup endpoints
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(`auth:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many authentication attempts. Please retry in ${rate.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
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
      const dobRaw = (body.dateOfBirth ?? "").trim();
      const age = calculateAge(dobRaw);
      if (age === null) {
        return NextResponse.json(
          { error: "Please enter a valid Date of Birth for age verification." },
          { status: 400 }
        );
      }

      const existing = await findStudentByEmail(email);
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }

      if (isMinor(dobRaw)) {
        const parentName = (body.parentName ?? "").trim();
        const parentEmail = (body.parentEmail ?? "").trim().toLowerCase();
        const parentPhone = (body.parentPhone ?? "").trim();

        if (!parentName || !parentEmail.includes("@") || parentPhone.length < 7) {
          return NextResponse.json(
            {
              code: "PARENTAL_CONSENT_REQUIRED",
              error: "You need verifiable parental consent to continue.",
            },
            { status: 403 }
          );
        }

        if (parentEmail === email) {
          return NextResponse.json(
            {
              error:
                "Parent/Guardian email must be different from the student's email.",
            },
            { status: 400 }
          );
        }

        const pending = await createPendingParentConsent({
          childEmail: email,
          childName: name,
          password,
          dob: dobRaw,
          parentName,
          parentEmail,
          parentPhone,
        });

        const baseUrl =
          req.nextUrl.origin ||
          process.env.NEXT_PUBLIC_APP_URL?.trim() ||
          "https://mailvet-vettor.vercel.app";
        const consentUrl = `${baseUrl}/parent-consent?token=${encodeURIComponent(
          pending.token
        )}`;

        const mailResult = await sendComplianceEmail({
          to: parentEmail,
          subject: "MailVet — Verifiable Parental Consent Required",
          isMarketing: false,
          baseUrl,
          text: [
            `Hello ${parentName},`,
            "",
            `${pending.childName} (${pending.childEmail}) requested to create a MailVet student account.`,
            "Under India's DPDP Act 2023 (Section 9), verifiable parental consent is required for users under 18.",
            "",
            `Review & Approve or Reject here: ${consentUrl}`,
            "",
            "No tracking, targeted ads, or behavioral monitoring will ever be enabled on this account.",
          ].join("\n"),
        });

        return NextResponse.json(
          {
            pendingParentalConsent: true,
            emailSent: mailResult.sent,
            consentUrl: mailResult.sent ? undefined : consentUrl,
            message: mailResult.sent
              ? `Verification link sent to ${parentEmail}. Your account will be created once your parent approves.`
              : `Parental consent request created. Open the verification link below with your parent/guardian to approve.`,
          },
          { status: 202 }
        );
      }

      const created = await createStudentAccount(email, name, password, {
        dateOfBirth: dobRaw,
        ageVerified18Plus: true,
        marketingOptIn: Boolean(body.marketingOptIn),
      });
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
