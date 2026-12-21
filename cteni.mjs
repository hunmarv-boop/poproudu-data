// Čtení úředních opatření Státní plavební správy a vodočtů ČHMÚ. Žádné knihovny, jen text a pravidla.
export const SPS = "https://web.sps.gov.cz/predpisy/";
const ENT = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', bdquo: "„", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", deg: "°", sect: "§" };
export const cisty = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m).replace(/\s+/g, " ").replace(/ ([,.;:])/g, "$1").trim();
const velke = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const iso = (d, m, r) => `${r}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const MES = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"], MES1 = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const mesic = (m) => { const i = MES.indexOf(m.toLowerCase()); return (i < 0 ? MES1.indexOf(m.toLowerCase()) : i) + 1; };
const zkrat = (t, n) => (t.length > n ? t.slice(0, t.lastIndexOf(" ", n)) + "…" : t);

export const seznam = (html) => [...html.matchAll(/<tr[^>]*onclick="[^"]*id=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, id, r]) => { const b = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => cisty(x[1])); return { id, cislo: b[0], nazev: b[1], od: b[2] || "" }; });

// všechna data ve větě: 23.12.2026, 7. 8. 2026, 21. a 22. prosince 2026
export function data(t) {
  const o = [];
  for (const [, d, m, r] of t.matchAll(/(\d{1,2})\. ?(\d{1,2})\. ?(20\d\d)/g)) o.push(iso(d, m, r));
  for (const [, dny, m, r] of t.matchAll(/((?:\d{1,2}\.(?:,| a| až|–|-)? ?)+)(\p{L}+) (20\d\d)/gu)) if (mesic(m)) for (const [, d] of dny.matchAll(/(\d{1,2})\./g)) o.push(iso(d, mesic(m), r));
  return o.sort();
}
export function opatreni(x, html) {
  const t = cisty(html), a = t.match(/Předmět úpravy ([\s\S]*?) ?Článek 2/)?.[1]; if (!a) return null;
  const sl = a.match(/ (zastavuje|omezuje|upravuje) plavební provoz/); if (!sl) return null;      // vymezené plochy pro skútry a lyžování sem nepatří
  const zb = a.slice(sl.index + sl[0].length).replace(/^[: ]+/, "");
  const ter = zb.match(/(?:ve dnech |ode dne |dne |od )(?:od )?\d{1,2}\.[^;]*?(?=\.(?: [A-ZČŘŠŽ]|$)|, a to za|$)/)?.[0]?.trim() || "", d = data(ter);
  const odvolani = /do odvolání/.test(ter) || (/^od/.test(ter) && d.length === 1), od = d[0] || "", konec = odvolani || !d.length ? "" : d.at(-1);
  const v = zb.match(/vodní cestě (?:řeka |řece )?(\p{Lu}\p{L}+)/u)?.[1] || "", voda = { Vltavě: "Vltava", Labi: "Labe", Ohři: "Ohře", Moravě: "Morava", Mži: "Mže", Berounce: "Berounka" }[v] || v;
  const kom = x.nazev.match(/přes (malou |velkou )?plavební komoru ([^,(]+?)(?:,| \(| ř\. ?km|$)/);
  const misto = x.nazev.replace(/^.*?vodní cestě /, "").replace(/, a to .*$/, "").replace(/(?<! (?:po|a|až|od)),? (?:v )?(ř|k)\. ?km\.? ?[\d,]+$/, "").trim();
  const clanek2 = (t.match(/Článek 2 ?[^.]*?plavebního provozu ([\s\S]*?) Článek 3/)?.[1] || "").replace(/^(a přerušení plavebního provozu )/, "");
  const veta = clanek2.split(/(?<=[^\d\s.]{3}\.) (?=\p{Lu})/u)[0] || "";
  return { datum: x.od.split(".").reverse().map((c) => c.trim().padStart(2, "0")).join("-"), typ: { zastavuje: "zastaveno", omezuje: "omezeno", upravuje: "omezeno" }[sl[1]], voda, nadpis: kom ? `${{ "malou ": "Malá plavební", "velkou ": "Velká plavební" }[kom[1]] || "Plavební"} komora ${kom[2].trim()}` : velke(misto), kdy: ter ? velke(ter.replace(/(\d)\. ?(\d{1,2})\. ?(20\d\d)/g, "$1. $2. $3").replace(/\b0(\d)\./g, "$1.").replace(/ hodin(?= )/g, "")) : "", od, do: konec, text: zkrat(veta, 240), zdroj: `Státní plavební správa · ${x.cislo}`, url: `${SPS}predpis.php?typ=oop&id=${x.id}` };
}
export function informace(x, html) {
  const t = cisty(html), z = t.match(/ze dne (\d{1,2})\. ?(\d{1,2})\. ?(20\d\d)/), d = t.match(/Platí do: ?(\d{1,2})\. ?(\d{1,2})\. ?(20\d\d)/); if (!z) return null;
  const telo = t.slice(t.indexOf(x.nazev) + x.nazev.length).trim();
  return { datum: iso(...z.slice(1)), typ: "info", voda: "", nadpis: velke(x.nazev.replace(/^o /, "Informace o ")), kdy: "", od: "", do: d ? iso(...d.slice(1)) : "", text: zkrat(telo.split(/(?<=[^\d\s.]{4}[.:]) (?=\p{Lu})/u)[0], 240), zdroj: `Státní plavební správa · ${x.cislo}`, url: `${SPS}predpis.php?typ=i&id=${x.id}` };
}
// informace úřadu, které se týkají přímo plavby (málo vody, snížená hladina, pomalejší proplavování)
const PAD = [["Informace o poklesu", "Pokles"], ["Informace o mimořádné manipulaci", "Mimořádná manipulace"], ["Informace o úpravě", "Úprava"], ["Informace o předpokládaném vývoji", "Předpokládaný vývoj"], ["Informace o přerušení", "Přerušení"], ["Informace o omezení", "Omezení"], ["Informace o provozování", "Provozování"]];
const VODNI = /hladin|omezení plavebního provozu|manipulaci VD|přerušení (přepravy|provozu)|úpravě proplavování|pohyblivých mostů/;
const kmen = (n) => n.split(" – ")[0].replace(/ nad (Vltavou|Labem|Moravou)$/, "");
export function vodni(x, html, komory = []) {
  const z = informace(x, html); if (!z) return null;
  const t = cisty(html), telo = t.slice(t.indexOf(x.nazev) + x.nazev.length).split(/ ?(?:Touto [Ii]nformací se ruší|Platí:? do)/)[0].trim(), vse = x.nazev + " " + telo;
  const kde = (s) => (/řek[ay] Morav/.test(s) ? "Morava" : /Mže|Hracholusky/.test(s) ? "Mže" : /[Vv]ltav|Orlík|Slapy|Lipno/.test(s) ? "Vltava" : /\bLab[ei]\b|labsk/.test(s) ? "Labe" : ""), voda = kde(x.nazev) || kde(telo);
  let a, b; const km = [...vse.matchAll(/ř\. ?km (\d+(?:,\d+)?)/g)].map((m) => parseFloat(m[1].replace(",", ".")));
  const us = vse.match(/v úseku (?:od )?(VD |plavební)[^.]{5,110}/)?.[0], v = { Vltava: "V", Labe: "L", Morava: "B" }[voda];
  if (us) {                                   // úsek popsaný jmény komor
    const k = komory.filter((q) => q.v === v && us.includes(kmen(q.n))).map((q) => ({ q, i: us.indexOf(kmen(q.n)), jez: / – jez$/.test(q.n) }));
    const c = [...new Map(k.filter((q) => (kmen(q.q.n) === "Hněvkovice" ? q.jez === /jez/.test(us) : true)).map((q) => [q.i, q.q.km])).values()]; if (/soutok s Labem/.test(us)) c.push(0);
    if (c.length > 1) [a, b] = [Math.min(...c), Math.max(...c)];
  } else if (km.length > 1 && !/pouze v úseku/.test(vse)) { const c = km.slice(0, 2); [a, b] = [Math.min(...c), Math.max(...c)]; }
  const vety = telo.replace(/m n\. ?m\.(?: Bpv\.?)? (?=\p{Lu}(?!pv))/gu, "mnm. ").split(/(?<=[^\d\s.]{3}\.) (?=\p{Lu})/u).map((s) => s.replace(/^.*?(?:upozorňuje|oznamuje|sděluje|Upozorňujeme|informujeme)[^,]*, (?:že )?/, ""));
  const dul = vety.filter((s) => /hloub|ponor|oporuč|zastaven|prodlouž/.test(s)), jin = vety.filter((s) => /přeruš|nebude možné|omezení|objednání/.test(s)), vyb = dul.length ? dul : jin.length ? jin : vety;
  const mel = /hloub|ponor|nedoporučuje plavbu/.test(telo);
  return { ...z, typ: "omezeno", voda, nadpis: PAD.reduce((s, [a, b]) => s.replace(a, b), z.nadpis).replace(/ a aktuálním garantování.*$/, ""), kdy: z.do ? `Od ${den(z.datum)} do ${den(z.do)}` : `Od ${den(z.datum)} do odvolání`, od: z.datum, text: zkrat(vyb.slice(0, 3).map(velke).join(" ").replace(/mnm\./g, "m n. m."), 420), ...(a != null && { a, b, mel }) };
}
const den = (d) => { const [r, m, x] = d.split("-"); return `${+x}. ${+m}. ${r}`; };
export async function zpravy(nacti, dnes, vlastni = [], komory = []) {
  const o = [];
  const s = seznam(await nacti(SPS + "?typ=oop")); if (s.length < 5) throw new Error("Seznam opatření má jen " + s.length + " řádků, stránka se asi změnila.");
  for (const x of s) if (/^o (zastavení|omezení|úpravě)|upravuje plavební provoz/.test(x.nazev)) { const z = opatreni(x, await nacti(`${SPS}predpis.php?typ=oop&id=${x.id}`)); if (z && !(z.do && z.do < dnes)) o.push(z); }
  if (!o.length) throw new Error("Z opatření se nepovedlo přečíst ani jedno.");
  const inf = seznam(await nacti(SPS + "?typ=i")), voda = new Set(), rok = +dnes.slice(0, 4) - 1;
  for (const x of inf) if (VODNI.test(x.nazev) && +(x.cislo.match(/20\d\d/) || [0])[0] >= rok) { const z = vodni(x, await nacti(`${SPS}predpis.php?typ=i&id=${x.id}`), komory); if (z && !(z.do && z.do < dnes)) { o.push(z); voda.add(x.id); } }
  const pred = new Date(Date.parse(dnes) - 90 * 864e5).toISOString().slice(0, 10);
  for (const x of inf.slice(0, 6)) if (!voda.has(x.id)) { const z = informace(x, await nacti(`${SPS}predpis.php?typ=i&id=${x.id}`)); if (z && z.datum >= pred && !(z.do && z.do < dnes)) o.push(z); }
  return { aktualizace: dnes, zpravy: [...o, ...vlastni.filter((z) => !(z.do && z.do < dnes))].sort((a, b) => b.datum.localeCompare(a.datum)) };
}
// průtoky: stanice a jejich limity zůstávají, mění se jen naměřené hodnoty
export async function prutoky(nacti, stare) {
  let max = "", ok = 0; const stanice = [];
  for (const s of stare.stanice) try {
    const ts = JSON.parse(await nacti(`https://opendata.chmi.cz/hydrology/now/data/0-203-1-${s.id}.json`)).objList[0].tsList, r = { ...s };
    for (const [kod, a, b] of [["H", "h", "h6"], ["Q", "q", "q6"]]) { const v = ts.find((x) => x.tsConID === kod)?.tsData.filter((x) => x.value != null) || [], p = v.at(-1); r[a] = r[b] = null; if (!p) continue; const c = Date.parse(p.dt) - 6 * 36e5; r[a] = p.value; r[b] = v.findLast((x) => Date.parse(x.dt) <= c)?.value ?? null; r.cas = p.dt; if (p.dt > max) max = p.dt; }
    stanice.push(r); ok++;
  } catch (e) { console.warn("Stanice", s.id, e.message); stanice.push(s); }
  if (!ok) throw new Error("ČHMÚ nevrátilo ani jednu stanici.");
  return { stav: max, zdroj: stare.zdroj, stanice };
}
