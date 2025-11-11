import { NextRequest, NextResponse } from "next/server";
// API endpoint for enterprise contact requests
// Handles POST requests to submit contact information

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";

export async function POST(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        let userId: string | null = session?.user?.id || null;

        if (!userId) {
            return new Response(
                JSON.stringify({ error: "Unauthorized" }),
                { status: 401 }
            );
        }
        
        const data = await request.json();
        const { 
            companyName,
            contactName,
            email,
            teamSizeRange,
            message
         } = data;

        const entReq = await prisma.enterpriseRequests.create({
            data: {
                companyName: companyName,
                contactName: contactName,
                contactEmail: email,
                teamSize: teamSizeRange,
                message: message,
                submitter: userId,
            },
        });

        if (!entReq) {
            return new Response(
                JSON.stringify({ error: "Failed to create request" }),
                { status: 500 }
            );
        }

        const auditLog = await prisma.enterpriseAuditLog.create({
            data: {
                requestId: entReq.id,
                action: "SUBMITTED",
                userId: userId,
            },
        });

        if (!auditLog) {
            return new Response(
                JSON.stringify({ error: "Failed to create audit log but request was created" }),
                { status: 500 }
            );
        }

        return new Response(
            JSON.stringify({ success: true }),
            { status: 200 }
        );
    } catch (error) {
        console.error("Error processing enterprise contact request:", error);
        return new Response(
            JSON.stringify({ error: "Internal Server Error" }),
            { status: 500 }
        );
    }
}