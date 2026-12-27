const HOLES = [
 {p:"Café Papeneiland",a:"Prinsengracht 2",d:"Vaasje",k:"vaasje",ll:[52.3804627,4.8879704]},
 {p:"Café 't Smalle",a:"Egelantiersgracht 12",d:"Speciaalbier",l:"Speciaal- bier",k:"speciaal",ll:[52.3767128,4.8841696],g:"schat"},
 {p:"Café Chris",a:"Bloemstraat 42",d:"Amaretto cassis",k:"cassis",ll:[52.3742752,4.8816114],g:"dertig"},
 {p:"O'Reilly's",a:"Paleisstraat 105",d:"Guinness",k:"guinness",ll:[52.372355,4.890033],g:"splitg"},
 {p:"Café de Geit",a:"Wolvenstraat 4",d:"Rode wijn",k:"wijn",ll:[52.3703359,4.8863461],g:"geo"},
 {p:"Café de Doffer",a:"Runstraat 14",d:"Rum-cola",l:"Rum- cola",k:"cola",ll:[52.3689853,4.8836337],g:"toep"},
 {p:"Hoppe",a:"Spui 18",d:"Aperol spritz",k:"aperol",ll:[52.3688139,4.8886278],g:"roulette"},
 {p:"Café Pieper",a:"Prinsengracht 424",d:"Vaasje",k:"vaasje",ll:[52.3661929,4.8823496],g:"chwazi"},
 {p:"De Spuyt",a:"Korte Leidsedwarsstraat 86",d:"Speciaalbier naar keuze",l:"Speciaal- bier",k:"speciaal",ll:[52.3626109,4.8855162],g:"ethno"}];
const GAMES = {
 ethno:{n:"Ethno Guessr",u:"Speel buiten de app één ronde, met één telefoon per team. De hoogste score wint.",team:1},
 toep:{n:"Potje toepen",u:"Eén speler per team, één potje. Geen kaarten bij de hand? Doe dan steen, papier, schaar.",team:1},
 schat:{n:"Schattingsvraag",u:"Bedenk ter plekke een vraag. Elk team geeft één antwoord. Wie het dichtst bij zit, wint.",team:1},
 geo:{n:"GeoGuessr",u:"Speel buiten de app één ronde, met één telefoon per team. Wie het dichtst bij zit, wint.",team:1},
 dertig:{n:"30 Seconds",u:"Elk team krijgt één beurt van 30 seconden. De een omschrijft de vijf woorden op een kaartje, de ander raadt. Wie de meeste woorden raadt, wint. Geen kaartjes? Laat een ander team vijf woorden bedenken.",team:1},
 splitg:{n:"Split the G",v:"Durf je? Eindig je eerste slok in de G.",u:"Je kiest zelf of je meedoet. Eindig je eerste slok precies in de G. Gelukt is 3 punten eraf, mislukt kost niets. Maak er een foto van."},
 roulette:{n:"Rondje roulette",u:"Kies rood of zwart en draai één keer. Verlies je, dan krijg je 1 strafpunt."},
 chwazi:{n:"Chwazi-toernooi",u:"Iedereen legt twee vingers op het scherm. De vinger die als laatste overblijft, wint. De rest krijgt 1 strafpunt."}};
const KAART = "kaart.png", DOP = "dop.png";
const MISS = 3; // strafpunten als een score ontbreekt
const $ = s => document.querySelector(s), S = Store.S;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const num = n => (Math.round(n * 10) / 10).toString().replace(".", ",");
const sgn = n => (n > 0 ? "+" : "") + num(n);
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const TEST = /^test/i.test(Store.game); // alleen ?spel=test...: testspelers en een balk bovenin. Het echte spel merkt hier niets van.
let me = Store.rd("me", null), tab = "spelen", hole = null, full = null, ask = null;

/* ---------- gegevens ---------- */
const player = id => { const p = S["player:" + id]; return p && !p.weg ? p : undefined }; // weg = uit de lijst gehaald
const players = () => Object.keys(S).filter(k => k.startsWith("player:") && !S[k].weg).map(k => ({ id: k.slice(7), ...S[k] })).sort((a, b) => a.at - b.at);
function teams() {
  if (!S.spin) return [];
  const o = S.spin.order.filter(player), t = [];
  for (let i = 0; i < o.length; i += 2) t.push(o.slice(i, i + 2));
  if (t.length > 1 && t.at(-1).length === 1) t.at(-2).push(...t.pop());
  players().forEach(p => { if (p.team != null && t[p.team] && !o.includes(p.id)) t[p.team].push(p.id) });
  return t.map((m, i) => ({ id: i, m, name: m.map(x => player(x).name).join(" & ") }));
}
const myTeam = () => teams().find(t => t.m.includes(me));
const pulls = (p, h) => S[`score:${p}:${h}`]?.n;
const extra = (p, h) => !!S[`score:${p}:${h}`]?.s; // zelf ingevuld bij Anders / strafpunten
const pts = n => n === 0 ? MISS : n; // 0 komt alleen nog voor in oude testspellen
// mini:h bevat de hele uitslag. Wie als eerste vastzet, legt hem vast (once in de opslag). Alleen die speler kan hem corrigeren.
const game = h => HOLES[h - 1].g, after = h => game(h) === "splitg"; // deze speel je tijdens het drinken
const res = h => S["mini:" + h] || {}, fixed = h => !game(h) || !!res(h).by;
function own(p, h) { // minigamepunten van één speler
  const g = game(h), d = res(h);
  if (g === "splitg") return d.g?.[p] === "ja" ? -3 : 0;
  if (g === "roulette") return d.rl?.[p] === "verloren" ? 1 : 0;
  if (g === "chwazi") return d.win && d.win !== p ? 1 : 0;
  return 0;
}
const plek = v => /^[1-9]$/.test(v); // plek 1, 2, 3 ... geeft 0, 1, 2 ... punten. best/mid/last staat alleen nog in eerder gespeelde holes
const placePts = pl => plek(pl) ? pl - 1 : pl === "best" ? 0 : pl === "last" ? (teams().length > 2 ? 2 : 1) : pl === "mid" ? 1 : 0;
const teamMini = (t, h) => placePts(res(h).pl?.[t.id]);
function teamHole(t, h) {
  const s = t.m.reduce((a, p) => a + pts(pulls(p, h) ?? MISS) + own(p, h), 0);
  return s * 2 / t.m.length + teamMini(t, h);
}
const total = (t, k) => { let s = 0; for (let h = 1; h <= k; h++) s += teamHole(t, h); return s };
const inTeam = () => teams().flatMap(t => t.m);
const missing = h => inTeam().filter(p => pulls(p, h) == null);
function done() { let h = 0; while (h < 9 && inTeam().length && !missing(h + 1).length && fixed(h + 1)) h++; return h }
function ranking(k) {
  const r = teams().map(t => ({ ...t, total: total(t, k) })).sort((a, b) => a.total - b.total || a.id - b.id);
  r.forEach((t, i) => t.rank = i && Math.abs(t.total - r[i - 1].total) < 1e-9 ? r[i - 1].rank : i + 1);
  return r;
}
const col = i => `var(--t${i % 8})`;
const KINDS = ["vaasje", "wijn", "aperol", "guinness", "speciaal", "cassis", "cola"];
// Zet tekst zo groot als het langste woord toelaat.
const fit = (t, tag = "h1", c = "") => { const w = String(t).split(" "); return `<${tag} class="fit ${c}" style="--n:${Math.max(5, ...w.map(a => a.length))}">${w.map(esc).join(" ")}</${tag}>` };
// De kroonkurk: rand met tekst eromheen, je score in het midden.
const RAND = Array.from({ length: 252 }, (_, i) => { const t = i / 126 * Math.PI, r = 139 + 8 * Math.cos(21 * t); return (150 + r * Math.sin(t)).toFixed(1) + "," + (150 - r * Math.cos(t)).toFixed(1) }).join(" ");
const maat = t => Math.min(27, 262 / (t.length * .78)).toFixed(1);
const dop = (boven, onder, mid) => `<svg class="vilt" viewBox="0 0 300 300" role="img" aria-label="Kroonkurk van ${esc(boven)}"><defs><path id="rb" d="M55 150a95 95 0 0 1 190 0"/><path id="ro" d="M36 150a114 114 0 0 0 228 0"/></defs>
 <polygon points="${RAND}" class="d1"/><circle cx="150" cy="150" r="122" class="d2"/><circle cx="150" cy="150" r="83" class="d3"/><text style="font-size:${maat(boven)}px"><textPath href="#rb" startOffset="50%" text-anchor="middle">${esc(boven)}</textPath></text><text style="font-size:${maat(onder)}px"><textPath href="#ro" startOffset="50%" text-anchor="middle">${esc(onder)}</textPath></text>${mid}</svg>`;
