import { DECLINACAO, posicaoSolar } from '../scene/sun';
import { store, type Estacao } from '../state';

const fmtHora = (h: number) => {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

function pontoCardeal(az: number): string {
  const nomes = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
  return nomes[Math.round(az / 45) % 8];
}

/** Controle de horário (6h–18h), seletor de estação e botão de animação do dia. */
export function configurarSol(): void {
  const raiz = document.getElementById('sol')!;
  raiz.innerHTML = /* html */ `
    <div class="sol-linha">
      <label for="hora" class="rotulo">Simulador de sol</label>
      <output id="hora-txt" for="hora" class="hora-txt"></output>
      <div class="seg estacao" role="group" aria-label="Estação do ano">
        <button type="button" data-est="verao" aria-pressed="true">Verão</button>
        <button type="button" data-est="inverno" aria-pressed="false">Inverno</button>
      </div>
      <button type="button" class="btn-icone" id="play" aria-label="Animar o dia" aria-pressed="false">▶</button>
    </div>
    <input type="range" id="hora" min="6" max="18" step="0.25" />
    <div class="sol-escala" aria-hidden="true"><span>6h</span><span>9h</span><span>12h</span><span>15h</span><span>18h</span></div>
    <p class="sol-info" id="sol-info" aria-live="polite"></p>
  `;
  const range = raiz.querySelector<HTMLInputElement>('#hora')!;
  const txt = raiz.querySelector<HTMLOutputElement>('#hora-txt')!;
  const info = raiz.querySelector<HTMLParagraphElement>('#sol-info')!;
  const play = raiz.querySelector<HTMLButtonElement>('#play')!;
  const estBtns = raiz.querySelectorAll<HTMLButtonElement>('[data-est]');

  range.addEventListener('input', () => store.set({ hora: Number(range.value) }));
  estBtns.forEach((b) => b.addEventListener('click', () => store.set({ estacao: b.dataset.est as Estacao })));

  // animação: avança 1 hora a cada ~1,2 s
  let animando = false;
  let ultimo = 0;
  const passo = (t: number) => {
    if (!animando) return;
    const dt = ultimo ? (t - ultimo) / 1000 : 0;
    ultimo = t;
    let h = store.get().hora + dt * 0.8;
    if (h > 18) h = 6;
    store.set({ hora: h });
    requestAnimationFrame(passo);
  };
  play.addEventListener('click', () => {
    animando = !animando;
    ultimo = 0;
    play.textContent = animando ? '❚❚' : '▶';
    play.setAttribute('aria-pressed', String(animando));
    play.setAttribute('aria-label', animando ? 'Pausar animação do dia' : 'Animar o dia');
    if (animando) requestAnimationFrame(passo);
  });

  const sync = () => {
    const s = store.get();
    if (Math.abs(Number(range.value) - s.hora) > 0.01) range.value = String(s.hora);
    const hTxt = fmtHora(Math.round(s.hora * 4) / 4);
    txt.textContent = hTxt;
    range.setAttribute('aria-valuetext', hTxt.replace(':', 'h'));
    range.style.setProperty('--p', `${((s.hora - 6) / 12) * 100}%`);
    estBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.est === s.estacao)));
    const p = posicaoSolar(s.hora, DECLINACAO[s.estacao]);
    info.textContent =
      p.altitude <= 0
        ? `Sol abaixo do horizonte (${s.estacao === 'verao' ? 'verão' : 'inverno'} em Cuiabá, lat. −15,6°)`
        : `Sol a ${p.altitude.toFixed(0)}° de altura, vindo do ${pontoCardeal(p.azimute)} (azimute ${p.azimute.toFixed(0)}°)`;
  };
  store.subscribe((s, a) => {
    if (s.hora !== a.hora || s.estacao !== a.estacao) sync();
  });
  sync();
}
