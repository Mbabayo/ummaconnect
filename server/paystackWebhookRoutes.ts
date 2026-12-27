import crypto from 'crypto';
import express, { type Express, type Request, type Response } from 'express';

const PAYSTACK_SIGNATURE_HEADER = 'x-paystack-signature';
const PAYSTACK_REF_RE = /^[a-zA-Z0-9._-]{3,120}$/;
const SHA512_HEX_RE = /^[a-f0-9]{128}$/i;
const PROCESSED_EVENT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_PROCESSED_EVENTS = 5000;

export interface PaystackWebhookPayload {
  event?: unknown;
  data?: {
    id?: unknown;
    reference?: unknown;
    amount?: unknown;
    currency?: unknown;
    status?: unknown;
    paid_at?: unknown;
    channel?: unknown;
    customer?: {
      email?: unknown;
    };
    metadata?: Record<string, unknown>;
  };
}

export interface VerifiedPaystackTransaction {
  reference: string;
  event: string;
  amountKobo: number;
  amountMajor: number;
  currency: string;
  status: string;
  channel?: string;
  paidAt?: string;
  gatewayVerified: boolean;
}

export interface PaystackWebhookHandlers {
  onChargeSuccess?: (tx: VerifiedPaystackTransaction) => Promise<void> | void;
  onChargeFailed?: (tx: VerifiedPaystackTransaction) => Promise<void> | void;
  onTransferEvent?: (event: string, reference: string, status: string) => Promise<void> | void;
}

const processedEventKeys = new Map<string, number>();

