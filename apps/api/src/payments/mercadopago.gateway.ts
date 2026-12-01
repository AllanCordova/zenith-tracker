import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaymentsGateway,
  type ChargeInput,
  type ChargeResult,
  type GatewayPayment,
} from './payments.gateway';

const ORDERS_URL = 'https://api.mercadopago.com/v1/orders';

@Injectable()
export class MercadoPagoPaymentsGateway extends PaymentsGateway {
  constructor(private readonly config: ConfigService) {
    super();
  }

  async charge(input: ChargeInput): Promise<ChargeResult> {
    const amount = amountFromCents(input.amountCents);
    try {
      const order = await this.request<OrderPayload>('POST', ORDERS_URL, {
        idempotencyKey: input.idempotencyKey,
        body: {
          type: 'online',
          processing_mode: 'automatic',
          total_amount: amount,
          external_reference: input.description.replace(/[^A-Za-z0-9_]/g, '_'),
          payer: {
            email: input.payerEmail,
            ...(input.identification
              ? { identification: input.identification }
              : {}),
          },
          transactions: {
            payments: [
              {
                amount,
                payment_method: {
                  id: input.paymentMethodId,
                  type: 'credit_card',
                  token: input.token,
                  installments: 1,
                },
              },
            ],
          },
        },
      });
      return {
        gatewayPaymentId: String(order.id),
        status: gatewayStatus(order.status, order.status_detail),
      };
    } catch (error: unknown) {
      throw gatewayFailure(
        error,
        'Não deu certo cobrar no gateway de pagamento',
      );
    }
  }

  async getPayment(gatewayPaymentId: string): Promise<GatewayPayment> {
    try {
      const order = await this.request<OrderPayload>(
        'GET',
        `${ORDERS_URL}/${encodeURIComponent(gatewayPaymentId)}`,
      );
      return {
        id: String(order.id),
        status: gatewayStatus(order.status, order.status_detail),
      };
    } catch (error: unknown) {
      throw gatewayFailure(
        error,
        'Não deu certo consultar o pagamento no gateway',
      );
    }
  }

  private async request<T>(
    method: 'GET' | 'POST',
    url: string,
    options?: { body?: unknown; idempotencyKey?: string },
  ): Promise<T> {
    const accessToken = this.config.getOrThrow<string>(
      'PAGAMENTO_ACCESS_TOKEN',
    );
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options?.idempotencyKey
          ? { 'X-Idempotency-Key': options.idempotencyKey }
          : {}),
      },
      ...(options?.body ? { body: JSON.stringify(options.body) } : {}),
    });
    if (!response.ok) {
      throw new Error(await errorDetail(response));
    }
    return (await response.json()) as T;
  }
}

type OrderPayload = {
  id?: string | number;
  status?: string;
  status_detail?: string;
};

function amountFromCents(amountCents: number): string {
  return (amountCents / 100).toFixed(2);
}

function gatewayStatus(
  status: string | undefined,
  statusDetail: string | undefined,
): string {
  if (status === 'processed') {
    return 'approved';
  }
  if (status === 'failed') {
    return statusDetail === 'expired' ? 'expired' : 'rejected';
  }
  if (status === 'canceled') {
    return statusDetail === 'expired' ? 'expired' : 'cancelled';
  }
  return 'pending';
}

function gatewayFailure(
  error: unknown,
  fallback: string,
): UnprocessableEntityException {
  const detail = errorDetailFromThrown(error);
  return new UnprocessableEntityException(
    detail ? `${fallback}: ${detail}` : fallback,
  );
}

function errorDetailFromThrown(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('message' in error)) {
    return undefined;
  }
  const message = error.message;
  if (typeof message !== 'string' || message.trim().length === 0) {
    return undefined;
  }
  return message.trim().slice(0, 200);
}

async function errorDetail(response: Response): Promise<string> {
  const text = await response.text();
  try {
    const body = JSON.parse(text) as { message?: unknown };
    if (typeof body.message === 'string' && body.message.trim().length > 0) {
      return body.message.trim().slice(0, 200);
    }
  } catch {
    // corpo que não é JSON
  }
  const trimmed = text.trim();
  return trimmed.slice(0, 200) || `HTTP ${response.status}`;
}
