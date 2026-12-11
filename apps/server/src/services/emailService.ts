import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function emailConfigured(): boolean {
  return Boolean(env.email.host && env.email.user && env.email.password);
}

/**
 * Sends an email when a provider is configured. Returns false (and does NOT
 * pretend to have sent) when credentials are missing.
 */
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (!emailConfigured()) return false;
  const transport = nodemailer.createTransport({
    host: env.email.host,
    port: Number(env.email.port ?? 587),
    auth: { user: env.email.user, pass: env.email.password },
  });
  await transport.sendMail({
    from: env.email.from ?? env.email.user!,
    to,
    subject,
    text,
  });
  return true;
}
