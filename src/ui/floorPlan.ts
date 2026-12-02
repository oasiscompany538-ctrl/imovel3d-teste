import type { TipoPlanta, Unidade } from '../data/types';
import { formatarArea } from '../data/unidades';

interface Comodo {
  nome: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tipo?: 'molhado' | 'externo' | 'circ';
}

interface Planta {
  titulo: string;
  largura: number;
  profundidade: number;
  comodos: Comodo[];
}

/**
 * Plantas em metros. Origem no canto superior esquerdo; a varanda
 * (fachada principal) fica embaixo, do lado de fora do retângulo interno.
 */
export const PLANTAS: Record<TipoPlanta, Planta> = {
  A: {
    titulo: 'Tipo A · 2 quartos (1 suíte)',
    largura: 7.6,
    profundidade: 8.0,
    comodos: [
      { nome: 'Quarto 2', x: 0, y: 0, w: 2.7, h: 3.4 },
      { nome: 'Banho', x: 2.7, y: 0, w: 1.6, h: 1.8, tipo: 'molhado' },
      { nome: 'Banho suíte', x: 2.7, y: 1.8, w: 1.6, h: 1.6, tipo: 'molhado' },
      { nome: 'Suíte', x: 4.3, y: 0, w: 3.3, h: 3.4 },
      { nome: 'Cozinha', x: 0, y: 3.4, w: 2.4, h: 2.6, tipo: 'molhado' },
      { nome: 'Serviço', x: 0, y: 6.0, w: 2.4, h: 2.0, tipo: 'molhado' },
      { nome: 'Estar / Jantar', x: 2.4, y: 3.4, w: 5.2, h: 4.6 },
      { nome: 'Varanda', x: 1.8, y: 8.0, w: 5.0, h: 1.5, tipo: 'externo' },
    ],
  },
  B: {
    titulo: 'Tipo B · 3 quartos (1 suíte) + home office',
    largura: 9.8,
    profundidade: 8.6,
    comodos: [
      { nome: 'Quarto 2', x: 0, y: 0, w: 2.8, h: 3.4 },
      { nome: 'Banho', x: 2.8, y: 0, w: 1.6, h: 1.8, tipo: 'molhado' },
      { nome: 'Circ.', x: 2.8, y: 1.8, w: 1.6, h: 1.6, tipo: 'circ' },
      { nome: 'Quarto 3', x: 4.4, y: 0, w: 2.6, h: 3.4 },
      { nome: 'Suíte', x: 7.0, y: 0, w: 2.8, h: 3.4 },
      { nome: 'Cozinha', x: 0, y: 3.4, w: 2.8, h: 3.0, tipo: 'molhado' },
      { nome: 'Serviço', x: 0, y: 6.4, w: 2.8, h: 2.2, tipo: 'molhado' },
      { nome: 'Estar / Jantar', x: 2.8, y: 3.4, w: 5.0, h: 5.2 },
      { nome: 'Banho suíte', x: 7.8, y: 3.4, w: 2.0, h: 2.2, tipo: 'molhado' },
      { nome: 'Home office', x: 7.8, y: 5.6, w: 2.0, h: 3.0 },
      { nome: 'Varanda gourmet', x: 1.8, y: 8.6, w: 6.4, h: 1.6, tipo: 'externo' },
    ],
  },
};

