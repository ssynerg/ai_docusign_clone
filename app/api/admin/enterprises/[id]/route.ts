import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

// ✅ Next 16: context.params is now a Promise
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { isActive, customPricing, notes, contactEmail } = body;

    const enterprise = await prisma.enterpriseAccount.update({
      where: { id },
      data: {
        ...(isActive !== undefined && { isActive }),
        ...(customPricing !== undefined && { customPricing: String(customPricing) }),
        ...(notes !== undefined && { notes }),
        ...(contactEmail !== undefined && { contactEmail }),
      },
    });

    return NextResponse.json(enterprise);
  } catch (error) {
    console.error("Error updating enterprise:", error);
    return NextResponse.json(
      { error: "Failed to update enterprise" },
      { status: 500 }
    );
  }
}

// ✅ Match new handler signature for DELETE too
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.user.updateMany({
      where: { enterpriseId: id },
      data: { enterpriseId: null },
    });

    await prisma.enterpriseAccount.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting enterprise:", error);
    return NextResponse.json(
      { error: "Failed to delete enterprise" },
      { status: 500 }
    );
  }
}