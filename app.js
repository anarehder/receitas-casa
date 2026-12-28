/* Receitas da casa: tudo vem dos arquivos em data/. Não há banco de dados. */

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const ORDEM_SECOES = ["Hortifrúti", "Açougue", "Laticínios", "Mercearia", "Padaria", "Limpeza"];

const estado = { receitas: [], porId: new Map(), cardapio: null, lista: null, compras: null, categoria: "Todas" };

const $ = (sel) => document.querySelector(sel);
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function carregar(nome) {
  if (window.DADOS && window.DADOS[nome]) return structuredClone(window.DADOS[nome]);
  const resposta = await fetch(`data/${nome}.json`, { cache: "no-cache" });
  if (!resposta.ok) throw new Error(`Não foi possível ler data/${nome}.json (${resposta.status}).`);
  return resposta.json();
}

/* ---------- Cardápio ---------- */

function linkPrato(id) {
  const r = estado.porId.get(id);
  if (!r) return `<span class="prato">${esc(id)}</span>`;
  return `<a class="prato" href="#receita/${encodeURIComponent(r.id)}">${esc(r.nome)}</a>`;
}

function pratos(ids = [], nota) {
  const partes = ids.map(linkPrato);
  if (nota) partes.push(`<span class="prato prato-nota">${esc(nota)}</span>`);
  if (!partes.length) partes.push(`<span class="prato prato-nota">Livre</span>`);
  return `<div class="pratos">${partes.join("")}</div>`;
}

function pratoPrincipal(dia) {
  const principais = ["Prato principal", "Sopa"];
  for (const id of [...(dia.almoco || []), ...(dia.jantar || [])]) {
    const r = estado.porId.get(id);
    if (r && principais.includes(r.categoria)) return r;
  }
  return null;
}

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function semanas() {
  const c = estado.cardapio;
  return c.semanas || [{ nome: c.semana, dias: c.dias, congelar: c.congelar || [] }];
}

/* A semana aberta por padrão é a primeira que ainda não terminou. */
function semanaPadrao() {
  const hoje = hojeISO();
  const lista = semanas();
  const i = lista.findIndex((s) => s.dias.some((d) => !d.data || d.data >= hoje));
  return i === -1 ? lista.length - 1 : i;
}

function renderSeletores() {
  const lista = semanas();
  const html = lista.length < 2 ? "" : lista.map((s, i) =>
    `<button type="button" class="chip" data-semana="${i}" aria-pressed="${i === estado.semana}">${esc(s.nome)}</button>`).join("");
  document.querySelectorAll(".semanas").forEach((el) => { el.innerHTML = html; el.hidden = !html; });
}

function refeicoes(d) {
  const linhas = [];
  if (d.almoco?.length || d.nota_almoco) linhas.push(["Almoço", pratos(d.almoco, d.nota_almoco)]);
  if (d.jantar?.length || d.nota_jantar) linhas.push(["Jantar", pratos(d.jantar, d.nota_jantar)]);
  return linhas;
}

function renderHoje() {
  const hoje = hojeISO();
  const todos = semanas().flatMap((s) => s.dias);
  const hojeNome = DIAS[new Date().getDay()];
  let dia = todos.find((d) => d.data ? d.data === hoje : d.dia === hojeNome);
  let rotulo = "Cardápio de hoje";
  if (!dia) {
    dia = todos.find((d) => d.data && d.data > hoje && !d.opcional);
    rotulo = "Próximo almoço planejado";
  }
  $("#hoje-dia").textContent = rotulo;
  if (!dia) {
    $("#titulo-hoje").textContent = "Nada planejado por enquanto";
    $("#hoje-refeicoes").innerHTML = `<p>Monte a próxima semana em <code>data/cardapio.json</code> para ela aparecer aqui.</p>`;
    return;
  }
  const principal = pratoPrincipal(dia);
  const quando = rotulo === "Cardápio de hoje" ? "Hoje" : dia.dia;
  $("#titulo-hoje").textContent = principal
    ? `${quando} tem ${principal.nome.charAt(0).toLowerCase()}${principal.nome.slice(1)}`
    : `${quando} sem prato definido`;
  $("#hoje-refeicoes").innerHTML = refeicoes(dia)
    .map(([nome, html]) => `<div class="refeicao"><span class="refeicao-nome">${nome}</span>${html}</div>`).join("")
    + (dia.opcional && dia.nota ? `<p class="hoje-nota">${esc(dia.nota)}</p>` : "");
}

