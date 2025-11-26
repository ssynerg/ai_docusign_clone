import nodemailer from "nodemailer";

interface EmailOptions {
	to: string;
	subject: string;
	html: string;
	attachments?: Array<{
		filename: string;
		path?: string;
		content?: string;
	}>;
}

export async function sendEmail(options: EmailOptions | string, subject?: string, html?: string) {
	// Support both old signature (to, subject, html) and new signature ({ to, subject, html, attachments })
	let emailOptions: EmailOptions;
	
	if (typeof options === 'string') {
		// Old signature: sendEmail(to, subject, html)
		if (subject == null || html == null) {
			throw new Error('subject and html are required when using the old signature');
		}
		emailOptions = {
			to: options,
			subject: subject,
			html: html,
		};
	} else {
		// New signature: sendEmail({ to, subject, html, attachments })
		emailOptions = options;
	}
	// Check if using OAuth2 or simple auth
	const useOAuth2 = process.env.GOOGLE_CLIENT_ID && 
	                  process.env.GOOGLE_CLIENT_SECRET && 
	                  process.env.GOOGLE_REFRESH_TOKEN;

	let transporter;

	if (useOAuth2) {
		// OAuth2 configuration (more secure, recommended)
		transporter = nodemailer.createTransport({
			service: "gmail",
			auth: {
				type: "OAuth2",
				user: process.env.GOOGLE_USER_EMAIL,
				clientId: process.env.GOOGLE_CLIENT_ID,
				clientSecret: process.env.GOOGLE_CLIENT_SECRET,
				refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
			},
		});
	} else {
        console.warn("OAuth2 credentials not fully set. Falling back to simple authentication.");

		// Simple auth with app password (fallback)
		transporter = nodemailer.createTransport({
			host: "smtp.gmail.com",
			port: 465,
			secure: true,
			auth: {
				user: process.env.EMAIL_USER,
				pass: process.env.EMAIL_PASS,
			},
		});
	}

	try {
		// Verify connection
		await transporter.verify();
		console.log("SMTP connection established successfully");

		// Send the email
		const info = await transporter.sendMail({
			from: `"SynergySign" <${process.env.GOOGLE_USER_EMAIL || process.env.EMAIL_USER}>`,
			to: emailOptions.to,
			subject: emailOptions.subject,
			html: emailOptions.html,
			attachments: emailOptions.attachments,
		});

		console.log("Email sent successfully:", info.messageId);
		return { success: true, messageId: info.messageId };
	} catch (error) {
		console.error("Email sending failed:", error);
		throw error;
	}
}
