/**
 * Email template for enterprise request rejection
 * Sent to the customer when their enterprise request is rejected
 */

import { renderBaseEmailLayout } from "./base-layout";

export interface EnterpriseRequestRejectedData {
  customerRequestId: string;
  contactName: string;
  companyName: string;
  teamSizeRange: string | number;
  message?: string;
  rejectionReason?: string;
}

export function renderEnterpriseRequestRejected(
  data: EnterpriseRequestRejectedData
): string {
  const {
    customerRequestId,
    contactName,
    companyName,
    teamSizeRange,
    rejectionReason,
  } = data;

  // Build content HTML
  const content = `
              <p style="margin:0 0 24px; font-size:16px; line-height:1.7; color:#374151;">
                Hi ${contactName},
              </p>

              <p style="margin:0 0 24px; font-size:16px; line-height:1.7; color:#374151;">
                Your request for an enterprise plan has been reviewed and <strong style="color:#dc2626;">rejected</strong>.
              </p>

              ${rejectionReason 
                ? `<p style="margin:0 0 24px; font-size:16px; line-height:1.7; color:#374151;">
                    <strong style="color:#111827;">Reason:</strong> ${rejectionReason}
                  </p>`
                : ''}

              <p style="margin:0 0 24px; font-size:16px; line-height:1.7; color:#374151;">
                We appreciate your interest in SynergySign Enterprise. After careful consideration, we are unable to proceed with your enterprise account setup at this time.
              </p>

              <!-- Information Alert Box -->
              <table role="presentation" style="width:100%; border-collapse:collapse; margin:28px 0;">
                <tr>
                  <td style="background:linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border-left:4px solid #f59e0b; border-radius:8px; padding:18px 20px;">
                    <table role="presentation" style="border-collapse:collapse;">
                      <tr>
                        <td style="width:24px; vertical-align:top; padding-top:2px;">
                          <span style="font-size:20px;">ℹ️</span>
                        </td>
                        <td style="padding-left:12px;">
                          <p style="margin:0; font-size:14px; color:#92400e; line-height:1.6;">
                            <strong style="display:block; margin-bottom:4px; font-size:15px;">Alternative Options</strong>
                            We encourage you to explore our other plans that might better suit your current needs. If you have any questions about this decision or would like to discuss alternative options, please don't hesitate to contact our support team.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Request Details Section -->
              <table role="presentation" style="width:100%; border-collapse:collapse; margin:28px 0;">
                <tr>
                  <td style="background-color:#f9fafb; border:2px solid #e5e7eb; border-radius:10px; padding:0; overflow:hidden;">
                    
                    <!-- Section Header -->
                    <table role="presentation" style="width:100%; border-collapse:collapse;">
                      <tr>
                        <td style="padding:20px 24px; background-color:#f3f4f6; border-bottom:2px solid #e5e7eb;">
                          <h2 style="margin:0; font-size:18px; font-weight:700; color:#111827; letter-spacing:-0.3px;">📋 Request Details</h2>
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
                        <td style="padding:18px 24px; background-color:#fafafa;">
                          <table role="presentation" style="width:100%; border-collapse:collapse;">
                            <tr>
                              <td style="width:140px; color:#6b7280; font-size:13px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; vertical-align:top; padding-top:2px;">Team Size</td>
                              <td style="color:#111827; font-size:15px; font-weight:500;">
                                <span style="display:inline-block; background-color:#dbeafe; color:#1e40af; padding:4px 12px; border-radius:20px; font-size:14px; font-weight:600;">
                                  ${teamSizeRange} users
                                </span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Support Contact Section -->
              <table role="presentation" style="width:100%; border-collapse:collapse; margin:28px 0;">
                <tr>
                  <td style="background-color:#f9fafb; border:2px solid #e5e7eb; border-radius:10px; padding:20px 24px;">
                    <h3 style="margin:0 0 12px; font-size:16px; font-weight:700; color:#111827; letter-spacing:-0.2px;">📞 Questions or Concerns?</h3>
                    <p style="margin:0 0 8px; font-size:14px; color:#374151; line-height:1.6;">
                      Our support team is here to help:
                    </p>
                    <p style="margin:0; font-size:14px; color:#374151; line-height:1.6;">
                      <strong style="color:#111827;">Email:</strong> <a href="mailto:sales@synergysign.com" style="color:#3b82f6; text-decoration:none; border-bottom:1px solid rgba(59,130,246,0.3);">sales@synergysign.com</a><br>
                      <strong style="color:#111827;">Website:</strong> <a href="https://synergytech.cloud" target="_blank" style="color:#3b82f6; text-decoration:none; border-bottom:1px solid rgba(59,130,246,0.3);">synergytech.cloud</a>
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 0; font-size:16px; line-height:1.7; color:#374151;">
                Thank you for your interest in SynergySign. We appreciate your understanding and look forward to potentially working with you in the future.
              </p>

              <p style="margin:24px 0 0; font-size:16px; line-height:1.7; color:#374151;">
                Best regards,<br>
                <strong style="color:#111827;">The SynergySign Team</strong>
              </p>
  `.trim();

  // Use base layout
  return renderBaseEmailLayout({
    preheaderText: `Your enterprise request (${customerRequestId}) could not be approved at this time.`,
    headerIcon: "❌",
    headerTitle: "Update on Your Enterprise Plan Request",
    headerSubtitle: "We're unable to proceed with your request",
    content,
    footerText: "SynergySign",
    footerSubtext: `© ${new Date().getFullYear()} Synergy Technologies LLC. All rights reserved.`,
  });
}