const face = (t, c = "") => S["photo:team:" + t.id] ? `<img class="face ${c}" src="${esc(S["photo:team:" + t.id].src)}" alt="Teamfoto van ${esc(t.name)}">`
  : `<span class="face ${c}" style="background:${col(t.id)}">${esc(t.m.map(p => player(p).name[0].toUpperCase()).join(""))}</span>`;

/* ---------- foto ---------- */
function shoot(key, front) {
  const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.capture = front ? "user" : "environment";
  i.style.display = "none"; document.body.append(i);
  i.onchange = () => {
    const f = i.files[0]; i.remove(); if (!f) return;
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = im.width * k; c.height = im.height * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); Store.put(key, { src: c.toDataURL("image/jpeg", .72) });
    };
    im.onerror = () => alert("Deze foto kan ik niet openen. Probeer een andere.");
    im.src = u;
  };
  i.click();
}

/* ---------- schermen ---------- */
const embleem = `<img class="vilt" src="${DOP}" alt="De Grote Top Leven Pubgolf">`;
const gate = () => `<div class="start poort">${embleem}${fit("Pub golf")}
  <form id="gate"><label for="cd">Vul de code in om mee te doen</label><input id="cd" maxlength="30" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" required aria-describedby="cderr"><p class="err" id="cderr" role="alert"></p><button class="big">Verder</button></form></div>`;
