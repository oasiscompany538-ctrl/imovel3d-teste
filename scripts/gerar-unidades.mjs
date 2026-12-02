// Gera src/data/unidades.json com 60 unidades (15 andares x 4 finais).
// Usa um gerador pseudoaleatório com semente fixa: rodar de novo produz o mesmo arquivo.
import { writeFileSync } from 'node:fs';

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261202);

// Final 01: NE | 02: SE | 03: SO | 04: NO
// Finais 01/02 com fachada principal a leste (nascente), 03/04 a oeste (poente).
const FINAIS = {
  1: { tipo: 'B', fachada: 'leste', lateral: 'norte' },
  2: { tipo: 'A', fachada: 'leste', lateral: 'sul' },
  3: { tipo: 'A', fachada: 'oeste', lateral: 'sul' },
  4: { tipo: 'B', fachada: 'oeste', lateral: 'norte' },
};
const TIPOS = {
  A: { areaPrivativa: 68.3, quartos: 2, suites: 1, vagas: 1 },
  B: { areaPrivativa: 94.5, quartos: 3, suites: 1, vagas: 2 },
};

function vista(andar, fachada, lateral) {
  let base;
  if (fachada === 'leste') {
    if (andar <= 5) base = 'Rua arborizada e edifícios vizinhos';
    else if (andar <= 10) base = 'Copas do parque acima dos vizinhos';
    else base = 'Parque e horizonte aberto';
  } else {
    if (andar <= 5) base = 'Edifícios vizinhos';
    else if (andar <= 10) base = 'Bairro e cidade';
    else base = 'Skyline de Cuiabá e pôr do sol';
  }
  return lateral === 'norte' ? `${base}; lateral para a piscina` : base;
}

const unidades = [];
for (let andar = 1; andar <= 15; andar++) {
  for (let final = 1; final <= 4; final++) {
    const f = FINAIS[final];
    const t = TIPOS[f.tipo];
    // Andares altos vendem mais rápido
    const pVendido = 0.18 + 0.4 * (andar / 15);
    const pReservado = 0.14;
    const r = rand();
    const status = r < pVendido ? 'vendido' : r < pVendido + pReservado ? 'reservado' : 'disponivel';
    const numero = `${andar}${String(final).padStart(2, '0')}`;
    unidades.push({
      id: numero,
      numero,
      andar,
      final,
      tipo: f.tipo,
      ...t,
      orientacao: f.fachada === 'leste' ? 'nascente' : 'poente',
      fachada: f.fachada,
      lateral: f.lateral,
      vista: vista(andar, f.fachada, f.lateral),
      status,
    });
  }
}

writeFileSync(new URL('../src/data/unidades.json', import.meta.url), JSON.stringify(unidades, null, 2) + '\n');
const cont = unidades.reduce((a, u) => ((a[u.status] = (a[u.status] || 0) + 1), a), {});
console.log(`${unidades.length} unidades geradas`, cont);
