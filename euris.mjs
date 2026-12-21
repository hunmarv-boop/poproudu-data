// Uzavírky a omezení z evropského portálu EuRIS (zprávy vůdcům plavidel, vydává je LAVDIS). API je veřejné, bez klíče:
// https://developer.eurisportal.eu/docs/entities/nts/v3 – podmínkou je uvést zdroj.
const API = "https://www.eurisportal.eu/api/v3/nts";
const VODA = { "01": "L", "02": "V", "07": "B" };
const NEJDE = new Set(["OBSTRU", "NOSERV"]), VYNECHAT = new Set(["CONBRE", "CONLEN", "NOLIM", "INFSER", "REPARK"]);   // rozměry sestav se malých lodí netýkají
const jedno = (x, t) => x.match(new RegExp(`<(?:\\w+:)?${t}>([\\s\\S]*?)</(?:\\w+:)?${t}>`))?.[1].trim() ?? "";
const vse = (x, t) => [...x.matchAll(new RegExp(`<(?:\\w+:)?${t}>([\\s\\S]*?)</(?:\\w+:)?${t}>`, "g"))].map((m) => m[1]);
const txt = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const cesky = (s) => txt(s).split(/ \/ | (?=(?:Niedrige|Geringe|Mittlere|Mäßige|Hohe|Extreme|Minor|Moderate|Low|High)\b)/)[0];

export function zprava(x, xml, komory) {          // jeden záznam → seznam úseků a komor
  if (jedno(xml, "subject_code") === "CANCEL") return [];
  const out = [], spis = vse(xml, "communication").map((c) => txt(jedno(c, "number"))).map((u) => u.match(/predpis(?:y\/)?(?:\.php|\/pdf\.php|y\/predpis\.php)?.*?typ=(\w+)&id=(\d+)/)).find(Boolean);
  const vydano = x.dateIssue.slice(0, 10), do_ = x.dateEnd.slice(0, 10), serie = +x.number.split("/")[2];
  const denne = serie >= 3 && (Date.parse(do_) - Date.parse(vydano)) / 864e5 <= 4;   // úřad zprávu každý den prodlužuje
  const spolecne = { c: x.number, od: x.dateStart.slice(0, 10), do: do_, duvod: jedno(xml, "reason_code"), text: cesky(jedno(xml, "contents")), sps: spis ? `${spis[1]}-${spis[2]}` : "", denne, url: `https://www.eurisportal.eu/nts?ntsnumber=${encodeURIComponent(x.number)}&organisation=${encodeURIComponent(x.organisation)}&messagetype=1` };
  for (const druh of ["object", "fairway_section"]) for (const g of vse(xml, druh)) {
    const geo = jedno(g, "geo_object"), ids = vse(geo, "id").map((s) => s.trim()), v = VODA[ids[0]?.slice(5, 7)]; if (!v) continue;
    const typ = jedno(geo, "type_code"), km = ids.map((i) => +i.slice(-5) / 10).map((q) => (v === "B" && q > 60 ? Math.round((q - 111.75) * 10) / 10 : q)), kody = new Map();
    for (const l of vse(g, "limitation")) {
      const kod = jedno(l, "limitation_code"); if (!kod || VYNECHAT.has(kod)) continue;
      const p = vse(l, "limitation_period").map((q) => ({ od: jedno(q, "date_start").slice(0, 10), do: jedno(q, "date_end").slice(0, 10), h1: jedno(q, "time_start").slice(0, 5), h2: jedno(q, "time_end").slice(0, 5) }))[0] || { od: spolecne.od, do: do_ };
      const cm = { cm: 1, m: 100, dm: 10 }[jedno(l, "unit")] * parseFloat(jedno(l, "value")) || null;
      (kody.get(kod) || kody.set(kod, []).get(kod)).push({ od: p.od, do: p.do, cm, smer: { UPS: "proti", DWN: "po" }[jedno(l, "direction_code")] || "", h: p.od === p.do && p.h1 && !(p.h1 === "00:00" && p.h2 >= "23:5") ? [p.h1, p.h2] : null });
    }
    for (const [kod, h] of kody) {
      const z = { ...spolecne, v, kod, nejde: NEJDE.has(kod), a: Math.min(...km), b: Math.max(...km) };
      if (kod === "CAUTIO" && /nebezpečí/i.test(z.text) && /níz|niz/i.test(z.text)) continue;               // slabý vítr
      if (h.some((q) => q.cm)) z.hodnoty = h.map(({ od, do: d, cm, smer }) => ({ od, do: d, cm, smer }));
      else if (h.length === 1 && h[0].h && spolecne.od === do_) z.hod = h[0].h;
      if (typ === "LKB" || typ === "LKC") {
        const isrs = ids[0], k = komory.find((q) => q.isrs?.includes(isrs)) || komory.filter((q) => q.v === v).map((q) => ({ q, d: Math.abs(q.km - km[0]) })).filter((q) => q.d < 0.4).sort((p, q) => p.d - q.d)[0]?.q;
        if (k) Object.assign(z, { kom: [k.id], cast: isrs, jedna: (k.isrs?.length || 1) > 1 && k.isrs.includes(isrs), a: k.km, b: k.km });
      } else if (druh === "fairway_section" && z.nejde) z.kom = komory.filter((q) => q.v === v && q.km > z.a - 0.25 && q.km < z.b + 0.25).map((q) => q.id);
      out.push(z);
    }
  }
  return out;
}
export async function omezeni(nacti, dnes, komory) {
  const m = new Map();
  let u = `${API}?$filter=${encodeURIComponent("countryCode eq 'CZ'")}&$orderby=number`;
  for (let i = 0; u && i < 40; i++) { const j = JSON.parse(await nacti(u, "application/json")); for (const x of j.items) m.set(x.headerId + "_" + x.sectionId, x); u = j.nextPageLink?.replace(":443/", "/"); }
  if (m.size < 5) throw new Error("EuRIS vrátil jen " + m.size + " českých zpráv.");
  const o = []; let chyb = 0, n = 0;
  for (const [id, x] of m) if (x.messageType === 1 && x.dateEnd.slice(0, 10) >= dnes) { n++; try { o.push(...zprava(x, await nacti(`${API}/${id}`, "application/xml"), komory)); } catch (e) { chyb++; console.warn("EuRIS", x.number, e.message); } }
  if (chyb) throw new Error(`Z ${n} zpráv EuRIS se nepřečetlo ${chyb}.`);
  const videno = new Set(), vysl = o.filter((z) => { const k = JSON.stringify([z.v, z.a, z.b, z.kod, z.od, z.do, z.kom, z.cast]); return videno.has(k) ? false : videno.add(k); });
  return { aktualizace: new Date().toISOString(), zdroj: "API/Service NtS v3 incorporated from EuRIS (eurisportal.eu)", omezeni: vysl.sort((a, b) => a.v.localeCompare(b.v) || a.a - b.a) };
}
