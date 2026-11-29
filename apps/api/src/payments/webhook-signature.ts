import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyPagamentoWebhookSignature(input: {
  secret: string;
  xSignature: string | undefined;
  xRequestId: string | undefined;
  dataId: string;
}): boolean {
  if (!input.xSignature || !input.xRequestId) {
    return false;
  }

  const parts = Object.fromEntries(
    input.xSignature.split(',').map((part) => {
      const [key, ...rest] = part.split('=');
      return [key?.trim() ?? '', rest.join('=').trim()];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) {
    return false;
  }

  const canonical = `id:${input.dataId.toLowerCase()};request-id:${input.xRequestId};ts:${ts};`;
  const expected = createHmac('sha256', input.secret)
    .update(canonical)
    .digest('hex');

  if (expected.length !== v1.length) {
    return false;
  }

  return timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
}

export function gatewayPaymentIdFromNotification(input: {
  query: Record<string, unknown>;
  bodyDataId: string;
}): string {
  const literal = input.query['data.id'];
  if (typeof literal === 'string' && literal.length > 0) {
    return literal.toLowerCase();
  }

  const nested = input.query.data;
  if (nested && typeof nested === 'object' && 'id' in nested) {
    const id = (nested as { id?: unknown }).id;
    if (typeof id === 'string' && id.length > 0) {
      return id.toLowerCase();
    }
    if (typeof id === 'number') {
      return String(id);
    }
  }

  return input.bodyDataId.toLowerCase();
}
