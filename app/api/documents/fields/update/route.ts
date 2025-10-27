import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { documentId, fields } = await req.json();

  const updates = await Promise.all(
    fields.map((f: any) =>
      prisma.documentField.update({
        where: { id: f.id },
        data: {
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
          signerId: f.signerId,
          label: f.label,
        },
      })
    )
  );

  return NextResponse.json({ success: true, updated: updates });
}
