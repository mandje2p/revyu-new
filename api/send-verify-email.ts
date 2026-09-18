import nodemailer from "nodemailer";
import { buildVerifyEmailHtml } from "./_shared/emailTemplates/verifyEmail.js";

type SendVerifyEmailRequestBody = {
  email?: string | null;
  confirmationUrl?: string | null;
  appName?: string | null;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function getSmtpConfig() {
  return {
    host: process.env.IONOS_SMTP_HOST,
    port: parseInt(process.env.IONOS_SMTP_PORT || "587"),
    secure: parseInt(process.env.IONOS_SMTP_PORT || "587") === 465,
    auth: {
      user: process.env.IONOS_SMTP_USER,
      pass: process.env.IONOS_SMTP_PASSWORD,
    },
  };
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body as SendVerifyEmailRequestBody;
  const email = safeTrim(body.email);
  let confirmationUrl = safeTrim(body.confirmationUrl);
  const appName = safeTrim(body.appName) || "Revyu";

  if (!email) {
    return res.status(400).json({
      error: "Missing email",
    });
  }

  // Generate a confirmation URL if not provided
  if (!confirmationUrl) {
    const appOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://app.revyu.co";
    confirmationUrl = `${appOrigin}/#email_confirmed=true`;
  }

  try {
    const smtpConfig = getSmtpConfig();
    if (!smtpConfig.auth.user || !smtpConfig.auth.pass) {
      console.error("[send-verify-email] SMTP not configured in env vars");
      return res.status(500).json({
        error: "Email service not configured",
      });
    }

    const transporter = nodemailer.createTransport(smtpConfig);
    const htmlContent = buildVerifyEmailHtml({
      confirmationUrl,
      newEmail: email,
      appName,
    });

    const info = await transporter.sendMail({
      from: process.env.IONOS_SMTP_FROM || process.env.IONOS_SMTP_USER || "noreply@revyu.co",
      to: email,
      subject: `Vérifiez votre adresse e-mail — ${appName}`,
      html: htmlContent,
      text: `Cliquez sur ce lien pour vérifier votre adresse e-mail: ${confirmationUrl}`,
    });

    console.log(`[send-verify-email] Email sent to ${email}:`, info.messageId);
    return res.status(200).json({ ok: true, messageId: info.messageId });
  } catch (error) {
    console.error("[send-verify-email] Error:", error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Failed to send email",
    });
  }
}
