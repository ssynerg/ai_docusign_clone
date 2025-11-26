import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { NotificationType } from "@prisma/client";
import crypto from "crypto";
import { createNotification } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";
import { renderSignatureRequest } from "@/lib/email-templates";

export async function POST(req: Request) {
  try {
    const { documentId, signers, signingOrder = "PARALLEL" } = await req.json();

    // Validate request body
    if (!documentId || !Array.isArray(signers) || signers.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid request data" },
        { status: 400 }
      );
    }

    // Get the document and update its signing order
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        sender: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    if (!document) {
      return NextResponse.json(
        { success: false, error: "Document not found" },
        { status: 404 }
      );
    }

    // Update document with signing order
    await prisma.document.update({
      where: { id: documentId },
      data: { signingOrder: signingOrder as "PARALLEL" | "SEQUENTIAL" },
    });

    // Check if we have ANY email configuration (OAuth OR simple SMTP)
    const hasOAuth = process.env.GOOGLE_CLIENT_ID && 
                     process.env.GOOGLE_CLIENT_SECRET && 
                     process.env.GOOGLE_REFRESH_TOKEN;
    const hasSimpleSMTP = process.env.EMAIL_USER && process.env.EMAIL_PASS;

    if (!hasOAuth && !hasSimpleSMTP) {
      console.error("Missing email credentials (need OAuth OR simple SMTP)");
      return NextResponse.json(
        { success: false, error: "Email credentials not configured" },
        { status: 500 }
      );
    }
    
    console.log(`Email config: ${hasOAuth ? 'OAuth2' : 'Simple SMTP'} mode enabled`);

    let signerCount = 0;
    const createdSigners: any[] = [];

    // Loop through signers and create database records for all
    for (let i = 0; i < signers.length; i++) {
      const signer = signers[i];
      if (!signer.email) continue;

      // Generate a unique secure token for each signer
      const token = crypto.randomBytes(20).toString("hex");
      
      // Set token expiry (30 days from now)
      const tokenExpiresAt = new Date();
      tokenExpiresAt.setDate(tokenExpiresAt.getDate() + 30);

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
        createdSigners.push({
          id: existingSigner.id,
          email: existingSigner.email,
          name: existingSigner.name,
        });
        continue; // Skip this signer and move to next
      }

      // Look for existing user with this email
      const existingUser = await prisma.user.findUnique({
        where: { email: signer.email },
        select: { id: true }
      });

      try {
        // Create signer entry in database with all required fields
        const documentSigner = await prisma.documentSigner.create({
          data: {
            documentId: documentId,
            userId: existingUser?.id, // Will be null if no user found
            name: signer.name || "",
            email: signer.email,
            token,
            tokenExpiresAt, // Set token expiry
            status: "PENDING",
            order: i + 1, // Set order based on position in array (1-indexed)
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

        // Send email invitation based on signing order
        const shouldSendEmail = signingOrder === "PARALLEL" || i === 0; // Send to all if parallel, only first if sequential

        if (shouldSendEmail) {
          const signLink = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/sign/${token}`;
          console.log(`Sending email to ${signer.email} → ${signLink}`);

          // Generate professional email using template
          const emailHtml = renderSignatureRequest({
            signerName: signer.name || signer.email,
            documentTitle: document.title,
            senderName: document.sender?.name || undefined,
            signLink,
            isSequential: signingOrder === "SEQUENTIAL",
            isFirstSigner: i === 0,
            dueDate: document.deadline || undefined,
          });

          // Send the invite email
          const emailRes = await sendEmail(
            signer.email,
            `Signature Request – ${document.title}`,
            emailHtml,
          );

          if (!emailRes.success) {
            console.error(`Failed to send email to ${signer.email}:`, emailRes.messageId);
          } else {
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
        } else {
          console.log(`Skipping email for ${signer.email} (sequential signing, not first signer)`);
        }
      } catch (error: any) {
        // Handle unique constraint violation or other database errors
        if (error.code === 'P2002') {
          console.log(`Duplicate signer detected: ${signer.email} for document ${documentId}`);
          continue; // Skip this signer and move to next
        }
        throw error; // Re-throw other errors
      }
    }

    // Update document status to SENT
    await prisma.document.update({
      where: { id: documentId },
      data: { status: "SENT" },
    });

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
