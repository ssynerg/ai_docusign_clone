// API endpoint for retrieving notifications

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Get the current user session securely (no email in query params)
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch notifications for this user, ordered by creation date
    const RETENTION_DAYS = 30;
    const CUTOFF = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000); // RETENTION_DAYS ago

    // Show:
    //  - All unread (read: false)
    //  - Any read within last RETENTION_DAYS days
    const notifications = await prisma.notification.findMany({
      where: {
        email: session.user.email,
        OR: [
          { read: false }, // always include unread
          { read: true, createdAt: { gte: CUTOFF } }, // include recently read
        ],
      },
      orderBy: [
        { read: "asc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json(notifications);
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}