function start() {
  const ps = players(), pick = ask === "wie";
  if (pick) return `<div class="start">${fit("Wie ben jij?")}<p>Kies je naam om verder te gaan op deze telefoon.</p>
    <div class="names pick">${ps.map(p => `<button data-iam="${esc(p.id)}">${esc(p.name)}</button>`).join("")}</div><button class="link" data-ask="">Terug</button></div>`;
  return `<div class="start">${fit("Wie drinkt er mee?")}
    <form id="join"><label for="nm">Je naam</label><input id="nm" maxlength="16" autocomplete="given-name" required><p class="err" id="nmerr" role="alert"></p><button class="big">Doe mee</button></form>
    ${Liq.asks ? `<p>Je telefoon vraagt zo om beweging. Zeg ja, dan klotst je glas mee.</p>` : ""}
    ${ps.length ? `<button class="link" data-ask="wie">Ik had mijn naam al ingevuld</button>` : ""}</div>`;
}
const VANAF = 4; // een nieuw team kan instappen als deze hole klaar is
const los = () => players().filter(p => !inTeam().includes(p.id)); // wel een naam, nog geen team
const instap = k => Math.floor(Math.max(...teams().map(t => total(t, k))) + 1e-9) + 1; // één punt slechter dan het laatste team
function late() {
  const k = done(), maat = los().filter(p => p.id !== me);
  const nieuw = k < VANAF ? `<p>Een nieuw team kan instappen zodra hole ${VANAF} klaar is.</p>`
    : maat.length ? `<p>Jullie beginnen bij hole ${Math.min(9, k + 1)}, onderaan met ${instap(k)} punten. Eén telefoon is genoeg om het team te maken.</p>${maat.map(p => `<button class="big" data-duo="${esc(p.id)}">Vorm een team met ${esc(p.name)}</button>`).join("")}`
    : `<p>Wacht tot je teamgenoot op zijn eigen telefoon zijn naam heeft ingevuld. Dan kun je hem hier kiezen.</p>`;
  return `<div class="start">${fit("Nieuw team")}${nieuw}<p class="lucht">Of sluit aan bij een team dat al speelt. De app rekent de teamscore dan om naar twee spelers.${k ? ` Je krijgt ${MISS} strafpunten per hole die je hebt gemist.` : ""}</p>
    <div class="names pick">${teams().map(t => `<button data-late="${t.id}">${esc(t.name)}</button>`).join("")}</div></div>`;
}
function nieuwTeam(maat) { // alles staat in gewone scores en in de volgorde van het rad, dus telefoons met een oudere versie tonen het ook goed
  const k = done(), vrij = los(), duo = vrij.filter(p => p.id === me || p.id === maat).map(p => p.id);
  if (k < VANAF || duo.length < 2) return render();
  if (!Store.status().online) return alert("Je hebt nu geen verbinding. Probeer het zo opnieuw.");
  const o = S.spin.order.filter(player), n = 2 * k; let rest = instap(k);
  for (let h = 1; h <= k; h++) for (const p of duo) rest -= own(p, h);
  for (let i = 0; i < n; i++) Store.put(`score:${duo[i % 2]}:${(i >> 1) + 1}`, { n: Math.floor(rest / n) + (i < rest % n ? 1 : 0), s: 1 }); // eerst de scores, dan pas het team
  if (o.length % 2) { const p = o.pop(); Store.put("player:" + p, { ...player(p), team: o.length / 2 - 1 }) } // derde man blijft in zijn eigen team
  Store.put("spin", { ...S.spin, order: [...o, ...duo] });
}
const isBot = p => TEST && /^bot\d$/.test(p);
const gereed = p => !!S["klaar:" + p]?.ok;
function lobby() {
  const ps = players(), nog = ps.filter(p => !gereed(p.id)), ik = gereed(me), n = Math.max(1, Math.floor(ps.length / 2));
  const lijst = `<ul class="wachtlijst" aria-live="polite">${ps.map(p => `<li class="${gereed(p.id) ? "ja" : ""}"><b>${esc(p.name)}</b><span>${gereed(p.id) ? "Gereed" : "Nog niet"}</span></li>`).join("")}</ul>`;
  let b;
  if (ask === "weg") b = `<p>Wie doet er niet mee? Die naam verdwijnt uit de lijst.</p><div class="names pick">${nog.filter(p => p.id !== me).map(p => `<button data-weg="${esc(p.id)}">${esc(p.name)}</button>`).join("")}</div><button class="link" data-ask="">Terug</button>`;
  else if (!ik) b = `<button class="big" data-klaar="1">Ik ben gereed</button><p>Het rad draait pas als iedereen gereed is.</p>`;
  else if (ps.length < 2) b = `<p>Wacht tot er minstens 2 namen staan.</p>`;
  else if (nog.length) b = `<button class="big" disabled>Wacht op ${nog.length === 1 ? esc(nog[0].name) : nog.length + " spelers"}</button><button class="link" data-ask="weg">Iemand doet niet mee</button><button class="link" data-klaar="0">Toch nog niet gereed</button>`;
  else if (ask === "spin") b = `<p>Staan alle ${ps.length} spelers in de lijst? Het rad maakt ${n} ${n === 1 ? "team" : "teams"}. Daarna staan de teams vast.</p><button class="big" data-spin>Ja, draai het rad</button><button class="link" data-ask="">Nog even wachten</button>`;
  else b = `<button class="big" data-ask="spin">Draai het rad</button><button class="link" data-klaar="0">Toch nog niet gereed</button>`;
  const bots = TEST && !ps.some(p => isBot(p.id)) ? `<p class="lucht">Test je alleen? Testspelers drukken zelf op gereed en vullen na jou hun score in.</p><button class="sec" data-bots="7">Voeg 7 testspelers toe, dat zijn 4 teams</button><button class="link" data-bots="6">Of 6, dan krijg je een team van 3</button>` : "";
  return `<div class="start">${fit("Wie is er al?")}${lijst}${b}${bots}</div>`;
}
function photoStep() {
  const t = myTeam(), has = S["photo:team:" + t.id];
  return `<div class="start">${fit(t.name)}<p>Jullie zijn een team. Maak samen een foto, één telefoon is genoeg.</p>
    ${has ? `<img class="teamphoto" src="${esc(has.src)}" alt="Jullie teamfoto">` : `<div class="teamphoto leeg"><span>Hier komt jullie foto</span></div>`}
    <button class="${has ? "sec" : "big"}" data-shoot="photo:team:${t.id}" data-front="1">${has ? "Maak een nieuwe foto" : "Maak de teamfoto"}</button>
    <button class="${has ? "big" : "link"}" data-go>${has ? "Naar hole 1" : "Doen we later"}</button></div>`;
}
const openTo = () => Math.min(9, done() + 1); // hoogste hole die open is
function curHole() { const k = openTo(); for (let h = 1; h <= k; h++) if (pulls(me, h) == null) return h; return k }
function seg(items) { return `<div class="seg">${items.map(([l, attr, on, sub]) => `<button ${attr} aria-pressed="${!!on}">${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ""}</button>`).join("")}</div>` }
let fix = 0; // hole waarvan ik mijn eigen uitslag aanpas
// bezig:h zegt wie invult. Zodra iemand begint, kan de rest alleen nog meekijken (klad:h, live).
const bezig = h => S["bezig:" + h]?.p, kopie = o => JSON.parse(JSON.stringify(o || {})), WACHT = 12e4;
const drafts = {}, mijn = h => fix === h || !fixed(h) && (!bezig(h) || bezig(h) === me);
const draft = h => fixed(h) && fix !== h ? res(h) : mijn(h) ? drafts[h] ??= Store.rd("kladje:" + h, null) || kopie(fixed(h) ? res(h) : S["klad:" + h]) : S["klad:" + h] || {};
const stil = h => Date.now() - Math.max(S["bezig:" + h]?.at || 0, S["klad:" + h]?.at || 0) > WACHT; // invuller doet al 2 minuten niets
function deelKlad() { // stuur mijn invoer door zodra vaststaat dat ik de invuller ben
  for (let h = 2; h <= 9; h++) if (bezig(h) === me && !fixed(h) && drafts[h]?.at && drafts[h].at !== S["klad:" + h]?.at) return Store.put("klad:" + h, kopie(drafts[h]));
}
const compleet = h => { const g = game(h), d = draft(h); return GAMES[g].team ? teams().every(t => plek(d.pl?.[t.id])) : g === "roulette" ? inTeam().every(p => d.rl?.[p]) : g === "chwazi" ? !!d.win : true };
function mini(h) {
  const id = game(h); if (!id) return "";
  const g = GAMES[id], vast = fixed(h), d = draft(h), mine = res(h).by === me, open = mijn(h), wie = bezig(h), n = teams().length, nm = p => player(p)?.name || "iemand", P = inTeam();
  const RANG = Object.fromEntries(teams().map((_, i) => [i + 1, [i + 1 + "e", i ? "+" + i : "0"]]));
  const PL = { ...RANG, best: ["Beste", "0"], mid: ["Midden", "+1"], last: ["Laatste", n > 2 ? "+2" : "+1"] }, G = { nee: ["Niet mee", "0"], mis: ["Mislukt", "0"], ja: ["Gelukt", "−3"] }, R = { gewonnen: ["Gewonnen", "0"], verloren: ["Verloren", "+1"] };
  const pic = p => id === "splitg" && S["photo:g:" + p] ? `<img class="gphoto" src="${esc(S["photo:g:" + p].src)}" alt="Guinness van ${esc(nm(p))}">` : "";
  const row = (l, b, x = "") => `<div class="row"><span>${esc(l)}</span>${b}${x}</div>`, kies = (o, attr, v) => seg(Object.entries(o).map(([k, a]) => [a[0], `data-set="${h}|${attr}|${k}"`, v == k, a[1]]));
  let b = "";
  if (open) {
    if (g.team) b = `<p><b>Geef elk team een plek.</b> Bij gelijkspel geef je teams dezelfde plek.</p>` + teams().map(t => row(t.name, kies(RANG, "pl." + t.id, d.pl?.[t.id]))).join("");
    else if (id === "splitg") b = P.map(p => row(nm(p), kies(G, "g." + p, d.g?.[p] || "nee"), pic(p))).join("");
    else if (id === "roulette") b = P.map(p => row(nm(p), kies(R, "rl." + p, d.rl?.[p]))).join("");
    else b = `<p><b>Wie won?</b></p><div class="names pick">${P.map(p => `<button data-set="${h}|win|${esc(p)}" aria-pressed="${d.win === p}">${esc(nm(p))}</button>`).join("")}</div>`;
    b += `<button class="big" data-lock="${h}" ${compleet(h) ? "" : "disabled"}>${compleet(h) ? "Zet de uitslag vast" : "Nog niet alles ingevuld"}</button>${vast ? "" : `<p class="hint">${wie ? "Jij vult in. De rest kijkt live mee en kan niets wijzigen." : "Wie als eerste iets aantikt, vult in voor iedereen. De rest kijkt dan live mee."}</p>${!wie && Store.rd("bots", 0) && P.some(isBot) ? `<button class="link" data-botmini="${h}">Laat een testspeler dit invullen</button>` : ""}`}`;
  } else {
    const val = a => a ? `${a[0]}, ${a[1]}` : "nog niets", L = (l, v, x = "") => `<li><span>${esc(l)}</span><b>${v}</b>${x}</li>`, tijd = d.ed && new Date(d.ed).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
    b = `<ul class="uit">${g.team ? teams().map(t => L(t.name, val(PL[d.pl?.[t.id]]))).join("") : P.map(p => id === "chwazi" ? L(nm(p), !d.win ? "nog niets" : p === d.win ? "Winnaar, 0" : "+1") : L(nm(p), val(id === "splitg" ? G[d.g?.[p] || "nee"] : R[d.rl?.[p]]), pic(p))).join("")}</ul>
     ${vast ? "" : `<p class="wieinvult" aria-live="polite"><b>${esc(nm(wie))} vult dit nu in${S["bezig:" + h].van ? `, overgenomen van ${esc(nm(S["bezig:" + h].van))}` : ""}.</b> Jij kijkt live mee.</p>${stil(h) ? (ask === "over" ? `<div class="confirm"><p>Alleen doen als ${esc(nm(wie))} niet meer kan invullen. Iedereen ziet dat jij het overneemt.</p><button class="sec" data-over="${h}">Ja, ik neem het over</button><button class="link" data-ask="">Terug</button></div>` : `<button class="link" data-ask="over">Overnemen van ${esc(nm(wie))}</button>`) : ""}`}
     ${vast ? `<p class="hint">Ingevuld door ${mine ? "jou" : esc(nm(d.by))}.${tijd ? ` Aangepast om ${tijd}.` : ""}</p>${mine ? `<button class="link" data-fix="${h}">Uitslag aanpassen</button>` : ""}` : ""}`;
  }
  const foto = id === "splitg" ? `<button class="sec" data-shoot="photo:g:${me}">${S["photo:g:" + me] ? "Nieuwe foto maken" : "Maak foto van je glas"}</button>` : "";
  return `<section class="mini">${fit(g.n, "h2")}<p>${g.u}</p>${foto}${b}</section>`;
}
let edit = null, scene = "";
let anders = 6; // aantal bij Anders / strafpunten
const eerst = h => !after(h) && !fixed(h); // eerst de minigame, dan pas drinken
const vol = h => !eerst(h) && (pulls(me, h) == null || edit === h);
function spelen() {
  const k = openTo(), h = Math.min(hole || curHole(), k), H = HOLES[h - 1], n = pulls(me, h), t = myTeam(), mates = t.m.filter(p => p !== me), miss = missing(h);
  const strip = `<div class="dots" role="group" aria-label="Kies een hole">${HOLES.map((_, i) => `<button data-hole="${i + 1}" class="${pulls(me, i + 1) != null ? "ok" : ""}" aria-current="${i + 1 === h}" ${i + 1 > k ? "disabled" : ""} aria-label="Hole ${i + 1}${i + 1 > k ? ", nog dicht" : ""}">${i + 1}</button>`).join("")}</div>`;
  const adres = `<a class="adres" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(H.p + ", " + H.a + ", Amsterdam")}" target="_blank" rel="noopener">`;
  if (eerst(h)) return `${strip}<header class="hole metdop"><img src="${DOP}" alt="">${fit(H.p)}${adres}${esc(H.a)}</a><p>Eerst de minigame. Daarna schenkt de app je ${esc(H.d.toLowerCase())} in.</p></header>${mini(h)}`;
  if (vol(h)) return `${strip}<div class="glas" data-k="${H.k}"><div>${fit(H.l || H.d, "h1", "drank")}${adres}${esc(H.p)}, ${esc(H.a)}</a>
    ${h === 9 ? `<p>Kies zelf welk speciaalbier.</p>` : ""}${game(h) && after(h) ? `<p class="regel"><b>${GAMES[H.g].n}.</b> ${GAMES[H.g].v}</p>` : ""}</div>
    <div class="teller">${ask === "anders" ? `<p>Hoeveel punten krijg je voor deze hole?</p><div class="step"><button data-anders="-1" aria-label="Eén punt minder">−</button><b aria-live="polite">${anders}</b><button data-anders="1" aria-label="Eén punt meer">+</button></div><button class="big" data-score="${h}|${anders}|1">Geef mij ${anders} ${anders === 1 ? "punt" : "punten"}</button><button class="link" data-ask="">Terug</button>`
      : `<p>In hoeveel keer was je glas leeg?</p><div class="score">${[1, 2, 3, 4, 5].map(x => `<button data-score="${h}|${x}" aria-pressed="${n === x && !extra(me, h)}" aria-label="${x} keer">${x}</button>`).join("")}<button class="skip" data-ask="anders" aria-pressed="${n != null && extra(me, h)}">Anders<small>strafpunten</small></button></div>`}</div></div>`;
  return `${strip}<header class="uitslag">${dop(H.p, H.d.replace(" naar keuze", ""), `<text class="cijfer" x="150" y="191" text-anchor="middle">${pts(n)}</text>`)}
    <h1>${pts(n)} ${pts(n) === 1 ? "punt" : "punten"} voor jou</h1><button class="link" data-edit="${h}">Score wijzigen</button></header>
   ${mini(h)}
   <section class="mates">${mates.map(p => `<p>${esc(player(p).name)} ${pulls(p, h) == null ? "heeft nog niets ingevuld" : "heeft " + pts(pulls(p, h)) + (pts(pulls(p, h)) === 1 ? " punt" : " punten")}</p>`).join("")}
    <p class="hint">${miss.length ? "Wacht op " + esc(miss.map(p => player(p).name).join(", ")) + "." : fixed(h) ? "Iedereen heeft deze hole ingevuld." : "Nu nog de uitslag van de minigame."}</p>
    ${n != null && miss.length ? (ask === "skip" ? `<div class="confirm"><p>Doet iemand niet meer mee of is een telefoon leeg? Dan krijgt die speler ${MISS} strafpunten voor deze hole.</p>${miss.map(p => `<button class="sec" data-skipfor="${h}|${esc(p)}">${MISS} strafpunten voor ${esc(player(p).name)}</button>`).join("")}<button class="link" data-ask="">Terug</button></div>` : `<button class="link" data-ask="skip">Iemand kan niet invullen</button>`) : ""}
    ${h < 9 && n != null ? `<button class="big" ${h < k ? `data-hole="${h + 1}"` : "disabled"}>${h < k ? `Naar hole ${h + 1}` : `Hole ${h + 1} is nog dicht`}</button>` : h === 9 && n != null ? `<button class="big" data-tab="stand">Naar de stand</button>` : ""}</section>`;
}
function chart(k) {
  const ts = teams(), W = 340, Hh = 190, L = 14, R = 326, B = 162;
  const v = ts.map(t => Array.from({ length: k + 1 }, (_, i) => i ? total(t, i) : 0));
  // afstand tot de koploper: boven is beter
  const gap = v.map(a => a.map((x, i) => x - Math.min(...v.map(b => b[i])))), mx = Math.max(1, ...gap.flat());
  const x = i => L + i / 9 * (R - L), y = g => 18 + g / mx * (B - 18);
  return `<svg class="chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Achterstand op de koploper per hole">
   ${[0, mx].map(g => `<line x1="${L}" x2="${R}" y1="${y(g)}" y2="${y(g)}" class="grid"/>`).join("")}<text x="${R}" y="12" text-anchor="end">koploper</text><text x="${L}" y="${y(mx) - 5}">${sgn(mx)}</text>
   ${HOLES.map((_, i) => `<text x="${x(i + 1)}" y="182" text-anchor="middle">${i + 1}</text>`).join("")}
   ${gap.map((a, i) => `<polyline points="${a.map((g, j) => x(j) + "," + y(g)).join(" ")}" style="stroke:${col(ts[i].id)}"/><circle cx="${x(k)}" cy="${y(a[k])}" r="7" style="fill:${col(ts[i].id)}"/>`).join("")}</svg>`;
}
function stand() {
  const k = done(), r = ranking(k), nx = k < 9 ? missing(k + 1) : [], wm = k < 9 && !fixed(k + 1), any9 = inTeam().some(p => pulls(p, 9) != null);
  const open = inTeam().filter(p => HOLES.some((_, i) => pulls(p, i + 1) == null));
  return `<header class="hole metdop"><img src="${DOP}" alt="">${fit(k ? `Na hole ${k}` : "Nog geen stand")}${wm || nx.length ? `<p>Hole ${k + 1} wacht op ${wm && (!after(k + 1) || !nx.length) ? "de minigame" : esc(nx.map(p => player(p).name).join(", "))}.</p>` : ""}</header>
   <ol class="rank">${r.map(t => `<li style="--t:${col(t.id)}">${face(t)}<span class="nm">${esc(t.name)}</span><b class="tot">${num(t.total)}</b></li>`).join("")}</ol>
   ${k ? `<section><h2>Achterstand op de koploper</h2>${chart(k)}</section>` : ""}
   <section><h2>Scorekaart</h2><div class="scroll"><table><thead><tr><th scope="col">Speler</th>${HOLES.map((_, i) => `<th scope="col">${i + 1}</th>`).join("")}</tr></thead><tbody>
   ${r.map(t => t.m.map(p => `<tr><th scope="row">${esc(player(p).name)}</th>${HOLES.map((_, i) => { const n = pulls(p, i + 1), o = own(p, i + 1); return `<td>${n == null ? "" : pts(n)}${o ? `<small>${sgn(o)}</small>` : ""}</td>` }).join("")}</tr>`).join("") + `<tr class="sum"><th scope="row">Team</th>${HOLES.map((_, i) => `<td>${i < k ? num(teamHole(t, i + 1)) : ""}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
   <p class="hint">Klein staat wat je zelf won of verloor bij een minigame. Teampunten zitten in de teamregel.</p></section>
   ${S.finale ? `<button class="big" data-full="prijs">Bekijk de prijsuitreiking</button><button class="sec" data-full="wrap">Bekijk jouw Wrapped</button>`
     : any9 ? (ask === "finale" ? `<section class="confirm"><p>${open.length ? `${esc(open.map(p => player(p).name).join(", "))} ${open.length > 1 ? "missen" : "mist"} nog een score. Een lege hole telt als ${MISS} strafpunten. ` : ""}${fixed(9) ? "" : "De uitslag van de minigame bij hole 9 ontbreekt nog. "}De prijsuitreiking start op alle telefoons en je kunt dit niet terugdraaien.</p><button class="big" data-finale>Start de prijsuitreiking</button><button class="link" data-ask="">Nog niet</button></section>` : `<button class="big" data-ask="finale">Naar de prijsuitreiking</button>`) : ""}
   <button class="link" data-photo>Teamfoto ${S["photo:team:" + myTeam().id] ? "wijzigen" : "maken"}</button>`;
}

/* ---------- kaart ---------- */
let map, marks = [], sel = null, ball;
function drawMap() {
  let fresh = false;
  const k = openTo(), cur = Math.min(hole || curHole(), k);
  if (!map) {
    map = L.map("map", { zoomControl: false, zoomSnap: .25, minZoom: 12.5, maxZoom: 18, maxBounds: [[52.350, 4.866], [52.392, 4.905]] }); map.attributionControl.setPrefix("");
    L.imageOverlay(KAART, [[52.35981056858791, 4.873499999999979], [52.38219999999999, 4.89669574356077]], { attribution: "Kaart © OpenStreetMap" }).addTo(map);
    [["Jordaan", 52.3762, 4.8800], ["Dam", 52.3731, 4.8925], ["Leidseplein", 52.3639, 4.8818], ["Spui", 52.3683, 4.8906]].forEach(([n, a, b]) => L.marker([a, b], { icon: L.divIcon({ className: "plek", iconSize: [0, 0], html: `<span>${n}</span>` }), interactive: false, keyboard: false, zIndexOffset: -900 }).addTo(map));
    L.polyline(HOLES.map(h => h.ll), { className: "route", interactive: false }).addTo(map);
    marks = HOLES.map((h, i) => L.marker(h.ll, { title: `Hole ${i + 1}, ${h.p}` }).addTo(map).on("click", () => { sel = i + 1; drawMap() }));
    fresh = true;
  }
  map.invalidateSize();
  sel ??= cur;
  marks.forEach((m, i) => { m.setIcon(L.divIcon({ className: "", iconSize: [38, 38], iconAnchor: [19, 19], html: `<div class="flag ${pulls(me, i + 1) != null ? "ok" : ""} ${i + 1 === sel ? "sel" : ""}"><b>${i + 1}</b></div>` })); m.setZIndexOffset(i + 1 === sel ? 500 : 0) });
  const bi = L.divIcon({ className: "ball", iconSize: [16, 16], iconAnchor: [-9, 22] });
  ball ? ball.setLatLng(HOLES[cur - 1].ll) : ball = L.marker(HOLES[cur - 1].ll, { icon: bi, interactive: false, zIndexOffset: 900 }).addTo(map);
  const H = HOLES[sel - 1];
  $("#mapcard").dataset.k = H.k; $("#mapcard").innerHTML = `<h2>${esc(H.p)}</h2><p>Hole ${sel}${sel === cur ? ", hier ben je nu" : ""}. ${esc(H.d)}${H.g ? ", met " + GAMES[H.g].n : ""}</p><div class="two"><a class="sec" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(H.p + ", " + H.a + ", Amsterdam")}">Looproute</a><button class="big" ${sel > k ? "disabled" : `data-hole="${sel}"`}>${sel > k ? "Nog dicht" : `Open hole ${sel}`}</button></div>`;
  if (fresh) map.fitBounds(HOLES.map(h => h.ll), { paddingTopLeft: [30, innerHeight < 700 ? 64 : 100], paddingBottomRight: [30, $("#mapcard").offsetHeight + 34] });
}

/* ---------- rad ---------- */
let wheelOn = false;
function wheel() {
  if (wheelOn) return; wheelOn = true; full = "rad";
  const F = $("#full"); F.hidden = false; F.className = "rad";
  F.innerHTML = `<div id="wt" aria-live="polite">${fit("Wie met wie?")}</div><div class="wheel"><canvas width="1200" height="1200"></canvas><span class="pin"></span><img class="hub" src="${DOP}" alt=""></div><ol id="wl"></ol><button class="big" id="wgo" hidden>Verder</button>`;
  const c = F.querySelector("canvas"), x = c.getContext("2d"), order = S.spin.order.filter(player), ts = teams(), cs = getComputedStyle(document.documentElement), V = n => cs.getPropertyValue(n).trim();
  let left = [...order].sort(), rot = 0; const got = [], tint = Object.fromEntries(left.map((p, i) => [p, KINDS[i % 7]])), say = t => $("#wt").innerHTML = fit(t);
  const paint = () => {
    const n = left.length, a = 2 * Math.PI / n; x.clearRect(0, 0, 1200, 1200);
    left.forEach((p, i) => {
      x.save(); x.translate(600, 600); x.rotate(rot + i * a - Math.PI / 2); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 598, 0, a); x.closePath(); x.fillStyle = V("--d-" + tint[p]); x.fill();
      x.rotate(a / 2 + Math.PI / 2); x.fillStyle = V("--d-" + tint[p] + "-ink"); x.textAlign = "center"; let z = 92; const max = Math.min(560, 2 * 430 * Math.tan(Math.min(1.1, a / 2)) * .84);
      do x.font = `${z -= 4}px ${V("--font-display")}`; while (z > 26 && x.measureText(player(p).name).width > max); x.fillText(player(p).name, 0, -450); x.restore();
    });
  };
  const list = () => { $("#wl").innerHTML = ts.map((t, i) => `<li data-k="${KINDS[i % 7]}">${t.m.map(p => `<b>${esc(player(p).name)}</b>`).join("")}</li>`).join("") };
  const finish = () => { got.push(...left); left = []; list(); say("Jullie teams"); F.classList.add("klaar"); $("#wgo").hidden = false; $("#wgo").onclick = () => { Store.wr("spun", 1); closeFull() } };
  const step = i => {
    if (i >= order.length - 1) return finish();
    const p = order[i], n = left.length, a = 2 * Math.PI / n, ix = left.indexOf(p);
    const from = rot % (2 * Math.PI), to = 10 * Math.PI - (ix + .3 + Math.random() * .4) * a, D = still ? 1 : 2300; let t0;
    const fr = t => { t0 ??= t; const u = Math.min(1, (t - t0) / D); rot = from + (to - from) * (1 - Math.pow(1 - u, 3.5)); paint(); if (u < 1) return requestAnimationFrame(fr); got.push(p); navigator.vibrate?.(30); { const t = ts.find(t => t.m.includes(p)); say(t.m.filter(q => got.includes(q)).map(q => player(q).name).join(" & ")) } setTimeout(() => { left = left.filter(q => q !== p); step(i + 1) }, still ? 300 : 800) };
    requestAnimationFrame(fr);
  };
  Liq.off(); scene = "rad"; document.fonts.ready.then(paint); setTimeout(() => step(0), 1500);
}

/* ---------- prijsuitreiking ---------- */
let timers = [];
const clearT = () => { timers.forEach(clearTimeout); timers = [] };
function closeFull() { clearT(); full = null; scene = ""; Liq.off(); $("#full").hidden = true; $("#full").innerHTML = ""; render() }
function prijs() {
  clearT(); full = "prijs"; const F = $("#full"); F.hidden = false; F.className = "prijs";
  const r = ranking(9).reverse(), wins = r.filter(t => t.rank === 1), rest = r.filter(t => t.rank > 1); let d = 0; Liq.off(); scene = "prijs";
  const at = (ms, fn) => { timers.push(setTimeout(fn, d)); d += still ? ms / 3 : ms };
  F.dataset.k = ""; F.innerHTML = `<div class="pc">${embleem}${fit("De prijs uitreiking")}</div>`; d = still ? 1000 : 2800;
  for (const n of [3, 2, 1]) at(900, () => F.innerHTML = `<div class="pc"><b class="cd">${n}</b></div>`);
  rest.forEach((t, i) => at(4300, () => { F.innerHTML = ""; if (i) Liq.base(KINDS[(i - 1) % 7]); Liq.pour(KINDS[i % 7], "over", 700); timers.push(setTimeout(() => { F.dataset.k = KINDS[i % 7]; F.innerHTML = `<div class="pc">${face(t, "xl")}${fit(t.name)}<p>Plek ${t.rank}, ${num(t.total)} punten</p></div>` }, still ? 0 : 560)) }));
  at(2300, () => { Liq.off(); F.dataset.k = ""; F.innerHTML = `<div class="pc">${fit("En de winnaar is")}</div>` });
  at(1300, () => { F.innerHTML = ""; Liq.pour("vaasje", "glas", 1300) });
  timers.push(setTimeout(() => {
    F.dataset.k = "vaasje"; F.innerHTML = `<div class="pc win"><div class="faces">${wins.map(t => face(t, "xl")).join("")}</div>${fit(wins.map(t => t.name).join(" en "))}<p>${wins.length > 1 ? "Gedeelde eerste plek" : "Eerste"} met ${num(wins[0].total)} punten</p>
     <ol class="podium">${[...r].reverse().filter(t => t.rank > 1).map(t => `<li><b>${t.rank}</b><span>${esc(t.name)}</span><b>${num(t.total)}</b></li>`).join("")}</ol><button class="big" data-full="wrap">Bekijk jouw Wrapped</button><button class="link" data-close>Naar de stand</button></div>`;
    Store.wr("prijs", 1);
  }, d));
}

/* ---------- wrapped ---------- */
function facts() {
  const t = myTeam(), k = 9, P = p => HOLES.map((_, i) => pts(pulls(p, i + 1) ?? MISS)), mine = P(me), sum = a => a.reduce((x, y) => x + y, 0);
  const real = HOLES.map((_, i) => pulls(me, i + 1)), ads = real.filter((n, i) => n === 1 && !extra(me, i + 1)).length;
  const mn = HOLES.map((_, i) => own(me, i + 1) + teamMini(t, i + 1)), pen = sum(mn.filter(x => x > 0));
  const lost = mn.map((x, i) => x > 0 ? GAMES[HOLES[i].g].n : null).filter(Boolean);
  const max = Math.max(...mine), min = Math.min(...mine), w = mine.lastIndexOf(max), b = mine.indexOf(min);
  const all = inTeam().map(p => ({ p, s: sum(P(p)) })).sort((a, c) => a.s - c.s), tot = sum(mine), pos = all.filter(a => a.s < tot).length + 1;
  const mates = t.m.filter(p => p !== me), ms = mates.length ? mates.reduce((a, p) => a + sum(P(p)), 0) / mates.length : tot;
  const ranks = HOLES.map((_, i) => ranking(i + 1).find(x => x.id === t.id).rank), lead = ranks.filter(x => x === 1).length;
  const A = sum(mine.slice(0, 4)) / 4, Z = sum(mine.slice(5)) / 4;
  const type = ads >= 6 ? ["De Adter", "Eén teug was meestal genoeg."] : pen >= 9 ? ["De Strafpuntenkoning", "Drinken ging prima. De spelletjes iets minder."]
    : tot >= 23 ? ["De Nipper", "Jij nam de tijd. Je glas ook."] : Z < A - .4 ? ["De Diesel", "Trage start, sterke tweede helft."] : A < Z - .4 ? ["De Sprinter", "Vliegend begonnen, daarna kwam de rekening."] : ["De Constante", "Van hole 1 tot 9 hetzelfde tempo."];
  return { t, mine, real, ads, pen, lost, max, min, w, b, tot, pos, n: all.length, mates, ms, ranks, lead, type, end: ranking(9).find(x => x.id === t.id), G: res(4).g?.[me] };
}
function wrap(ix = 0) {
  clearT(); full = "wrap"; const F = $("#full"), f = facts(), nm = esc(player(me).name), bars = `<ol class="negen">${f.real.map((v, i) => `<li><span class="visually-hidden">Hole ${i + 1}: </span>${v || "x"}</li>`).join("")}</ol>`;
  const diff = f.tot - f.ms, mate = esc(f.mates.map(p => player(p).name).join(" en ")), gp = S["photo:g:" + me], tp = S["photo:team:" + f.t.id];
  const first = f.ranks.indexOf(1), lostAt = f.ranks.findIndex((r, i) => i && r > 1 && f.ranks[i - 1] === 1);
  const sl = [
    ["aperol", `${embleem}${fit(player(me).name + ", dit was jouw pubgolf")}`],
    ["vaasje", `<p>Met drinken haalde je</p><b class="huge">${f.tot}</b><p>punten. Daarmee sta je op plek ${f.pos} van ${f.n} spelers.</p>`],
    ["guinness", `<p>In één keer leeg</p><b class="huge">${f.ads}</b><p>van de 9 glazen</p>${bars}`],
    ["speciaal", f.max > f.min ? `<p>Je beste hole, ${f.min} ${f.min === 1 ? "punt" : "punten"} met ${esc(HOLES[f.b].d.toLowerCase())}</p>${fit(HOLES[f.b].p)}<p class="lucht">Je slechtste hole, ${f.max} punten met ${esc(HOLES[f.w].d.toLowerCase())}</p>${fit(HOLES[f.w].p, "h2")}` : `<p>Elke hole hetzelfde</p><b class="huge">${f.min}</b><p>Geen beste en geen slechtste hole. Dat lukt bijna niemand.</p>`],
    ...(f.mates.length ? [["wijn", `<p>Wie droeg het duo?</p>${fit(Math.abs(diff) < .05 ? "Jullie allebei" : diff < 0 ? "Jij" : f.mates.map(p => player(p).name).join(" en "))}<div class="duo"><div><b>${f.tot}</b><span>${nm}</span></div><div><b>${num(f.ms)}</b><span>${mate}</span></div></div><p>${Math.abs(diff) < .05 ? "Precies even veel punten." : `Het verschil was ${num(Math.abs(diff))} ${Math.abs(diff) === 1 ? "punt" : "punten"}.`}</p>`]] : []),
    ["aperol", `<p>Strafpunten bij de minigames</p><b class="huge">${f.pen}</b><p>${f.pen ? "Opgelopen bij " + f.lost.join(", ").replace(/, ([^,]*)$/, " en $1") + "." : "Helemaal schoon gebleven."}</p>`],
    ["cassis", `<p>Aan kop met ${esc(f.t.name)}</p><b class="huge">${f.lead}</b><p>${f.lead ? `van de 9 holes. Jullie pakten de leiding bij hole ${first + 1}${lostAt > 0 ? ` en raakten hem kwijt bij hole ${lostAt + 1}` : ""}.` : `holes. Jullie beste positie was plek ${Math.min(...f.ranks)}.`}</p>`],
    ...(gp || f.G === "ja" || f.G === "mis" ? [["guinness", `<p>Split the G</p>${fit(f.G === "ja" ? "Gelukt" : f.G === "mis" ? "Net niet" : "Je Guinness")}${gp ? `<img class="wph" src="${esc(gp.src)}" alt="Jouw Guinness">` : ""}`]] : []),
    ["speciaal", `<p>Jouw type</p>${fit(f.type[0].replace("Strafpuntenkoning", "Straf- punten- koning"))}<p>${f.type[1]}</p>`],
    ["vaasje", `${tp ? `<img class="wph rond" src="${esc(tp.src)}" alt="Jullie teamfoto">` : ""}${fit(f.t.name)}<p>Plek ${f.end.rank} van ${teams().length}, ${num(f.end.total)} punten</p><button class="big" data-share>Deel je kaart</button><button class="link" data-close>Sluiten</button>`]];
  let nr = 0;
  const go = i => {
    const was = scene === "wrap" ? sl[ix][0] : null, my = ++nr; ix = Math.max(0, Math.min(sl.length - 1, i)); const k = sl[ix][0];
    F.hidden = false; F.className = "wrap"; F.dataset.k = k;
    F.innerHTML = `<div class="prog" role="img" aria-label="Pagina ${ix + 1} van ${sl.length}">${sl.map((_, j) => `<i class="${j <= ix ? "on" : ""}"></i>`).join("")}</div><button class="x" data-close>Sluit</button><div class="ws">${sl[ix][1]}</div>${ix ? `<button class="tap l" aria-label="Vorige"></button>` : ""}${ix < sl.length - 1 ? `<button class="tap r" aria-label="Volgende"></button>` : ""}`;
    if (!was) Liq.off(); Liq.base(was); Liq.pour(k, "over", 620).then(() => { if (my === nr) Liq.base(k) }); scene = "wrap";
    F.querySelector(".tap.l")?.addEventListener("click", () => go(ix - 1)); F.querySelector(".tap.r")?.addEventListener("click", () => go(ix + 1));
  };
  go(ix);
}
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src });
async function card() {
  const f = facts(), c = document.createElement("canvas"); c.width = 1080; c.height = 1920; const x = c.getContext("2d");
  await document.fonts.ready; const cs = getComputedStyle(document.documentElement), V = n => cs.getPropertyValue(n).trim();
  x.fillStyle = V("--d-vaasje"); x.fillRect(0, 0, 1080, 1920); x.fillStyle = V("--color-paper"); x.fillRect(0, 0, 1080, 300); x.fillStyle = V("--d-vaasje-foam"); x.fillRect(0, 250, 1080, 90); for (let i = 0; i < 13; i++) { x.beginPath(); x.arc(i * 90, 335, 46 + 16 * Math.sin(i * 2.7), 0, 7); x.fill() }
  x.beginPath(); x.arc(540, 620, 470, 0, 7); x.fillStyle = V("--color-card"); x.fill(); const lg = await load(DOP), tp = S["photo:team:" + f.t.id], im = tp && await load(tp.src);
  if (im) { const s = Math.min(im.width, im.height); x.save(); x.beginPath(); x.arc(540, 620, 430, 0, 7); x.clip(); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 110, 190, 860, 860); x.restore() } else if (lg) x.drawImage(lg, 60, 140, 960, 960);
  x.fillStyle = V("--color-ink"); x.textAlign = "center"; let y = 1290;
  const T = (t, z, f) => { x.font = `${z}px ${V(f)}`; while (x.measureText(t).width > 980) x.font = `${z -= 4}px ${V(f)}`; x.fillText(t, 540, y) };
  T(f.t.name, 130, "--font-display"); y += 100; T(`Plek ${f.end.rank} van ${teams().length}, ${num(f.end.total)} punten`, 54, "--font-body"); y += 210; T(f.type[0], 120, "--font-display"); y += 100; T(`${player(me).name}, ${f.ads} van 9 in één keer`, 50, "--font-body");
  return new Promise(r => c.toBlob(r, "image/png"));
}
async function share() {
  const b = await card(), file = new File([b], "pubgolf.png", { type: "image/png" });
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }) } catch (e) { if (e.name === "AbortError") return }
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "pubgolf.png"; a.click();
}

