declare module "nodemailer" {
  export interface SendMailOptions {
    from?: string | null | undefined;
    to?: string | null | string[] | undefined;
    cc?: string | string[] | undefined;
    bcc?: string | string[] | undefined;
    subject?: string | undefined;
    text?: string | undefined;
    html?: string | undefined;
    attachments?: unknown;
    replyTo?: string | undefined;
    headers?: Record<string, string> | undefined;
  }

  export interface MailResult {
    messageId?: string;
    envelope?: { from?: string; to?: string[] };
    accepted?: string[];
    rejected?: string[];
    pending?: string[];
    response?: string;
  }

  export interface TransportOptions {
    host?: string;
    port?: number;
    secure?: boolean;
    auth?: { user?: string; pass?: string } | undefined;
    tls?: { rejectUnauthorized?: boolean } | undefined;
  }

  export interface Transporter {
    sendMail(options: SendMailOptions): Promise<MailResult>;
    verify(): Promise<boolean>;
    close?(): void;
  }

  export function createTransport(options: TransportOptions): Transporter;

  const nodemailer: {
    createTransport: typeof createTransport;
  };

  export default nodemailer;
}
