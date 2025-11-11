import nodemailer from "nodemailer";

export async function sendEmail(to: string, subject: string, html: string) {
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
			// from: process.env.GOOGLE_USER_EMAIL || process.env.EMAIL_USER,
            from: `"SynergySign" <${process.env.GOOGLE_USER_EMAIL || process.env.EMAIL_USER}>`,
			to,
			subject,
			html,
		});

		console.log("Email sent successfully:", info.messageId);
		return { success: true, messageId: info.messageId };
	} catch (error) {
		console.error("Email sending failed:", error);
		throw error;
	}
}
