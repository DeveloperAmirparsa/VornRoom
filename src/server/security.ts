import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../db/index.ts';
import { auditEvents, webhookDeliveries, webhookEndpoints } from '../db/schema.ts';
import { and, eq } from 'drizzle-orm';

const EPHEMERAL_ROOM_SECRET = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_WEBHOOK_SECRET = crypto.randomBytes(32).toString('hex');

function getRoomSecret(): string {
  return process.env['ROOM_TOKEN_SECRET']?.trim() || EPHEMERAL_ROOM_SECRET;
}

function getWebhookMasterSecret(): string {
  return process.env['WEBHOOK_SIGNING_SECRET']?.trim() || EPHEMERAL_WEBHOOK_SECRET;
}

export interface RoomTokenPayload {
  sessionId: string;
  organizationId: string;
  participantId: string;
  participantKey: string;
  displayName: string;
  role: 'host' | 'moderator' | 'participant' | 'guest';
  capabilities: string[];
  exp: number;
}

export function signRoomToken(payload: Omit<RoomTokenPayload, 'exp'>, ttlSeconds = 14400): string {
  const full: RoomTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getRoomSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyRoomToken(token: string): RoomTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto.createHmac('sha256', getRoomSecret()).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as RoomTokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function signDownloadToken(
  resourceType: 'asset' | 'recording',
  resourceId: string,
  organizationId: string,
  ttlSeconds = 300,
): string {
  const payload = {
    resourceType,
    resourceId,
    organizationId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getRoomSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyDownloadToken(token: string): {
  resourceType: 'asset' | 'recording';
  resourceId: string;
  organizationId: string;
} | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto.createHmac('sha256', getRoomSecret()).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifySecret(secret: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(secret, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      if (rateBuckets.size > 5000) {
        const firstKey = rateBuckets.keys().next().value;
        if (firstKey) rateBuckets.delete(firstKey);
      }
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
      return;
    }
    existing.count += 1;
    next();
  };
}

export const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');

export function ensureStorageDir(subFolder: 'assets' | 'recordings' | 'logos'): string {
  const target = path.resolve(STORAGE_ROOT, subFolder);
  if (!target.startsWith(STORAGE_ROOT + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.mkdirSync(target, { recursive: true });
  return target;
}

export function resolveSafeStoragePath(storageKey: string): string {
  const resolved = path.resolve(STORAGE_ROOT, storageKey);
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) {
    throw new Error('Path traversal blocked');
  }
  return resolved;
}

export function detectAllowedMimeFromBuffer(
  buf: Buffer,
  declaredMime: string,
): { valid: boolean; mime: string } {
  if (buf.length < 4) return { valid: false, mime: declaredMime };
  const hex = buf.subarray(0, 8).toString('hex').toLowerCase();
  if (buf.subarray(0, 4).toString('ascii') === '%PDF') {
    return { valid: true, mime: 'application/pdf' };
  }
  if (hex.startsWith('89504e47')) {
    return { valid: true, mime: 'image/png' };
  }
  if (hex.startsWith('ffd8ff')) {
    return { valid: true, mime: 'image/jpeg' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { valid: true, mime: 'image/webp' };
  }
  if (hex.startsWith('1a45dfa3')) {
    return { valid: true, mime: 'video/webm' };
  }
  if (declaredMime === 'text/plain' || declaredMime === 'text/csv') {
    return { valid: true, mime: declaredMime };
  }
  return { valid: false, mime: declaredMime };
}

export async function recordAuditEvent(params: {
  organizationId?: string | null;
  sessionId?: string | null;
  actorUserId?: number | null;
  actorEmail?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db.insert(auditEvents).values({
      organizationId: params.organizationId ?? null,
      sessionId: params.sessionId ?? null,
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      metadata: params.metadata ?? {},
      correlationId: crypto.randomUUID(),
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

export async function dispatchWebhookEvent(
  organizationId: string,
  eventType: string,
  payload: Record<string, unknown>,
) {
  try {
    const endpoints = await db
      .select()
      .from(webhookEndpoints)
      .where(and(eq(webhookEndpoints.organizationId, organizationId), eq(webhookEndpoints.active, true)));

    for (const ep of endpoints) {
      if (!ep.events.includes(eventType) && !ep.events.includes('*')) continue;
      const bodyStr = JSON.stringify({
        id: crypto.randomUUID(),
        event: eventType,
        organizationId,
        timestamp: new Date().toISOString(),
        data: payload,
      });
      const signature = crypto
        .createHmac('sha256', ep.secretHash || getWebhookMasterSecret())
        .update(bodyStr)
        .digest('hex');

      let statusCode = 200;
      try {
        const parsed = new URL(ep.url);
        const hostname = parsed.hostname.toLowerCase();
        const isPrivate =
          hostname === 'localhost' ||
          hostname === '127.0.0.1' ||
          hostname === '169.254.169.254' ||
          hostname.startsWith('10.') ||
          hostname.startsWith('192.168.');
        if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !isPrivate) {
          const resp = await fetch(ep.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-VornRoom-Signature': `sha256=${signature}`,
              'X-VornRoom-Event': eventType,
            },
            body: bodyStr,
            signal: AbortSignal.timeout(4000),
          });
          statusCode = resp.status;
        } else {
          statusCode = 403;
        }
      } catch {
        statusCode = 502;
      }

      await db.insert(webhookDeliveries).values({
        organizationId,
        webhookId: ep.id,
        eventType,
        payload,
        statusCode,
        attempts: 1,
      });
    }
  } catch (err) {
    console.error('Webhook dispatch failed:', err);
  }
}
