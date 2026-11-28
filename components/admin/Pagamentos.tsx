"use client";
import { type Agendamento, K, type Settings, brl, defaultSettings, fmtDate, num, useList, useStore } from "@/lib/data";
import { Card, Empty, Field, Title, inp } from "./ui";

const Tag = ({ children, tone = "server" }: { children: React.ReactNode; tone?: "server" | "public" }) => (
  <span className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wider ${tone === "server" ? "bg-rose-100 text-rose-800" : "bg-beige/70 text-cocoa"}`}>{children}</span>
);

export default function Pagamentos() {
  const [s, setS] = useStore<Settings>(K.settings, defaultSettings);
  const [agenda] = useList<Agendamento>(K.agenda, []);
  const up = (p: Partial<Settings>) => setS({ ...s, ...p });
  const pagos = agenda.filter((a) => a.pago !== "nao" && a.status !== "cancelado").sort((a, b) => b.data.localeCompare(a.data));
  const sinal = (a: Agendamento) => (a.pago === "total" ? a.valor : s.sinalTipo === "percentual" ? Math.round(a.valor * s.sinalValor) / 100 : Math.min(s.sinalValor, a.valor));
  const exemplo = s.sinalValor; // serviço de exemplo de R$ 100: percentual e valor fixo coincidem
  const validade = Math.max(30, s.validadeMin);
  return (
    <div className="space-y-6">
      <Title sub="Pix do Mercado Pago: sinal de agendamento, QR Code e checkout">Pagamentos</Title>
      <p className="rise rounded-2xl border border-beige bg-beige/30 p-3 text-xs leading-relaxed text-cocoa/80">
        Protótipo: esta tela guarda só as regras do sinal e os textos. As credenciais do Mercado Pago aparecem bloqueadas de propósito: o site é público, então elas nunca ficam no código nem nesta página. Elas serão configuradas como variáveis secretas no servidor quando o backend for publicado.
      </p>

      <Card className="rise space-y-3">
        <h2 className="font-bold text-cocoa">Integração Mercado Pago</h2>
        <Field label="Ambiente"><select className={inp} value={s.mpAmbiente} onChange={(e) => up({ mpAmbiente: e.target.value as Settings["mpAmbiente"] })}><option value="teste">Teste (sandbox)</option><option value="producao">Produção (cobranças reais)</option></select></Field>
        <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-cocoa">Public Key<Tag tone="public">pública</Tag></span><input className={inp} disabled placeholder="APP_USR-… (variável do servidor)" /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-cocoa">Access Token<Tag>só servidor</Tag></span><input className={inp} disabled placeholder="Configurado no servidor, nunca aqui" /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-cocoa">Secret do webhook (assinatura)<Tag>só servidor</Tag></span><input className={inp} disabled placeholder="Gerado no painel do Mercado Pago" /></label>
        <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-cocoa">URL de notificação (webhook)</span><input className={inp} disabled value="https://SEU-DOMÍNIO/api/webhooks/mercadopago" readOnly />
          <span className="mt-1 block text-xs text-cocoa/75">Endereço que será cadastrado em Suas integrações, Webhooks, evento "Pagamentos". Fica definitivo quando o site for publicado.</span></label>
        <Field label="Descrição na fatura do cartão/Pix (até 13 letras)"><input className={inp} maxLength={13} value={s.descricaoFatura} onChange={(e) => up({ descricaoFatura: e.target.value.toUpperCase() })} /></Field>
      </Card>

      <Card className="rise space-y-3">
        <h2 className="font-bold text-cocoa">Sinal de agendamento</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo do sinal"><select className={inp} value={s.sinalTipo} onChange={(e) => up({ sinalTipo: e.target.value as Settings["sinalTipo"] })}><option value="percentual">% do serviço</option><option value="fixo">Valor fixo (R$)</option></select></Field>
          <Field label={s.sinalTipo === "percentual" ? "Percentual (%)" : "Valor (R$)"}><input className={inp} inputMode="decimal" placeholder={s.sinalTipo === "percentual" ? "50" : "0,00"} value={String(s.sinalValor).replace(".", ",")} onChange={(e) => up({ sinalValor: Math.max(0, num(e.target.value)) })} /></Field>
        </div>
        <Field label="Validade da reserva / do Pix (minutos)" hint="Tempo para pagar antes de o horário ser liberado. O Pix do Mercado Pago aceita no mínimo 30 minutos."><input className={inp} inputMode="numeric" value={s.validadeMin} onChange={(e) => up({ validadeMin: Math.max(1, parseInt(e.target.value) || 1) })} onBlur={() => up({ validadeMin: validade })} /></Field>
        <Field label="Chave Pix de contingência" hint="Mostrada à cliente se o QR Code não for gerado."><input className={inp} placeholder="CPF, e-mail, telefone ou chave aleatória" value={s.pixContingencia} onChange={(e) => up({ pixContingencia: e.target.value })} /></Field>
        <Field label="Texto exibido na geração do QR Code" hint="Use {valor} para inserir o valor do sinal."><textarea className={inp} rows={3} value={s.textoQr} onChange={(e) => up({ textoQr: e.target.value })} /></Field>
        <div className="rounded-2xl bg-sand/70 p-3 text-sm text-cocoa"><p className="mb-1 text-xs font-bold uppercase tracking-wider text-cocoa/75">Pré-visualização (serviço de R$ 100,00)</p>{s.textoQr.replace("{valor}", brl(exemplo))}</div>
        <p className="text-xs text-cocoa/70">As alterações são salvas automaticamente.</p>
      </Card>

      <Card className="rise space-y-3">
        <h2 className="font-bold text-cocoa">Como o Pix vai funcionar (precisa do backend)</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-cocoa/80">
          <li>A cliente escolhe o serviço e o horário. O servidor cria o pagamento Pix no Mercado Pago com o valor do sinal, o e-mail da cliente, o código do agendamento e a validade.</li>
          <li>O Mercado Pago devolve o QR Code e o código "copia e cola", que aparecem para a cliente junto do texto acima.</li>
          <li>O horário fica reservado até a validade. Se não pagar, a reserva é cancelada e o horário volta a ficar livre.</li>
          <li>Ao pagar, o Mercado Pago avisa o webhook. O servidor confere a assinatura com o secret, consulta o pagamento e, se aprovado, confirma o agendamento e atualiza o cartão fidelidade.</li>
          <li>Se o QR Code falhar, a cliente vê a chave Pix de contingência e envia o comprovante pelo WhatsApp.</li>
        </ol>
        <p className="rounded-2xl bg-beige/40 p-3 text-xs leading-relaxed text-cocoa/80"><b>O que será preciso:</b> Access Token e Public Key (teste e produção), o Secret do webhook e o domínio final. Cadastre-os você mesmo como variáveis de ambiente no servidor, sem enviar por chat.</p>
      </Card>

      <section><h2 className="mb-2 text-base font-bold text-cocoa">Histórico de pagamentos</h2>
        {pagos.length === 0 ? <Empty>Nenhum pagamento registrado.</Empty> : (
          <ul className="space-y-2">{pagos.map((a) => (
            <li key={a.id}><Card className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><span className="block truncate font-bold text-cocoa">{a.clienteNome}</span><span className="text-xs text-cocoa/75">{fmtDate(a.data)} · {a.servicoNome}</span></span>
              <span className="shrink-0 text-right"><b className="block text-cocoa">{brl(sinal(a))}</b><span className="text-[11px] font-semibold text-cocoa/75">{a.pago === "total" ? "Pago 100%" : "Sinal"}</span></span></Card></li>))}</ul>)}
      </section>
    </div>
  );
}
