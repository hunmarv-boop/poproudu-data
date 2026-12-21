// Spouští GitHub několikrát denně. Když se něco nepovede přečíst, starý soubor zůstane beze změny a GitHub pošle e-mail.
import { readFile, writeFile } from "node:fs/promises";
import { zpravy, prutoky } from "./cteni.mjs";
const json = async (f) => JSON.parse(await readFile(f, "utf8")), uloz = (f, x) => writeFile(f, JSON.stringify(x, null, 1) + "\n");
const nacti = async (u) => { for (let i = 0; ; i++) try { const r = await fetch(u, { headers: { "user-agent": "PoProudu.cz (info@poproudu.cz)" }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return await r.text(); } catch (e) { if (i >= 2) throw e; await new Promise((ok) => setTimeout(ok, 5000)); } };
const dnes = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
let chyba = false;
for (const [f, prace] of [["zpravy.json", async () => zpravy(nacti, dnes, await json("vlastni.json"))], ["prutoky.json", async () => prutoky(nacti, await json("prutoky.json"))]]) try { await uloz(f, await prace()); console.log("Hotovo:", f); } catch (e) { chyba = true; console.error("CHYBA", f, e); }
process.exitCode = chyba ? 1 : 0;
