import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import nodemailer from "nodemailer";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const { documentId, signers } = await req.json();

    for (const signer of signers) {
      // Generate a secure token for each signer
      const token = crypto.randomBytes(20).toString("hex");

      // Create a signer record in the database
      await prisma.documentSigner.create({
        data: {
          documentId,
          name: signer.name,
          email: signer.email,
          token,
        },
      });

      // Create the unique signing link
      const signLink = `${process.env.NEXT_PUBLIC_APP_URL}/sign/${token}`;

      // Configure mail transport (using Gmail app password)
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      // Send the signing invite
      await transporter.sendMail({
        from: `"SynergySign" <${process.env.EMAIL_USER}>`,
        to: signer.email,
        subject: "Signature Request - SynergySign",
        html: `
          <p>Hi ${signer.name},</p>
          <p>You’ve been invited to sign a document on <b>SynergySign</b>.</p>
          <p><a href="${signLink}" target="_blank">Click here to review and sign the document</a></p>
          <p>Thank you,<br/>SynergySign Team</p>
        `,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error sending invites:", error);
    return NextResponse.json(
      { success: false, error: "Failed to send invites" },
      { status: 500 }
    );
  }
}
