// Spouští GitHub několikrát denně. Když se něco nepovede přečíst, starý soubor zůstane beze změny a GitHub pošle e-mail.
import { readFile, writeFile } from "node:fs/promises";
import { zpravy, prutoky } from "./cteni.mjs";
import { omezeni } from "./euris.mjs";
import { komory } from "./komory.mjs";
const json = async (f) => JSON.parse(await readFile(f, "utf8")), uloz = (f, x) => writeFile(f, JSON.stringify(x, null, 1) + "\n");
const nacti = async (u, accept = "*/*") => { for (let i = 0; ; i++) try { const r = await fetch(u, { headers: { "user-agent": "PoProudu.cz (info@poproudu.cz)", accept }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return await r.text(); } catch (e) { if (i >= 2) throw e; await new Promise((ok) => setTimeout(ok, 5000)); } };
const dnes = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
let chyba = false;
const stare = async (f) => json(f).catch(() => null);
// ruční základ komor (souřadnice, názvy); když tu ještě není, vezme se jednou z webu a uloží
let zaklad = (await stare("komory-zaklad.json"))?.komory;
if (!zaklad) { zaklad = JSON.parse(await nacti("https://poproudu-159d0.web.app/locks.json")).komory.map(({ x, rez, ...k }) => k); await uloz("komory-zaklad.json", { komory: zaklad }); }
for (const k of zaklad) k.sps = { "50": "Hněvkovice (plavební komora vodního díla)", "47": "Hněvkovice (plavební komora na jezu)", "60": "Lodní výtah Orlík", "59": "Vlek Slapy" }[k.id];
for (const [f, prace] of [
  ["zpravy.json", async () => zpravy(nacti, dnes, await json("vlastni.json"), zaklad)],
  ["prutoky.json", async () => prutoky(nacti, await json("prutoky.json"))],
  ["komory.json", async () => komory(nacti, dnes, zaklad, await stare("komory.json"))],
  ["omezeni.json", async () => omezeni(nacti, dnes, (await stare("komory.json"))?.komory || zaklad)],
]) try { await uloz(f, await prace()); console.log("Hotovo:", f); } catch (e) { chyba = true; console.error("CHYBA", f, e); }
process.exitCode = chyba ? 1 : 0;
