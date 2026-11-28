import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import PainelCliente from "@/components/PainelCliente";
import { sessaoAtual } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";

// Sem login (ou sem cadastro de cliente) volta para o início; os dados vêm só pela API, já filtrados por quem está logado.
async function Guarda() {
  if (configured() && !(await sessaoAtual({ headers: await headers() }))?.phone) redirect("/");
  return <PainelCliente />;
}

export default function Page() {
  return <Suspense fallback={null}><Guarda /></Suspense>;
}
