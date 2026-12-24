import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleDonationEmail, parseAmountCents } from "./donationEmail.js";
import type { Env } from "./env.js";
import { createTestEnv } from "./testEnv.js";

const INTERAC = "notify@payments.interac.ca";

function rawEmail(subject: string, body: string, messageId = "<1@interac.ca>"): string {
  return [
    `Subject: ${subject}`,
    `Message-ID: ${messageId}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    body,
  ].join("\r\n");
}

async function receive(env: Env, from: string, raw: string | Uint8Array<ArrayBuffer>) {
  const message = {
    from,
    raw: new Response(raw).body,
    forward: vi.fn(async () => {}),
    setReject: vi.fn(),
  };
  if (env.FORWARD_EMAIL === "fail") message.forward.mockRejectedValue(new Error("no route"));
  await handleDonationEmail(message as unknown as ForwardableEmailMessage, env);
  return message;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const rows = ({ database }: ReturnType<typeof createTestEnv>) =>
  database.prepare("SELECT * FROM donations ORDER BY id").all();

describe("donation emails", () => {
  it("records an Interac notice and forwards it", async () => {
    const test = createTestEnv();
    const subject = "INTERAC e-Transfer: A deposit of $25.00 from Jo Roy has been completed";
    const body = "Jo Roy has sent you $25.00 (CAD).\nMessage: Thanks!";
    const message = await receive(test.env, INTERAC, rawEmail(subject, body));

    expect(rows(test)).toMatchObject([
      {
        amount_cents: 2500,
        currency: "CAD",
        sender_name: "Jo Roy",
        sender_email: INTERAC,
        message: "Thanks!",
        message_id: "<1@interac.ca>",
        raw_subject: subject,
      },
    ]);
    expect(test.totals.get("total_cents")).toBe("2500");
    expect(message.forward).toHaveBeenCalledWith("owner@example.com");
    expect(message.setReject).not.toHaveBeenCalled();
  });

  it("counts a redelivered email once and repairs the cached total", async () => {
    const test = createTestEnv();
    test.kv.totals.put.mockRejectedValueOnce(new Error("KV is down"));
    const raw = rawEmail("Deposit", "You got $10.00");
    await receive(test.env, INTERAC, raw);
    expect(test.totals.size).toBe(0);
    await receive(test.env, INTERAC, raw);
    expect(rows(test)).toHaveLength(1);
    expect(test.totals.get("total_cents")).toBe("1000");
  });

  it.each([
    "friend@example.com",
    "a@notinterac.ca",
    "a@interac.ca@evil.example",
    "a@interac.ca.evil.example",
    "",
  ])("only forwards mail from %j", async (from) => {
    const test = createTestEnv();
    const message = await receive(test.env, from, rawEmail("Hi", "$10.00"));
    expect(rows(test)).toHaveLength(0);
    expect(message.forward).toHaveBeenCalledOnce();
  });

  it("forwards when the donation cannot be stored", async () => {
    const test = createTestEnv();
    test.database.exec("DROP TABLE donations");
    const message = await receive(test.env, INTERAC, rawEmail("Hi", "$10.00"));
    expect(message.forward).toHaveBeenCalledOnce();
  });

  it("tells the sender when forwarding fails", async () => {
    const { env } = createTestEnv();
    env.FORWARD_EMAIL = "fail";
    const message = await receive(env, "friend@example.com", rawEmail("Hi", "Hello"));
    expect(message.setReject).toHaveBeenCalledOnce();
  });

  it("forwards any email without throwing", async () => {
    const line = fc.oneof(
      fc.string({ unit: "binary" }),
      fc.constantFrom(
        "$1.00",
        "Content-Type: multipart/mixed; boundary=x",
        "--x",
        "",
        "Subject: a",
      ),
    );
    const raw = fc.oneof(
      fc.uint8Array({ maxLength: 500 }).map((bytes) => new Uint8Array(bytes)),
      fc.array(line).map((lines) => lines.join("\r\n")),
      fc.tuple(line, line, line).map((parts) => rawEmail(...parts)),
    );
    await fc.assert(
      fc.asyncProperty(fc.oneof(fc.constant(INTERAC), fc.string()), raw, async (from, content) => {
        const message = await receive(createTestEnv().env, from, content);
        expect(message.forward).toHaveBeenCalledOnce();
      }),
    );
  });
});

describe("parseAmountCents", () => {
  it.each([
    ["You got $25.00 (CAD)", 2500],
    ["$1,234.56", 123456],
    ["$ 0.05", 5],
    ["1 234,56 $", 123456],
    ["1\u00a0234,56\u00a0$", 123456],
    ["1\u202f234\u202f567,00 $", 123456700],
    ["25,00 $ (CAD)\nMessage: $99.00", 2500],
    ["Reference 123\n25,00 $", 2500],
    ["$25", null],
    ["25,00", null],
    ["", null],
  ])("reads %j as %j", (text, cents) => {
    expect(parseAmountCents(text)).toBe(cents);
  });

  it("reads back any amount in both languages", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 999_999_999 }), (cents) => {
        const amount = { minimumFractionDigits: 2 };
        const english = (cents / 100).toLocaleString("en-CA", amount);
        const french = (cents / 100).toLocaleString("fr-CA", amount);
        expect(parseAmountCents(`Deposit of $${english} (CAD)`)).toBe(cents);
        expect(parseAmountCents(`Dépôt de ${french}\u00a0$ (CAD)`)).toBe(cents);
      }),
    );
  });

  it.each(["1", "1 ", "$", "$1,", "111 ", "1,00 "])("is fast on repeated %j", (piece) => {
    const start = performance.now();
    parseAmountCents(piece.repeat(50_000));
    expect(performance.now() - start).toBeLessThan(500);
  });
});
