import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NotificationType } from "@prisma/client";
import { createNotification } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";
import {
  renderEnterpriseRequestConfirmation,
  renderEnterpriseRequestAdminNotification,
} from "@/lib/email-templates";

const ERROR_MESSAGE = "Enterprise licensing is only available for teams with 25 or more users.";
const MIN_REQUIRED_TEAM_SIZE = 25;

type ValidationResult = { valid: boolean; error?: string };

async function generateUniqueCustomerRequestId(): Promise<string> {
  let customerRequestId: string;
  let isUnique = false;
  let attempts = 0;
  const maxAttempts = 10;

  while (!isUnique && attempts < maxAttempts) {
    customerRequestId = Math.floor(100000 + Math.random() * 900000).toString();

    const existing = await prisma.enterpriseRequests.findUnique({
      where: { customerRequestId },
    });

    if (!existing) {
      isUnique = true;
    } else {
      attempts++;
    }
  }

  if (!isUnique) {
    throw new Error("Failed to generate unique CustomerRequestId after multiple attempts");
  }

  return customerRequestId!;
}

function validateTeamSize(teamSizeRange: unknown): ValidationResult {
  if (teamSizeRange === null || teamSizeRange === undefined || teamSizeRange === "") {
    return { valid: false, error: "Team size is required" };
  }

  const teamSizeNum = parseInt(teamSizeRange as string, 10);
  
  if (isNaN(teamSizeNum) || teamSizeNum <= MIN_REQUIRED_TEAM_SIZE) {
    return { valid: false, error: ERROR_MESSAGE };
  }

  return { valid: true };
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id || null;
    const userEmail = session?.user?.email || null;

    if (!userId || !userEmail) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { companyName, contactName, email, teamSizeRange, message } =
      await request.json();

    const teamSizeValidation = validateTeamSize(teamSizeRange);
    if (!teamSizeValidation.valid) {
      return NextResponse.json(
        { error: teamSizeValidation.error },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "User with current email already exists. Please use a different email." },
        { status: 400 }
      );
    }

    const existingRequest = await prisma.enterpriseRequests.findFirst({
      where: {
        contactEmail: email.toLowerCase(),
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    let entReq;
    let isUpdate = false;

    if (existingRequest) {
      isUpdate = true;
      const customerRequestId = existingRequest.customerRequestId || await generateUniqueCustomerRequestId();
      
      entReq = await prisma.enterpriseRequests.update({
        where: { id: existingRequest.id },
        data: {
          customerRequestId,
          companyName,
          contactName,
          contactEmail: email,
          teamSize: teamSizeRange,
          message,
          submitter: userId,
          status: 'PENDING',
          updatedAt: new Date(),
        },
      });
    } else {
      // Create new request
      const customerRequestId = await generateUniqueCustomerRequestId();
      
      entReq = await prisma.enterpriseRequests.create({
        data: {
          customerRequestId,
          companyName,
          contactName,
          contactEmail: email,
          teamSize: teamSizeRange,
          message,
          submitter: userId,
        },
      });
    }

    await prisma.enterpriseAuditLog.create({
      data: {
        requestId: entReq.id,
        action: isUpdate ? "UPDATED" : "SUBMITTED",
        userId,
      },
    });

    const notifType =
      (NotificationType as any).OTHER || NotificationType.REMINDER;

    await createNotification(
      userEmail,
      "Enterprise Contact Request Submitted",
      "Your enterprise contact request has been received. We will get back to you shortly.",
      notifType
    );

    if (email !== userEmail) {
      await createNotification(
        email,
        "Enterprise Contact Request Submitted",
        "Your enterprise contact request has been received. We will get back to you shortly.",
        notifType
      );
    }

    if (process.env.REPLY_EMAIL) {
      await createNotification(
        process.env.REPLY_EMAIL,
        "Enterprise Contact Request Received",
        "A new enterprise contact request has been submitted. Please review it in the admin panel.",
        notifType,
        undefined,
        undefined,
        `${process.env.NEXTAUTH_URL ?? ""}/admin/enterprises/requests`
      );
    }

    try {
      const confirmationEmailTemplate = renderEnterpriseRequestConfirmation({
        customerRequestId: entReq.customerRequestId || "N/A",
        contactName: contactName || "there",
        companyName,
        email,
        teamSizeRange,
        message,
      });

      const emailSubject = isUpdate 
        ? "Your Enterprise Request Has Been Updated"
        : "Your Enterprise Request Has Been Received";

      await sendEmail(
        email,
        emailSubject,
        confirmationEmailTemplate
      );
    } catch (e) {
      console.error("Failed to send confirmation email:", e);
    }

    // Send notification email to admin
    if (process.env.REPLY_EMAIL) {
      try {
        const adminNotificationEmailTemplate = renderEnterpriseRequestAdminNotification({
          customerRequestId: entReq.customerRequestId || customerRequestId,
          companyName,
          contactName,
          email,
          teamSizeRange,
          message,
        });

        await sendEmail(
          process.env.REPLY_EMAIL,
          "New Enterprise Contact Request",
          adminNotificationEmailTemplate
        );
        console.log("Admin notification email sent successfully to:", process.env.REPLY_EMAIL);
      } catch (e) {
        console.error("Failed to send admin notification email:", e);
      }
    } else {
      console.warn("REPLY_EMAIL not configured, skipping admin notification email");
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error processing enterprise contact request:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
