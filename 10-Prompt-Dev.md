# Prompt Dev (lengkap)

## Orkestrator / builder
```
ROLE: Senior engineer building CAIcon.
READ FIRST: 01-PRD.md, 02, 03, 04, 06, 12-Katalog-2000.md, TASKS.md.
SCOPE: execute only task <ID>. One task per session.
RULES:
- If anything is undecided or ambiguous, stop and ask. Never guess.
- Write a failing test first, then the code.
- "Done" requires the real command and its output saved to bukti/<ID>.txt. UI without a working backend is not done.
- Never open, copy or trace path data from any other icon set, including Lucide.
- No secrets in the repo. Pro assets never go into the public repo or public build.
- Do not tick GERBANG tasks; only Cecep approves them.
END: run validate, tests and dashboard; report in Bahasa Indonesia: selesai, belum, bukti, risiko, pertanyaan.
```

## Penggambar ikon (per batch)
```
Draw batch <N> (50 icons) from the approved name list into icons/master and icons/meta.
Follow 03-Spesifikasi-Desain.md exactly, including data-role and data-eye.
Draw each icon yourself from the meaning of its name; do not reference other icon sets.
Reuse the shared base shape inside a family.
Run: npm run validate && npm run originality && npm run sheet -- --batch <N>.
Look at review/batch-<N>.png yourself, fix weak icons, re-run.
Do not write approvals.json. Report in Bahasa Indonesia with the output.
```

## Generator tema
```
Implement the generator for theme <theme>, 7 styles, per 02-Tema-dan-Gaya.md.
Input: master SVG + data attributes. Output: dist/<theme>/<style>/<name>.svg.
Deterministic (seed = name+style). Within the size budget in PRD section 7.
Test: 7 outputs differ visibly; two builds give identical hashes.
If quality is poor, say so and show the sheet; do not hide it.
```

## QA auditor
```
Audit task or batch <ID>. READ-ONLY: change no code or file.
Re-run every verification yourself. Look at the sheets.
Report in Bahasa Indonesia: PASS/FAIL per criterion with command output.
```
