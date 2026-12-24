import PostalMime from "postal-mime";
import { refreshTotalCents } from "./donations.js";
import type { Env } from "./env.js";

/** Interac notices are short; this keeps the patterns below fast on anything else. */
const MAX_TEXT_LENGTH = 50_000;

/**
 * Records Interac e-Transfer notices as donations, and forwards every email to
 * the owner: Email Routing does not deliver a message that a worker received.
 */
export async function handleDonationEmail(
  message: ForwardableEmailMessage,
  env: Env,
): Promise<void> {
  try {
    if (isInteracSender(message.from)) await recordDonation(message, env);
  } catch (error) {
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("Failed to record a donation from %s:", message.from, error);
  }

  try {
    await message.forward(env.FORWARD_EMAIL);
  } catch (error) {
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("Failed to forward an email from %s:", message.from, error);
    // Returning normally would drop the email without telling anyone.
    message.setReject("This mailbox is temporarily unavailable");
  }
}

function isInteracSender(from: string): boolean {
  const domain = from.slice(from.lastIndexOf("@") + 1).toLowerCase();
  return domain === "interac.ca" || domain.endsWith(".interac.ca");
}

async function recordDonation(message: ForwardableEmailMessage, env: Env): Promise<void> {
  const email = await PostalMime.parse(message.raw);
  const subject = email.subject ?? "";
  const text = (email.text ?? "").slice(0, MAX_TEXT_LENGTH);

  const amountCents = parseAmountCents(`${text}\n${subject}`);
  if (!amountCents) {
    // oxlint-disable-next-line no-console -- Worker logs
    console.warn("No donation amount found in email; subject=%s", subject);
    return;
  }

  // `message_id` is unique, so a second delivery of the same email is ignored.
  const messageId = email.messageId || `${message.from}:${subject}:${email.date ?? ""}`;
  await env.DONATIONS_DB.prepare(
    `INSERT OR IGNORE INTO donations
       (amount_cents, currency, sender_name, sender_email, message, message_id, raw_subject)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      amountCents,
      env.DONATION_CURRENCY,
      parseSenderName(subject, text),
      message.from,
      parseMessage(text),
      messageId,
      subject,
    )
    .run();
  await refreshTotalCents(env);
}

/** The first amount in the text, written "$1,234.56" or, in French, "1 234,56 $". */
export function parseAmountCents(text: string): number | null {
  const match =
    /\$\s*(?<dollars>\d[\d,]{0,11})\.(?<cents>\d{2})\b|(?<![\d,.])(?<dollarsFr>\d{1,3}(?:[ .\u00a0\u202f]\d{3}){1,2}|\d{1,9}),(?<centsFr>\d{2})[^\S\r\n]*\$/.exec(
      text,
    )?.groups;
  if (!match) return null;
  const dollars = (match.dollars ?? match.dollarsFr).replaceAll(/\D/g, "");
  return Number(dollars) * 100 + Number(match.cents ?? match.centsFr);
}

function parseSenderName(subject: string, text: string): string | null {
  const match =
    /from\s+(.{1,200}?)\s+has been/i.exec(subject) ?? /^(.{1,200}?)\s+has sent you/im.exec(text);
  return match ? match[1].trim() : null;
}

function parseMessage(text: string): string | null {
  const match = /(?:Message|Message from sender|Message du destinateur)\s*:\s*(.+)/i.exec(text);
  return match ? match[1].trim() : null;
}
