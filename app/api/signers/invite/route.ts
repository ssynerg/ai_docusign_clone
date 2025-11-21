import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { NotificationType } from "@prisma/client";
import crypto from "crypto";
import { createNotification } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";

export async function POST(req: Request) {
  try {
    const { documentId, signers } = await req.json();

    // Validate request body
    if (!documentId || !Array.isArray(signers) || signers.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid request data" },
        { status: 400 }
      );
    }

    // Check environment variables
    if (!process.env.GOOGLE_USER_EMAIL || !process.env.GOOGLE_CLIENT_ID ||
        !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REFRESH_TOKEN) {
      console.error("Missing Google email or OAuth credentials in environment variables.");
      return NextResponse.json(
        { success: false, error: "Email credentials not configured" },
        { status: 500 }
      );
    }

    let signerCount = 0;
    const createdSigners: any[] = [];

    // Loop through signers and send emails
    for (const signer of signers) {
      if (!signer.email) continue;

      // Generate a unique secure token for each signer
      const token = crypto.randomBytes(20).toString("hex");

      // Check if this signer is already invited to this document
      const existingSigner = await prisma.documentSigner.findUnique({
        where: {
          documentId_email: {
            documentId,
            email: signer.email
          }
        }
      });

      if (existingSigner) {
        console.log(`Signer ${signer.email} already invited to document ${documentId}`);
        continue; // Skip this signer and move to next
      }

      // Look for existing user with this email
      const existingUser = await prisma.user.findUnique({
        where: { email: signer.email },
        select: { id: true }
      });

      try {
        // Create signer entry in database with all required fields
        // TODO: Where there is no existing user, will need to update record once they sign up
        const documentSigner = await prisma.documentSigner.create({
          data: {
            documentId: documentId,
            userId: existingUser?.id, // Will be null if no user found
            name: signer.name || "",
            email: signer.email,
            token,
            status: "PENDING",
            order: 0, // Default to 0 for parallel signing
            createdAt: new Date(),
            updatedAt: new Date()
          },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true
              }
            }
          }
        });

        createdSigners.push({
          id: documentSigner.id,
          email: documentSigner.email,
          name: documentSigner.name,
        });
      } catch (error: any) {
        // Handle unique constraint violation or other database errors
        if (error.code === 'P2002') {
          console.log(`Duplicate signer detected: ${signer.email} for document ${documentId}`);
          continue; // Skip this signer and move to next
        }
        throw error; // Re-throw other errors
      }

      const signLink = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/sign/${token}`;
      console.log(`Sending email to ${signer.email} → ${signLink}`);

      // Send the invite email
      const emailRes = await sendEmail(
        signer.email,
        `Signature Request – ${signer.name || "Document Signer"}`,
        `
          <p>Hi ${signer.name || "there"},</p>
          <p>You’ve been invited to sign a document on <b>SynergySign</b>.</p>
          <p><a href="${signLink}" target="_blank">Click here to review and sign the document</a>.</p>
          <p>Thank you,<br/>SynergySign Team</p>
        `,
      );

      if (!emailRes.success) {
        console.error(`Failed to send email to ${signer.email}:`, emailRes.messageId);
        continue;
      }

      signerCount++;

      createNotification(
        signer.email,
        "Signature requested",
        "You have been invited to sign a document.",
        NotificationType.SIGNATURE_REQUESTED,
        existingUser?.id ?? undefined,
        documentId,
        signLink
      );
    }

    return NextResponse.json({
      signersInvited: signerCount,
      signers: createdSigners,
      success: true });
  } catch (error: any) {
    console.error("Error sending invites:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to send invites" },
      { status: 500 }
    );
  }
}
