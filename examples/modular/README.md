# CLAUD-IA Modular Avatar (sperimentale, separato da Roots)

Prova tecnica della modularità: un solo scheletro, rig facciale a morph ARKit, capi intercambiabili,
le stesse animazioni prima e dopo ogni cambio, la stessa regia di Roots. Roots non importa nulla di questa cartella.

**Stato (21/12/2026):** su decisione di Gabriele il manichino procedurale (`body/`, `wardrobe/garments.ts`,
`wardrobe/hair.ts`) è CONGELATO: è solo un segnaposto tecnico e non va perfezionato. Il personaggio vero sarà un
asset professionale (vedi lo studio di fattibilità) che rispetta `rig/contract.ts` e sostituisce il manichino.

Riutilizzabile così com'è:

| Parte | File | Cosa fa |
| --- | --- | --- |
| Contratto | `rig/contract.ts` | nomi delle ossa (convenzione Mixamo), 22 morph ARKit, visemi per il labiale, `checkContract()` |
| Movimento | `tools/modular/estrai_movimento.py` → `motion/data/*.json` | volto (blendshape ARKit) e corpo (33 punti) dalle 7 clip approvate, in locale |
| Retargeting | `motion/retarget.ts` | rotazioni rispetto alla posa master, valide per qualsiasi corpo con lo stesso contratto |
| Animatore | `motion/animator.ts` | clip + dissolvenze + respiro, apertura mani, molla dei capelli |
| Regia | `direction/Avatar3DHost.ts` | soddisfa `RegiaHost`: la `Regia` di Roots guida il 3D senza modifiche |
| Personalizzazione | `config/aspetto.ts` | configurazione JSON validata, palette, preset per stagione (da `season.ts` di Roots) |
| Guardaroba | `wardrobe/wardrobe.ts` | monta e smonta per slot, ricostruisce solo ciò che cambia |

Prova: `npx vite build --config vite.modular.config.ts && npx vite preview --config vite.modular.config.ts --port 4175`.
