import { NextRequest, NextResponse } from "next/server";
import { fetchAggregatedJobs } from "@/lib/job-sources";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      query?: unknown;
    };

    const rawQuery =
      typeof body.query === "string" ? body.query.trim() : "Software Engineer";
    // Strictly sanitize to generic role keywords only (zero PII)
    const safeQuery =
      rawQuery.replace(/[^a-zA-Z0-9\s/-]/g, "").slice(0, 60) ||
      "Software Engineer";

    const userJSearchKey =
      request.headers.get("x-jsearch-api-key")?.trim() || undefined;

    const { listings, sourcesUsed } = await fetchAggregatedJobs(
      safeQuery,
      userJSearchKey
    );
    return NextResponse.json({ listings, sourcesUsed });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch public job feed.",
      },
      { status: 500 }
    );
  }
}
