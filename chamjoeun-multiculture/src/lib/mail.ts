import { contactSettings } from "@/lib/site-settings";
import { emailHtml, emailText, type EmailAction } from "./mail-template.ts";
export function mailPreview() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.DEV_EMAIL_PREVIEW === "true"
  );
}
export function mailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}
/**
 * Sends a branded HTML email with a plain-text part. A bare one-line text
 * message with a link is a common spam pattern, so every transactional mail
 * goes through the same template with the institution's footer.
 */
export async function sendEmail(
  to: string,
  subject: string,
  body: string,
  action?: EmailAction,
) {
  if (!mailConfigured()) throw new Error("Email provider is not configured");
  const contact = await contactSettings().catch(() => null);
  const footer = {
    name: contact?.name ?? "참조은다문화",
    address: contact?.address ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    site: process.env.APP_URL ?? "",
  };
  const message = { title: subject, body, action, footer };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to,
      subject,
      text: emailText(message),
      html: emailHtml(message),
      ...(footer.email ? { reply_to: footer.email } : {}),
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error(`Email delivery failed: ${response.status}`);
}
