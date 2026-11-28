import RedefinirSenha from "@/components/RedefinirSenha";

export const metadata = { title: "Nova senha", robots: { index: false }, referrer: "no-referrer" as const };

export default function Page() {
  return <RedefinirSenha />;
}
