import { NextRequest, NextResponse } from "next/server";
// API endpoint to update enterprise contact request status
// Handles PUT requests to modify the status of contact requests

// REQUIRES ADMIN OR CORPORATE ROLE

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { UserRole, EnterpriseStatus, NotificationType } from "@prisma/client";
import { createNotification } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";

export async function PATCH(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        
        if (!session?.user?.id) {
            return new Response(
                JSON.stringify({ error: "Unauthorized" }),
                { status: 401 }
            );
        }

        // Check if user has ADMIN or CORPORATE role
        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: { role: true }
        });

        if (!user || (user.role !== UserRole.ADMIN && user.role !== UserRole.CORPORATE)) {
            return new Response(
                JSON.stringify({ error: "Forbidden - Admin or Corporate access required" }),
                { status: 403 }
            );
        }

        const data = await request.json();
        const { requestId, status } = data;

        // Validate request ID
        if (!requestId) {
            return new Response(
                JSON.stringify({ error: "Request ID is required" }),
                { status: 400 }
            );
        }

        // Validate status
        const validStatuses: EnterpriseStatus[] = [
            EnterpriseStatus.PENDING,
            EnterpriseStatus.DISCUSSION,
            EnterpriseStatus.APPROVED,
            EnterpriseStatus.REJECTED,
            EnterpriseStatus.ACTIVATED
        ];

        if (!status || !validStatuses.includes(status)) {
            return new Response(
                JSON.stringify({ error: "Invalid status" }),
                { status: 400 }
            );
        }

        // Check if request exists
        const existingRequest = await prisma.enterpriseRequests.findUnique({
            where: { id: requestId }
        });

        if (!existingRequest) {
            return new Response(
                JSON.stringify({ error: "Request not found" }),
                { status: 404 }
            );
        }

        // Determine action text based on status
        let actionText = "";
        switch (status) {
            case EnterpriseStatus.DISCUSSION:
                actionText = "MOVED TO DISCUSSION";
                break;
            case EnterpriseStatus.APPROVED:
                actionText = "APPROVED";
                break;
            case EnterpriseStatus.REJECTED:
                actionText = "REJECTED";
                break;
            case EnterpriseStatus.ACTIVATED:
                actionText = "ACTIVATED";
                break;
            case EnterpriseStatus.PENDING:
                actionText = "MOVED TO PENDING";
                break;
            default:
                actionText = "STATUS UPDATED";
        }

        // Update request status and updatedAt
        const updatedRequest = await prisma.enterpriseRequests.update({
            where: { id: requestId },
            data: {
                status: status,
                updatedAt: new Date()
            }
        });

        // Create audit log
        await prisma.enterpriseAuditLog.create({
            data: {
                requestId: requestId,
                action: actionText,
                userId: session.user.id
            }
        });

        // Create notification and email to user if approved or rejected
        if (status === EnterpriseStatus.APPROVED || status === EnterpriseStatus.REJECTED) {
            const title = status === EnterpriseStatus.APPROVED
                ? "Enterprise Request Approved"
                : "Enterprise Request Rejected";
            const message = status === EnterpriseStatus.APPROVED
                ? "Your enterprise contact request has been approved. Welcome aboard!"
                : "We regret to inform you that your enterprise contact request has been rejected. If you have any questions, please contact support.";

            // Create notification
            await createNotification(
                existingRequest.contactEmail,
                title,
                message,
                NotificationType.OTHER
            );

            // Send email (non-blocking)
            try {
                await sendEmail(
                    existingRequest.contactEmail,
                    title,
                    `
                        <div style="font-family: Arial, sans-serif; font-size:14px; color:#111;">
                            <p>Hi ${existingRequest.contactName || "there"},</p>
                            <p>${message}</p>
                        </div>
                    `
                );
            } catch (emailError) {
                console.error("Failed to send email:", emailError);
            }
        }

        return new Response(
            JSON.stringify({ 
                success: true, 
                request: updatedRequest 
            }),
            { status: 200 }
        );
    } catch (error) {
        console.error("Error updating enterprise request status:", error);
        return new Response(
            JSON.stringify({ error: "Internal Server Error" }),
            { status: 500 }
        );
    }
}