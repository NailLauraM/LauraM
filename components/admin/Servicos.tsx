"use client";
import { useState } from "react";
import { type Adicional, type Servico, K, brl, precoFinal, temPromo, defaultAdicionais, defaultServicos, num, uid, useList } from "@/lib/data";
import { moneyToMask } from "@/lib/mask";
import { uploadImage } from "@/lib/photos";
import { Btn, Card, Empty, Field, Icon, Sheet, Title, inp, useConfirm, MoneyInput } from "./ui";

/** Campo de foto do serviço/adicional: envia ao servidor (somente JPEG já reduzido, validado lá) e guarda a URL. */
function FotoCampo({ foto, onChange }: { foto?: string; onChange: (url: string | undefined) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 15_000_000) { setMsg("Use uma imagem JPG, PNG ou WebP de até 15 MB."); return; }
    setBusy(true); setMsg("");
    try { onChange(await uploadImage(f, 800)); } catch (er) { setMsg(er instanceof Error ? er.message : "Não foi possível enviar a foto."); }
    setBusy(false);
  }
  return (
    <div className="rounded-2xl bg-sand/70 p-3">
      <p className="mb-2 text-sm font-semibold text-cocoa">Foto</p>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {foto ? <img src={foto} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-white/70 text-xs text-cocoa/60">Sem foto</span>}
        <div className="flex flex-wrap gap-2">
          <label className={`inline-flex min-h-10 cursor-pointer items-center rounded-full bg-cocoa px-4 text-sm font-semibold text-white ${busy ? "opacity-60" : ""}`}>{busy ? "Enviando..." : foto ? "Trocar foto" : "Subir foto"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={pick} /></label>
          {foto && <Btn kind="soft" onClick={() => onChange(undefined)}>Remover</Btn>}
        </div>
      </div>
      {msg && <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{msg}</p>}
    </div>
  );
}

export default function Servicos() {
  const [servicos, setServicos] = useList<Servico>(K.servicos, defaultServicos);
  const [adicionais, setAdicionais] = useList<Adicional>(K.adicionais, defaultAdicionais);
  const [ask, confirmNode] = useConfirm();
  const [sv, setSv] = useState<(Servico & { _p: string; _promo: string }) | null>(null);
  const [ad, setAd] = useState<(Adicional & { _p: string }) | null>(null);

  const saveSv = () => {
    if (!sv || !sv.nome.trim()) return;
    const { _p, _promo, ...s } = sv; const preco = num(_p); const pr = num(_promo); const item: Servico = { ...s, preco, promo: pr > 0 && pr < preco ? pr : undefined };
    setServicos((l) => (l.some((x) => x.id === item.id) ? l.map((x) => (x.id === item.id ? item : x)) : [...l, item]));
    setSv(null);
  };
  const saveAd = () => {
    if (!ad || !ad.nome.trim()) return;
    const { _p, ...s } = ad; const item = { ...s, preco: num(_p) };
    setAdicionais((l) => (l.some((x) => x.id === item.id) ? l.map((x) => (x.id === item.id ? item : x)) : [...l, item]));
    setAd(null);
  };

  return (
    <div className="space-y-8">
      <section>
        <Title sub="Serviços oferecidos no agendamento" action={<Btn onClick={() => setSv({ id: uid(), nome: "", preco: 0, duracao: 60, fidelidade: false, ativo: true, _p: "", _promo: "" })}><Icon name="plus" className="h-4 w-4" />Novo serviço</Btn>}>Serviços</Title>
        {servicos.length === 0 ? <Empty>Nenhum serviço cadastrado.</Empty> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {servicos.map((s) => (
              <li key={s.id}><Card className={s.ativo ? "" : "opacity-60"}>
                <div className="flex items-start justify-between gap-3">
                  {s.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.foto} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1"><p className="truncate font-bold text-cocoa">{s.nome}</p>
                    <p className="text-sm text-cocoa/80">{temPromo(s) ? <><s className="text-cocoa/60">{brl(s.preco)}</s> <b>{brl(precoFinal(s))}</b></> : brl(s.preco)} · {s.duracao} min</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      {s.fidelidade && <span className="rounded-full bg-beige/70 px-2.5 py-1 text-cocoa">Cartão fidelidade</span>}
                      {!s.ativo && <span className="rounded-full bg-sand px-2.5 py-1 text-cocoa/85">Inativo</span>}
                    </div></div>
                  <div className="flex shrink-0 gap-1.5">
                    <Btn kind="soft" onClick={() => setSv({ ...s, _p: moneyToMask(s.preco), _promo: s.promo ? moneyToMask(s.promo) : "" })}>Editar</Btn>
                    <Btn kind="danger" onClick={() => ask({ title: `Excluir o serviço "${s.nome}"?`, onYes: () => setServicos((l) => l.filter((x) => x.id !== s.id)) })}><Icon name="trash" className="h-4 w-4" /></Btn>
                  </div></div>
              </Card></li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <Title sub="Itens extras somados ao valor e à duração" action={<Btn onClick={() => setAd({ id: uid(), nome: "", preco: 0, duracao: 15, _p: "" })}><Icon name="plus" className="h-4 w-4" />Novo adicional</Btn>}>Adicionais</Title>
        {adicionais.length === 0 ? <Empty>Nenhum adicional cadastrado.</Empty> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {adicionais.map((a) => (
              <li key={a.id}><Card><div className="flex items-center justify-between gap-3">
                {a.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={a.foto} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1"><p className="truncate font-bold text-cocoa">{a.nome}</p><p className="text-sm text-cocoa/80">+ {brl(a.preco)} · {a.duracao} min</p></div>
                <div className="flex shrink-0 gap-1.5">
                  <Btn kind="soft" onClick={() => setAd({ ...a, _p: moneyToMask(a.preco) })}>Editar</Btn>
                  <Btn kind="danger" onClick={() => ask({ title: `Excluir o adicional "${a.nome}"?`, onYes: () => setAdicionais((l) => l.filter((x) => x.id !== a.id)) })}><Icon name="trash" className="h-4 w-4" /></Btn>
                </div></div></Card></li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={!!sv} onClose={() => setSv(null)} title="Serviço" footer={<><Btn kind="soft" className="flex-1" onClick={() => setSv(null)}>Cancelar</Btn><Btn className="flex-1" onClick={saveSv}>Salvar</Btn></>}>
        {sv && <>
          <Field label="Nome do serviço *"><input className={inp} value={sv.nome} onChange={(e) => setSv({ ...sv, nome: e.target.value })} /></Field>
          <FotoCampo foto={sv.foto} onChange={(foto) => setSv({ ...sv, foto })} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor (R$)"><MoneyInput value={sv._p} onChange={(v) => setSv({ ...sv, _p: v })} /></Field>
            <Field label="Duração (min)"><input className={inp} inputMode="numeric" value={sv.duracao} onChange={(e) => setSv({ ...sv, duracao: Math.max(0, parseInt(e.target.value) || 0) })} /></Field>
          </div>
          <Field label="Valor promocional (R$)" hint="Opcional. Deve ser menor que o valor; a cliente vê o valor original riscado e este embaixo."><MoneyInput value={sv._promo} onChange={(v) => setSv({ ...sv, _promo: v })} /></Field>
          <label className="flex items-center gap-2.5 rounded-2xl bg-sand/70 p-3 text-sm font-semibold text-cocoa">
            <input type="checkbox" className="h-5 w-5 accent-[#4a321e]" checked={sv.fidelidade} onChange={(e) => setSv({ ...sv, fidelidade: e.target.checked })} />Enquadra no cartão fidelidade?
          </label>
          <label className="flex items-center gap-2.5 rounded-2xl bg-sand/70 p-3 text-sm font-semibold text-cocoa">
            <input type="checkbox" className="h-5 w-5 accent-[#4a321e]" checked={sv.ativo} onChange={(e) => setSv({ ...sv, ativo: e.target.checked })} />Serviço ativo (aparece para agendar)
          </label>
        </>}
      </Sheet>
      <Sheet open={!!ad} onClose={() => setAd(null)} title="Adicional" footer={<><Btn kind="soft" className="flex-1" onClick={() => setAd(null)}>Cancelar</Btn><Btn className="flex-1" onClick={saveAd}>Salvar</Btn></>}>
        {ad && <>
          <Field label="Nome do adicional *"><input className={inp} value={ad.nome} onChange={(e) => setAd({ ...ad, nome: e.target.value })} /></Field>
          <FotoCampo foto={ad.foto} onChange={(foto) => setAd({ ...ad, foto })} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor (R$)"><MoneyInput value={ad._p} onChange={(v) => setAd({ ...ad, _p: v })} /></Field>
            <Field label="Duração (min)"><input className={inp} inputMode="numeric" value={ad.duracao} onChange={(e) => setAd({ ...ad, duracao: Math.max(0, parseInt(e.target.value) || 0) })} /></Field>
          </div>
        </>}
      </Sheet>
      {confirmNode}
    </div>
  );
}
