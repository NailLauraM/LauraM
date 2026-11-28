import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Acesso ao banco SOMENTE no servidor, com a chave de serviço (variável de ambiente, nunca vai ao navegador).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _db: SupabaseClient<any> | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function db(): SupabaseClient<any> {
  if (_db) return _db;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Banco não configurado (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).");
  _db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return _db;
}
export const configured = () => !!(process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL) && !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!process.env.SESSION_SECRET;
