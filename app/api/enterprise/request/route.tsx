import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NotificationType, UserRole } from "@prisma/client";
import { createNotification } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";

const ERROR_MESSAGE = "Enterprise licensing is only available for teams with 25 or more users.";
const MIN_REQUIRED_TEAM_SIZE = 25;

type ValidationResult = { valid: boolean; error?: string };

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

    const entReq = await prisma.enterpriseRequests.create({
      data: {
        companyName,
        contactName,
        contactEmail: email,
        teamSize: teamSizeRange,
        message,
        submitter: userId,
      },
    });

    await prisma.enterpriseAuditLog.create({
      data: {
        requestId: entReq.id,
        action: "SUBMITTED",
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
      await sendEmail(
        email,
        "We received your enterprise inquiry",
        `
        <div style="font-family: Arial, sans-serif; font-size:14px; color:#111;">
          <p>Hi ${contactName || "there"},</p>
          <p>Thanks for contacting us about enterprise access for <strong>${companyName}</strong>.</p>
          <p>Our team will review your request and reach out shortly.</p>
          <hr/>
          <p>Submitted details:</p>
          <ul>
            <li>Company: ${companyName}</li>
            <li>Contact: ${contactName}</li>
            <li>Email: ${email}</li>
            <li>Team size: ${teamSizeRange}</li>
          </ul>
          <p>Message:</p>
          <blockquote style="border-left:4px solid #e5e7eb; margin:0; padding-left:12px; color:#444;">
            ${message || "(no message)"}
          </blockquote>
        </div>
      `
      );
    } catch (e) {
      console.error("Failed to send confirmation email:", e);
    }

    // Send notification email to admin
    if (process.env.REPLY_EMAIL) {
      try {
        await sendEmail(
          process.env.REPLY_EMAIL,
          "New Enterprise Contact Request",
          `
          <div style="font-family: Arial, sans-serif; font-size:14px; color:#111;">
            <p>A new enterprise request was submitted.</p>
            <ul>
              <li>Company: ${companyName}</li>
              <li>Contact: ${contactName}</li>
              <li>Email: ${email}</li>
              <li>Team size: ${teamSizeRange}</li>
            </ul>
            <p>Message:</p>
            <blockquote style="border-left:4px solid #e5e7eb; margin:0; padding-left:12px; color:#444;">
              ${message || "(no message)"}
            </blockquote>
            <p style="margin-top:12px;">
              <a href="${
                process.env.NEXTAUTH_URL ?? ""
              }/admin/enterprises/requests" target="_blank">
                View requests in admin
              </a>
            </p>
          </div>
        `
        );
        console.log("Admin notification email sent successfully to:", process.env.REPLY_EMAIL);
      } catch (e) {
        console.error("Failed to send admin notification email:", e);
        // Don't fail the request if email fails, but log it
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
