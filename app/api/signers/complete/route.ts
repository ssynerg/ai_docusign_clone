import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import path from "path";
import { createSignedPDF, generateSignedFilename } from "@/lib/pdf-signer";
import { generateDocumentHash, generateCertificate } from "@/lib/document-hash";
import { sendEmail } from "@/lib/email";

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { token } = body;

    console.log('[Complete] Completing signature for token:', token);

    if (!token) {
      return NextResponse.json({ error: 'Missing token' }, { status: 400 });
    }

    // Find the signer by token
    const signer = await prisma.documentSigner.findUnique({
      where: { token },
      include: {
        document: {
          include: {
            fields: true,
            signers: true,
          }
        }
      }
    });

    if (!signer) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 404 });
    }

    // Check if already completed - prevent race condition
    if (signer.status === 'COMPLETED') {
      return NextResponse.json({
        error: 'You have already signed this document',
        code: 'ALREADY_SIGNED',
        signer: {
          id: signer.id,
          status: signer.status,
          signedAt: signer.signedAt
        }
      }, { status: 409 }); // 409 Conflict
    }

    // Verify all required fields for this signer are completed
    const myFields = signer.document.fields.filter(
      (f: any) => f.assignedToId === signer.id
    );
    const requiredFields = myFields.filter((f: any) => f.required);
    const incompletedRequired = requiredFields.filter((f: any) => !f.value);

    if (incompletedRequired.length > 0) {
      return NextResponse.json(
        {
          error: 'Not all required fields are completed',
          missingFields: incompletedRequired.length
        },
        { status: 400 }
      );
    }

    // Update signer status to COMPLETED with race condition protection
    // Use transaction to ensure atomicity
    let updatedSigner;
    try {
      updatedSigner = await prisma.documentSigner.update({
        where: {
          id: signer.id,
          status: 'PENDING', // Only update if still PENDING
        },
        data: {
          status: 'COMPLETED',
          signedAt: new Date(),
        }
      });
    } catch (err: any) {
      // If update fails, it means status was already changed (race condition)
      if (err.code === 'P2025') {
        return NextResponse.json({
          error: 'You have already signed this document',
          code: 'ALREADY_SIGNED',
        }, { status: 409 });
      }
      throw err;
    }

    console.log('[Complete] Signer marked as completed:', updatedSigner.id);

    // Check signing order
    const document = signer.document;
    const isSequential = document.signingOrder === 'SEQUENTIAL';

    // Check if all signers have completed
    const allSigners = signer.document.signers;
    const allCompleted = allSigners.every(
      (s: any) => s.id === signer.id || s.status === 'COMPLETED'
    );

    // If sequential signing, notify next signer
    if (isSequential && !allCompleted) {
      console.log('[Complete] Sequential signing - checking for next signer...');

      // Find the next signer in sequence
      const sortedSigners = allSigners.sort((a: any, b: any) => a.order - b.order);
      const currentSignerOrder = signer.order;
      const nextSigner = sortedSigners.find(
        (s: any) => s.order > currentSignerOrder && s.status === 'PENDING'
      );

      if (nextSigner) {
        console.log(`[Complete] Sending invitation to next signer: ${nextSigner.email} (order ${nextSigner.order})`);

        // Send email to next signer
        try {
          const signLink = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/sign/${nextSigner.token}`;
          await sendEmail(
            nextSigner.email,
            `Signature Request – ${document.title}`,
            `
              <p>Hi ${nextSigner.name || "there"},</p>
              <p>The previous signer has completed their signature. It's now your turn to sign the document "<strong>${document.title}</strong>" on <b>SynergySign</b>.</p>
              <p><a href="${signLink}" target="_blank">Click here to review and sign the document</a>.</p>
              <p>Thank you,<br/>SynergySign Team</p>
            `
          );
          console.log(`[Complete] ✓ Email sent to next signer: ${nextSigner.email}`);
        } catch (emailErr) {
          console.error(`[Complete] Failed to send email to next signer ${nextSigner.email}:`, emailErr);
        }
      }
    }

    // If all signers completed, finalize the document
    if (allCompleted) {
      console.log('[Complete] All signers completed - generating final signed PDF...');

      try {
        // 1. Generate final signed PDF with all signatures burned in
        const originalPdfPath = path.join(
          process.cwd(),
          'uploads',
          'documents',
          path.basename(signer.document.cloudStoragePath)
        );

        // Collect all filled fields from all signers
        const signatures = [];
        for (const s of allSigners) {
          // Find all fields for this signer that have values
          const signerFields = signer.document.fields.filter(
            (f: any) => f.assignedToId === s.id && f.value
          );

          // Add each filled field to the signatures array
          for (const field of signerFields) {
            signatures.push({
              page: field.pageNumber ? field.pageNumber - 1 : 0,
              x: field.x,
              y: field.y,
              width: field.width,
              height: field.height,
              fieldType: field.fieldType,
              imageData: (field.fieldType === 'SIGNATURE' || field.fieldType === 'INITIALS')
                ? field.value
                : undefined,
              value: (field.fieldType !== 'SIGNATURE' && field.fieldType !== 'INITIALS')
                ? field.value
                : undefined,
              signerName: s.name,
              signedAt: s.signedAt || new Date(),
            });
          }
        }

        // Generate signed PDF
        const signedFilename = generateSignedFilename(signer.document.originalFileName);
        const signedPdfPath = path.join(process.cwd(), 'uploads', 'documents', signedFilename);

        await createSignedPDF(originalPdfPath, signatures, signedPdfPath);
        console.log('[Complete] ✓ Signed PDF created:', signedFilename);

        // 2. Generate document hash for immutability
        const documentHash = await generateDocumentHash(signedPdfPath);
        console.log('[Complete] ✓ Document hash:', documentHash.substring(0, 16) + '...');

        // 3. Update document with signed version and hash
        await prisma.document.update({
          where: { id: signer.document.id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            signedAt: new Date(),
            signedDocumentPath: signedFilename,
            documentHash,
          }
        });

        // 4. Generate certificate
        const certificate = generateCertificate({
          documentTitle: signer.document.title,
          documentHash,
          signers: allSigners.map((s: any) => ({
            name: s.name,
            email: s.email,
            signedAt: s.signedAt || new Date(),
          })),
          completedAt: new Date(),
        });

        // 5. Send completion emails to all signers
        console.log('[Complete] Sending completion emails to all signers...');

        for (const s of allSigners) {
          try {
            await sendEmail({
              to: s.email,
              subject: `✅ Document Signed: ${signer.document.title}`,
              html: `
                <h2>Document Signing Complete</h2>
                <p>Dear ${s.name},</p>
                <p>The document "<strong>${signer.document.title}</strong>" has been fully signed by all parties.</p>

                <h3>Signers:</h3>
                <ul>
                  ${allSigners.map((signer: any) => `
                    <li>${signer.name} (${signer.email}) - Signed ${signer.signedAt?.toLocaleDateString() || 'today'}</li>
                  `).join('')}
                </ul>

                <h3>Document Integrity</h3>
                <p><strong>SHA-256 Hash:</strong></p>
                <p style="font-family: monospace; background: #f5f5f5; padding: 10px; word-break: break-all;">
                  ${documentHash}
                </p>
                <p style="font-size: 12px; color: #666;">
                  This hash proves the document has not been altered since signing. You can verify the document's
                  authenticity by calculating its SHA-256 hash and comparing it with the value above.
                </p>

                <p>The signed document and certificate are attached to this email.</p>

                <p>Thank you for using SynergySign!</p>
              `,
              attachments: [
                {
                  filename: signedFilename,
                  path: signedPdfPath,
                },
                {
                  filename: 'Certificate_of_Completion.txt',
                  content: certificate,
                },
              ],
            });

            console.log('[Complete] ✓ Email sent to:', s.email);
          } catch (emailErr) {
            console.error(`[Complete] Failed to send email to ${s.email}:`, emailErr);
          }
        }

        console.log('[Complete] ✅ All completion tasks finished successfully');
      } catch (err) {
        console.error('[Complete] Error during finalization:', err);
        // Still mark as completed even if email/PDF generation fails
        await prisma.document.update({
          where: { id: signer.document.id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
          }
        });
      }
    }

    // Create audit log entry
    await prisma.auditLog.create({
      data: {
        documentId: signer.document.id,
        documentSignerId: signer.id,
        action: 'DOCUMENT_SIGNED',
        details: `${signer.name} (${signer.email}) signed the document`,
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Document signed successfully',
      signer: {
        id: updatedSigner.id,
        status: updatedSigner.status,
        signedAt: updatedSigner.signedAt
      },
      documentCompleted: allCompleted
    });

  } catch (err: any) {
    console.error('[Complete] Error completing signature:', err);
    console.error('[Complete] Error details:', {
      name: err.name,
      message: err.message,
      code: err.code,
      meta: err.meta,
      stack: err.stack
    });

    // Check if this is a Prisma validation error
    if (err.message && err.message.includes('expected pattern')) {
      console.error('[Complete] Pattern validation error - likely temp ID issue');
      return NextResponse.json({
        error: 'Database validation error: Invalid field assignment detected. This may be due to temporary signer IDs not being remapped. Please contact support.',
        details: err.message,
        hint: 'Make sure the document was sent with valid signer invites before signing.'
      }, { status: 400 });
    }

    // Check for Prisma foreign key errors
    if (err.code === 'P2003') {
      console.error('[Complete] Foreign key constraint error');
      return NextResponse.json({
        error: 'Database constraint error: Invalid reference detected.',
        details: err.meta,
        hint: 'This may occur if signer data was not properly initialized.'
      }, { status: 400 });
    }

    return NextResponse.json({
      error: err?.message || 'Failed to complete signature',
      errorType: err.name,
      code: err.code
    }, { status: 500 });
  }
}
