"use client";
import { useState } from "react";
import Image from "next/image";
import { type Slide, useCarousel } from "@/lib/carousel";
import { DIAS, K, type HorarioDia, type Settings, defaultSettings, horarioPadrao, useStore } from "@/lib/data";
import { type PhotoKey, sendDataUrl, usePhotos } from "@/lib/photos";
import { maskPhoneIntl } from "@/lib/mask";
import FotoPerfil from "../FotoPerfil";
import CropFoto from "../CropFoto";
import { Btn, Card, Field, Title, inp, useConfirm, PhoneInput } from "./ui";

const slots: { key: PhotoKey; label: string; hint: string; aspecto: number }[] = [
  { key: "hero", label: "Foto da Laura", hint: "Ao lado da headline", aspecto: 1 },
  { key: "agendar", label: "Fundo: Agendar atendimento", hint: "Card grande", aspecto: 3 / 4 },
  { key: "whatsapp", label: "Fundo: Falar no WhatsApp", hint: "Card", aspecto: 1 },
  { key: "instagram", label: "Fundo: Instagram", hint: "Card", aspecto: 1 },
];

export default function Configuracoes() {
  const [s, setS] = useStore<Settings>(K.settings, defaultSettings);
  const up = (p: Partial<Settings>) => setS({ ...s, ...p });
  const horarios: HorarioDia[] = Array.from({ length: 7 }, (_, i) => ({ ...horarioPadrao()[i], ...(s.horarios?.[i] ?? {}) }));
  const setDia = (i: number, p: Partial<HorarioDia>) => up({ horarios: horarios.map((d, k) => (k === i ? { ...d, ...p } : d)) });
  const [ask, confirmNode] = useConfirm();
  const [msg, setMsg] = useState("");
  const { photos, overridden, setPhoto, resetPhoto } = usePhotos();
  const { slides, save: saveSlides, reset: resetSlides } = useCarousel();

  const commit = (next: Slide[], ok = "Carrossel atualizado.") => setMsg(saveSlides(next) ? ok : "Não foi possível salvar (armazenamento cheio). Use imagens menores.");
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= slides.length) return; const n = [...slides]; [n[i], n[j]] = [n[j], n[i]]; commit(n, "Ordem atualizada."); };
  // Foto escolhida aguardando ajuste (zoom/recorte) antes de salvar
  const [recorte, setRecorte] = useState<{ file: File; aspecto: number; onUse: (dataUrl: string) => Promise<void> } | null>(null);
  const escolher = (f: File | undefined, aspecto: number, onUse: (dataUrl: string) => Promise<void>) => {
    if (!f) return;
    if (!/^image\//.test(f.type) || f.size > 15_000_000) { setMsg("Escolha uma imagem de até 15 MB."); return; }
    setMsg(""); setRecorte({ file: f, aspecto, onUse });
  };
  async function slideFile(i: number | null, dataUrl: string) {
    try {
      const src = await sendDataUrl(dataUrl);
      if (i === null) commit([...slides, { id: "s" + Date.now(), src, caption: "" }], "Foto adicionada.");
      else commit(slides.map((x, k) => (k === i ? { ...x, src } : x)), "Foto trocada.");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Arquivo de imagem inválido."); }
  }
  async function photoFile(k: PhotoKey, dataUrl: string) {
    try { setMsg(setPhoto(k, await sendDataUrl(dataUrl)) ? "Foto atualizada." : "Não foi possível salvar (armazenamento cheio)."); } catch (e) { setMsg(e instanceof Error ? e.message : "Arquivo de imagem inválido."); }
  }

  return (
    <div className="space-y-8">
      <Title sub="Horário de funcionamento, contatos, cartão fidelidade e imagens da tela inicial">Configurações</Title>
      {msg && <p role="status" className="text-sm font-semibold text-cocoa">{msg}</p>}

      <FotoPerfil />

      <Card className="space-y-3">
        <h2 className="font-bold text-cocoa">Horário de funcionamento</h2>
        <p className="text-sm text-cocoa/80">Define os horários que a cliente pode escolher ao agendar e os horários livres da sua agenda. Dias fechados não aparecem para reserva.</p>
        <ul className="space-y-2">
          {DIAS.map((nome, i) => { const d = horarios[i];
            return (<li key={nome} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/60 p-2.5">
              <label className="flex w-24 items-center gap-2 text-sm font-bold text-cocoa"><input type="checkbox" checked={d.aberto} onChange={(e) => setDia(i, { aberto: e.target.checked })} className="h-5 w-5 accent-[var(--color-cocoa,#4a3426)]" />{nome}</label>
              {d.aberto ? (<>
                <input type="time" step={1800} aria-label={`${nome}: abre`} className={`${inp} !w-28`} value={d.abre} onChange={(e) => e.target.value && setDia(i, { abre: e.target.value })} />
                <span className="text-sm text-cocoa/70">às</span>
                <input type="time" step={1800} aria-label={`${nome}: fecha`} className={`${inp} !w-28`} value={d.fecha} onChange={(e) => e.target.value && setDia(i, { fecha: e.target.value })} />
                {d.fecha <= d.abre && <span className="text-xs font-semibold text-rose-700">O fechamento precisa ser depois da abertura.</span>}
              </>) : <span className="text-sm text-cocoa/70">Fechado</span>}
            </li>); })}
        </ul>
        <button type="button" onClick={() => up({ horarios: horarios.map(() => ({ ...horarios[1] })) })} className="rounded-full bg-sand px-4 py-2 text-sm font-semibold text-cocoa">Copiar o horário de segunda para todos os dias</button>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pausa (almoço) começa" hint="Deixe vazio para não ter pausa."><input type="time" step={1800} className={inp} value={s.almocoInicio ?? "12:00"} onChange={(e) => up({ almocoInicio: e.target.value })} /></Field>
          <Field label="Pausa termina"><input type="time" step={1800} className={inp} value={s.almocoFim ?? "13:00"} onChange={(e) => up({ almocoFim: e.target.value })} /></Field>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-cocoa">Contatos do studio</h2>
        <Field label="Instagram" hint="Atualiza o card de Instagram da tela inicial."><input className={inp} placeholder="@seuusuario" value={s.instagram} onChange={(e) => up({ instagram: e.target.value })} /></Field>
        <Field label="WhatsApp do studio" hint="Com país e DDD. Atualiza todos os botões de WhatsApp."><PhoneInput intl value={maskPhoneIntl(s.whatsapp)} onChange={(v) => up({ whatsapp: v.replace(/\D/g, "") })} /></Field>
        <Field label="Mensagem inicial do WhatsApp"><textarea className={inp} rows={2} value={s.whatsappMsg} onChange={(e) => up({ whatsappMsg: e.target.value })} /></Field>
        <Field label="Mensagem do WhatsApp para resgatar o presente" hint="Usada no botão que aparece para a cliente quando ela completa o cartão fidelidade."><textarea className={inp} rows={2} value={s.whatsappMsgFidelidade} onChange={(e) => up({ whatsappMsgFidelidade: e.target.value })} /></Field>
        <Field label="Link de avaliação" hint="Para as mensagens de pós-atendimento (variável {avaliacao}), ex.: Google Meu Negócio."><input className={inp} inputMode="url" placeholder="https://g.page/r/..." maxLength={300} value={s.linkAvaliacao ?? ""} onChange={(e) => up({ linkAvaliacao: e.target.value.trim() })} /></Field>
        <Field label="Selos para completar o cartão fidelidade"><input className={inp} inputMode="numeric" value={s.fidelidadeMeta} onChange={(e) => up({ fidelidadeMeta: Math.min(30, Math.max(1, parseInt(e.target.value) || 1)) })} /></Field>
      </Card>

      <section>
        <h2 className="mb-3 text-lg font-bold text-cocoa">Imagens da tela inicial</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">{slots.map(({ key, label, hint, aspecto }) => (
          <li key={key} className="flex min-w-0 gap-3 rounded-3xl bg-white/70 p-3 shadow-sm">
            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-2xl bg-beige"><Image src={photos[key]} alt={label} fill sizes="80px" unoptimized className="object-cover" /></div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-cocoa">{label}</p><p className="text-xs text-cocoa/75">{hint}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-full bg-cocoa px-3.5 py-2 text-xs font-semibold text-white">Trocar foto<input type="file" accept="image/*" className="sr-only" onChange={(e) => { escolher(e.target.files?.[0], aspecto, (d) => photoFile(key, d)); e.target.value = ""; }} /></label>
                {overridden[key] && <button onClick={() => { resetPhoto(key); setMsg("Foto original restaurada."); }} className="rounded-full bg-sand px-3.5 py-2 text-xs font-semibold text-cocoa">Restaurar</button>}
              </div></div></li>))}</ul>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-cocoa">Carrossel de serviços <span className="text-cocoa/70">({slides.length})</span></h2>
          <Btn kind="soft" onClick={() => ask({ title: "Restaurar o carrossel padrão?", text: "As fotos e legendas atuais serão substituídas.", label: "Sim, restaurar", onYes: () => { resetSlides(); setMsg("Carrossel restaurado ao padrão."); } })}>Restaurar padrão</Btn></div>
        <ul className="space-y-3">{slides.map((sl, i) => (
          <li key={sl.id} className="flex min-w-0 gap-3 rounded-3xl bg-white/70 p-3 shadow-sm">
            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-2xl bg-beige"><Image src={sl.src} alt={sl.caption || "Slide"} fill sizes="80px" unoptimized className="object-cover" /></div>
            <div className="min-w-0 flex-1">
              <input aria-label="Legenda" value={sl.caption} placeholder="Legenda (ex.: Alongamento em gel)" maxLength={40} onChange={(e) => commit(slides.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x)), "Legenda salva.")} className={`${inp} !rounded-xl !px-3 !py-2`} />
              <div className="mt-2 flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-full bg-cocoa px-3.5 py-2 text-xs font-semibold text-white">Trocar foto<input type="file" accept="image/*" className="sr-only" onChange={(e) => { escolher(e.target.files?.[0], 3 / 2, (d) => slideFile(i, d)); e.target.value = ""; }} /></label>
                <button aria-label="Mover para cima" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-full bg-sand px-3 py-2 text-xs font-semibold text-cocoa disabled:opacity-30">↑</button>
                <button aria-label="Mover para baixo" disabled={i === slides.length - 1} onClick={() => move(i, 1)} className="rounded-full bg-sand px-3 py-2 text-xs font-semibold text-cocoa disabled:opacity-30">↓</button>
                <button onClick={() => ask({ title: "Remover esta foto do carrossel?", label: "Sim, remover", onYes: () => commit(slides.filter((_, k) => k !== i), "Foto removida.") })} className="rounded-full bg-sand px-3.5 py-2 text-xs font-semibold text-rose-800">Remover</button>
              </div></div></li>))}</ul>
        <label className="mt-3 flex cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-cocoa/30 py-3 text-sm font-semibold text-cocoa">+ Adicionar foto
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { escolher(e.target.files?.[0], 3 / 2, (d) => slideFile(null, d)); e.target.value = ""; }} /></label>
      </section>
      {recorte && <CropFoto arquivo={recorte.file} aspecto={recorte.aspecto} circulo={false} saida={1000} onCancel={() => setRecorte(null)} onDone={(d) => { const r = recorte; setRecorte(null); void r.onUse(d); }} />}
      {confirmNode}
    </div>
  );
}
