import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AdminPanel from "@/components/AdminPanel";
import { isAdmin, sessaoAtual } from "@/lib/server/auth";
import { configured } from "@/lib/server/db";

// Barreira no servidor: quem não é administrador nem recebe o painel (a API também confere cada chamada).
async function Guarda() {
  if (configured() && !isAdmin(await sessaoAtual({ headers: await headers() }))) redirect("/");
  return <AdminPanel />;
}

export default function Page() {
  return <Suspense fallback={null}><Guarda /></Suspense>;
}
