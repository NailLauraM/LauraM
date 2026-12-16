"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckIcon, CloseIcon, UserPlusIcon } from "./Icons";
import { maskPhone } from "@/lib/mask";
import { DateField } from "./admin/ui";
import { useScrollLock } from "@/lib/useScrollLock";
import { type Client, getSession, onlyDigits, checarDuplicado, saveClient, updateClient } from "@/lib/auth";
import { refreshData } from "@/lib/data";
import CoresPreferidas from "./CoresPreferidas";
import { lerCores } from "@/lib/cartela";

type YN = "sim" | "nao" | "";

const anamnese = [
  ["unhaEncravada", "Unha encravada"], ["roerUnhas", "Hábito de roer unhas"], ["retiraCuticula", "Retira cutícula"],
  ["micoseAtual", "Micose ou fungo atual"], ["jaTeveMicose", "Já teve micose ou fungo"], ["sudorese", "Sudorese"],
  ["descamacoes", "Descamações"], ["estrias", "Estrias nas unhas"], ["manchas", "Manchas"],
  ["descolamento", "Descolamento"], ["gestante", "Gestante"], ["diabetes", "Diabetes"],
  ["esportes", "Pratica esportes"], ["medicamento", "Faz uso de medicamento"], ["fumante", "Fumante"],
] as const;

const autorizacoes = [
  ["veracidade", "Confirmo a veracidade das informações"],
  ["cuidados", "Estou ciente dos cuidados orientados"],
  ["fotos", "Autorizo fotos do antes e depois"],
] as const;

const field =
  "block w-full min-w-0 max-w-full appearance-none rounded-2xl border border-cocoa/15 bg-white/80 px-4 py-3 text-base text-cocoa placeholder:text-cocoa/35 outline-none transition focus:border-cocoa focus:ring-4 focus:ring-beige/60";


function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <span className="mb-1.5 block text-[13px] font-semibold text-cocoa">
      {children}
      {required && <span className="text-rose-700"> *</span>}
    </span>
  );
}

function YesNo({ label, value, onChange }: { label: string; value: YN; onChange: (v: YN) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-sand/70 px-4 py-2.5">
      <span className="text-sm text-cocoa">{label}</span>
      <div className="flex shrink-0 rounded-full bg-white p-0.5 text-xs font-semibold" role="radiogroup" aria-label={label}>
        {(["sim", "nao"] as const).map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={value === o}
            onClick={() => onChange(value === o ? "" : o)}
            className={`rounded-full px-3.5 py-1.5 transition ${value === o ? "bg-cocoa text-white" : "text-cocoa/75"}`}
          >
            {o === "sim" ? "Sim" : "Não"}
          </button>
        ))}
      </div>
    </div>
  );
}

const STEPS = ["Contato", "Sobre você", "Endereço", "Anamnese", "Preferências", "Confirmação"] as const;
const STEP_TITLES = ["Como falamos com você?", "Conte um pouco sobre você", "Onde você mora?", "Ficha de anamnese", "Suas preferências", "Quase lá!"];

const initial = {
  nome: "", whatsapp: "", email: "", nascimento: "", instagram: "", semInstagram: false,
  cores: "", profissao: "", origem: "", endereco: "", bairro: "", cidade: "", estado: "",
  medicamentoQual: "", alergias: "", outras: "",
};

