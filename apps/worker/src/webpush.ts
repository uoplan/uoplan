/** Web Push: message encryption (RFC 8291) and VAPID sender identification (RFC 8292). */
import type { Env } from "./env.js";

export interface PushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

type VapidEnv = Pick<Env, "VAPID_PUBLIC_KEY" | "VAPID_PRIVATE_KEY" | "VAPID_SUBJECT">;

/** Push services accept 4096 bytes: an 86-byte header, the text, 1 delimiter and a 16-byte tag. */
export const MAX_PAYLOAD_BYTES = 4096 - 86 - 1 - 16;

/** How long the push service keeps a message for a device that is offline. */
const TTL_SECONDS = 7 * 24 * 60 * 60;
const VAPID_LIFETIME_SECONDS = 12 * 60 * 60;

const ECDH = { name: "ECDH", namedCurve: "P-256" };
const ECDSA = { name: "ECDSA", namedCurve: "P-256" };

/** Sends one message and returns the push service's HTTP status. */
export async function sendPush(
  { endpoint, keys }: PushSubscription,
  payload: string,
  env: VapidEnv,
): Promise<number> {
  const [token, body] = await Promise.all([
    vapidToken(new URL(endpoint).origin, env),
    encrypt(payload, keys),
  ]);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      TTL: String(TTL_SECONDS),
      Authorization: `vapid t=${token},k=${env.VAPID_PUBLIC_KEY}`,
    },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  // An unread body would hold one of the worker's few open connections.
  await response.body?.cancel();
  return response.status;
}

/** Throws if `p256dh` is not a point on the P-256 curve. */
export function importSubscriberKey(p256dh: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", Buffer.from(p256dh, "base64url"), ECDH, false, []);
}

async function vapidToken(audience: string, env: VapidEnv): Promise<string> {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + VAPID_LIFETIME_SECONDS;
  const unsigned = `${encode({ typ: "JWT", alg: "ES256" })}.${encode({ aud: audience, exp, sub: env.VAPID_SUBJECT })}`;

  // The public key is 0x04 followed by the x and y coordinates.
  const point = Buffer.from(env.VAPID_PUBLIC_KEY, "base64url");
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: point.subarray(1, 33).toString("base64url"),
    y: point.subarray(33, 65).toString("base64url"),
    d: env.VAPID_PRIVATE_KEY,
  };
  const key = await crypto.subtle.importKey("jwk", jwk, ECDSA, false, ["sign"]);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    Buffer.from(unsigned),
  );
  return `${unsigned}.${Buffer.from(signature).toString("base64url")}`;
}

async function encrypt(payload: string, keys: PushSubscription["keys"]): Promise<Uint8Array> {
  const subscriberKey = await importSubscriberKey(keys.p256dh);
  const ephemeral = (await crypto.subtle.generateKey(ECDH, true, ["deriveBits"])) as CryptoKeyPair;
  const ephemeralPublic = Buffer.from(
    (await crypto.subtle.exportKey("raw", ephemeral.publicKey)) as ArrayBuffer,
  );
  const sharedSecret = await crypto.subtle.deriveBits(
    // The Workers types call this `$public`, but the runtime wants `public`.
    { name: "ECDH", public: subscriberKey } as unknown as SubtleCryptoDeriveKeyAlgorithm,
    ephemeral.privateKey,
    256,
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const inputKey = await hkdf(
    sharedSecret,
    Buffer.from(keys.auth, "base64url"),
    Buffer.concat([
      Buffer.from("WebPush: info\0"),
      Buffer.from(keys.p256dh, "base64url"),
      ephemeralPublic,
    ]),
    32,
  );
  const contentKey = await hkdf(inputKey, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(inputKey, salt, Buffer.from("Content-Encoding: nonce\0"), 12);

  const aesKey = await crypto.subtle.importKey("raw", contentKey, "AES-GCM", false, ["encrypt"]);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce },
    aesKey,
    Buffer.concat([Buffer.from(payload), Buffer.from([2])]), // 2 marks the last record
  );

  // Header (RFC 8188): salt, record size, key length, key.
  const sizes = Buffer.alloc(5);
  sizes.writeUInt32BE(4096, 0);
  sizes.writeUInt8(ephemeralPublic.length, 4);
  return Buffer.concat([salt, sizes, ephemeralPublic, Buffer.from(ciphertext)]);
}

async function hkdf(
  secret: ArrayBuffer,
  salt: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8);
}
