// API endpoint for creating notifications

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NotificationStatus } from "@prisma/client";

export const dynamic = 'force-dynamic';

// Send later functionality can be added in the future but is not implemented yet
export async function POST(request: Request) {
  try {
    // Get the current user session securely (no email in body)
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse the request body
    const { email, subject, message, type, documentId, redirectURL } = await request.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    // Search for the user to see if they exist
    const user = await prisma.user.findUnique({
      where: { email },
    });

    // Create the notification in the database
    const notification = await prisma.notification.create({
      data: {
        email,
        userId: user ? user.id : null,
        subject,
        message,
        type,
        status: NotificationStatus.SENT, // Change in the future if implementing scheduled sending
        documentId,
        redirectURL,
      },
    });

    return NextResponse.json(notification);
  } catch (error) {
    console.error("Error creating notification:", error);
    return NextResponse.json({ error: "Failed to create notification" }, { status: 500 });
  }
}