function dataDia(iso) {
  if (!iso) return "";
  const [, mes, dia] = iso.split("-");
  return `${+dia} ${MESES[+mes - 1]}`;
}

function renderCardapio() {
  const semana = semanas()[estado.semana];
  const hoje = hojeISO();
  renderHoje();
  $("#semana-nome").textContent = semanas().length > 1 ? "" : semana.nome || "";

  $("#semana").innerHTML = semana.dias.map((d) => `
    <li class="dia${d.data === hoje ? " dia-hoje" : ""}${d.opcional ? " dia-opcional" : ""}">
      <span class="dia-nome">${esc(d.dia)}<span class="dia-data">${esc(d.opcional ? (d.nota || "Opcional") : dataDia(d.data))}</span></span>
      ${refeicoes(d).map(([nome, html]) => `<div class="dia-refeicao"><span>${nome}</span>${html}</div>`).join("")}
    </li>`).join("");

  const congelar = semana.congelar || [];
  $("#congelar").hidden = !congelar.length;
  $("#congelar-pratos").innerHTML = pratos(congelar);
}

/* ---------- Receitas ---------- */

function semAcento(t) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function renderCategorias() {
  const cats = ["Todas", ...new Set(estado.receitas.map((r) => r.categoria))];
  $("#categorias").innerHTML = cats.map((c) =>
    `<button type="button" class="chip" aria-pressed="${c === estado.categoria}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
}

function renderIndice() {
  const termo = semAcento($("#busca").value.trim());
  const lista = estado.receitas.filter((r) => {
    if (estado.categoria !== "Todas" && r.categoria !== estado.categoria) return false;
    if (!termo) return true;
    const texto = semAcento([r.nome, r.descricao, ...r.ingredientes.map((i) => i.item)].join(" "));
    return texto.includes(termo);
  });

  $("#receitas-total").textContent = `${estado.receitas.length} receitas no caderno`;
  $("#indice").innerHTML = lista.map((r) => `
    <li><a href="#receita/${encodeURIComponent(r.id)}">
      <span class="indice-nome">${esc(r.nome)}</span>
      <span class="indice-tempo">${r.tempo} min</span>
      <span class="indice-desc">${esc(r.descricao)}</span>
    </a></li>`).join("");
  $("#sem-resultado").hidden = lista.length > 0;
}

const PLURAIS = { "colher de sopa": "colheres de sopa", "colher de chá": "colheres de chá", fatia: "fatias", disco: "discos", dente: "dentes", caixa: "caixas", "xícara": "xícaras", colher: "colheres", lata: "latas", "maço": "maços", vidro: "vidros", pacote: "pacotes", bandeja: "bandejas", "pedaço": "pedaços" };
const SINGULARES = Object.fromEntries(Object.entries(PLURAIS).map(([s, p]) => [p, s]));
const singular = (u) => SINGULARES[u] || u || "";

function formatarQtd(qtd, unidade, arredondar) {
  if (qtd == null) return unidade || "";
  unidade = singular(unidade);
  if (arredondar && unidade === "un") qtd = Math.ceil(qtd);
  if (qtd > 1 && PLURAIS[unidade]) unidade = PLURAIS[unidade];
  if (unidade === "g" && qtd >= 1000) return `${num.format(qtd / 1000)} kg`;
  if (unidade === "ml" && qtd >= 1000) return `${num.format(qtd / 1000)} l`;
  return `${num.format(qtd)} ${unidade}`.trim();
}

function renderReceita(id) {
  const r = estado.porId.get(id);
  const alvo = $("#receita");
  if (!r) {
    alvo.innerHTML = `<a class="voltar" href="#receitas">‹ Todas as receitas</a>
      <p class="vazio">Essa receita não está no caderno. Confira o id em <code>data/receitas.json</code>.</p>`;
    return;
  }
  document.title = `${r.nome} | Receitas da casa`;
  alvo.innerHTML = `
    <a class="voltar" href="#receitas">‹ Todas as receitas</a>
    <header class="receita-topo">
      <p class="receita-categoria">${esc(r.categoria)}</p>
      <h1>${esc(r.nome)}</h1>
      <p class="sub">${esc(r.descricao)}</p>
      <div class="receita-meta">
        <span class="prato">${r.tempo} minutos</span>
        <span class="prato">${r.porcoes} porções</span>
      </div>
    </header>
    ${r.foto ? `<img class="receita-foto" src="${esc(r.foto)}" alt="Foto de ${esc(r.nome)}">` : ""}
    <div class="receita-corpo">
      <section class="ingredientes" aria-labelledby="ing-titulo">
        <h2 id="ing-titulo">Ingredientes</h2>
        <ul>${r.ingredientes.map((i) => `<li><span>${esc(i.item)}</span><span class="qtd">${esc(formatarQtd(i.quantidade, i.unidade))}</span></li>`).join("")}</ul>
      </section>
      <section class="preparo" aria-labelledby="prep-titulo">
        <h2 id="prep-titulo">Modo de preparo</h2>
        <ol>${r.preparo.map((p) => `<li><span>${esc(p)}</span></li>`).join("")}</ol>
        ${r.naHora ? `<h2 class="na-hora">Na hora do lanche</h2>
        <ol>${r.naHora.map((p) => `<li><span>${esc(p)}</span></li>`).join("")}</ol>` : ""}
        ${r.servir ? `<p class="servir"><strong>Para servir:</strong> ${esc(r.servir)}</p>` : ""}
        ${r.fonte ? `<p class="fonte">Adaptada de <a href="${esc(r.fonte.url)}" target="_blank" rel="noopener">${esc(r.fonte.nome)}</a>.</p>` : ""}
      </section>
    </div>`;
}

/* ---------- Lista de compras ---------- */

/* Cada vez que um prato aparece na semana, os ingredientes entram de novo na lista.
   Receitas marcadas com "porSemana" (arroz e feijão, feitos em uma leva só) entram uma vez. */
function agrupar(ocorrencias) {
  const itens = new Map();
  for (const id of ocorrencias) {
    const r = estado.porId.get(id);
    if (!r) continue;
    for (const ing of r.ingredientes) {
      if (ing.lista === false) continue;
      const chave = `${semAcento(ing.item)}|${singular(ing.unidade)}`;
      const atual = itens.get(chave) || { item: ing.item, unidade: ing.unidade, quantidade: 0, secao: ing.secao || "Outros", usos: [] };
      if (typeof ing.quantidade === "number") atual.quantidade += ing.quantidade;
      if (!atual.usos.includes(r.nome)) atual.usos.push(r.nome);
      itens.set(chave, atual);
    }
  }
  const porSecao = new Map();
  for (const i of itens.values()) {
    if (!porSecao.has(i.secao)) porSecao.set(i.secao, []);
    porSecao.get(i.secao).push(i);
  }
  const ordem = (s) => (ORDEM_SECOES.indexOf(s) + 1) || 99;
  return [...porSecao.entries()]
    .sort((a, b) => ordem(a[0]) - ordem(b[0]))
    .map(([secao, lista]) => ({ secao, itens: lista.sort((a, b) => a.item.localeCompare(b.item, "pt-BR")) }));
}

function montarListaCardapio() {
  const semana = semanas()[estado.semana];
  const fixos = [], opcionais = [], umaVez = new Set();
  const adicionar = (destino, id) => {
    const r = estado.porId.get(id);
    if (r?.porSemana) { if (umaVez.has(id)) return; umaVez.add(id); }
    destino.push(id);
  };
  for (const d of semana.dias) {
    const ids = [...(d.almoco || []), ...(d.jantar || [])];
    ids.forEach((id) => adicionar(d.opcional ? opcionais : fixos, id));
  }
  (semana.congelar || []).forEach((id) => adicionar(fixos, id));
  return { fixos: agrupar(fixos), opcionais: agrupar(opcionais), nomeOpcional: semana.dias.find((d) => d.opcional)?.dia };
}

function htmlSecoes(secoes) {
  return secoes.map((s) => `
    <div class="secao">
      <h3>${esc(s.secao)}</h3>
      <ul class="itens">${s.itens.map((i) => `
        <li><span>${esc(i.item)}<span class="usos">${esc(i.usos.join(", "))}</span></span>
        <span class="qtd">${esc(formatarQtd(i.quantidade || null, i.unidade, true))}</span></li>`).join("")}
      </ul>
    </div>`).join("");
}

function renderLista() {
  const lista = montarListaCardapio();
  estado.listaSemana = lista;
  $("#lista-semana-nome").textContent = semanas()[estado.semana].nome || "";
  $("#lista-cardapio").innerHTML = htmlSecoes(lista.fixos);
  $("#lista-opcional").hidden = !lista.opcionais.length;
  $("#lista-opcional-titulo").textContent = `Se for cozinhar no ${(lista.nomeOpcional || "fim de semana").toLowerCase()}`;
  $("#lista-opcional-itens").innerHTML = htmlSecoes(lista.opcionais);

  const linha = (i) => `<li><span>${esc(i.item)}</span><span class="qtd">${esc(i.quantidade || "")}</span></li>`;
  $("#lista-lanches").innerHTML = (estado.lista.lanches || []).map(linha).join("");
  $("#lista-extras").innerHTML = (estado.lista.extras || []).map(linha).join("");
  $(".extras-titulo").hidden = !(estado.lista.extras || []).length;
}

function textoDaLista() {
  const { fixos, opcionais } = estado.listaSemana;
  const linhas = ["Lista de compras", semanas()[estado.semana].nome || "", "", "DO CARDÁPIO DA SEMANA"];
  const secoes = (lista) => { for (const s of lista) { linhas.push("", s.secao); for (const i of s.itens) linhas.push(`- ${i.item} (${formatarQtd(i.quantidade || null, i.unidade, true)})`); } };
  secoes(fixos);
  if (opcionais.length) { linhas.push("", "SE FOR COZINHAR NO FIM DE SEMANA"); secoes(opcionais); }
  linhas.push("", "LANCHES DE SEMPRE");
  for (const i of estado.lista.lanches || []) linhas.push(`- ${i.item}${i.quantidade ? ` (${i.quantidade})` : ""}`);
  if ((estado.lista.extras || []).length) {
    linhas.push("", "TAMBÉM COMPRAR");
    for (const i of estado.lista.extras) linhas.push(`- ${i.item}${i.quantidade ? ` (${i.quantidade})` : ""}`);
  }
  return linhas.join("\n");
}

async function copiarLista() {
  const texto = textoDaLista();
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  avisar("Lista copiada");
  const botao = $("#copiar");
  botao.classList.add("copiado");
  setTimeout(() => botao.classList.remove("copiado"), 1600);
}

function avisar(msg) {
  const aviso = $("#aviso");
  aviso.textContent = msg;
  aviso.classList.add("visivel");
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => aviso.classList.remove("visivel"), 2200);
}

/* ---------- Gastos ---------- */

function nomeMes(chave, comAno) {
  const [ano, mes] = chave.split("-");
  return comAno ? `${MESES[+mes - 1]} ${ano}` : MESES[+mes - 1];
}

function dataCurta(iso) {
  const [ano, mes, dia] = iso.split("-");
  return `${+dia} ${MESES[+mes - 1]} ${ano}`;
}

function arredondarTeto(v) {
  const passo = v > 1000 ? 500 : v > 400 ? 100 : 50;
  return Math.ceil(v / passo) * passo || passo;
}

function dica(evento, html) {
  const el = $("#dica");
  if (!html) { el.hidden = true; return; }
  el.innerHTML = html;
  el.hidden = false;
  const r = evento.target.getBoundingClientRect();
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top}px`;
}

function ligarDicas(container) {
  container.querySelectorAll("[data-dica]").forEach((alvo) => {
    const mostrar = (e) => dica(e, alvo.dataset.dica);
    alvo.addEventListener("pointerenter", mostrar);
    alvo.addEventListener("focus", mostrar);
    alvo.addEventListener("pointerleave", () => dica(null));
    alvo.addEventListener("blur", () => dica(null));
  });
}

function graficoMeses(meses, largura) {
  const L = Math.max(300, Math.round(largura || 960)), A = L < 520 ? 240 : 300, m = { t: 28, r: 8, b: 30, l: 44 };
  const w = L - m.l - m.r, h = A - m.t - m.b;
  const teto = arredondarTeto(Math.max(...meses.map((x) => x.total)));
  const banda = w / meses.length;
  const larg = Math.min(36, banda * 0.55);
  const y = (v) => m.t + h - (v / teto) * h;
  const comAno = new Set(meses.map((x) => x.chave.slice(0, 4))).size > 1;

  const ticks = [0, teto / 2, teto];
  let svg = `<svg viewBox="0 0 ${L} ${A}" role="img" aria-labelledby="titulo-meses-svg">
    <title id="titulo-meses-svg">Total gasto por mês</title>`;
  svg += ticks.map((t) => `<line class="grade" x1="${m.l}" x2="${L - m.r}" y1="${y(t)}" y2="${y(t)}"/>
    <text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${num.format(t)}</text>`).join("");

  meses.forEach((x, i) => {
    const cx = m.l + banda * i + banda / 2;
    const topo = y(x.total), base = y(0), r = Math.min(4, base - topo);
    const x0 = cx - larg / 2, x1 = cx + larg / 2;
    const caminho = `M${x0},${base} V${topo + r} Q${x0},${topo} ${x0 + r},${topo} H${x1 - r} Q${x1},${topo} ${x1},${topo + r} V${base} Z`;
    const texto = `<strong>${nomeMes(x.chave, true)}</strong><br>${brl.format(x.total)} em ${x.cupons} ${x.cupons === 1 ? "cupom" : "cupons"}`;
    svg += `<rect class="alvo" x="${m.l + banda * i}" y="${m.t}" width="${banda}" height="${h}" tabindex="0" data-dica="${esc(texto)}" aria-label="${esc(nomeMes(x.chave, true))}: ${esc(brl.format(x.total))}"/>
      <path class="barra" d="${caminho}"/>
      <text class="valor" x="${cx}" y="${topo - 8}" text-anchor="middle">${num.format(Math.round(x.total))}</text>
      <text x="${cx}" y="${A - 8}" text-anchor="middle">${nomeMes(x.chave, comAno)}</text>`;
  });
  return svg + "</svg>";
}

function graficoSecoes(secoes) {
  const L = 440, linhaA = 38, m = { l: 96, r: 56 };
  const A = secoes.length * linhaA;
  const max = Math.max(...secoes.map((s) => s.total));
  const w = L - m.l - m.r;
  let svg = `<svg viewBox="0 0 ${L} ${A}" role="img" aria-labelledby="titulo-secoes">`;
  secoes.forEach((s, i) => {
    const yc = i * linhaA + linhaA / 2;
    const comp = Math.max(2, (s.total / max) * w), alt = 16, r = Math.min(4, comp);
    const x0 = m.l, x1 = m.l + comp, y0 = yc - alt / 2, y1 = yc + alt / 2;
    const caminho = `M${x0},${y0} H${x1 - r} Q${x1},${y0} ${x1},${y0 + r} V${y1 - r} Q${x1},${y1} ${x1 - r},${y1} H${x0} Z`;
    const texto = `<strong>${esc(s.secao)}</strong><br>${brl.format(s.total)}, ${num.format(s.parte)}% do total`;
    svg += `<rect class="alvo" x="0" y="${i * linhaA}" width="${L}" height="${linhaA}" tabindex="0" data-dica="${esc(texto)}" aria-label="${esc(s.secao)}: ${esc(brl.format(s.total))}"/>
      <path class="barra" d="${caminho}"/>
      <text x="${m.l - 10}" y="${yc + 4}" text-anchor="end">${esc(s.secao)}</text>
      <text class="valor" x="${x1 + 8}" y="${yc + 4}">${num.format(Math.round(s.total))}</text>`;
  });
  return svg + "</svg>";
}

function renderGastos() {
  const { compras } = estado;
  const cupons = [...(compras.cupons || [])].sort((a, b) => a.data.localeCompare(b.data));
  $("#nota-exemplo").hidden = !compras.exemplo;

  if (!cupons.length) {
    $("#numeros").innerHTML = "";
    $("#grafico-meses").innerHTML = `<p class="vazio">Nenhum cupom ainda. Adicione o primeiro em <code>data/compras.json</code>.</p>`;
    $("#grafico-secoes").innerHTML = "";
    $("#cupons").innerHTML = "";
    return;
  }

  const totalCupom = (c) => typeof c.total === "number" ? c.total : (c.itens || []).reduce((s, i) => s + (i.valor || 0), 0);

  const porMes = new Map();
  for (const c of cupons) {
    const chave = c.data.slice(0, 7);
    const atual = porMes.get(chave) || { chave, total: 0, cupons: 0 };
    atual.total += totalCupom(c);
    atual.cupons += 1;
    porMes.set(chave, atual);
  }
  const meses = [...porMes.values()];
  const ultimo = meses[meses.length - 1];
  const anterior = meses[meses.length - 2];
  const media = meses.reduce((s, x) => s + x.total, 0) / meses.length;

  let delta = "";
  if (anterior) {
    const dif = ultimo.total - anterior.total;
    const pct = Math.round((dif / anterior.total) * 100);
    delta = `${dif >= 0 ? "+" : "−"}${Math.abs(pct)}% em relação a ${nomeMes(anterior.chave)}`;
  }

  $("#numeros").innerHTML = `
    <div class="numero"><p class="numero-rotulo">Gasto em ${nomeMes(ultimo.chave, true)}</p>
      <p class="numero-valor">${brl.format(ultimo.total)}</p><p class="numero-delta">${esc(delta)}</p></div>
    <div class="numero"><p class="numero-rotulo">Média por mês</p>
      <p class="numero-valor">${brl.format(media)}</p><p class="numero-delta">${meses.length} meses registrados</p></div>
    <div class="numero"><p class="numero-rotulo">Cupons registrados</p>
      <p class="numero-valor">${cupons.length}</p><p class="numero-delta">desde ${dataCurta(cupons[0].data)}</p></div>`;

  $("#grafico-meses").innerHTML = graficoMeses(meses, $("#grafico-meses").clientWidth);
  $("#tabela-meses").innerHTML = `<table><thead><tr><th>Mês</th><th>Cupons</th><th>Total</th></tr></thead><tbody>${
    meses.map((x) => `<tr><td>${nomeMes(x.chave, true)}</td><td>${x.cupons}</td><td>${brl.format(x.total)}</td></tr>`).join("")}</tbody></table>`;

  const porSecao = new Map();
  let somaItens = 0;
  for (const c of cupons) for (const i of c.itens || []) {
    const s = i.secao || "Outros";
    porSecao.set(s, (porSecao.get(s) || 0) + (i.valor || 0));
    somaItens += i.valor || 0;
  }
  const secoes = [...porSecao.entries()]
    .map(([secao, total]) => ({ secao, total, parte: somaItens ? (total / somaItens) * 100 : 0 }))
    .sort((a, b) => b.total - a.total);
  $("#grafico-secoes").innerHTML = secoes.length ? graficoSecoes(secoes) : `<p class="vazio">Os cupons ainda não têm itens separados por seção.</p>`;

  $("#cupons").innerHTML = [...cupons].reverse().map((c) => `
    <li><span>${esc(c.mercado || "Compra")}</span><span class="total">${brl.format(totalCupom(c))}</span>
    <span class="quando">${dataCurta(c.data)}${c.itens ? `, ${c.itens.length} itens` : ""}</span></li>`).join("");

  ligarDicas($("#vista-gastos"));
}

/* ---------- Navegação ---------- */

function rota() {
  const hash = decodeURIComponent(location.hash.replace(/^#/, "")) || "cardapio";
  const [vista, param] = hash.split("/");
  const valida = ["cardapio", "receitas", "receita", "lista", "gastos"].includes(vista) ? vista : "cardapio";

  document.querySelectorAll(".vista").forEach((v) => { v.hidden = v.id !== `vista-${valida}`; });
  const aba = valida === "receita" ? "receitas" : valida;
  document.querySelectorAll(".abas a").forEach((a) => {
    if (a.dataset.aba === aba) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  document.title = "Receitas da casa";
  if (valida === "receita") renderReceita(param);
  if (valida === "gastos" && estado.compras) renderGastos();
  dica(null);
  window.scrollTo(0, 0);
}

function ligarEventos() {
  window.addEventListener("hashchange", () => { rota(); $("#conteudo").focus({ preventScroll: true }); });
  $("#busca").addEventListener("input", renderIndice);
  $("#categorias").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    estado.categoria = chip.dataset.cat;
    renderCategorias();
    renderIndice();
  });
  $("#copiar").addEventListener("click", copiarLista);
  document.querySelectorAll(".semanas").forEach((el) => el.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-semana]");
    if (!chip) return;
    estado.semana = +chip.dataset.semana;
    renderSeletores();
    renderCardapio();
    renderLista();
  }));
  $("#alternar-tabela").addEventListener("click", (e) => {
    const aberta = e.currentTarget.getAttribute("aria-expanded") === "true";
    e.currentTarget.setAttribute("aria-expanded", String(!aberta));
    e.currentTarget.textContent = aberta ? "Ver como tabela" : "Ver como gráfico";
    $("#grafico-meses").hidden = !aberta;
    $("#tabela-meses").hidden = aberta;
  });
  window.addEventListener("scroll", () => dica(null), { passive: true });
  let espera;
  window.addEventListener("resize", () => {
    clearTimeout(espera);
    espera = setTimeout(() => { if (!$("#vista-gastos").hidden && estado.compras) renderGastos(); }, 150);
  });
}

async function iniciar() {
  ligarEventos();
  rota();
  try {
    const [receitas, cardapio, lista, compras] = await Promise.all(
      ["receitas", "cardapio", "lista", "compras"].map(carregar));
    estado.receitas = receitas.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    estado.porId = new Map(receitas.map((r) => [r.id, r]));
    estado.cardapio = cardapio;
    estado.lista = lista;
    estado.compras = compras;
    estado.semana = semanaPadrao();
    renderSeletores();

    renderCardapio();
    renderCategorias();
    renderIndice();
    renderLista();
    renderGastos();
    rota();
  } catch (erro) {
    console.error(erro);
    $("#titulo-hoje").textContent = "Não consegui carregar os dados";
    $("#hoje-refeicoes").innerHTML = `<p>${esc(erro.message)} Se abriu o arquivo direto do computador, rode um servidor local (veja o README).</p>`;
  }
}

iniciar();
