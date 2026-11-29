"use client";

import { useEffect } from "react";
import { CardPayment, initMercadoPago } from "@mercadopago/sdk-react";

export type MercadoPagoCardFormData = {
  token: string;
  payment_method_id: string;
  issuer_id: string;
  payer: {
    email?: string;
    identification?: { type?: string; number?: string };
  };
};

type Props = {
  publicKey: string;
  amount: number;
  onSubmit: (formData: MercadoPagoCardFormData) => Promise<void>;
};

export function MercadoPagoCardPayment({ publicKey, amount, onSubmit }: Props) {
  useEffect(() => {
    initMercadoPago(publicKey, { locale: "pt-BR" });
  }, [publicKey]);

  return (
    <CardPayment
      locale="pt-BR"
      initialization={{ amount }}
      onSubmit={onSubmit}
    />
  );
}
