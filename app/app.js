/* Travessia 2027 — aplicação estática (sem build). */
(function () {
  "use strict";

  const SEMANAS = window.TRAVESSIA_SEMANAS || [];
  const MSG = window.TRAVESSIA_MENSAGENS || {};
  const app = document.getElementById("app");
  const STORE_KEY = "travessia2027:v1";
  if (!SEMANAS.length) {
    app.innerHTML = `<section class="sobre"><h1 class="titulo-secao">Não foi possível carregar o conteúdo</h1><p>Verifique a conexão e recarregue a página.</p><p><button class="btn btn-primario" onclick="location.reload()">Recarregar</button></p></section>`;
    return;
  }

  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const DIA_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

  const BLOCOS = [
    { nome: "Pentateuco", desc: "Criação, patriarcas, êxodo e sacerdócio" },
    { nome: "Históricos (AT)", desc: "Conquista, juízes, reis e reconstrução" },
    { nome: "Poéticos e Sapienciais", desc: "Salmos, sabedoria, amor e sofrimento" },
    { nome: "Profetas", desc: "Santidade, nova aliança e esperança" },
    { nome: "Evangelhos", desc: "O Redentor chega à história" },
    { nome: "Atos e Epístolas", desc: "A igreja e a missão às nações" },
    { nome: "Apocalipse (Jesus)", desc: "Cristo revelado, Alfa e Ômega" },
  ];

  /* ---------- utilidades ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dataLonga = (iso) => { const d = parseISO(iso); return `${d.getDate()} de ${MESES[d.getMonth()]}`; };
  const dataCurta = (iso) => { const d = parseISO(iso); return `${pad(d.getDate())} ${MES_CURTO[d.getMonth()]}`; };
  const DAY = 86400000;

  // Permite testar outra data: index.html?hoje=2027-03-10
  function hojeISO() {
    const q = new URLSearchParams(location.search).get("hoje");
    if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q;
    return isoOf(new Date());
  }

  /** Onde estamos na caminhada: semana atual, item do dia e estado. */
  function situacao() {
    const hoje = parseISO(hojeISO());
    const inicio = parseISO(SEMANAS[0].domingo);
    const diff = Math.round((hoje - inicio) / DAY);
    if (diff < 0) return { estado: "antes", semana: 1, item: "domingo", faltam: -diff };
    const idx = Math.floor(diff / 7);
    if (idx >= SEMANAS.length) return { estado: "fim", semana: SEMANAS.length, item: "casa" };
    const dow = diff % 7; // 0 domingo … 6 sábado
    const item = dow === 0 ? "domingo" : dow === 6 ? "casa" : dow - 1; // 0..4 = seg..sex
    return { estado: "durante", semana: idx + 1, item };
  }

  /* ---------- progresso (localStorage) ---------- */
  let store = { feito: {}, notas: {} };
  try { store = Object.assign(store, JSON.parse(localStorage.getItem(STORE_KEY) || "{}")); } catch (e) { /* ignora */ }
  const salvar = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* ignora */ } };
  const chave = (n, item) => `${n}:${item}`;
  const ITENS = ["domingo", 0, 1, 2, 3, 4, "casa"];
  const feito = (n, item) => !!store.feito[chave(n, item)];
  const progressoSemana = (n) => ITENS.filter((i) => feito(n, i)).length;
  const totalDevocionais = () => SEMANAS.reduce((a, w) => a + [0, 1, 2, 3, 4].filter((i) => feito(w.n, i)).length, 0);
  const totalFeitos = () => SEMANAS.reduce((a, w) => a + progressoSemana(w.n), 0);

  function toggleFeito(n, item, valor) {
    const k = chave(n, item);
    if (valor) store.feito[k] = Date.now(); else delete store.feito[k];
    salvar();
    if (valor) toast(progressoSemana(n) === ITENS.length ? "Semana completa! Que Cristo seja o centro de cada passo. ✦" : "Passo registrado ✓");
    atualizarProgressoNaTela(n);
  }

  /* ---------- pedaços de interface ---------- */
  const onda = (cls = "") => `<svg class="onda ${cls}" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30 C 90 44, 150 4, 230 14 S 360 34, 400 10" fill="none" stroke="url(#gOnda)" stroke-width="2.5" stroke-linecap="round"/></svg>`;

  const dunas = `<svg class="dunas" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 210 C 300 120 520 300 860 220 S 1300 120 1440 150 V400 H0Z" fill="#ead7b6" opacity=".55"/>
      <path d="M0 290 C 260 220 560 340 900 280 S 1260 230 1440 250 V400 H0Z" fill="#e3c99f" opacity=".55"/>
      <path d="M0 350 C 320 300 640 390 1000 340 S 1320 320 1440 330 V400 H0Z" fill="#dcbd8c" opacity=".45"/>
    </svg>`;

  function anel(valor, total, tamanho = 44) {
    const r = (tamanho - 6) / 2, c = 2 * Math.PI * r, p = total ? valor / total : 0;
    return `<svg class="anel" width="${tamanho}" height="${tamanho}" viewBox="0 0 ${tamanho} ${tamanho}" aria-hidden="true">
      <circle cx="${tamanho / 2}" cy="${tamanho / 2}" r="${r}" class="anel-fundo"/>
      <circle cx="${tamanho / 2}" cy="${tamanho / 2}" r="${r}" class="anel-valor" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/>
    </svg>`;
  }

  function capa(w, compacta = false) {
    const m = MSG[w.n] || {};
    if (m.imagem) {
      return `<figure class="capa capa-img${compacta ? " capa-compacta" : ""}"><img src="${esc(m.imagem)}" alt="Arte da semana ${w.n}: ${esc(w.personagem)} — ${esc(w.tema)}" loading="lazy"></figure>`;
    }
    const nome = w.personagem.replace(/\s*\(.*\)\s*/, "");
    const extra = (w.personagem.match(/\((.*)\)/) || [])[1] || "";
    return `<figure class="capa capa-tipo${compacta ? " capa-compacta" : ""}" aria-label="${esc(w.personagem)}">
      ${dunas}
      <div class="capa-conteudo">
        <span class="capa-semana">Semana ${pad(w.n)}</span>
        <span class="capa-nome${nome.length > 9 ? " longo" : ""}">${esc(nome)}</span>
        ${extra ? `<span class="capa-extra">${esc(extra)}</span>` : ""}
        <span class="capa-tema">${esc(w.tema)}</span>
      </div>
    </figure>`;
  }

  function youtubeId(url) {
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|live\/|shorts\/))([\w-]{11})/);
    return m ? m[1] : null;
  }

  function blocoMensagem(w) {
    const m = MSG[w.n] || {};
    const hoje = hojeISO();
    const futura = hoje < w.domingo;
    let midia;
    if (m.link) {
      const yt = youtubeId(m.link);
      midia = (yt ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="Mensagem: ${esc(w.tema)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>` : "") +
        `<a class="btn btn-primario" href="${esc(m.link)}" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg> ${yt ? "Abrir no YouTube" : "Ouvir / assistir à mensagem"}</a>`;
    } else {
      midia = `<div class="btn btn-espera" aria-disabled="true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          ${futura ? `Link disponível após o culto de ${dataCurta(w.domingo)}` : "Link da mensagem em breve"}</div>`;
    }
    const outros = (m.outros || []).filter((o) => o && o.link).map((o) =>
      `<a class="btn btn-secundario" href="${esc(o.link)}" target="_blank" rel="noopener">${esc(o.titulo || "Outro link")}</a>`).join("");
    return `<section class="cartao mensagem" id="domingo">
      <div class="rotulo"><span>Domingo • A igreja e a Palavra</span><time>${dataLonga(w.domingo)}</time></div>
      <h2 class="titulo-serif">${esc(w.tema)}</h2>
      <p class="ref"><strong>Texto-base</strong> ${esc(w.texto)}${w.subtitulo ? ` <span class="ponto">•</span> ${esc(w.subtitulo)}` : ""}</p>
      ${m.pregador ? `<p class="pregador">Mensagem: ${esc(m.pregador)}</p>` : ""}
      <div class="mensagem-acoes">${midia}${outros}</div>
      ${checkbox(w.n, "domingo", "Participei / ouvi a mensagem")}
    </section>`;
  }

  function checkbox(n, item, texto) {
    const id = `ck-${n}-${item}`;
    return `<label class="check" for="${id}">
      <input type="checkbox" id="${id}" data-n="${n}" data-item="${item}" ${feito(n, item) ? "checked" : ""}>
      <span class="check-caixa" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <span>${esc(texto)}</span>
    </label>`;
  }

  function blocoDia(w, k, aberto, destaque) {
    const d = w.dias[k];
    return `<details class="dia${destaque ? " dia-hoje" : ""}${feito(w.n, k) ? " dia-feito" : ""}" id="dia-${k}" ${aberto ? "open" : ""}>
      <summary>
        <span class="dia-marca" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><b>${k + 1}</b></span>
        <span class="dia-cab">
          <span class="dia-quando">${esc(d.dia)} • ${dataCurta(d.data)}${destaque ? ` <em class="selo-hoje">hoje</em>` : ""}</span>
          <span class="dia-titulo">${esc(d.titulo)}</span>
        </span>
        <svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      </summary>
      <div class="dia-corpo">
        <p class="movimento">${esc(d.movimento.toLowerCase())}</p>
        <p class="leitura"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v13.5"/></svg>Leitura: <strong>${esc(d.leitura)}</strong></p>
        <p class="reflexao">${esc(d.reflexao)}</p>
        <div class="dv">
          <div><span>Descobrir</span><p>${esc(d.descobrir)}</p></div>
          <div><span>Viver</span><p>${esc(d.viver)}</p></div>
        </div>
        ${checkbox(w.n, k, "Concluí o devocional de hoje")}
      </div>
    </details>`;
  }

  function blocoCasa(w, destaque) {
    const c = w.casa;
    const nota = (campo, rotulo, ph) => {
      const v = (store.notas[w.n] || {})[campo] || "";
      return `<label class="nota"><span>${rotulo}</span><textarea rows="2" data-nota="${campo}" data-n="${w.n}" placeholder="${ph}">${esc(v)}</textarea></label>`;
    };
    return `<section class="cartao casa${destaque ? " casa-hoje" : ""}" id="casa">
      <div class="rotulo"><span>Descobertas em Casa • Nós e a Palavra</span><time>${destaque ? "hoje • " : ""}sugestão: sábado, ${dataCurta(c.data)}</time></div>
      <h2 class="titulo-serif">${esc(c.titulo)}</h2>
      <p class="ref"><strong>Leitura</strong> ${esc(c.leitura)}</p>
      <ol class="passos">
        <li><h3>Começar</h3><p>${esc(c.comecar)}</p></li>
        <li><h3>Abrir a Bíblia</h3><p><strong>${esc(c.leitura)}</strong> — ${esc(c.abrir)}</p></li>
        <li><h3>Descobrir juntos</h3><ol class="perguntas">${c.perguntas.map((p) => `<li>${esc(p)}</li>`).join("")}</ol></li>
        <li><h3>Colocar em prática</h3><p>${c.pratica.titulo ? `<strong>${esc(c.pratica.titulo)}.</strong> ` : ""}${esc(c.pratica.texto)}</p></li>
        <li><h3>Nossa missão</h3><p>${esc(c.missao)}</p></li>
      </ol>
      <div class="notas">
        ${nota("descoberta", "A descoberta que queremos guardar", "Escreva aqui…")}
        ${nota("oracao", "Por quem vamos orar", "Nomes e pedidos…")}
        <p class="nota-aviso">As anotações ficam salvas só neste aparelho.</p>
      </div>
      ${checkbox(w.n, "casa", "Fizemos o encontro em casa")}
    </section>`;
  }

  function blocoOracao(w) {
    return `<section class="oracao">
      <span class="rotulo-simples">Oração da semana</span>
      <p>${esc(w.casa.oracao)}</p>
    </section>`;
  }

  function cartaoSemana(w, sit, extra = "") {
    const prog = progressoSemana(w.n);
    const atual = sit.estado !== "fim" && w.n === sit.semana;
    return `<a class="linha-semana${atual ? " atual" : ""}${prog === ITENS.length ? " completa" : ""}" href="#/semana/${w.n}" data-semana="${w.n}">
      <span class="ls-num">${pad(w.n)}</span>
      <span class="ls-txt">
        <span class="ls-quando">${esc(w.periodo)}${atual ? ` <em class="selo-hoje">esta semana</em>` : ""}</span>
        <span class="ls-nome">${esc(w.personagem)}</span>
        <span class="ls-tema">${esc(w.tema)}</span>
        ${extra}
      </span>
      <span class="ls-prog" title="${prog} de ${ITENS.length} passos">${anel(prog, ITENS.length, 40)}<b>${prog}</b></span>
    </a>`;
  }

  /* ---------- telas ---------- */
  function telaInicio() {
    const sit = situacao();
    const w = SEMANAS[sit.semana - 1];
    const blocos = BLOCOS.map((b) => {
      const ws = SEMANAS.filter((s) => s.bloco === b.nome);
      return { ...b, qtd: ws.length, primeira: ws[0] };
    });
    const pct = Math.round((totalFeitos() / (SEMANAS.length * ITENS.length)) * 100);
    let chamada;
    if (sit.estado === "antes") {
      chamada = `<p class="hero-contagem">A caminhada começa no domingo, <strong>${dataLonga(SEMANAS[0].domingo)} de 2027</strong> — faltam ${sit.faltam} ${sit.faltam === 1 ? "dia" : "dias"}.</p>`;
    } else if (sit.estado === "fim") {
      chamada = `<p class="hero-contagem">A Travessia 2027 foi concluída. Obrigado por caminhar conosco!</p>`;
    } else {
      chamada = `<p class="hero-contagem">Hoje é <strong>${DIA_SEMANA[parseISO(hojeISO()).getDay()]}, ${dataLonga(hojeISO())}</strong> • Semana ${pad(sit.semana)} de 52</p>`;
    }

    return `
    <section class="hero">
      ${dunas}
      <div class="hero-dentro">
        <span class="logo-igreja hero-logo" role="img" aria-label="Aliança Vista Verde e Jardins"><img src="assets/logo-alianca-base.png" alt="" width="600" height="215"><span class="logo-script" aria-hidden="true">Vista Verde e Jardins</span></span>
        <p class="sobretitulo">Lecionário 2027 • Igreja Aliança</p>
        <h1 class="logo-grande" aria-label="Travessia">
          <span>TRAVESSIA</span>
          <svg viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46 C 130 62, 230 6, 340 20 S 520 54, 600 16" fill="none" stroke="url(#gOnda)" stroke-width="3.2" stroke-linecap="round"/></svg>
        </h1>
        <p class="tagline">Nossos passos na história da redenção</p>
        ${chamada}
        <div class="hero-acoes">
          <a class="btn btn-primario" href="#/hoje">${sit.estado === "antes" ? "Conhecer a primeira semana" : "Ir para o devocional de hoje"}</a>
          <a class="btn btn-secundario" href="#/semanas">Ver as 52 semanas</a>
        </div>
      </div>
    </section>

    <section class="secao">
      <div class="secao-cab"><span class="sobretitulo">${sit.estado === "antes" ? "Primeira semana" : sit.estado === "fim" ? "Última semana" : "Esta semana"}</span></div>
      <a class="destaque-semana" href="#/semana/${w.n}">
        ${capa(w, true)}
        <div class="ds-txt">
          <span class="ds-meta">Semana ${pad(w.n)} • ${esc(w.periodo)} • ${esc(w.texto)}</span>
          <h2 class="titulo-serif">${esc(w.tema)}</h2>
          <p>${esc(w.fio)}</p>
          <span class="ds-prog" data-prog-semana="${w.n}">${anel(progressoSemana(w.n), ITENS.length, 36)} <span>${progressoSemana(w.n)} de ${ITENS.length} passos</span></span>
          <span class="btn btn-texto">Abrir semana →</span>
        </div>
      </a>
    </section>

    <section class="secao numeros" aria-label="A caminhada em números">
      <div><b>52</b><span>semanas</span></div>
      <div><b>260</b><span>devocionais</span></div>
      <div><b>52</b><span>encontros<br>em casa</span></div>
    </section>

    <section class="secao">
      <div class="secao-cab">
        <span class="sobretitulo">Como funciona</span>
        <h2 class="titulo-secao">O domingo abre a jornada</h2>
        ${onda("onda-titulo")}
      </div>
      <div class="ritmo">
        <article><span class="ritmo-n">1</span><h3>Domingo</h3><p class="ritmo-sub">A igreja e a Palavra</p><p>A pregação apresenta o personagem, o texto-base e sua conexão com Jesus Cristo. O link da mensagem fica na página de cada semana.</p></article>
        <article><span class="ritmo-n">2</span><h3>Segunda a sexta</h3><p class="ritmo-sub">Eu e a Palavra</p><p>Cerca de cinco minutos por dia: leitura, breve reflexão, uma pergunta para <em>descobrir</em> e uma atitude para <em>viver</em>.</p></article>
        <article><span class="ritmo-n">3</span><h3>Descobertas em Casa</h3><p class="ritmo-sub">Nós e a Palavra</p><p>Um encontro de 15 a 20 minutos no dia melhor para a sua casa — sugerimos o sábado: começar, ler, conversar, praticar e orar.</p></article>
      </div>
    </section>

    <section class="secao linha-do-ano-secao">
      <div class="secao-cab">
        <span class="sobretitulo">Os 52 domingos</span>
        <h2 class="titulo-secao">Da criação à nova criação</h2>
        ${onda("onda-titulo")}
        <p class="secao-desc">Deslize pela linha do ano e toque em uma semana.</p>
      </div>
      <div class="linha-do-ano" id="linhaDoAno" role="list">
        ${SEMANAS.map((s) => {
          const atual = sit.estado !== "fim" && s.n === sit.semana;
          const prog = progressoSemana(s.n);
          return `<a role="listitem" href="#/semana/${s.n}" class="ponto-ano${atual ? " atual" : ""}${prog === ITENS.length ? " completa" : prog ? " iniciada" : ""}" ${atual ? 'id="pontoAtual"' : ""}>
            <span class="pa-data">${dataCurta(s.domingo)}</span>
            <span class="pa-bolinha"></span>
            <span class="pa-nome">${esc(s.personagem.replace(/\s*\(.*\)/, ""))}</span>
            <span class="pa-bloco">${esc(s.bloco)}</span>
          </a>`;
        }).join("")}
      </div>
    </section>

    <section class="secao">
      <div class="secao-cab">
        <span class="sobretitulo">A história em 7 blocos</span>
        <h2 class="titulo-secao">Muitas histórias. Um único Redentor.</h2>
        ${onda("onda-titulo")}
      </div>
      <div class="blocos">
        ${blocos.map((b, i) => `<a class="bloco" href="#/semanas?bloco=${encodeURIComponent(b.nome)}">
          <span class="bloco-n">${pad(i + 1)}</span>
          <span class="bloco-txt"><b>${esc(b.nome)}</b><span>${esc(b.desc)}</span></span>
          <span class="bloco-qtd">${b.qtd}<small>sem.</small></span>
        </a>`).join("")}
      </div>
    </section>

    <section class="secao progresso-geral">
      <div class="pg-anel">${anel(totalFeitos(), SEMANAS.length * ITENS.length, 96)}<b>${pct}%</b></div>
      <div>
        <h2 class="titulo-serif">Esta é a minha Travessia</h2>
        <p>${totalDevocionais()} de 260 devocionais concluídos. Talvez nem todos consigam acompanhar todas as leituras — recomece sem culpa. O importante é manter a Bíblia aberta e os pés no caminho de Jesus.</p>
        <p class="pg-dica">Dica: no celular, use “Adicionar à tela inicial” no menu do navegador para abrir a Travessia como um aplicativo.</p>
      </div>
    </section>`;
  }

  function telaSemana(n, foco) {
    const w = SEMANAS[n - 1];
    if (!w) return telaNaoEncontrada();
    const sit = situacao();
    const estaSemana = sit.estado === "durante" && sit.semana === n;
    const itemHoje = estaSemana ? sit.item : null;
    // Qual devocional abrir: o de hoje, o pedido na URL ou o primeiro pendente
    let abrir = typeof foco === "number" ? foco : typeof itemHoje === "number" ? itemHoje : -1;
    if (abrir < 0 && foco == null && itemHoje == null) abrir = [0, 1, 2, 3, 4].find((k) => !feito(n, k)) ?? -1;

    const ant = SEMANAS[n - 2], prox = SEMANAS[n];
    return `
    <article class="semana">
      <div class="semana-topo">
        <a class="voltar" href="#/semanas">← Semanas</a>
        <button class="btn-icone" data-compartilhar="${n}" aria-label="Compartilhar esta semana">
          <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>
        </button>
      </div>
      ${capa(w)}
      <header class="semana-cab">
        <p class="sobretitulo">Semana ${pad(w.n)} de 52 • ${esc(w.periodo)} ${w.casa.data.startsWith("2028") ? "2027/2028" : "2027"} • ${esc(w.bloco)}</p>
        <h1>${esc(w.personagem)}</h1>
        <div class="semana-prog" data-prog-semana="${n}">${anel(progressoSemana(n), ITENS.length, 36)} <span>${progressoSemana(n)} de ${ITENS.length} passos nesta semana</span></div>
      </header>

      <nav class="atalhos" aria-label="Partes da semana">
        <a href="#/semana/${n}/domingo" data-pular="domingo">Domingo</a>
        <a href="#/semana/${n}/dia/1" data-pular="dia-0">Devocionais</a>
        <a href="#/semana/${n}/casa" data-pular="casa">Em casa</a>
      </nav>

      <div class="semana-grade">
        <div class="col-principal">
          ${blocoMensagem(w)}

          <section class="fio">
            <span class="rotulo-simples">Fio da redenção</span>
            <p>${esc(w.fio)}</p>
          </section>

          <section class="devocionais" aria-labelledby="tit-dev">
            <div class="secao-cab-mini">
              <h2 id="tit-dev" class="titulo-serif">Segunda a sexta</h2>
              <span>Eu e a Palavra • cerca de 5 minutos por dia</span>
            </div>
            ${w.dias.map((_, k) => blocoDia(w, k, k === abrir, itemHoje === k)).join("")}
          </section>
        </div>

        <div class="col-lateral">
          ${blocoCasa(w, itemHoje === "casa")}
          ${blocoOracao(w)}
        </div>
      </div>

      <nav class="paginacao" aria-label="Outras semanas">
        ${ant ? `<a href="#/semana/${ant.n}"><small>← Semana ${pad(ant.n)}</small><b>${esc(ant.personagem)}</b></a>` : "<span></span>"}
        ${prox ? `<a class="prox" href="#/semana/${prox.n}"><small>Semana ${pad(prox.n)} →</small><b>${esc(prox.personagem)}</b></a>` : "<span></span>"}
      </nav>
    </article>`;
  }

  function telaHoje() {
    const sit = situacao();
    const w = SEMANAS[sit.semana - 1];
    const hoje = hojeISO();
    let aviso = "", conteudo;
    if (sit.estado === "antes") {
      aviso = `<div class="aviso">A Travessia começa em <strong>${dataLonga(w.domingo)} de 2027</strong>. Enquanto isso, conheça o primeiro devocional.</div>`;
      conteudo = blocoDia(w, 0, true, false);
    } else if (sit.estado === "fim") {
      aviso = `<div class="aviso">A caminhada de 2027 terminou. Você pode rever qualquer semana a qualquer momento.</div>`;
      conteudo = blocoCasa(w, false) + blocoOracao(w);
    } else if (sit.item === "domingo") {
      conteudo = blocoMensagem(w) + `<section class="fio"><span class="rotulo-simples">Fio da redenção</span><p>${esc(w.fio)}</p></section>`;
    } else if (sit.item === "casa") {
      conteudo = blocoCasa(w, true) + blocoOracao(w);
    } else {
      conteudo = blocoDia(w, sit.item, true, true) + blocoOracao(w);
    }
    const d = parseISO(hoje);
    return `
    <section class="hoje">
      <p class="sobretitulo">${sit.estado === "durante" ? `${DIA_SEMANA[d.getDay()]}, ${dataLonga(hoje)}` : "Hoje"}</p>
      <h1 class="titulo-secao">${sit.estado === "durante" ? (sit.item === "domingo" ? "Domingo • A igreja e a Palavra" : sit.item === "casa" ? "Descobertas em Casa" : "Devocional do dia") : "Devocional"}</h1>
      ${onda("onda-titulo")}
      ${aviso}
      <a class="hoje-semana" href="#/semana/${w.n}">
        <span>Semana ${pad(w.n)} • ${esc(w.periodo)}</span>
        <b>${esc(w.personagem)} — ${esc(w.tema)}</b>
        <small>Ver a semana completa →</small>
      </a>
      <div class="hoje-conteudo">${conteudo}</div>
    </section>`;
  }

  function telaSemanas(params) {
    const sit = situacao();
    const blocoSel = params.get("bloco") || "";
    const busca = params.get("q") || "";
    return `
    <section class="lista">
      <p class="sobretitulo">Lecionário 2027</p>
      <h1 class="titulo-secao">As 52 semanas</h1>
      ${onda("onda-titulo")}
      <div class="filtros">
        <label class="busca">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <input type="search" id="busca" placeholder="Buscar personagem, tema ou texto…" value="${esc(busca)}" autocomplete="off">
        </label>
        <div class="chips" role="group" aria-label="Filtrar por bloco">
          <button class="chip${!blocoSel ? " ativo" : ""}" data-bloco="">Todas</button>
          ${BLOCOS.map((b) => `<button class="chip${blocoSel === b.nome ? " ativo" : ""}" data-bloco="${esc(b.nome)}">${esc(b.nome)}</button>`).join("")}
        </div>
      </div>
      <div id="resultado">${listaSemanas(sit, blocoSel, busca)}</div>
    </section>`;
  }

  const normal = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  function listaSemanas(sit, blocoSel, busca) {
    const q = normal(busca.trim());
    const filtradas = SEMANAS.filter((w) => (!blocoSel || w.bloco === blocoSel) &&
      (!q || normal([w.personagem, w.tema, w.texto, w.casa.titulo, w.bloco, ...w.dias.map((d) => d.titulo + " " + d.leitura)].join(" ")).includes(q)));
    if (!filtradas.length) return `<p class="vazio">Nenhuma semana encontrada.</p>`;
    let mesAtual = "", html = "";
    filtradas.forEach((w) => {
      if (w.mes !== mesAtual) {
        if (mesAtual) html += "</div>";
        mesAtual = w.mes;
        html += `<h2 class="mes">${esc(w.mes)}</h2><div class="mes-lista">`;
      }
      html += cartaoSemana(w, sit);
    });
    return html + "</div>";
  }

  function telaSobre() {
    return `
    <section class="sobre">
      <p class="sobretitulo">Prefácio pastoral</p>
      <h1 class="titulo-secao">Um domingo que abre caminhos para toda a semana</h1>
      ${onda("onda-titulo")}
      <div class="texto">
        <p>Travessia é a caminhada conjunta da Igreja Aliança Cristã e Missionária em São José dos Campos em 2027. Aliança Jardins e Aliança Vista Verde percorrem 52 semanas das Escrituras, da criação à nova criação, contemplando a obra redentora de Deus em Cristo.</p>
        <p>A cada domingo, a Palavra anuncia um episódio da história da redenção. Nos dias seguintes, retomamos essa mensagem em pequenas leituras e reflexões; em casa, compartilhamos o que descobrimos e procuramos vivê-lo.</p>
        <p>Quando abrimos a Bíblia, descobrimos que Deus conduz a história da redenção por meio de promessas, encontros e pessoas reais. De Gênesis a Apocalipse, as Escrituras nos mostram o único Salvador, Jesus Cristo, em quem o propósito de Deus encontra seu cumprimento.</p>
        <p>Em 2027, nossa caminhada começa a cada domingo, com a pregação do texto bíblico. De segunda a sexta, voltamos à Palavra com reflexões breves. Em um dia escolhido pela família — sugerimos o sábado —, abrimos espaço para conversar, descobrir e orar juntos.</p>
        <p>O objetivo não é cumprir uma tarefa religiosa nem acumular histórias. Desejamos conhecer mais profundamente a Cristo, permitir que sua graça transforme nossas atitudes e participar da missão de anunciá-lo em nossos relacionamentos.</p>
        <p>Talvez nem todos consigam acompanhar todas as leituras. Recomece sem culpa. O importante é manter a Bíblia aberta, o coração disposto e os pés no caminho de Jesus.</p>
        <p class="assinatura">Muitas histórias – Um único Redentor – Uma caminhada de fé. • Hebreus 12:1–2</p>
        <p class="assinatura">Equipe pastoral • Igreja Aliança Cristã e Missionária em São José dos Campos<br>Nossa missão: Anunciar o reino de Deus por meio de relacionamentos orientados pela Palavra.</p>
      </div>

      <div class="sobre-grade">
        <article class="cartao">
          <h2 class="titulo-serif">Como foi organizado</h2>
          <p>O percurso, os personagens, os textos das pregações, as cinco leituras bíblicas e as orações semanais seguem o lecionário “A História da Redenção”, elaborado pela Equipe pastoral da Aliança São José dos Campos. As reflexões, perguntas e encontros “Descobertas em Casa” ampliam essa proposta para a vida cotidiana.</p>
          <p>As leituras de segunda a sexta atravessam cinco movimentos: <strong>cenário</strong>, <strong>chamado</strong>, <strong>tensão</strong>, <strong>eixo da redenção</strong> e <strong>eco nas Escrituras</strong>.</p>
        </article>
        <article class="cartao">
          <h2 class="titulo-serif">Duas comunidades, uma caminhada</h2>
          <p>Em fevereiro, celebramos o aniversário da Aliança Jardins; em outubro, os 50 anos da Aliança Vista Verde. Nessas datas, a igreja aniversariante terá uma mensagem especial, enquanto a outra seguirá o personagem do lecionário. A leitura semanal permanece comum às duas comunidades.</p>
        </article>
        <article class="cartao">
          <h2 class="titulo-serif">Descobertas em Casa</h2>
          <p>O encontro pode ocorrer no dia que for melhor para a casa; sábado é uma sugestão, não uma obrigação. Lembrete: os devocionais de “Descobertas em Casa” levam em conta o conteúdo da semana toda; tenham isso em mente ao preparar esse momento.</p>
          <p>Separem cerca de 15 a 20 minutos: acolhimento (2), leitura da Bíblia (4), conversa (5), atividade prática (5) e oração (2). Os tempos são orientativos. O texto-base é a passagem de preparação escolhida pela equipe pastoral da Aliança São José dos Campos.</p>
        </article>
      </div>

      <section class="oracao">
        <span class="rotulo-simples">Gratidão e oração</span>
        <p>Senhor Jesus, obrigado pela história da Aliança Jardins e pelos cinquenta anos da Aliança Vista Verde. Somos gratos por cada vida alcançada, pelas gerações que nos antecederam e pelas pessoas com quem caminhamos hoje. Firma nossos passos na tua Palavra e conduz as duas comunidades na missão de anunciar o Evangelho. Amém.</p>
      </section>

      <div class="cartao privacidade">
        <h2 class="titulo-serif">Seu progresso</h2>
        <p>As marcações de “concluído” e as anotações ficam salvas apenas neste aparelho e navegador — nada é enviado para a internet.</p>
        <button class="btn btn-secundario" id="limpar">Apagar meu progresso neste aparelho</button>
      </div>
      <p class="nota-rodape">Edição para leitura individual, familiar e comunitária. Referências bíblicas apresentadas sem fixação de uma tradução específica.</p>
    </section>`;
  }

  function telaNaoEncontrada() {
    return `<section class="sobre"><h1 class="titulo-secao">Página não encontrada</h1><p><a class="btn btn-primario" href="#/">Voltar ao início</a></p></section>`;
  }

  /* ---------- roteador ---------- */
  function rota() {
    const hash = location.hash.replace(/^#/, "") || "/";
    const [caminho, qs] = hash.split("?");
    const partes = caminho.split("/").filter(Boolean);
    const params = new URLSearchParams(qs || "");
    let html, nav = "inicio", alvo = null;

    if (!partes.length) html = telaInicio();
    else if (partes[0] === "hoje") { html = telaHoje(); nav = "hoje"; }
    else if (partes[0] === "semanas") { html = telaSemanas(params); nav = "semanas"; }
    else if (partes[0] === "sobre") { html = telaSobre(); nav = "sobre"; }
    else if (partes[0] === "semana") {
      const n = parseInt(partes[1], 10);
      let foco = null;
      if (partes[2] === "dia") { foco = Math.min(4, Math.max(0, parseInt(partes[3], 10) - 1 || 0)); alvo = `dia-${foco}`; }
      else if (partes[2] === "casa" || partes[2] === "domingo") alvo = partes[2];
      html = telaSemana(n, foco); nav = "semanas";
      document.title = SEMANAS[n - 1] ? `Semana ${pad(n)} · ${SEMANAS[n - 1].personagem} — Travessia 2027` : "Travessia 2027";
    } else html = telaNaoEncontrada();

    if (partes[0] !== "semana") document.title = "Travessia 2027 · Nossos passos na história da redenção";
    app.innerHTML = html;
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("ativo", a.dataset.nav === nav));
    document.body.dataset.tela = partes[0] || "inicio";

    if (alvo) {
      const el = document.getElementById(alvo);
      if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
    } else window.scrollTo(0, 0);

    const ponto = document.getElementById("pontoAtual");
    const linha = document.getElementById("linhaDoAno");
    if (ponto && linha) linha.scrollLeft = ponto.offsetLeft - linha.clientWidth / 2 + ponto.clientWidth / 2;
  }

  /* ---------- eventos ---------- */
  function atualizarProgressoNaTela(n) {
    document.querySelectorAll(`[data-prog-semana="${n}"]`).forEach((el) => {
      const p = progressoSemana(n);
      el.innerHTML = `${anel(p, ITENS.length, 36)} <span>${p} de ${ITENS.length} passos${el.classList.contains("semana-prog") ? " nesta semana" : ""}</span>`;
    });
  }

  app.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches('input[type="checkbox"][data-n]')) {
      const item = /^\d$/.test(t.dataset.item) ? Number(t.dataset.item) : t.dataset.item;
      toggleFeito(Number(t.dataset.n), item, t.checked);
      const det = t.closest("details.dia");
      if (det) det.classList.toggle("dia-feito", t.checked);
    }
  });

  let notaTimer;
  app.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("textarea[data-nota]")) {
      const n = t.dataset.n;
      store.notas[n] = store.notas[n] || {};
      store.notas[n][t.dataset.nota] = t.value;
      clearTimeout(notaTimer);
      notaTimer = setTimeout(salvar, 300);
    }
    if (t.id === "busca") {
      const blocoAtivo = (document.querySelector(".chip.ativo") || {}).dataset?.bloco || "";
      document.getElementById("resultado").innerHTML = listaSemanas(situacao(), blocoAtivo, t.value);
    }
  });

  app.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (chip) {
      document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("ativo", c === chip));
      const busca = document.getElementById("busca");
      document.getElementById("resultado").innerHTML = listaSemanas(situacao(), chip.dataset.bloco, busca ? busca.value : "");
      return;
    }
    const pular = e.target.closest("[data-pular]");
    if (pular) {
      e.preventDefault();
      const el = document.getElementById(pular.dataset.pular);
      if (el) { if (el.tagName === "DETAILS") el.open = true; el.scrollIntoView({ behavior: "smooth", block: "start" }); }
      return;
    }
    const comp = e.target.closest("[data-compartilhar]");
    if (comp) {
      const w = SEMANAS[Number(comp.dataset.compartilhar) - 1];
      const url = location.href.split("#")[0].split("?")[0] + `#/semana/${w.n}`;
      const dados = { title: `Travessia • Semana ${pad(w.n)} — ${w.personagem}`, text: `${w.tema} (${w.texto})`, url };
      if (navigator.share) navigator.share(dados).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast("Link copiado!"));
      return;
    }
    if (e.target.id === "limpar") {
      if (confirm("Apagar todas as marcações e anotações deste aparelho?")) {
        store = { feito: {}, notas: {} }; salvar(); toast("Progresso apagado."); rota();
      }
    }
  });

  let toastTimer;
  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("visivel");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("visivel"), 2400);
  }

  // Sombra na barra superior ao rolar
  const topbar = document.getElementById("topbar");
  window.addEventListener("scroll", () => topbar.classList.toggle("rolado", window.scrollY > 8), { passive: true });

  window.addEventListener("hashchange", rota);
  rota();

  // Funciona offline quando publicado em http(s)
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