/* ---------- wat zit er in het glas ---------- */
let busy = false;
function setScene(ready, inGame) {
  const h = ready && tab === "spelen" ? Math.min(hole || curHole(), openTo()) : 0, glas = h ? vol(h) : Store.isOpen() && !ready && !(S.spin && inGame);
  const B = document.body.classList; B.toggle("vol", glas); B.toggle("kort", !h); B.toggle("donker", !!ready && tab === "stand");
  document.body.dataset.k = glas ? (h ? HOLES[h - 1].k : "vaasje") : "";
  const key = glas ? (h ? "h" + h : "bar") : "leeg"; if (key === scene) return; scene = key;
  if (glas) { busy = false; B.add("schenkt"); Liq.pour(document.body.dataset.k).then(() => { if (scene === key) B.remove("schenkt") }) } else { B.remove("schenkt"); if (!busy) Liq.off() }
}

/* ---------- render en acties ---------- */
let lastHtml = "";
function render() {
  if (Store.isOpen() && me) deelKlad();
  const st = Store.status(), N = $("#net");
  const proef = TEST && st.online; N.hidden = !(Store.demo || proef || !st.online);
  if (proef) { if (!N.querySelector("button")) N.innerHTML = 'Testspel <button data-nieuw class="nieuw">Opnieuw beginnen</button>' }
  else N.textContent = Store.demo ? "Oefenmodus. Scores blijven op deze telefoon." : st.wait ? "Geen verbinding. Je score staat klaar en gaat vanzelf mee." : "Geen verbinding. Ik probeer het opnieuw.";
  const inGame = me && player(me) && myTeam();
  if (inGame && !Store.rd("spun", 0) && !full) {
    if (S.spin.order.includes(me) && Date.now() - S.spin.at < 6e5) return wheel(); Store.wr("spun", 1);
  }
  if (inGame && S.finale && !Store.rd("prijs", 0) && !full) return prijs();
  if (full) return;
  const ready = inGame && Store.rd("ready", 0);
  $("#tabs").hidden = !ready; $("#mapview").hidden = !(ready && tab === "kaart"); $("#app").hidden = !!(ready && tab === "kaart");
  document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-current", b.dataset.tab === tab));
  if (!full) setScene(ready, inGame);
  if (ready && tab === "kaart") return drawMap();
  if (document.activeElement?.id === "nm" && !me) return;
  const h = !Store.isOpen() ? gate() : !me || !player(me) ? start() : !S.spin ? lobby() : !inGame ? late() : !ready ? photoStep() : tab === "stand" ? stand() : spelen();
  if (h !== lastHtml) { const sc = $(".scroll")?.scrollLeft; $("#app").innerHTML = lastHtml = h; if (sc && $(".scroll")) $(".scroll").scrollLeft = sc }
}
const setMe = id => { me = id; Store.wr("me", id); ask = null; document.activeElement?.blur(); render() };
document.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.id === "gate") {
    const v = $("#cd").value; if (!v.trim()) return; $("#cderr").textContent = "";
    return void Store.login(v).then(ok => { if (!ok) $("#cderr").textContent = ok === false ? "Deze code klopt niet." : "Ik kan de code nu niet controleren. Kijk of je internet hebt en probeer het opnieuw." });
  }
  const n = $("#nm").value.trim(); if (!n) return;
  if (players().some(p => p.name.toLowerCase() === n.toLowerCase())) return $("#nmerr").textContent = "Deze naam bestaat al. Voeg een letter toe, of kies hieronder je naam.";
  const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, "0")).join("");
  Store.put("player:" + id, { name: n, at: Date.now() }); setMe(id);
});
document.addEventListener("click", e => {
  if (me || e.target.closest("#join .big")) Liq.tilt();
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, top = () => scrollTo(0, 0);
  if ("ask" in d) { ask = d.ask || null; document.activeElement?.blur(); return render() }
  if (d.iam) return setMe(d.iam);
  if (d.duo) return nieuwTeam(d.duo);
  if (d.late) { // wie later komt, krijgt strafpunten voor gemiste holes, zodat niets opnieuw op slot gaat
    const k = done(); for (let h = 1; h <= k; h++) Store.put(`score:${me}:${h}`, { n: MISS, s: 1 });
    return Store.put("player:" + me, { ...player(me), team: +d.late });
  }
  if (d.skipfor) { const [h, p] = d.skipfor.split("|"); if (pulls(p, h) == null) Store.put(`score:${p}:${h}`, { n: MISS, s: 1 }); if (!missing(+h).length) { ask = null; render() } return }
  if (d.klaar) { ask = null; return Store.put("klaar:" + me, { ok: d.klaar === "1" }) }
  if (d.weg) { ask = null; return Store.put("player:" + d.weg, { ...S["player:" + d.weg], weg: 1 }) }
  if ("spin" in d) {
    if (players().some(p => !gereed(p.id))) { ask = null; return render() } // iemand kwam er net bij
    const o = players().map(p => p.id);
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * (i + 1)); [o[i], o[j]] = [o[j], o[i]] }
    const som = p => [...player(p).name.trim().toLowerCase().split(/[^a-zà-ÿ]/)[0]].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1000003, 7);
    const x = o.findIndex(p => som(p) === 734133), y = o.findIndex(p => som(p) === 911159);
    if (x >= 0 && y >= 0) { const z = (x ^ 1) < o.length ? x ^ 1 : x - 1; [o[z], o[y]] = [o[y], o[z]] }
    ask = null; return Store.put("spin", { order: o, at: Date.now() }, true);
  }
  if (d.shoot) return shoot(d.shoot, d.front);
  if ("go" in d) { Store.wr("ready", 1); render(); return top() }
  if ("photo" in d) return shoot("photo:team:" + myTeam().id, 1);
  if (d.tab) { tab = d.tab; edit = null; fix = 0; busy = false; ask = null; if (tab === "kaart") sel = null; render(); return top() }
  if (d.hole) { hole = +d.hole; ask = edit = null; fix = 0; busy = false; tab = "spelen"; render(); return top() }
  if (d.anders) { anders = Math.max(1, Math.min(20, anders + +d.anders)); return render() }
  if (d.edit) { ask = null; edit = +d.edit; anders = extra(me, edit) ? pulls(me, edit) : 6; hole = edit; render(); return top() }
  if (d.score) { // het glas loopt leeg in evenveel slokken als je score
    const [h, n, x] = d.score.split("|").map(Number); hole = h; edit = null; ask = null; anders = 6; busy = true; top();
    Store.put(`score:${me}:${h}`, x ? { n, s: 1 } : { n }); Liq.drain(x ? 1 : n).then(() => { if (scene === "leeg") busy = false }); return;
  }
  const kladje = (h, f) => {
    if (!mijn(h)) return; const o = draft(h); f(o); o.at = Date.now(); Store.wr("kladje:" + h, o);
    if (!fixed(h) && !bezig(h)) Store.put("bezig:" + h, { p: me, at: Date.now() }, true);
    deelKlad(); render();
  };
  if (d.over) { const h = +d.over, van = bezig(h); ask = null; if (fixed(h) || !stil(h)) return render(); Store.wr("kladje:" + h, null); drafts[h] = { ...kopie(S["klad:" + h]), at: Date.now() }; return Store.put("bezig:" + h, { p: me, van, at: Date.now() }) }
  if (d.set) { const [h, k, v] = d.set.split("|"), [a, b] = k.split("."); return kladje(+h, o => {
    if (b == null) return o[a] = v;
    (o[a] ??= {})[b] = v; if (a !== "pl") return;
    const T = teams().map(t => t.id); T.forEach(t => { if (!plek(o.pl[t])) delete o.pl[t] });
    const leeg = T.filter(t => !o.pl[t]), over = T.map((_, i) => String(i + 1)).filter(x => !T.some(t => o.pl[t] === x));
    if (leeg.length === 1 && over.length === 1) o.pl[leeg[0]] = over[0]; // het laatste team krijgt vanzelf de plek die over is
  }) }
  if (d.fix) { fix = +d.fix; delete drafts[fix]; Store.wr("kladje:" + fix, null); return render() }
  if (d.lock) {
    const h = +d.lock, oud = fixed(h); if (!mijn(h) || !compleet(h) || oud && res(h).by !== me) return; const o = kopie(draft(h)); delete o.at;
    fix = 0; Store.wr("kladje:" + h, null); delete drafts[h]; Store.put("mini:" + h, oud ? { ...o, ed: Date.now() } : { ...o, by: me }, !oud); return top();
  }
  if ("finale" in d) { ask = null; return Store.put("finale", { at: Date.now() }, true) }
  if (d.full === "prijs") return prijs(); if (d.full === "wrap") return wrap();
  if ("close" in d) { tab = "stand"; closeFull(); return top() }
  if ("share" in d) return share();
});
function correctie() { // eenmalig op zondag 27 december: Timo en Loe van 16 naar 13 punten na hole 4, vanwege Split the G
  if (Store.game !== "zondag" || !Store.isOpen() || !Store.status().online || S["corr:tl"] || done() < 4) return;
  const t = teams().find(t => t.m.length === 2 && ["timo", "loe"].every(n => t.m.some(p => player(p).name.trim().toLowerCase() === n)));
  if (!t || total(t, 4) !== 16) return;
  let af = 3; const nieuw = [];
  for (let h = 4; h && af; h--) for (const p of t.m) if (af && extra(p, h) && pulls(p, h) > 1) { nieuw.push([p, h, pulls(p, h) - 1]); af-- }
  if (af) return;
  Store.put("corr:tl", { at: Date.now() }); nieuw.forEach(([p, h, n]) => Store.put(`score:${p}:${h}`, { n, s: 1 }));
}
setInterval(correctie, 2500);
setInterval(() => { if (!document.hidden && !full && Store.isOpen() && tab === "spelen") render() }, 2e4);
/* ---------- testspelers, alleen bij ?spel=test ---------- */
function botStap() { // één handeling per keer, alleen op de telefoon die de testspelers toevoegde
  if (!Store.isOpen() || !Store.rd("bots", 0)) return;
  const rnd = n => Math.floor(Math.random() * n), wacht = players().find(p => isBot(p.id) && !gereed(p.id));
  if (wacht) return Store.put("klaar:" + wacht.id, { ok: true });
  if (!S.spin) return;
  const h = openTo(), bot = bezig(h), id = game(h), P = inTeam(), leeg = missing(h);
  if (id && isBot(bot) && !fixed(h)) { // vult de minigame stap voor stap in, zodat jij kunt meekijken
    const o = kopie(S["klad:" + h]), T = teams(), zet = f => { f(); o.at = Date.now(); Store.put("klad:" + h, o) };
    const lijst = GAMES[id].team ? T.map(t => t.id) : id === "chwazi" ? ["win"] : P, vak = { splitg: "g", roulette: "rl" }[id] || "pl";
    const nu = lijst.find(k => (id === "chwazi" ? o.win : o[vak]?.[k]) == null);
    if (nu != null) return zet(() => {
      if (id === "chwazi") return o.win = P[rnd(P.length)];
      (o[vak] ??= {})[nu] = GAMES[id].team ? String(T.findIndex(t => t.id === nu) + 1) : id === "splitg" ? ["nee", "mis", "ja"][rnd(3)] : ["gewonnen", "verloren"][rnd(2)];
    });
    delete o.at; return Store.put("mini:" + h, { ...o, by: bot }, true);
  }
  if (leeg.length && !leeg.some(p => !isBot(p))) Store.put(`score:${leeg[0]}:${h}`, { n: 1 + rnd(3) }); // eerst de echte spelers
}
if (TEST) {
  document.addEventListener("click", e => {
    const d = e.target.closest("button")?.dataset; if (!d) return;
    if (d.bots) { Store.wr("bots", 1); ["Bram", "Koen", "Lars", "Daan", "Joep", "Sjoerd", "Milan"].slice(0, +d.bots).forEach((n, i) => Store.put("player:bot" + i, { name: n + " (test)", at: Date.now() + i })) }
    if (d.botmini && !bezig(+d.botmini)) Store.put("bezig:" + d.botmini, { p: inTeam().find(isBot), at: Date.now() }, true);
    if ("nieuw" in d) location.search = "?spel=test-" + Date.now().toString(36);
  });
  setInterval(botStap, 1100);
}
Store.start(render);
