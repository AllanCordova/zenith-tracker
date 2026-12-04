"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductShell } from "@/components/product-shell";
import { useCurrentOrder } from "@/hooks/use-current-order";
import { useCurrentSubscription } from "@/hooks/use-current-subscription";
import { areaPathForRole, getAccessToken, getSessionUser } from "@/lib/session";

export default function PagamentoStatusPage() {
  const router = useRouter();
  const token = getAccessToken();
  const user = getSessionUser();
  const role = user?.role;
  const allowed = Boolean(token && role === "TRAINER");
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

  const orderPending = currentOrder.data?.status === "PENDING";
  const active = subscription.data?.status === "ACTIVE";
  const consulting =
    !active &&
    !orderPending &&
    (currentOrder.isPending || subscription.isPending);

  return (
    <ProductShell>
      <main>
        <h1 className="zt-titulo">Status do pagamento</h1>
        {consulting ? (
          <p className="zt-corpo mt-2">Consultando o Pedido…</p>
        ) : null}
        {!consulting && orderPending && !active ? (
          <>
            <p className="zt-corpo mt-2">Pendente</p>
            <p className="zt-apoio mt-4" role="status">
              A notificação ainda não chegou. O pedido continua Pendente e a
              carteira ainda não libera.
            </p>
            <p className="zt-corpo mt-6">
              <Link href="/treinador" className="underline">
                Voltar ao painel
              </Link>
            </p>
          </>
        ) : null}
        {active ? (
          <>
            <p className="zt-corpo mt-2">Assinatura ativa</p>
            <p className="zt-apoio mt-4" role="status">
              A notificação do gateway chegou. O pedido foi pago e a carteira
              libera.
            </p>
            <p className="zt-corpo mt-6">
              <Link href="/treinador" className="underline">
                Voltar ao painel
              </Link>
            </p>
          </>
        ) : null}
        {!consulting && !orderPending && !active ? (
          <>
            <p className="zt-corpo mt-2">Sem pedido pendente</p>
            <p className="zt-apoio mt-4" role="status">
              A carteira ainda não libera.
            </p>
            <p className="zt-corpo mt-6">
              <Link href="/treinador" className="underline">
                Voltar ao painel
              </Link>
            </p>
          </>
        ) : null}
      </main>
    </ProductShell>
  );
}
