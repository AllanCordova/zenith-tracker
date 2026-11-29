import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoPaymentsGateway } from './mercadopago.gateway';
import type { ChargeInput } from './payments.gateway';

const createMock = jest.fn();
const getMock = jest.fn();

jest.mock('mercadopago', () => ({
  MercadoPagoConfig: jest.fn().mockImplementation(() => ({})),
  Payment: jest.fn().mockImplementation(() => ({
    create: createMock,
    get: getMock,
  })),
}));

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
    createMock.mockReset();
    getMock.mockReset();
    createMock.mockResolvedValue({ id: 12345, status: 'pending' });
  });

  it('chama payment.create no formato do Mercado Pago, com o valor do pedido', async () => {
    const gateway = new MercadoPagoPaymentsGateway(config);
    const result = await gateway.charge(chargeInput);

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock).toHaveBeenCalledWith({
      body: {
        transaction_amount: 49.9,
        token: 'card-token',
        description: 'Assinatura MONTHLY',
        installments: 1,
        payment_method_id: 'visa',
        issuer_id: 310,
        payer: {
          email: 'treinador@example.com',
          identification: { type: 'CPF', number: '19119119100' },
        },
        notification_url: 'https://api.example.com/payments/webhook',
      },
      requestOptions: { idempotencyKey: 'order-1-charge' },
    });
    expect(result).toEqual({
      gatewayPaymentId: '12345',
      status: 'pending',
    });
  });

  it('consulta o pagamento pelo id da notificação', async () => {
    getMock.mockResolvedValue({ id: 12345, status: 'approved' });
    const gateway = new MercadoPagoPaymentsGateway(config);

    await expect(gateway.getPayment('12345')).resolves.toEqual({
      id: '12345',
      status: 'approved',
    });
    expect(getMock).toHaveBeenCalledWith({ id: '12345' });
  });

  it('converte falha do SDK em BadGatewayException com detalhe', async () => {
    createMock.mockRejectedValue(
      new Error('Unauthorized use of live credentials'),
    );
    const gateway = new MercadoPagoPaymentsGateway(config);

    await expect(gateway.charge(chargeInput)).rejects.toMatchObject({
      response: {
        message:
          'Não deu certo cobrar no gateway de pagamento: Unauthorized use of live credentials',
      },
    });
    await expect(gateway.charge(chargeInput)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});
