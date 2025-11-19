/**
 * Email template for enterprise request confirmation
 * Sent to the user who submitted an enterprise contact request
 */

import { renderBaseEmailLayout } from "./base-layout";

export interface EnterpriseRequestConfirmationData {
  customerRequestId: string;
  contactName: string;
  companyName: string;
  email: string;
  teamSizeRange: string | number;
  message?: string;
}

export function renderEnterpriseRequestConfirmation(
  data: EnterpriseRequestConfirmationData
): string {
  const {
    customerRequestId,
    contactName,
    companyName,
    teamSizeRange,
    message,
  } = data;

  // Build content HTML
  const content = `
              <p style="margin:0 0 24px; font-size:16px; line-height:1.7; color:#374151;">
                Thank you for your interest in our Enterprise plan.
              </p>

              <p style="margin:0 0 24px; font-size:16px; line-height:1.7; color:#374151;">
                Your request <strong style="color:#111827;">(ID: ${customerRequestId})</strong> has been received and is under review.
              </p>

              <p style="margin:0 0 24px; font-size:16px; line-height:1.7; color:#374151;">
                You'll receive an update once our team reviews your request. We typically respond within 24-48 hours.
              </p>

              <!-- Submitted Details Section -->
              <table role="presentation" style="width:100%; border-collapse:collapse; margin:28px 0;">
                <tr>
                  <td style="background-color:#f9fafb; border:2px solid #e5e7eb; border-radius:10px; padding:0; overflow:hidden;">
                    
                    <!-- Section Header -->
                    <table role="presentation" style="width:100%; border-collapse:collapse;">
                      <tr>
                        <td style="padding:20px 24px; background-color:#f3f4f6; border-bottom:2px solid #e5e7eb;">
                          <h2 style="margin:0; font-size:18px; font-weight:700; color:#111827; letter-spacing:-0.3px;">📋 Submitted Details</h2>
                        </td>
                      </tr>
                    </table>

                    <!-- Details Rows -->
                    <table role="presentation" style="width:100%; border-collapse:collapse;">
                      <tr>
                        <td style="padding:18px 24px; border-bottom:1px solid #e5e7eb;">
                          <table role="presentation" style="width:100%; border-collapse:collapse;">
                            <tr>
                              <td style="width:140px; color:#6b7280; font-size:13px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; vertical-align:top; padding-top:2px;">Request ID</td>
                              <td style="color:#111827; font-size:16px; font-weight:600;">${customerRequestId}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:18px 24px; border-bottom:1px solid #e5e7eb; background-color:#fafafa;">
                          <table role="presentation" style="width:100%; border-collapse:collapse;">
                            <tr>
                              <td style="width:140px; color:#6b7280; font-size:13px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; vertical-align:top; padding-top:2px;">Company</td>
                              <td style="color:#111827; font-size:16px; font-weight:600;">${companyName}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:18px 24px; border-bottom:1px solid #e5e7eb;">
                          <table role="presentation" style="width:100%; border-collapse:collapse;">
                            <tr>
                              <td style="width:140px; color:#6b7280; font-size:13px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; vertical-align:top; padding-top:2px;">Contact Person</td>
                              <td style="color:#111827; font-size:15px; font-weight:500;">${contactName}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:18px 24px; background-color:#fafafa; ${
                          message ? "border-bottom:1px solid #e5e7eb;" : ""
                        }">
                          <table role="presentation" style="width:100%; border-collapse:collapse;">
                            <tr>
                              <td style="width:140px; color:#6b7280; font-size:13px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; vertical-align:top; padding-top:2px;">Licenses</td>
                              <td style="color:#111827; font-size:15px; font-weight:500;">
                                <span style="display:inline-block; background-color:#dbeafe; color:#1e40af; padding:4px 12px; border-radius:20px; font-size:14px; font-weight:600;">
                                  ${teamSizeRange} users
                                </span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      ${
                        message
                          ? `
                      <tr>
                        <td style="padding:24px 24px; background-color:#fafafa; border-top:2px solid #e5e7eb;">
                          <h3 style="margin:0 0 14px; font-size:16px; font-weight:700; color:#111827; letter-spacing:-0.2px;">💬 Your Message</h3>
                          <table role="presentation" style="width:100%; border-collapse:collapse;">
                            <tr>
                              <td style="background-color:#ffffff; border-left:4px solid #3b82f6; padding:20px; border-radius:8px;">
                                <p style="margin:0; font-size:15px; color:#374151; line-height:1.7; white-space:pre-wrap; font-style:italic;">"${message}"</p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      `
                          : ""
                      }
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 0; font-size:16px; line-height:1.7; color:#374151;">
                If you have any questions, please don't hesitate to reach out to us.
              </p>

              <p style="margin:24px 0 0; font-size:16px; line-height:1.7; color:#374151;">
                Best regards,<br>
                <strong style="color:#111827;">The SynergySign Team</strong>
              </p>
  `.trim();

  return renderBaseEmailLayout({
    preheaderText: `Your enterprise request (${customerRequestId}) has been received and is under review.`,
    headerIcon: "",
    headerTitle: "Your Enterprise Request Has Been Received",
    headerSubtitle: "We'll review your request and get back to you soon",
    content,
    footerText: "SynergySign",
    footerSubtext: `© ${new Date().getFullYear()} Synergy Technologies LLC. All rights reserved.`,
  });
}
