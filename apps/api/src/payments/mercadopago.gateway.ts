import {
  BadGatewayException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoConfig, Payment } from 'mercadopago';
import {
  PaymentsGateway,
  type ChargeInput,
  type ChargeResult,
  type GatewayPayment,
} from './payments.gateway';

@Injectable()
export class MercadoPagoPaymentsGateway extends PaymentsGateway {
  constructor(private readonly config: ConfigService) {
    super();
  }

  async charge(input: ChargeInput): Promise<ChargeResult> {
    const payment = this.paymentApi();
    const issuerId = input.issuerId ? Number(input.issuerId) : undefined;
    try {
      const result = await payment.create({
        body: {
          transaction_amount: input.amountCents / 100,
          token: input.token,
          description: input.description,
          installments: 1,
          payment_method_id: input.paymentMethodId,
          ...(Number.isInteger(issuerId) ? { issuer_id: issuerId } : {}),
          payer: {
            email: input.payerEmail,
            ...(input.identification
              ? {
                  identification: {
                    type: input.identification.type,
                    number: input.identification.number,
                  },
                }
              : {}),
          },
          ...(input.notificationUrl
            ? { notification_url: input.notificationUrl }
            : {}),
        },
        requestOptions: { idempotencyKey: input.idempotencyKey },
      });

      return {
        gatewayPaymentId: String(result.id),
        status: result.status ?? 'pending',
      };
    } catch (error: unknown) {
      throw gatewayFailure(error, 'Não deu certo cobrar no gateway de pagamento');
    }
  }

  async getPayment(gatewayPaymentId: string): Promise<GatewayPayment> {
    const payment = this.paymentApi();
    try {
      const result = await payment.get({ id: gatewayPaymentId });
      return {
        id: String(result.id),
        status: result.status ?? 'pending',
      };
    } catch (error: unknown) {
      throw gatewayFailure(
        error,
        'Não deu certo consultar o pagamento no gateway',
      );
    }
  }

  private paymentApi(): Payment {
    const accessToken = this.config.getOrThrow<string>('PAGAMENTO_ACCESS_TOKEN');
    return new Payment(new MercadoPagoConfig({ accessToken }));
  }
}

function gatewayFailure(error: unknown, fallback: string): BadGatewayException {
  const detail = mercadoPagoErrorDetail(error);
  return new BadGatewayException(detail ? `${fallback}: ${detail}` : fallback);
}

function mercadoPagoErrorDetail(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const message = 'message' in error ? error.message : undefined;
  if (typeof message === 'string' && message.trim().length > 0) {
    return message.trim().slice(0, 200);
  }
  return undefined;
}
