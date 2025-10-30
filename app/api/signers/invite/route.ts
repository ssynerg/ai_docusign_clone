import { NextResponse } from "next/server";
import { prisma } from "@/lib/db"; // or "@/lib/prisma" if that’s what your project uses
import nodemailer from "nodemailer";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const { documentId, signers } = await req.json();

    if (!documentId || !Array.isArray(signers) || signers.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing or invalid request data" },
        { status: 400 }
      );
    }

    // configure mail transport once
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    for (const signer of signers) {
      if (!signer.email) continue;

      // Generate a unique token for each signer
      const token = crypto.randomBytes(20).toString("hex");

      // Persist signer entry
      await prisma.documentSigner.create({
        data: {
          documentId,
          name: signer.name || "",
          email: signer.email,
          token,
        },
      });

      const signLink = `${process.env.NEXT_PUBLIC_BASE_URL}/sign/${token}`;

      // Send invite email
      await transporter.sendMail({
        from: `"SynergySign" <${process.env.EMAIL_USER}>`,
        to: signer.email,
        subject: `Signature Request – ${signer.name || "Recipient"}`,
        html: `
          <p>Hi ${signer.name || "there"},</p>
          <p>You’ve been invited to sign a document on <b>SynergySign</b>.</p>
          <p><a href="${signLink}" target="_blank">Click here to review and sign</a>.</p>
          <p>Thank you,<br/>The SynergySign Team</p>
        `,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("❌ Error sending invites:", err);
    return NextResponse.json(
      { success: false, error: "Failed to send invites" },
      { status: 500 }
    );
  }
}
