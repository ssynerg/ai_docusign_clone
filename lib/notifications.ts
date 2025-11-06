import { NotificationStatus, NotificationType } from "@prisma/client";
import { prisma } from "./db";

export async function createNotification(
	email: string,
    subject: string,
	message: string,
	type: NotificationType,
    userId?: string,
	documentId?: string,
	redirectURL?: string
) {
	if (!email) {
		throw new Error("Email is required");
	}

    let user = userId;
    if (!userId) {
        // Search for the user to see if they exist
        user = await prisma.user.findUnique({
            where: { email },
        }).then(u => u ? u.id : undefined);
    }

	// Create the notification in the database
	const notification = await prisma.notification.create({
		data: {
			email,
			userId: user ?? null,
			subject,
			message,
			type,
			status: NotificationStatus.SENT, // Change in the future if implementing scheduled sending
			documentId,
			redirectURL,
		},
	});

	return notification;
}
