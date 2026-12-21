# Data pro PoProudu.cz

Úloha na GitHubu šestkrát denně stáhne veřejná data a uloží je sem, odkud si je bere web:

- `zpravy.json` opatření a informace Státní plavební správy
- `prutoky.json` průtoky a vodní stavy ČHMÚ
- `komory.json` plavební komory z LAVDISu (telefony, rozměry, provozní doba), letní doba z informací Státní plavební správy
- `omezeni.json` uzavírky a omezení po komorách a říčních kilometrech. API/Service NtS v3 incorporated from EuRIS (eurisportal.eu)

`komory-zaklad.json` je ruční základ (souřadnice, názvy). Vlastní zprávu lze přidat do `vlastni.json` (stejná pole jako v `zpravy.json`). Po dni `do` zpráva sama zmizí.
