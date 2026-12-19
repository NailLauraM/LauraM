/** Gera, no navegador, uma imagem PNG do comprovante do sinal pago (sem enviar dados a nenhum servidor). */
export type DadosComprovante = {
  servico: string; data: string; hora: string; cliente: string; valorSinal: string; pagoEm: string; codigo: string;
};

export async function gerarComprovante(d: DadosComprovante): Promise<Blob> {
  const W = 1080, H = 1500;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const fonte = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  g.fillStyle = "#faf8f4"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#f0e6d8"; g.fillRect(0, 0, W, 360);
  g.textAlign = "center"; g.fillStyle = "#4a3426";
  g.font = `700 64px ${fonte}`; g.fillText("Laura M. Nail Designer", W / 2, 150);
  g.font = `400 34px ${fonte}`; g.fillText("Comprovante de agendamento", W / 2, 215);
  g.beginPath(); g.arc(W / 2, 360, 80, 0, Math.PI * 2); g.fillStyle = "#4a3426"; g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 14; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(W / 2 - 34, 360); g.lineTo(W / 2 - 8, 388); g.lineTo(W / 2 + 38, 332); g.stroke();
  g.fillStyle = "#4a3426"; g.font = `800 54px ${fonte}`; g.fillText("Pagamento confirmado", W / 2, 520);
  g.font = `800 120px ${fonte}`; g.fillText(d.valorSinal, W / 2, 660);
  g.font = `400 32px ${fonte}`; g.fillStyle = "#7a6455"; g.fillText("Sinal pago via Pix", W / 2, 715);
  const linhas: [string, string][] = [
    ["Serviço", d.servico], ["Data", d.data], ["Horário", d.hora], ["Cliente", d.cliente], ["Pago em", d.pagoEm], ["Código", d.codigo],
  ];
  let y = 810;
  g.strokeStyle = "#e3d6c6"; g.lineWidth = 2;
  for (const [k, v] of linhas) {
    g.beginPath(); g.moveTo(110, y - 50); g.lineTo(W - 110, y - 50); g.stroke();
    g.textAlign = "left"; g.fillStyle = "#7a6455"; g.font = `400 34px ${fonte}`; g.fillText(k, 110, y);
    g.textAlign = "right"; g.fillStyle = "#4a3426"; g.font = `700 36px ${fonte}`;
    let t = v; while (g.measureText(t).width > 620 && t.length > 4) t = t.slice(0, -2);
    g.fillText(t === v ? v : t + "…", W - 110, y);
    y += 100;
  }
  g.textAlign = "center"; g.fillStyle = "#7a6455"; g.font = `400 30px ${fonte}`;
  g.fillText("Obrigada pela confiança! 💅", W / 2, H - 90);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("falha"))), "image/png"));
}
