import { NextRequest, NextResponse } from "next/server";
import {
  getStudentRoadmaps,
  saveStudentRoadmaps,
  type StudentRoadmap,
  type TopicLesson,
  type TopicStatus,
} from "@/lib/roadmap-store";
import { getStudentFromRequest } from "@/lib/student-auth";

export async function GET(req: NextRequest) {
  const student = getStudentFromRequest(req);
  if (!student) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const roadmaps = await getStudentRoadmaps(student.id);
  return NextResponse.json({ roadmaps });
}

export async function POST(req: NextRequest) {
  const student = getStudentFromRequest(req);
  if (!student) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      roadmap?: StudentRoadmap;
      roadmapId?: string;
      topicId?: string;
      status?: TopicStatus;
      lesson?: TopicLesson;
    };

    const existing = await getStudentRoadmaps(student.id);

    // Case 1: Upsert a full roadmap
    if (body.roadmap) {
      const incoming = body.roadmap;
      const filtered = existing.filter((r) => r.id !== incoming.id);
      const updated = await saveStudentRoadmaps(student.id, [
        incoming,
        ...filtered,
      ]);
      return NextResponse.json({ roadmaps: updated });
    }

    // Case 2: Update a single topic's status or cached lesson
    if (body.roadmapId && body.topicId && (body.status || body.lesson)) {
      const now = new Date().toISOString();
      const updatedList = existing.map((rm) => {
        if (rm.id !== body.roadmapId) return rm;
        return {
          ...rm,
          updatedAt: now,
          topics: rm.topics.map((t) =>
            t.id === body.topicId
              ? {
                  ...t,
                  ...(body.status ? { status: body.status } : {}),
                  ...(body.lesson ? { lesson: body.lesson } : {}),
                  updatedAt: now,
                }
              : t
          ),
        };
      });
      const saved = await saveStudentRoadmaps(student.id, updatedList);
      return NextResponse.json({ roadmaps: saved });
    }

    return NextResponse.json(
      { error: "Invalid roadmap progress payload." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to save roadmap progress." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const student = getStudentFromRequest(req);
  if (!student) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing roadmap id." }, { status: 400 });
  }
  const existing = await getStudentRoadmaps(student.id);
  const updated = await saveStudentRoadmaps(
    student.id,
    existing.filter((r) => r.id !== id)
  );
  return NextResponse.json({ roadmaps: updated });
}