const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function svgPlanta(u: Unidade): string {
  const p = PLANTAS[u.tipo];
  const S = 46; // px por metro
  const M = 56; // margem para cotas
  const varanda = p.comodos.find((c) => c.tipo === 'externo')!;
  const W = p.largura * S + M * 2;
  const H = (varanda.y + varanda.h) * S + M + 70;
  const X = (m: number) => M + m * S;
  const Y = (m: number) => M + m * S;

  const fills = { molhado: '#e3eef3', externo: '#f3ead9', circ: '#f1f1ef', normal: '#fbfaf7' };
  const rects = p.comodos
    .map((c) => {
      const fill = fills[c.tipo ?? 'normal'];
      const cx = X(c.x + c.w / 2);
      const cy = Y(c.y + c.h / 2);
      const pequeno = c.w < 2.2;
      const fs = pequeno ? 10.5 : 13;
      return `
      <rect x="${X(c.x)}" y="${Y(c.y)}" width="${c.w * S}" height="${c.h * S}" fill="${fill}"
        stroke="#2b3a40" stroke-width="${c.tipo === 'externo' ? 2 : 3}" ${c.tipo === 'externo' ? 'stroke-dasharray="7 4"' : ''}/>
      <text x="${cx}" y="${cy - (pequeno ? 8 : 10)}" class="pl-nome" font-size="${fs}">${c.nome}</text>
      <text x="${cx}" y="${cy + 6}" class="pl-med" font-size="${pequeno ? 9.5 : 11}">${fmt(c.w)} × ${fmt(c.h)}</text>
      <text x="${cx}" y="${cy + 20}" class="pl-area" font-size="${pequeno ? 9.5 : 11}">${fmt(c.w * c.h)} m²</text>`;
    })
    .join('');

  // cotas gerais
  const cota = (x1: number, y1: number, x2: number, y2: number, txt: string, vertical = false) => {
    const tx = (x1 + x2) / 2;
    const ty = (y1 + y2) / 2;
    const tick = vertical
      ? `<line x1="${x1 - 5}" y1="${y1}" x2="${x1 + 5}" y2="${y1}"/><line x1="${x2 - 5}" y1="${y2}" x2="${x2 + 5}" y2="${y2}"/>`
      : `<line x1="${x1}" y1="${y1 - 5}" x2="${x1}" y2="${y1 + 5}"/><line x1="${x2}" y1="${y2 - 5}" x2="${x2}" y2="${y2 + 5}"/>`;
    const t = vertical
      ? `<text x="${tx - 8}" y="${ty}" transform="rotate(-90 ${tx - 8} ${ty})" class="pl-cota">${txt}</text>`
      : `<text x="${tx}" y="${ty - 8}" class="pl-cota">${txt}</text>`;
    return `<g class="pl-linha"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>${tick}</g>${t}`;
  };
  const cotas =
    cota(X(0), M - 22, X(p.largura), M - 22, `${fmt(p.largura)} m`) +
    cota(M - 22, Y(0), M - 22, Y(p.profundidade), `${fmt(p.profundidade)} m`, true) +
    cota(X(varanda.x), Y(varanda.y + varanda.h) + 22, X(varanda.x + varanda.w), Y(varanda.y + varanda.h) + 22, `${fmt(varanda.w)} m`);

  // contorno externo (paredes de fachada mais grossas)
  const contorno = `<rect x="${X(0)}" y="${Y(0)}" width="${p.largura * S}" height="${p.profundidade * S}" fill="none" stroke="#1b262b" stroke-width="7"/>`;

  // rosa dos ventos: a varanda (embaixo) aponta para a fachada da unidade
  const angNorte = u.fachada === 'leste' ? 90 : -90; // girado em relação ao "norte para cima"
  const rx = W - 34;
  const ry = H - 40;
  const bussola = `
    <g transform="translate(${rx} ${ry}) rotate(${angNorte})" aria-hidden="true">
      <circle r="18" fill="#fff" stroke="#2b3a40" stroke-width="1.5"/>
      <path d="M0 -15 L5 2 L0 -2 L-5 2 Z" fill="#cf4b40"/>
      <text y="-20" class="pl-n" transform="rotate(${-angNorte} 0 -24)">N</text>
    </g>`;

  const fachadaTxt =
    u.fachada === 'leste' ? 'Fachada leste · sol da manhã (nascente)' : 'Fachada oeste · sol da tarde (poente)';
  const yFach = Y(varanda.y + varanda.h) + 52;

  return /* svg */ `
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="planta-titulo planta-desc" class="pl-svg">
    <desc id="planta-desc">Planta baixa ${p.titulo}, ${fmt(p.largura)} por ${fmt(p.profundidade)} metros mais varanda.</desc>
    <style>
      .pl-nome { font-weight: 700; fill: #1d2a30; text-anchor: middle; font-family: system-ui, sans-serif; }
      .pl-med, .pl-area { fill: #56656c; text-anchor: middle; font-family: system-ui, sans-serif; }
      .pl-area { fill: #1f4e5f; font-weight: 600; }
      .pl-cota { font-size: 12px; fill: #1f4e5f; text-anchor: middle; font-family: system-ui, sans-serif; font-weight: 600; }
      .pl-linha line { stroke: #1f4e5f; stroke-width: 1.2; }
      .pl-n { font-size: 11px; font-weight: 700; text-anchor: middle; font-family: system-ui, sans-serif; fill: #1d2a30; }
      .pl-fach { font-size: 12.5px; text-anchor: middle; font-family: system-ui, sans-serif; fill: #8a5a12; font-weight: 600; }
    </style>
    ${rects}
    ${contorno}
    ${cotas}
    <text x="${X(p.largura / 2)}" y="${yFach}" class="pl-fach">▼ ${fachadaTxt}</text>
    ${bussola}
  </svg>`;
}

/** Abre a planta da unidade numa janela modal (<dialog> nativo: foco e Esc acessíveis). */
export function abrirPlanta(u: Unidade): void {
  const dlg = document.getElementById('planta') as HTMLDialogElement;
  const p = PLANTAS[u.tipo];
  const tabela = p.comodos
    .map((c) => `<tr><th scope="row">${c.nome}</th><td>${fmt(c.w)} × ${fmt(c.h)} m</td><td>${fmt(c.w * c.h)} m²</td></tr>`)
    .join('');
  dlg.innerHTML = /* html */ `
    <div class="pl-cab">
      <div>
        <h2 id="planta-titulo">Planta ${p.titulo}</h2>
        <p>Apto ${u.numero} · ${u.andar}º andar · área privativa ${formatarArea(u.areaPrivativa)} · ${u.vagas} vaga${u.vagas > 1 ? 's' : ''}</p>
      </div>
      <button type="button" class="btn-icone" data-fechar aria-label="Fechar planta">✕</button>
    </div>
    <div class="pl-corpo">
      ${svgPlanta(u)}
      <details class="pl-tabela">
        <summary>Tabela de cômodos e medidas</summary>
        <table><thead><tr><th>Cômodo</th><th>Medidas</th><th>Área</th></tr></thead><tbody>${tabela}</tbody></table>
      </details>
    </div>
    <p class="pl-nota">Medidas internas aproximadas, de eixo a eixo. Unidades de finais diferentes podem ser espelhadas. Planta ilustrativa.</p>
  `;
  dlg.querySelector('[data-fechar]')!.addEventListener('click', () => dlg.close());
  dlg.showModal();
}

export function configurarPlanta(): void {
  const dlg = document.getElementById('planta') as HTMLDialogElement;
  // clique no fundo escurecido fecha a janela
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
}
