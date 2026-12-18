"use client";
import { useRef, useState } from "react";
import { type Adicional, type Servico, K, brl, precoFinal, temPromo, defaultAdicionais, defaultServicos, num, ordenarServicos, uid, useList } from "@/lib/data";
import { moneyToMask } from "@/lib/mask";
import { sendDataUrl } from "@/lib/photos";
import CropFoto from "../CropFoto";
import { Btn, Card, Empty, Field, Icon, Sheet, Title, inp, useConfirm, MoneyInput } from "./ui";

/** Campo de foto do serviço/adicional: envia ao servidor (somente JPEG já reduzido, validado lá) e guarda a URL. */
function FotoCampo({ foto, onChange }: { foto?: string; onChange: (url: string | undefined) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [recorte, setRecorte] = useState<File | null>(null);
  async function enviar(dataUrl: string) {
    setRecorte(null); setBusy(true); setMsg("");
    try { onChange(await sendDataUrl(dataUrl)); } catch (er) { setMsg(er instanceof Error ? er.message : "Não foi possível enviar a foto."); }
    setBusy(false);
  }
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 15_000_000) { setMsg("Use uma imagem JPG, PNG ou WebP de até 15 MB."); return; }
    setMsg(""); setRecorte(f);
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
      {recorte && <CropFoto arquivo={recorte} circulo={false} saida={800} onCancel={() => setRecorte(null)} onDone={enviar} />}
    </div>
  );
}

export default function Servicos() {
  const [servicos, setServicos] = useList<Servico>(K.servicos, defaultServicos);
  const [adicionais, setAdicionais] = useList<Adicional>(K.adicionais, defaultAdicionais);
  const [ask, confirmNode] = useConfirm();
  const [sv, setSv] = useState<(Servico & { _p: string; _promo: string }) | null>(null);
  const [ad, setAd] = useState<(Adicional & { _p: string }) | null>(null);
  // ordem em edição durante o arrasto (ids); null = usa a ordem salva
  const [arrasto, setArrasto] = useState<{ id: string; ids: string[] } | null>(null);
  const itens = useRef(new Map<string, HTMLLIElement>());
  const salvos = ordenarServicos(servicos);
  const lista = arrasto ? arrasto.ids.map((id) => salvos.find((s) => s.id === id)).filter((s): s is Servico => !!s) : salvos;

  /** Grava a nova ordem (só os serviços cuja posição mudou são enviados ao servidor). */
  const salvarOrdem = (ids: string[]) => setServicos((l) => l.map((x) => ({ ...x, ordem: ids.indexOf(x.id) })));
  const mover = (id: string, delta: number) => {
    const ids = salvos.map((s) => s.id); const i = ids.indexOf(id); const j = i + delta;
    if (j < 0 || j >= ids.length) return;
    ids.splice(j, 0, ...ids.splice(i, 1)); salvarOrdem(ids);
  };
  const iniciarArrasto = (e: React.PointerEvent, id: string) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    let ids = salvos.map((s) => s.id);
    setArrasto({ id, ids });
    const move = (ev: PointerEvent) => {
      let alvo = ""; let best = Infinity;
      for (const [k, el] of itens.current) {
        const r = el.getBoundingClientRect();
        const d = Math.hypot(Math.max(r.left - ev.clientX, 0, ev.clientX - r.right), Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom));
        const c = Math.hypot(ev.clientX - (r.left + r.right) / 2, ev.clientY - (r.top + r.bottom) / 2);
        if (d + c / 1000 < best) { best = d + c / 1000; alvo = k; }
      }
      const i = ids.indexOf(id); const j = ids.indexOf(alvo);
      if (!alvo || i === j) return;
      ids = ids.slice(); ids.splice(j, 0, ...ids.splice(i, 1)); setArrasto({ id, ids });
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", fim); window.removeEventListener("pointercancel", fim);
      setArrasto(null);
      if (ev.type === "pointerup" && ids.join() !== salvos.map((s) => s.id).join()) salvarOrdem(ids);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", fim); window.addEventListener("pointercancel", fim);
  };

  const saveSv = () => {
    if (!sv || !sv.nome.trim()) return;
    const { _p, _promo, ...s } = sv; const descricao = (s.descricao ?? "").trim() || undefined; const preco = num(_p); const pr = num(_promo); const item: Servico = { ...s, descricao, preco, promo: pr > 0 && pr < preco ? pr : undefined };
    // serviço novo entra no fim da lista
    setServicos((l) => (l.some((x) => x.id === item.id) ? l.map((x) => (x.id === item.id ? item : x)) : [...l, { ...item, ordem: Math.max(-1, ...l.map((x) => x.ordem ?? -1), l.length - 1) + 1 }]));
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
        <Title sub="Arraste pela alça para escolher a ordem em que aparecem para a cliente" action={<Btn onClick={() => setSv({ id: uid(), nome: "", preco: 0, duracao: 60, fidelidade: false, ativo: true, _p: "", _promo: "" })}><Icon name="plus" className="h-4 w-4" />Novo serviço</Btn>}>Serviços</Title>
        {servicos.length === 0 ? <Empty>Nenhum serviço cadastrado.</Empty> : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lista.map((s) => (
              <li key={s.id} ref={(el) => { if (el) itens.current.set(s.id, el); else itens.current.delete(s.id); }} className={arrasto?.id === s.id ? "relative z-10 scale-[1.02] opacity-90 shadow-xl" : ""}><Card className={s.ativo ? "" : "opacity-60"}>
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                  <button type="button" aria-label={`Arrastar para reordenar "${s.nome}" (ou use as setas do teclado)`} title="Arraste para reordenar"
                    onPointerDown={(e) => iniciarArrasto(e, s.id)}
                    onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); mover(s.id, e.key === "ArrowUp" ? -1 : 1); } }}
                    style={{ touchAction: "none" }}
                    className="-ml-1 grid h-11 w-8 shrink-0 cursor-grab select-none place-items-center rounded-lg text-xl leading-none text-cocoa/60 active:cursor-grabbing focus-visible:outline-2">⠿</button>
                  {s.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.foto} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1 basis-32"><p className="break-words font-bold leading-snug text-cocoa">{s.nome}</p>
                    <p className="text-sm text-cocoa/80">{temPromo(s) ? <><s className="text-cocoa/60">{brl(s.preco)}</s> <b>{brl(precoFinal(s))}</b></> : brl(s.preco)} · {s.duracao} min</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      {s.fidelidade && <span className="rounded-full bg-beige/70 px-2.5 py-1 text-cocoa">Cartão fidelidade</span>}
                      {!s.ativo && <span className="rounded-full bg-sand px-2.5 py-1 text-cocoa/85">Inativo</span>}
                    </div></div>
                  <div className="ml-auto flex shrink-0 gap-1.5">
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
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {adicionais.map((a) => (
              <li key={a.id}><Card><div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {a.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={a.foto} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1 basis-32"><p className="break-words font-bold leading-snug text-cocoa">{a.nome}</p><p className="text-sm text-cocoa/80">+ {brl(a.preco)} · {a.duracao} min</p></div>
                <div className="ml-auto flex shrink-0 gap-1.5">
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
          <Field label="Descrição" hint="Opcional. Breve texto do que está incluído; a cliente lê ao escolher o serviço."><textarea className={inp} rows={3} maxLength={300} value={sv.descricao ?? ""} onChange={(e) => setSv({ ...sv, descricao: e.target.value })} /></Field>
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
