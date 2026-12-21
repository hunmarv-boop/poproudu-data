// Plavební komory: telefony, rozměry a provozní doba z veřejných stránek LAVDIS, letní doba z informací Státní plavební správy.
import { cisty, seznam, SPS } from "./cteni.mjs";
const LAVDIS = "https://www.lavdis.cz/vodni-cesty/plavebni-komory";
const iso = (r, m, d) => `${r}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const cz = (n) => String(+n.replace(",", ".")).replace(".", ",");
const plus = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const DNY = { po: 1, pon: 1, út: 2, úte: 2, st: 3, stř: 3, čt: 4, čtv: 4, pá: 5, pát: 5, so: 6, sob: 6, sat: 6, ne: 7, ned: 7 };
const den = (s) => { s = s.toLowerCase(); return DNY[s.slice(0, 3)] || DNY[s.slice(0, 2)]; };
export function dny(t) {                          // „Po – Pá“, „pondělí, středa až neděle“, „Sat – Ne, Svátky“ → { d: "1345", sv }
  const d = new Set(); let sv = false;
  for (const c of t.split(/, ?| a /)) { if (/svát/i.test(c)) { sv = true; continue; } const [a, b] = c.split(/ ?(?:–|-|až) ?/).map((s) => den(s.trim())); if (!a) continue; for (let i = a; i <= (b || a); i++) d.add(i); }
  return { d: [...d].sort().join("") || "1234567", sv };
}
const spoj = (iv) => iv.sort((a, b) => a[0].localeCompare(b[0]));

export function radek(r) {                        // řádek seznamu komor
  const b = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => cisty(m[1]));
  const id = r.match(/13730000(\d\d)/)?.[1]; if (!id) return null;
  const cast = [...r.matchAll(/<td>(CZ\w+)<\/td>\s*<td>\d+<\/td>\s*<td>([^<]*)<\/td>\s*<td>([\d,]+) x ([\d,]+) m\s*<\/td>\s*<td>[^<]*<\/td>\s*<td>([^<]*)<\/td>/g)].map((m) => ({ isrs: m[1], n: cisty(m[2]), s: m[3], d: m[4], p: m[5].match(/[\d,]+/)?.[0] }));
  const nej = cast.toSorted((p, q) => parseFloat(q.d) - parseFloat(p.d))[0];
  return { id, isrs: cast.map((c) => c.isrs), tel: [...r.matchAll(/\+420\s*(\d{3})\s*(\d{3})\s*(\d{3})/g)].map((m) => m.slice(1).join(" ")).filter((t, i, a) => a.indexOf(t) === i), vhf: +(r.match(/VHF\s?(\d+)/)?.[1] || 0) || undefined, ...(nej && { lod: `${cz(nej.s)} × ${cz(nej.d)}`, ponor: nej.p ? cz(nej.p) : undefined }) };
}
export function doba(html) {                      // provozní doba z detailu komory
  const i = html.indexOf("lockSimpleCalendar"), t = html.slice(i, html.indexOf("</table>", i)); if (i < 0) return [];
  const o = []; let r = null;
  for (const [, tr] of t.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const h = tr.match(/<strong>\s*(\d+)\. (\d+)\. (\d+) &ndash; (\d+)\. (\d+)\. (\d+)/);
    if (h) { r = { od: iso(h[3], h[2], h[1]), do: iso(h[6], h[5], h[4]), dny: [] }; o.push(r); continue; }
    const l = tr.match(/<td class="left">([\s\S]*?)<\/td>/); if (!l || !r) continue;
    const e = { ...dny(cisty(l[1])), iv: [] }, pozn = new Set();
    // každý interval má barvu: zelená = jede, šedá = nejede, oranžová = jen na objednání; poznámka je v title obalu
    for (const m of tr.matchAll(/(?:title="([^"]*)">\s*<i[^>]*><\/i>\s*)?<span style="color: ?([^";]+);?">\s*(\d\d:\d\d) &ndash; (\d\d:\d\d)/g)) {
      const p = cisty((m[1] || "").replace(/&lt;br&gt;[\s\S]*$/, "")).replace(/,$/, "").trim(), a = m[3], b = m[4] === "00:00" ? "24:00" : m[4];
      if (m[2] === "grey" || m[2] === "gray") continue;
      if (/Malá plavidla (po|proti)/.test(p)) { pozn.add(p); continue; }
      e.iv.push(m[2] === "green" ? [a, b, "open"] : [a, b, "req", ...(p ? [/[.!]$/.test(p) ? p : p + "."] : [])]);
    }
    spoj(e.iv); if (pozn.size) r.pozn = [...pozn].join(", ") + "."; r.dny.push(e);
  }
  return o.filter((x) => x.dny.length);
}
const H = String.raw`(\d{1,2}:\d\d) (?:až|–) (\d{1,2}:\d\d)`, hh = (t) => t.padStart(5, "0");
export function letni(text, komory, dnes) {       // „Kolín: 1.5. až 30.9. – pondělí až neděle – 7:00 až 18:00.“ → období na příští rok
  const o = {}, zac = text.search(/Čl\. ?3/), t = text.slice(zac < 0 ? 0 : zac, text.search(/Čl\. ?4/) + 1 || undefined).replace(/Mimo provoz při poklesu[^.]*(?:\.[^.]{0,3})*?Orlík\./g, "");
  const m = komory.map((k) => ({ k, i: t.search(new RegExp((k.sps || k.n).replace(/[()]/g, "\\$&") + ":")) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
  m.forEach(({ k }, j) => {
    const s = t.slice(m[j].i + (k.sps || k.n).length + 1, m[j + 1]?.i), per = [...s.matchAll(/(\d{1,2})\. ?(\d{1,2})\.? až (\d{1,2})\. ?(\d{1,2})\.?|Celoročně/g)], obd = [];
    per.forEach((p, n) => { let e = per[n + 1]?.index ?? s.length, telo = s.slice(p.index + p[0].length, e); if (/^ a $/.test(telo)) telo = s.slice(per[n + 1].index + per[n + 1][0].length, per[n + 2]?.index ?? s.length); obd.push({ p, telo: telo.split(/Kontakt na|Mimo stanovenou/)[0] }); });
    const res = [];
    for (const { p, telo } of obd) {
      const [d1, m1, d2, m2] = p[1] ? p.slice(1, 5).map(Number) : [1, 1, 31, 12]; if (m1 === 12 && m2 === 1) continue;
      const e = [];
      if (/pouze (na objednávku|po předchozím)/.test(telo)) e.push({ d: "1234567", sv: false, iv: [["00:00", "24:00", "req", "Jen na objednávku předem."]] });
      else {
        const na = telo.match(new RegExp(String.raw`\(proplavení ${H}[^)]*?do (\d{1,2}:\d\d)\)`)), ciste = telo.replace(/\([^)]*\)/g, " ");
        for (const x of ciste.matchAll(new RegExp(String.raw`(?:((?:pondělí|úterý|středa|čtvrtek|pátek|sobota|neděle|svátky)[\p{L}, ]*?) )?– ${H}(?: a ${H})?`, "gu"))) { const iv = [[hh(x[2]), hh(x[3]), "open"]]; if (x[4]) iv.push([hh(x[4]), hh(x[5]), "open"]); if (na) iv.push([hh(na[1]), hh(na[2]), "req", `Objednat do ${na[3]} na této komoře.`]); e.push({ ...(x[1] ? dny(x[1]) : { d: "1234567", sv: false }), iv }); }
      }
      if (!e.length) continue;
      for (const r of [-1, 0, 1, 2]) { const y = +dnes.slice(0, 4) + r, od = iso(y, m1, d1), do_ = iso(m2 < m1 ? y + 1 : y, m2, d2); if (do_ >= dnes) res.push({ od, do: do_, dny: e, p: 1 }); }
    }
    if (res.length) o[k.id] = res.sort((a, b) => a.od.localeCompare(b.od));
  });
  return o;
}
export async function komory(nacti, dnes, zaklad, stare) {
  const l = await nacti(LAVDIS), radky = new Map(l.split(/<tr[^>]*class="objectRow/).slice(1).map(radek).filter(Boolean).map((r) => [r.id, r]));
  if (radky.size < 45) throw new Error("LAVDIS vypsal jen " + radky.size + " komor, stránka se asi změnila.");
  for (const id of radky.keys()) if (!zaklad.some((k) => k.id === id)) console.warn("V LAVDISu je nová komora", id, "doplnit do komory-zaklad.json");
  let leto = {};
  try {
    const inf = seznam(await nacti(SPS + "?typ=i"));
    for (const v of ["labské", "vltavské"]) { const x = inf.find((q) => q.nazev.startsWith(`o proplavování plavebními komorami na ${v}`)); if (x) Object.assign(leto, letni(cisty(await nacti(`${SPS}predpis.php?typ=i&id=${x.id}`)), zaklad.filter((k) => k.v === (v === "labské" ? "L" : "V")), dnes)); }
  } catch (e) { console.warn("Letní doba:", e.message); }
  const rezimy = {}, out = [], konec = plus(dnes, 420); let bez = 0;
  for (const k of zaklad) {
    const r = radky.get(k.id) || stare?.komory.find((x) => x.id === k.id) || {};
    let d = []; try { d = doba(await nacti(`${LAVDIS}/13730000${k.id}`)); } catch (e) { console.warn("Komora", k.n, e.message); }
    if (!d.length) { d = (stare?.rezimy[k.id] || []).filter((x) => !x.p); bez++; }
    // kde LAVDIS končí, naváže letní doba z informace úřadu; mezi obdobími je mimo sezónu
    const posl = d.map((x) => x.do).sort().at(-1) || plus(dnes, -1);
    for (const x of leto[k.id] || []) if (x.do > posl && x.od < konec) d.push({ ...x, od: x.od > posl ? x.od : plus(posl, 1) });
    if (leto[k.id]) { let c = posl; for (const x of d.filter((q) => q.p).sort((a, b) => a.od.localeCompare(b.od))) { if (x.od > plus(c, 7)) d.push({ od: plus(c, 1), do: plus(x.od, -1), dny: [{ d: "1234567", sv: false, iv: [] }], p: 1 }); if (x.do > c) c = x.do; } }
    rezimy[k.id] = d.sort((a, b) => a.od.localeCompare(b.od)); const { sps, ...cist } = k;
    out.push({ ...cist, ...Object.fromEntries(Object.entries({ tel: r.tel?.length ? r.tel : undefined, vhf: r.vhf, lod: r.lod, ponor: r.ponor, isrs: r.isrs }).filter(([, x]) => x)), rez: k.id });
  }
  if (bez > 10) throw new Error("U " + bez + " komor se nepřečetla provozní doba.");
  return { stav: dnes, zdroj: "LAVDIS a Státní plavební správa", rezimy, komory: out };
}
