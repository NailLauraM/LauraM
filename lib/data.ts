"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { content } from "./content";
import { defaultSettings, type Settings } from "./domain";

export * from "./domain";

// Dados reais: ficam no banco (Supabase), acessados só pelas rotas /api do servidor.
// O navegador nunca recebe chave de banco. Cada alteração grava só os registros que mudaram
// (por id), então um cadastro novo nunca sobrescreve ou apaga os dos outros.

type Rec = { id: string } & Record<string, unknown>;
const EVT = "laura:data";
const cache = new Map<string, Rec[]>();
const inflight = new Map<string, Promise<void>>();
const notify = () => typeof window !== "undefined" && window.dispatchEvent(new Event(EVT));
export const ERR_EVENT = "laura:erro";
const fail = (msg: string) => window.dispatchEvent(new CustomEvent(ERR_EVENT, { detail: msg }));

const colOf = (key: string) => key.replace(/^laura:/, "");
const isDoc = (key: string) => ["settings", "photos", "carousel"].includes(colOf(key));

export function refreshData(collection?: string) {
  const cols = collection ? [collection] : ["servicos", "adicionais", "bloqueios", "doc", "agenda", "clientes", "custos", "compras"];
  return Promise.all(cols.map((c) => load(c, true)));
}

function load(col: string, force = false): Promise<void> {
  if (!force && cache.has(col)) return Promise.resolve();
  const f = inflight.get(col);
  if (f) return f;
  const p = fetch(`/api/data/${col}`, { cache: "no-store", credentials: "same-origin" })
    .then(async (r) => { if (r.ok) { cache.set(col, (await r.json()).rows ?? []); notify(); } else if (r.status === 403) { cache.set(col, []); notify(); } })
    .catch(() => {})
    .finally(() => inflight.delete(col));
  inflight.set(col, p);
  return p;
}

async function write(col: string, upsert: Rec[], remove: string[]) {
  if (!upsert.length && !remove.length) return;
  try {
    const r = await fetch(`/api/data/${col}`, { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ upsert, remove }) });
    if (!r.ok) { fail((await r.json().catch(() => ({}))).erro ?? "Não foi possível salvar. Nada foi perdido: tente novamente."); await load(col, true); }
  } catch { fail("Sem conexão. A alteração não foi salva, tente novamente."); await load(col, true); }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function useCol(col: string) {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    window.addEventListener(EVT, f);
    load(col);
    return () => window.removeEventListener(EVT, f);
  }, [col]);
  return cache.get(col);
}

/** Lista de registros (cada item precisa de `id`). Alterar a lista grava só o que mudou. */
export function useList<T>(key: string, init: T[] = []): [T[], (v: T[] | ((p: T[]) => T[])) => void] {
  const col = colOf(key);
  const rows = useCol(col);
  const set = useCallback((n: T[] | ((p: T[]) => T[])) => {
    const cur = (cache.get(col) ?? []) as unknown as T[];
    const next = (typeof n === "function" ? (n as (p: T[]) => T[])(cur) : n) as unknown as Rec[];
    const prev = new Map((cur as unknown as Rec[]).map((r) => [r.id, r]));
    const ids = new Set(next.map((r) => r.id));
    const upsert = next.filter((r) => !same(prev.get(r.id), r));
    const remove = [...prev.keys()].filter((id) => !ids.has(id));
    cache.set(col, next); notify();
    void write(col, upsert, remove);
  }, [col]);
  return [(rows as unknown as T[]) ?? init, set];
}

/** Documento único (configurações, fotos, carrossel). */
export function useStore<T>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void] {
  const initRef = useRef(init);
  const id = colOf(key);
  const rows = useCol("doc");
  const raw = rows?.find((r) => r.id === id)?.v as T | undefined;
  const value = raw === undefined ? initRef.current : Array.isArray(raw) ? raw : ({ ...(initRef.current as object), ...(raw as object) } as T);
  const set = useCallback((n: T | ((p: T) => T)) => {
    const cur = cache.get("doc") ?? [];
    const old = cur.find((r) => r.id === id)?.v as T | undefined;
    const base = old === undefined ? initRef.current : Array.isArray(old) ? old : ({ ...(initRef.current as object), ...(old as object) } as T);
    const v = typeof n === "function" ? (n as (p: T) => T)(base) : n;
    const rec: Rec = { id, v };
    cache.set("doc", [...cur.filter((r) => r.id !== id), rec]); notify();
    void write("doc", [rec], []);
  }, [id]);
  return [value, set];
}

/** Links da tela inicial, calculados a partir das Configurações. */
export function useSiteLinks() {
  const [s] = useStore<Settings>(`laura:settings`, defaultSettings);
  const phone = s.whatsapp.replace(/\D/g, "") || defaultSettings.whatsapp;
  const handle = s.instagram.replace(/^@/, "").trim() || defaultSettings.instagram;
  const whatsapp = phone === defaultSettings.whatsapp && s.whatsappMsg === defaultSettings.whatsappMsg
    ? content.links.whatsapp
    : `https://api.whatsapp.com/send/?phone=${phone}&text=${encodeURIComponent(s.whatsappMsg).replace(/%20/g, "+").replace(/!/g, "%21")}&type=phone_number&app_absent=0`;
  return { whatsapp, instagram: `https://instagram.com/${handle}`, handle: "@" + handle };
}

/** Avisos de erro de gravação (mostrados no topo do painel). */
export function useErroGravacao() {
  const [m, setM] = useState("");
  useEffect(() => {
    const f = (e: Event) => { setM(String((e as CustomEvent).detail)); setTimeout(() => setM(""), 8000); };
    window.addEventListener(ERR_EVENT, f);
    return () => window.removeEventListener(ERR_EVENT, f);
  }, []);
  return m;
}
