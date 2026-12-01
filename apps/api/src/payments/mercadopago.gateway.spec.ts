import { UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoPaymentsGateway } from './mercadopago.gateway';
import type { ChargeInput } from './payments.gateway';

const fetchMock = jest.fn();

const chargeInput: ChargeInput = {
  token: 'card-token',
  amountCents: 4990,
  idempotencyKey: 'order-1-charge',
  payerEmail: 'treinador@example.com',
  paymentMethodId: 'visa',
  issuerId: '310',
  description: 'Assinatura MONTHLY',
  identification: { type: 'CPF', number: '19119119100' },
  notificationUrl: 'https://api.example.com/payments/webhook',
};

describe('MercadoPagoPaymentsGateway', () => {
  const config = {
    getOrThrow: jest.fn().mockReturnValue('TEST-sandbox-access-token'),
  } as unknown as ConfigService;

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
    fetchMock.mockResolvedValue(
      jsonResponse(201, {
        id: 'ORD01',
        status: 'processed',
        status_detail: 'accredited',
      }),
    );
  });

  it('cria uma order com o valor do pedido e traduz processed em approved', async () => {
    const gateway = new MercadoPagoPaymentsGateway(config);
    const result = await gateway.charge(chargeInput);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.mercadopago.com/v1/orders');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer TEST-sandbox-access-token',
      'X-Idempotency-Key': 'order-1-charge',
    });
    expect(JSON.parse(String(init.body))).toEqual({
      type: 'online',
      processing_mode: 'automatic',
      total_amount: '49.90',
      external_reference: 'Assinatura_MONTHLY',
      payer: {
        email: 'treinador@example.com',
        identification: { type: 'CPF', number: '19119119100' },
      },
      transactions: {
        payments: [
          {
            amount: '49.90',
            payment_method: {
              id: 'visa',
              type: 'credit_card',
              token: 'card-token',
              installments: 1,
            },
          },
        ],
      },
    });
    expect(result).toEqual({
      gatewayPaymentId: 'ORD01',
      status: 'approved',
    });
  });

  it('consulta a order e traduz failed em rejected', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        id: 'ORD01',
        status: 'failed',
        status_detail: 'failed',
      }),
    );
    const gateway = new MercadoPagoPaymentsGateway(config);

    await expect(gateway.getPayment('ORD01')).resolves.toEqual({
      id: 'ORD01',
      status: 'rejected',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.mercadopago.com/v1/orders/ORD01',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('devolve 422 com o detalhe quando o Mercado Pago recusa a order', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(401, { message: 'Unauthorized use of live credentials' }),
    );
    const gateway = new MercadoPagoPaymentsGateway(config);

    await expect(gateway.charge(chargeInput)).rejects.toMatchObject({
      response: {
        message:
          'Não deu certo cobrar no gateway de pagamento: Unauthorized use of live credentials',
      },
    });
    await expect(gateway.charge(chargeInput)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });
});

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}
