// Spouští GitHub několikrát denně. Když se něco nepovede přečíst, starý soubor zůstane beze změny.
// Občasný výpadek cizího serveru nevadí. Úloha skončí chybou (a GitHub pošle e-mail), až když jsou data starší než dva dny.
import { readFile, writeFile } from "node:fs/promises";
import { zpravy, prutoky } from "./cteni.mjs";
import { omezeni } from "./euris.mjs";
import { komory } from "./komory.mjs";
const json = async (f) => JSON.parse(await readFile(f, "utf8")), uloz = (f, x) => writeFile(f, JSON.stringify(x, null, 1) + "\n");
const pauza = (ms) => new Promise((ok) => setTimeout(ok, ms)), mrtvy = new Set();
const nacti = async (u, accept = "*/*") => {
  const h = new URL(u).host; await pauza(200);
  for (let i = 0; ; i++) try { const r = await fetch(u, { headers: { "user-agent": "PoProudu.cz (info@poproudu.cz)", accept }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); mrtvy.delete(h); return await r.text(); }
  catch (e) { if (i >= (mrtvy.has(h) ? 0 : 3)) { mrtvy.add(h); throw e; } await pauza(20000 * (i + 1)); }
};
const dnes = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
let chyba = false;
const stari = async (f) => { const x = await json(f).catch(() => ({})), d = Date.parse(x.aktualizace || x.stav); return d ? (Date.now() - d) / 864e5 : 99; };
const stare = async (f) => json(f).catch(() => null);
// ruční základ komor (souřadnice, názvy); když tu ještě není, vezme se jednou z webu a uloží
let zaklad = (await stare("komory-zaklad.json"))?.komory;
if (!zaklad) { zaklad = JSON.parse(await nacti("https://poproudu-159d0.web.app/locks.json")).komory.map(({ x, rez, ...k }) => k); await uloz("komory-zaklad.json", { komory: zaklad }); }
for (const k of zaklad) k.sps = { "50": "Hněvkovice (plavební komora vodního díla)", "47": "Hněvkovice (plavební komora na jezu)", "60": "Lodní výtah Orlík", "59": "Vlek Slapy" }[k.id];
for (const [f, prace] of [
  ["zpravy.json", async () => zpravy(nacti, dnes, await json("vlastni.json"), zaklad)],
  ["prutoky.json", async () => prutoky(nacti, await json("prutoky.json"))],
  ["komory.json", async () => { const s = await stare("komory.json"); return s?.stav === dnes ? s : komory(nacti, dnes, zaklad, s); }]   /* stačí jednou denně */,
  ["omezeni.json", async () => omezeni(nacti, dnes, (await stare("komory.json"))?.komory || zaklad)],
]) try { await uloz(f, await prace()); console.log("Hotovo:", f); } catch (e) { const d = await stari(f); if (d > 2.5) chyba = true; console.error(d > 2.5 ? "CHYBA" : "Příště to zkusím znovu", f, `data stará ${d.toFixed(1)} dne`, e); }
process.exitCode = chyba ? 1 : 0;