function SignupCompleto({ open, onClose, adminMode, edit, onSaved, onLogin }: { onLogin?: () => void; open: boolean; onClose: () => void; adminMode?: boolean; edit?: Client | null; onSaved?: (oldWhats: string, c: Client) => void }) {
  const [f, setF] = useState(initial);
  const [yn, setYn] = useState<Record<string, YN>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [paleta, setPaleta] = useState<string[]>([]);
  const [perfil, setPerfil] = useState<"cliente" | "admin">("cliente");
  const [taken, setTaken] = useState(false);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    if (edit) {
      const { anamnese, criadoEm: _c, perfil: p0, ...rest } = edit as Record<string, unknown>;
      void _c;
      setPerfil(p0 === "admin" ? "admin" : "cliente");
      setF({ ...initial, ...(rest as Partial<typeof initial>) });
      setYn((anamnese as Record<string, YN>) ?? {});
      setPaleta(lerCores((rest as Record<string, unknown>).coresCartela));
    }
    setStep(0); setDir(1); setErrors({});
  }, [open, edit]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    titleRef.current?.focus({ preventScroll: true });
    bodyRef.current?.scrollTo({ top: 0 });
  }, [step, open]);

  const set = (k: keyof typeof initial) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));

  // Cada etapa valida só os seus campos; o envio final confere tudo de novo.
  const STEP_FIELDS: string[][] = [["nome", "whatsapp", "email"], ["nascimento", "instagram"], [], [], [], []];
  function validate() {
    const e: Record<string, string> = {};
    if (f.nome.trim().split(/\s+/).length < 2) e.nome = "Informe seu nome completo (nome e sobrenome).";
    if (f.whatsapp.replace(/\D/g, "").length < 10) e.whatsapp = "Informe um WhatsApp válido com DDD.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) e.email = "Informe um e-mail válido.";
    if (!f.nascimento) e.nascimento = "Informe sua data de nascimento.";
    else if (new Date(f.nascimento) > new Date()) e.nascimento = "Data inválida.";
    if (!f.semInstagram && f.instagram && !/^@?[\w.]{1,30}$/.test(f.instagram)) e.instagram = "Use o formato @seuusuario.";
    return e;
  }
  const stepOf = (key: string) => STEP_FIELDS.findIndex((l) => l.includes(key));
  const stepErrors = (i: number) => Object.fromEntries(Object.entries(validate()).filter(([k]) => STEP_FIELDS[i].includes(k)));
  const focusError = () => setTimeout(() => bodyRef.current?.querySelector<HTMLElement>("[data-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);

  // Aviso antecipado de dado já cadastrado. Etapa 0: e-mail e WhatsApp; etapa 1: Instagram.
  async function checkDup(fields: ("email" | "whatsapp" | "instagram")[]): Promise<boolean> {
    const d: { email?: string; whatsapp?: string; instagram?: string } = {};
    if (fields.includes("email") && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) d.email = f.email;
    if (fields.includes("whatsapp") && f.whatsapp.replace(/\D/g, "").length >= 10) d.whatsapp = f.whatsapp;
    if (fields.includes("instagram") && !f.semInstagram && f.instagram.trim()) d.instagram = f.instagram;
    if (!Object.keys(d).length) return true;
    const r = await checarDuplicado(d, edit?.id as string | undefined);
    setTaken(!!r && r.campo !== "instagram");
    if (r) setErrors((e) => ({ ...e, [r.campo]: r.erro }));
    return !r;
  }

  async function goTo(n: number) {
    if (n === step || n < 0 || n >= STEPS.length) return;
    if (n > step) { // avançar só passando pela validação de cada etapa
      for (let i = step; i < n; i++) {
        const e = stepErrors(i);
        if (Object.keys(e).length) { setDir(1); setStep(i); setErrors(e); focusError(); return; }
      }
      for (let i = step; i < n; i++) {
        if (i === 0 && !(await checkDup(["email", "whatsapp"]))) { setDir(-1); setStep(0); focusError(); return; }
        if (i === 1 && !(await checkDup(["instagram"]))) { setDir(-1); setStep(1); focusError(); return; }
      }
    }
    setErrors({});
    setDir(n > step ? 1 : -1);
    setStep(n);
  }

  function next() {
    if (step < STEPS.length - 1) goTo(step + 1);
    else void submit();
  }

  async function submit(ev?: { preventDefault: () => void }) {
    ev?.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Math.min(...Object.keys(e).map(stepOf).filter((i) => i >= 0));
      setDir(first > step ? 1 : -1); setStep(first); focusError();
      return;
    }
    // A senha do cliente é a data de nascimento; o servidor guarda apenas o hash.
    const rec = { ...(edit ?? {}), ...f, coresCartela: paleta, anamnese: yn, id: (edit?.id as string) ?? crypto.randomUUID(), criadoEm: (edit?.criadoEm as string) ?? new Date().toISOString() } as Client;
    setSaving(true);
    const r = edit ? await updateClient(rec) : await saveClient(rec, !!adminMode);
    setSaving(false);
    if (typeof r === "object" && r.campo) {
      setTaken(r.campo !== "instagram"); setErrors({ [r.campo]: r.erro });
      setDir(-1); setStep(r.campo === "instagram" ? 1 : 0); focusError();
      return;
    }
    if (typeof r === "object") { setSaveErr(r.erro); return; }
    setSaveErr("");
    // Perfil de acesso (só no painel da administradora; o servidor confere de novo que quem pede é administrador)
    if (edit && adminMode && perfil !== (edit.perfil === "admin" ? "admin" : "cliente") && !souEu) {
      setSaving(true);
      try {
        const pr = await fetch("/api/admin/perfil", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ id: edit.id, perfil }) });
        const pj = await pr.json().catch(() => ({}));
        if (!pr.ok) { setSaving(false); setSaveErr(`Dados salvos, mas o perfil não mudou: ${pj.erro ?? "tente novamente."}`); return; }
      } catch { setSaving(false); setSaveErr("Dados salvos, mas o perfil não mudou (sem conexão)."); return; }
      await refreshData("clientes");
      setSaving(false);
    }
    if (edit) onSaved?.(edit.whatsapp, rec);
    setDone(true);
  }

  function close() {
    onClose();
    setTimeout(() => { setDone(false); setErrors({}); setF(initial); setYn({}); setPaleta([]); setStep(0); setDir(1); setSaveErr(""); }, 300);
  }

  const souEu = !!edit && !!getSession()?.phone && onlyDigits(String(edit.whatsapp)) === getSession()?.phone;
  const err = (k: string) => errors[k] && <p data-error className="mt-1 text-xs font-medium text-rose-700">{errors[k]}</p>;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-labelledby="signup-title"
            initial={{ y: 60, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="relative flex max-h-[94dvh] w-full min-w-0 max-w-xl flex-col overflow-hidden rounded-t-[2rem] bg-[#faf8f4] shadow-2xl sm:rounded-[2rem]"
          >
            <button onClick={close} aria-label="Fechar" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa transition hover:bg-beige">
              <CloseIcon className="h-5 w-5" />
            </button>

            {done ? (
              <div className="grid place-items-center px-8 py-16 text-center">
                <div>
                  <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-cocoa text-white"><CheckIcon className="h-8 w-8" /></span>
                  <h2 className="mt-5 text-2xl font-extrabold text-cocoa">{edit ? "Alterações salvas!" : "Cadastro concluído!"}</h2>
                  <p className="mt-2 text-cocoa/85">{edit ? `Cadastro de ${f.nome.split(" ")[0]} atualizado.` : adminMode ? `${f.nome.split(" ")[0]} foi cadastrada. Ela entra com o celular e, como senha, a data de nascimento.` : `Obrigada, ${f.nome.split(" ")[0]}. Seu login já está ativo. Nos próximos acessos, entre com seu celular e, como senha, sua data de nascimento.`}</p>
                  <button onClick={close} className="mt-7 h-12 rounded-full bg-cocoa px-8 font-semibold text-white">Continuar</button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => { e.preventDefault(); next(); }} noValidate
                onKeyDown={(e) => {
                  const t = e.target as HTMLInputElement;
                  if (e.key === "Enter" && t.tagName === "INPUT" && t.type !== "checkbox") { e.preventDefault(); if (!saving) next(); }
                }}
                className="flex min-h-0 flex-1 flex-col"
              >
                <header className="px-5 pb-3 pr-16 pt-5 sm:px-8">
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-beige/70 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cocoa">
                    <UserPlusIcon className="h-3.5 w-3.5" /> {edit ? "Editar cadastro" : adminMode ? "Cadastro pela Laura" : "Primeiro acesso"}
                  </p>
                  <p id="signup-title" aria-live="polite" className="mt-2 text-xs font-semibold text-cocoa/70">Passo {step + 1} de {STEPS.length} · {STEPS[step]}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cocoa/10" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
                    <motion.div className="h-full rounded-full bg-cocoa" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ duration: 0.4, ease: "easeOut" }} />
                  </div>
                  {edit && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {STEPS.map((l, i) => (
                        <button key={l} type="button" onClick={() => goTo(i)} aria-current={i === step ? "step" : undefined}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${i === step ? "bg-cocoa text-white" : "bg-sand text-cocoa/80 hover:bg-beige"}`}>{l}</button>
                      ))}
                    </div>
                  )}
                </header>

                <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-6 pt-2 sm:px-8">
                  <AnimatePresence mode="wait" initial={false} custom={dir}>
                    <motion.div key={step} initial={{ opacity: 0, x: dir * 32 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -32 }} transition={{ duration: 0.25, ease: "easeOut" }} className="space-y-4">
                      <div>
                        <h2 ref={titleRef} tabIndex={-1} className="text-2xl font-extrabold leading-tight text-cocoa outline-none">{edit && step === 0 ? "Editar cliente" : STEP_TITLES[step]}</h2>
                        {step === 0 && <p className="mt-1.5 text-sm text-cocoa/85">Leva só alguns minutos e agiliza seus próximos agendamentos. Campos com * são obrigatórios.</p>}
                      </div>

                      {step === 0 && (<>
                        {adminMode && edit && (
                          <div className="rounded-2xl border-2 border-cocoa/20 bg-white/70 p-4" data-testid="cargo">
                            <p className="text-sm font-bold text-cocoa">Cargo</p>
                            <div className="mt-2 flex rounded-full bg-sand p-0.5 text-sm font-semibold" role="radiogroup" aria-label="Cargo">
                              {([["cliente", "Cliente"], ["admin", "Administradora"]] as const).map(([v, l]) => (
                                <button key={v} type="button" role="radio" aria-checked={perfil === v} disabled={souEu} onClick={() => setPerfil(v)}
                                  className={`flex-1 rounded-full px-3 py-2 transition disabled:opacity-50 ${perfil === v ? "bg-cocoa text-white" : "text-cocoa/75"}`}>{l}</button>
                              ))}
                            </div>
                            <p className="mt-2 text-xs text-cocoa/75">{souEu ? "Você não pode alterar o seu próprio cargo." : perfil === "admin" ? "Terá as mesmas permissões da Laura no painel administrativo (agenda, clientes, faturamento, configurações...)." : "Cliente: acessa apenas o painel da cliente (agendamentos, cartão fidelidade e configurações da conta)."}</p>
                          </div>
                        )}
                        <label className="block min-w-0"><Label required>Nome completo</Label>
                          <input className={field} value={f.nome} onChange={set("nome")} autoComplete="name" />{err("nome")}</label>
                        <label className="block min-w-0"><Label required>WhatsApp</Label>
                          <input className={field} inputMode="tel" placeholder="(85) 99999-9999" value={f.whatsapp}
                            onChange={(e) => { setTaken(false); setF((s) => ({ ...s, whatsapp: maskPhone(e.target.value) })); }} onBlur={() => void checkDup(["whatsapp"])} autoComplete="tel" />{err("whatsapp")}</label>
                        <label className="block min-w-0"><Label required>E-mail</Label>
                          <input className={field} type="email" placeholder="voce@exemplo.com" value={f.email} onChange={(e) => { setTaken(false); set("email")(e); }} onBlur={() => void checkDup(["email"])} autoComplete="email" autoCapitalize="none" spellCheck={false} />{err("email")}
                          {taken && !adminMode && onLogin && <p className="mt-1 text-xs text-cocoa/85">Se é você, <button type="button" onClick={onLogin} className="font-bold underline underline-offset-2">entre na sua conta ou recupere a senha</button>.</p>}</label>
                      </>)}

                      {step === 1 && (<>
                        <label className="block min-w-0"><Label required>Data de nascimento</Label>
                          <DateField value={f.nascimento} max={new Date().toISOString().slice(0, 10)} onChange={(v) => setF((x) => ({ ...x, nascimento: v }))} />
                          <span className="mt-1 block text-xs text-cocoa/70">Formato dd/mm/aaaa · ou toque no calendário. Ela será sua senha de acesso.</span>{err("nascimento")}</label>
                        <div>
                          <label className="block min-w-0"><Label>@ do Instagram</Label>
                            <input className={`${field} disabled:opacity-40`} placeholder="@seuusuario" disabled={f.semInstagram} value={f.instagram} onChange={set("instagram")} onBlur={() => void checkDup(["instagram"])} />{err("instagram")}</label>
                          <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-cocoa/80">
                            <input type="checkbox" className="h-4 w-4 accent-[#4a321e]" checked={f.semInstagram}
                              onChange={(e) => setF((s) => ({ ...s, semInstagram: e.target.checked, instagram: e.target.checked ? "" : s.instagram }))} />
                            Não possuo Instagram
                          </label>
                        </div>
                        <label className="block min-w-0"><Label>Profissão</Label><input className={field} value={f.profissao} onChange={set("profissao")} /></label>
                        <label className="block min-w-0"><Label>Como conheceu o Studio?</Label><input className={field} value={f.origem} onChange={set("origem")} /></label>
                      </>)}

                      {step === 2 && (<>
                        <p className="text-xs text-cocoa/75">Opcional. Pode pular esta etapa.</p>
                        <label className="block min-w-0"><Label>Endereço</Label><input className={field} value={f.endereco} onChange={set("endereco")} autoComplete="street-address" /></label>
                        <div className="grid min-w-0 grid-cols-2 gap-3">
                          <label className="block min-w-0"><Label>Bairro</Label><input className={field} value={f.bairro} onChange={set("bairro")} /></label>
                          <label className="block min-w-0"><Label>Cidade</Label><input className={field} value={f.cidade} onChange={set("cidade")} /></label>
                        </div>
                        <label className="block w-28"><Label>Estado</Label><input className={field} placeholder="CE" maxLength={2} value={f.estado}
                          onChange={(e) => setF((s) => ({ ...s, estado: e.target.value.toUpperCase() }))} /></label>
                      </>)}

                      {step === 3 && (<>
                        <div className="rounded-2xl border border-beige bg-beige/30 p-4">
                          <p className="text-sm font-bold text-cocoa">A anamnese é opcional, mas muito importante.</p>
                          <p className="mt-1 text-sm leading-relaxed text-cocoa/75">Recomendamos preencher o que você souber. Essas informações ajudam a Laura a conhecer melhor suas unhas e preparar um atendimento mais adequado e personalizado.</p>
                        </div>
                        <div className="space-y-2">
                          {anamnese.map(([k, l]) => (
                            <div key={k}>
                              <YesNo label={l} value={yn[k] ?? ""} onChange={(v) => setYn((s) => ({ ...s, [k]: v }))} />
                              {k === "medicamento" && yn[k] === "sim" && (
                                <label className="mt-2 block"><Label>Qual medicamento utiliza?</Label>
                                  <input className={field} value={f.medicamentoQual} onChange={set("medicamentoQual")} /></label>
                              )}
                            </div>
                          ))}
                        </div>
                        <label className="block min-w-0"><Label>Alergias a esmaltes, cosméticos ou outras substâncias</Label>
                          <textarea className={field} rows={2} value={f.alergias} onChange={set("alergias")} /></label>
                        <label className="block min-w-0"><Label>Outras informações importantes</Label>
                          <textarea className={field} rows={2} value={f.outras} onChange={set("outras")} /></label>
                      </>)}

                      {step === 4 && (<>
                        <p className="text-xs text-cocoa/75">Opcional. Ajuda a Laura a sugerir o que combina com você.</p>
                        <div className="block min-w-0"><Label>Cores preferidas</Label><CoresPreferidas inputClass={field} value={paleta} onChange={setPaleta} legado={f.cores} /></div>
                      </>)}

                      {step === 5 && (<>
                        <dl className="space-y-1.5 rounded-2xl bg-sand/70 p-4 text-sm text-cocoa">
                          <div className="flex justify-between gap-3"><dt className="text-cocoa/70">Nome</dt><dd className="min-w-0 truncate font-semibold">{f.nome || "—"}</dd></div>
                          <div className="flex justify-between gap-3"><dt className="text-cocoa/70">WhatsApp</dt><dd className="font-semibold">{f.whatsapp || "—"}</dd></div>
                          <div className="flex justify-between gap-3"><dt className="text-cocoa/70">E-mail</dt><dd className="min-w-0 truncate font-semibold">{f.email || "—"}</dd></div>
                          <div className="flex justify-between gap-3"><dt className="text-cocoa/70">Nascimento</dt><dd className="font-semibold">{f.nascimento ? f.nascimento.split("-").reverse().join("/") : "—"}</dd></div>
                        </dl>
                        <p className="text-xs text-cocoa/75">Autorizações (todas opcionais):</p>
                        <div className="space-y-2">
                          {autorizacoes.map(([k, l]) => (
                            <YesNo key={k} label={l} value={yn[k] ?? ""} onChange={(v) => setYn((s) => ({ ...s, [k]: v }))} />
                          ))}
                        </div>
                      </>)}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {saveErr && <p role="alert" className="bg-[#faf8f4] px-5 pb-2 text-sm font-semibold text-rose-700 sm:px-8">{saveErr}</p>}
                <footer className="flex gap-3 border-t border-cocoa/10 bg-[#faf8f4] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
                  {step === 0
                    ? <button type="button" onClick={close} className="h-12 flex-1 rounded-full border border-cocoa/25 text-sm font-semibold text-cocoa transition hover:bg-sand">Agora não</button>
                    : <button type="button" onClick={() => goTo(step - 1)} className="h-12 flex-1 rounded-full border border-cocoa/25 text-sm font-semibold text-cocoa transition hover:bg-sand">Voltar</button>}
                  <button type="submit" disabled={saving} className="h-12 flex-[1.5] rounded-full bg-cocoa text-sm font-semibold text-white shadow-lg shadow-cocoa/25 transition active:scale-[0.98] disabled:opacity-60">
                    {step < STEPS.length - 1 ? "Avançar" : saving ? "Salvando..." : edit ? "Salvar alterações" : "Concluir cadastro"}
                  </button>
                </footer>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

type ModalProps = { onLogin?: () => void; open: boolean; onClose: () => void; adminMode?: boolean; edit?: Client | null; onSaved?: (oldWhats: string, c: Client) => void };

// Cadastro público: só nome e celular. E-mail, nascimento e o resto ela preenche depois, no perfil.
function SignupSimples({ open, onClose, onLogin }: ModalProps) {
  const [nome, setNome] = useState("");
  const [whats, setWhats] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [taken, setTaken] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  useScrollLock(open);

  async function submit(ev: { preventDefault: () => void }) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (nome.trim().length < 2) e.nome = "Informe seu nome.";
    if (whats.replace(/\D/g, "").length < 10) e.whatsapp = "Informe um celular válido com DDD.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const rec = { id: crypto.randomUUID(), nome: nome.trim(), whatsapp: whats, criadoEm: new Date().toISOString() } as Client;
    const r = await saveClient(rec, false);
    setSaving(false);
    if (typeof r === "object" && r.campo) { setTaken(true); setErrors({ whatsapp: r.erro }); return; }
    if (typeof r === "object") { setSaveErr(r.erro); return; }
    setSaveErr("");
    setDone(true);
  }

  function close() {
    onClose();
    setTimeout(() => { setDone(false); setErrors({}); setNome(""); setWhats(""); setSaveErr(""); setTaken(false); }, 300);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-labelledby="signup-title"
            initial={{ y: 60, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="relative flex max-h-[94dvh] w-full min-w-0 max-w-md flex-col overflow-hidden rounded-t-[2rem] bg-[#faf8f4] shadow-2xl sm:rounded-[2rem]"
          >
            <button onClick={close} aria-label="Fechar" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-sand text-cocoa transition hover:bg-beige">
              <CloseIcon className="h-5 w-5" />
            </button>
            {done ? (
              <div className="grid place-items-center px-8 py-16 text-center">
                <div>
                  <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-cocoa text-white"><CheckIcon className="h-8 w-8" /></span>
                  <h2 className="mt-5 text-2xl font-extrabold text-cocoa">Cadastro concluído!</h2>
                  <p className="mt-2 text-cocoa/85">Obrigada, {nome.trim().split(" ")[0]}. Seu login já está ativo. Complete seus dados e crie sua senha quando quiser, no seu perfil.</p>
                  <button onClick={close} className="mt-7 h-12 rounded-full bg-cocoa px-8 font-semibold text-white">Continuar</button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
                <div className="space-y-4 px-5 pb-6 pt-5 pr-16 sm:px-8">
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-beige/70 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cocoa">
                    <UserPlusIcon className="h-3.5 w-3.5" /> Primeiro acesso
                  </p>
                  <div>
                    <h2 id="signup-title" className="text-2xl font-extrabold leading-tight text-cocoa">Cadastre-se</h2>
                    <p className="mt-1.5 text-sm text-cocoa/85">Só nome e celular. Os outros dados você preenche depois, no seu perfil.</p>
                  </div>
                  <label className="block min-w-0"><Label required>Nome</Label>
                    <input className={field} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
                    {errors.nome && <p data-error className="mt-1 text-xs font-medium text-rose-700">{errors.nome}</p>}</label>
                  <label className="block min-w-0"><Label required>Celular</Label>
                    <input className={field} inputMode="tel" placeholder="(85) 99999-9999" value={whats} autoComplete="tel"
                      onChange={(e) => { setTaken(false); setWhats(maskPhone(e.target.value)); }} />
                    {errors.whatsapp && <p data-error className="mt-1 text-xs font-medium text-rose-700">{errors.whatsapp}</p>}
                    {taken && onLogin && <p className="mt-1 text-xs text-cocoa/85">Se é você, <button type="button" onClick={onLogin} className="font-bold underline underline-offset-2">entre na sua conta ou recupere a senha</button>.</p>}</label>
                </div>
                {saveErr && <p role="alert" className="bg-[#faf8f4] px-5 pb-2 text-sm font-semibold text-rose-700 sm:px-8">{saveErr}</p>}
                <footer className="flex gap-3 border-t border-cocoa/10 bg-[#faf8f4] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
                  <button type="button" onClick={close} className="h-12 flex-1 rounded-full border border-cocoa/25 text-sm font-semibold text-cocoa transition hover:bg-sand">Agora não</button>
                  <button type="submit" disabled={saving} className="h-12 flex-[1.5] rounded-full bg-cocoa text-sm font-semibold text-white shadow-lg shadow-cocoa/25 transition active:scale-[0.98] disabled:opacity-60">
                    {saving ? "Salvando..." : "Cadastrar"}
                  </button>
                </footer>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function SignupModal(props: ModalProps) {
  // Cliente se cadastrando: só nome e celular. Painel da Laura (novo/editar): ficha completa.
  return !props.edit && !props.adminMode ? <SignupSimples {...props} /> : <SignupCompleto {...props} />;
}
