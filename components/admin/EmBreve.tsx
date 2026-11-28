import { Icon, Title } from "./ui";
export default function EmBreve({ nome, icon }: { nome: string; icon: string }) {
  return (<div><Title>{nome}</Title><div className="grid place-items-center rounded-3xl bg-white/75 px-6 py-16 text-center ring-1 ring-cocoa/5">
    <span className="grid h-14 w-14 place-items-center rounded-full bg-beige/70 text-cocoa"><Icon name={icon} className="h-7 w-7" /></span>
    <p className="mt-4 text-lg font-extrabold text-cocoa">Em breve</p><p className="mt-1 max-w-xs text-sm text-cocoa/75">Esta área está em stand-by e será desenvolvida numa próxima etapa.</p></div></div>);
}
