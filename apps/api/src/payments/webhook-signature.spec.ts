import {
  gatewayPaymentIdFromNotification,
  verifyPagamentoWebhookSignature,
} from './webhook-signature';
import { createHmac } from 'node:crypto';

const ORDER_ID = 'ORDTST01M8MBHBQ4JNS0GJ120W7ZYMG2';

describe('gatewayPaymentIdFromNotification', () => {
  it('preserva as maiúsculas do corpo quando a query chega em minúsculas', () => {
    const id = gatewayPaymentIdFromNotification({
      query: { 'data.id': ORDER_ID.toLowerCase() },
      bodyDataId: ORDER_ID,
    });

    expect(id).toBe(ORDER_ID);
  });

  it('mantém o id da query quando ele já vem com a caixa original', () => {
    const id = gatewayPaymentIdFromNotification({
      query: { 'data.id': ORDER_ID },
      bodyDataId: ORDER_ID,
    });

    expect(id).toBe(ORDER_ID);
  });
});

describe('verifyPagamentoWebhookSignature', () => {
  it('confere a assinatura com o id em minúsculas', () => {
    const secret = 'webhook-secret';
    const requestId = 'req-1';
    const ts = '1700000000';
    const canonical = `id:${ORDER_ID.toLowerCase()};request-id:${requestId};ts:${ts};`;
    const v1 = createHmac('sha256', secret).update(canonical).digest('hex');

    expect(
      verifyPagamentoWebhookSignature({
        secret,
        xSignature: `ts=${ts},v1=${v1}`,
        xRequestId: requestId,
        dataId: ORDER_ID,
      }),
    ).toBe(true);
  });
});
