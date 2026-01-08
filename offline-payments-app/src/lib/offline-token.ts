import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import type { OfflinePaymentToken, Invoice } from '@/types';

function generateNonce(): string {
  const array = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join(
    ''
  );
}

function generateSignature(data: string, nonce: string): string {
  const combined = `${data}:${nonce}:${Date.now()}`;
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

export async function createOfflinePaymentToken(
  invoice: Invoice
): Promise<OfflinePaymentToken> {
  const tokenId = uuidv4();
  const nonce = generateNonce();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const dataToSign = JSON.stringify({
    invoiceId: invoice.invoiceId,
    amount: invoice.amount,
    currency: invoice.currency,
    recipientAddress: invoice.address,
    tokenAddress: invoice.tokenAddress,
  });

  const signature = generateSignature(dataToSign, nonce);

  const token: OfflinePaymentToken = {
    tokenId,
    invoiceId: invoice.invoiceId,
    amount: invoice.amount,
    currency: invoice.currency,
    tokenAddress: invoice.tokenAddress || undefined,
    tokenSymbol: invoice.tokenSymbol,
    recipientAddress: invoice.address,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    status: 'pending',
    signature,
    nonce,
  };

  await db.paymentTokens.add(token);
  return token;
}

export async function getOfflinePaymentToken(
  tokenId: string
): Promise<OfflinePaymentToken | undefined> {
  return db.paymentTokens.get(tokenId);
}

export async function getPendingPaymentTokens(): Promise<OfflinePaymentToken[]> {
  return db.paymentTokens.where('status').equals('pending').toArray();
}

export async function getExpiredPaymentTokens(): Promise<OfflinePaymentToken[]> {
  const now = new Date().toISOString();
  return db.paymentTokens
    .where('status')
    .equals('pending')
    .filter((token) => token.expiresAt < now)
    .toArray();
}

export async function markTokenAsProcessed(
  tokenId: string
): Promise<void> {
  await db.paymentTokens.update(tokenId, {
    status: 'processed',
    processedAt: new Date().toISOString(),
  });
}

export async function markTokenAsFailed(
  tokenId: string,
  errorMessage: string
): Promise<void> {
  await db.paymentTokens.update(tokenId, {
    status: 'failed',
    errorMessage,
  });
}

export async function markTokenAsExpired(tokenId: string): Promise<void> {
  await db.paymentTokens.update(tokenId, {
    status: 'expired',
  });
}

export async function cleanupExpiredTokens(): Promise<number> {
  const expiredTokens = await getExpiredPaymentTokens();
  for (const token of expiredTokens) {
    await markTokenAsExpired(token.tokenId);
  }
  return expiredTokens.length;
}

export function validatePaymentToken(token: OfflinePaymentToken): {
  valid: boolean;
  reason?: string;
} {
  if (token.status !== 'pending') {
    return { valid: false, reason: `Token status is ${token.status}` };
  }

  const now = new Date();
  const expiresAt = new Date(token.expiresAt);
  if (now > expiresAt) {
    return { valid: false, reason: 'Token has expired' };
  }

  const dataToSign = JSON.stringify({
    invoiceId: token.invoiceId,
    amount: token.amount,
    currency: token.currency,
    recipientAddress: token.recipientAddress,
    tokenAddress: token.tokenAddress,
  });

  const expectedSignature = generateSignature(dataToSign, token.nonce);
  if (token.signature !== expectedSignature) {
    return { valid: false, reason: 'Invalid token signature' };
  }

  return { valid: true };
}
