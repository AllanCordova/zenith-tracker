"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductShell } from "@/components/product-shell";
import { FormError } from "@/components/ui/form-error";
import { useCheckoutConfig } from "@/hooks/use-checkout-config";
import { useCurrentOrder } from "@/hooks/use-current-order";
import { useCurrentSubscription } from "@/hooks/use-current-subscription";
import { areaPathForRole, getAccessToken, getSessionUser } from "@/lib/session";
import { chargeOrder } from "@/repositories/billing";
import type { MercadoPagoCardFormData } from "@/components/mercadopago-card-payment";

const MercadoPagoCardPayment = dynamic(
  () =>
    import("@/components/mercadopago-card-payment").then(
      (module) => module.MercadoPagoCardPayment,
    ),
  {
    ssr: false,
    loading: () => <p className="zt-apoio mt-8">Carregando formulário…</p>,
  },
);

export default function PagamentoPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const token = getAccessToken();
  const user = getSessionUser();
  const role = user?.role;
  const allowed = Boolean(token && role === "TRAINER");
  const checkout = useCheckoutConfig(allowed);
  const currentOrder = useCurrentOrder(allowed, 3000);
  const subscription = useCurrentSubscription(allowed, 3000);

  useEffect(() => {
    if (!token) {
      router.push("/login");
      return;
    }
    if (role === "STUDENT") {
      router.push(areaPathForRole(role));
    }
  }, [token, role, router]);

  if (!token || role === "STUDENT") {
    return null;
  }

  const amount = currentOrder.data?.amountCents
    ? currentOrder.data.amountCents / 100
    : undefined;
  const orderId = currentOrder.data?.id;
  const publicKey = checkout.data?.publicKey;
  const orderPending = currentOrder.data?.status === "PENDING";
  const active =
    subscription.data?.status === "ACTIVE" &&
    !currentOrder.isPending &&
    !orderPending;

  return (
    <ProductShell>
      <main>
        <h1 className="zt-titulo">Pagamento</h1>
        <p className="zt-corpo mt-2">
          Formulário do Mercado Pago (Checkout Transparente).
        </p>
        {orderPending && publicKey && amount != null && orderId ? (
          <div className="mt-8">
            <MercadoPagoCardPayment
              publicKey={publicKey}
              amount={amount}
              onSubmit={async (formData: MercadoPagoCardFormData) => {
                setError("");
                const identification = formData.payer?.identification;
                try {
                  await chargeOrder({
                    orderId,
                    token: formData.token,
                    paymentMethodId: formData.payment_method_id,
                    issuerId: formData.issuer_id,
                    identification:
                      identification?.type && identification.number
                        ? {
                            type: identification.type,
                            number: identification.number,
                          }
                        : undefined,
                  });
                  router.push("/treinador/pagamento/status");
                } catch (caught) {
                  if (caught instanceof Error) {
                    setError(caught.message);
                    return;
                  }
                  setError("Não deu certo. Verifique a conexão.");
                }
              }}
            />
          </div>
        ) : active ? (
          <>
            <p className="zt-corpo mt-8">Assinatura ativa</p>
            <p className="zt-corpo mt-6">
              <Link href="/treinador" className="underline">
                Voltar ao painel
              </Link>
            </p>
          </>
        ) : (
          <p className="zt-apoio mt-8">Carregando formulário…</p>
        )}
        <FormError>{error}</FormError>
      </main>
    </ProductShell>
  );
}