function pruneProcessedEvents(now = Date.now()): void {
  for (const [key, expiresAt] of processedEventKeys) {
    if (expiresAt <= now) processedEventKeys.delete(key);
  }
  if (processedEventKeys.size > MAX_PROCESSED_EVENTS) {
    const excess = processedEventKeys.size - MAX_PROCESSED_EVENTS;
    let removed = 0;
    for (const key of processedEventKeys.keys()) {
      processedEventKeys.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function markAndCheckDuplicate(key: string): boolean {
  const now = Date.now();
  pruneProcessedEvents(now);
  if (processedEventKeys.has(key)) return true;
  processedEventKeys.set(key, now + PROCESSED_EVENT_TTL_MS);
  return false;
}

function unmarkProcessed(key: string): void {
  processedEventKeys.delete(key);
}

/**
 * Verifies the raw Paystack webhook request body against x-paystack-signature
 * using HMAC-SHA512 and constant-time comparison.
 */
export function verifyPaystackSignature(
  rawBody: Buffer,
  signatureHeader: string,
  secret: string
): boolean {
  const trimmedSig = signatureHeader.trim();
  if (!secret || !SHA512_HEX_RE.test(trimmedSig)) return false;

  const expectedHex = crypto
    .createHmac('sha512', secret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = Buffer.from(trimmedSig, 'hex');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Optionally cross-checks a transaction reference directly with Paystack's API
 * when PAYSTACK_SECRET_KEY is configured on the server.
 */
async function confirmTransactionWithPaystack(
  reference: string,
  expectedAmountKobo: number,
  expectedCurrency: string
): Promise<{ verified: boolean; status?: string }> {
  const secretKey = process.env['PAYSTACK_SECRET_KEY']?.trim();
  if (!secretKey) {
    return { verified: false };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );
    if (!resp.ok) {
      return { verified: false };
    }
    const json = (await resp.json()) as {
      status?: boolean;
      data?: {
        status?: unknown;
        reference?: unknown;
        amount?: unknown;
        currency?: unknown;
      };
    };
    const data = json?.data;
    const remoteRef = typeof data?.reference === 'string' ? data.reference : '';
    const remoteStatus = typeof data?.status === 'string' ? data.status : '';
    const remoteAmount = typeof data?.amount === 'number' ? data.amount : NaN;
    const remoteCurrency = typeof data?.currency === 'string' ? data.currency.toUpperCase() : '';

    const matches =
      json?.status === true &&
      remoteStatus === 'success' &&
      remoteRef === reference &&
      remoteAmount === expectedAmountKobo &&
      remoteCurrency === expectedCurrency;

    return { verified: matches, status: remoteStatus };
  } catch {
    return { verified: false };
  } finally {
    clearTimeout(timeout);
  }
}

function getValidatedReference(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return PAYSTACK_REF_RE.test(trimmed) ? trimmed : null;
}

export function registerPaystackWebhookRoutes(
  app: Express,
  handlers: PaystackWebhookHandlers = {}
): void {
  // Raw body middleware MUST run before any JSON body parser for exact HMAC-SHA512 verification.
  app.post(
    '/api/webhooks/paystack',
    express.raw({ type: 'application/json', limit: '1mb' }),
    async (req: Request, res: Response) => {
      const webhookSecret = process.env['PAYSTACK_WEBHOOK_SECRET']?.trim() || '';
      if (!webhookSecret) {
        res.status(503).json({ error: 'Paystack webhook secret is not configured on the server.' });
        return;
      }

      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (rawBody.length === 0) {
        res.status(400).json({ error: 'Empty webhook payload.' });
        return;
      }

      const signature = String(req.headers[PAYSTACK_SIGNATURE_HEADER] ?? '');
      if (!verifyPaystackSignature(rawBody, signature, webhookSecret)) {
        res.status(401).json({ error: 'Invalid webhook signature.' });
        return;
      }

      let payload: PaystackWebhookPayload;
      try {
        payload = JSON.parse(rawBody.toString('utf8')) as PaystackWebhookPayload;
      } catch {
        res.status(400).json({ error: 'Malformed JSON payload.' });
        return;
      }

      const eventName = typeof payload.event === 'string' ? payload.event.trim() : '';
      const reference = getValidatedReference(payload.data?.reference);
      if (!eventName || !reference) {
        res.status(400).json({ error: 'Missing required webhook event or transaction reference.' });
        return;
      }

      const idempotencyKey = `${eventName}:${reference}`;
      if (markAndCheckDuplicate(idempotencyKey)) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }

      try {
        const amountRaw = typeof payload.data?.amount === 'number' ? payload.data.amount : 0;
        const amountKobo = Number.isSafeInteger(amountRaw) && amountRaw >= 0 ? amountRaw : 0;
        const currencyRaw =
          typeof payload.data?.currency === 'string' ? payload.data.currency.trim().toUpperCase() : 'NGN';
        const currency = /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : 'NGN';
        const status = typeof payload.data?.status === 'string' ? payload.data.status.trim() : 'unknown';
        const channel = typeof payload.data?.channel === 'string' ? payload.data.channel.trim().slice(0, 40) : undefined;
        const paidAt = typeof payload.data?.paid_at === 'string' ? payload.data.paid_at.trim().slice(0, 64) : undefined;

        switch (eventName) {
          case 'charge.success': {
            if (amountKobo <= 0) {
              unmarkProcessed(idempotencyKey);
              res.status(400).json({ error: 'Invalid transaction amount.' });
              return;
            }
            const confirm = await confirmTransactionWithPaystack(reference, amountKobo, currency);
            if (process.env['PAYSTACK_SECRET_KEY']?.trim() && !confirm.verified) {
              unmarkProcessed(idempotencyKey);
              res.status(409).json({ error: 'Transaction verification with Paystack did not match.' });
              return;
            }
            const tx: VerifiedPaystackTransaction = {
              reference,
              event: eventName,
              amountKobo,
              amountMajor: amountKobo / 100,
              currency,
              status: confirm.status || status,
              channel,
              paidAt,
              gatewayVerified: confirm.verified,
            };
            if (handlers.onChargeSuccess) {
              await handlers.onChargeSuccess(tx);
            }
            console.info(
              `[paystack-webhook] processed=${eventName} ref=${reference} amount=${tx.amountMajor} ${currency} gatewayVerified=${confirm.verified}`
            );
            break;
          }

          case 'charge.failed': {
            const tx: VerifiedPaystackTransaction = {
              reference,
              event: eventName,
              amountKobo,
              amountMajor: amountKobo / 100,
              currency,
              status,
              channel,
              paidAt,
              gatewayVerified: false,
            };
            if (handlers.onChargeFailed) {
              await handlers.onChargeFailed(tx);
            }
            console.info(`[paystack-webhook] processed=${eventName} ref=${reference} status=${status}`);
            break;
          }

          case 'transfer.success':
          case 'transfer.failed':
          case 'transfer.reversed': {
            if (handlers.onTransferEvent) {
              await handlers.onTransferEvent(eventName, reference, status);
            }
            console.info(`[paystack-webhook] processed=${eventName} ref=${reference} status=${status}`);
            break;
          }

          default: {
            // Acknowledge valid signed events we do not explicitly act on
            console.info(`[paystack-webhook] acknowledged=${eventName} ref=${reference}`);
            break;
          }
        }

        res.status(200).json({ received: true });
      } catch (err) {
        unmarkProcessed(idempotencyKey);
        console.error('[paystack-webhook] handler error:', err instanceof Error ? err.message : 'unknown error');
        res.status(500).json({ error: 'Unable to process webhook event.' });
      }
    }
  );
}
