export type PayerIdentification = {
  type: string;
  number: string;
};

export type ChargeInput = {
  token: string;
  amountCents: number;
  idempotencyKey: string;
  payerEmail: string;
  paymentMethodId: string;
  description: string;
  issuerId?: string;
  identification?: PayerIdentification;
  notificationUrl?: string;
};

export type ChargeResult = {
  gatewayPaymentId: string;
  status: string;
};

export type GatewayPayment = {
  id: string;
  status: string;
};

export abstract class PaymentsGateway {
  abstract charge(input: ChargeInput): Promise<ChargeResult>;
  abstract getPayment(gatewayPaymentId: string): Promise<GatewayPayment>;
}
