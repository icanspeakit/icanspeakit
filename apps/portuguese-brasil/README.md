# icanspeak Portuguese — Brazilian site

<https://icanspeak.it/portugues-brasil/> is **not a separate course**. It is `apps/portuguese`
built a second time with `ICANSPEAK_VARIETY=pt-BR`. This folder only holds the build call
(`build.mjs`) and the Worker (`wrangler.jsonc`), so every change to the Portuguese course ships
to both sites.

What the switch changes (all in `apps/portuguese`):

- `src/course/config.js`: base `/portugues-brasil`, locale `pt-BR`, the header pill, title and
  description. `src/lib/variety.js`: `BRAZIL_MODE` is on, so the verb tables hide *vós* and the
  helpers (`textFor`, `skippedFor`) read the `ptBR` fields.
- `src/integrations/brazil-variety.mjs`: applies the `ptBR` notes of the data at build time
  (Brazilian word or phrase in, Portugal-only items out, the note added to the explanation),
  tags Portuguese text `pt-BR` (browser voices, spell check, LanguageTool), rewrites the base in
  `_headers` / `robots.txt`, and sets the few interface strings that name the variety.
- `src/pages/[id].astro`: a grammar topic shows its `ptBR` note as an "In Brazil" banner.

Content stays written for Portugal. Where Brazil differs and nobody wrote a `ptBR` note yet, the
Brazilian site shows the Portugal form: the fix is a `ptBR` note in the data
(`docs/content-plan.md` §1.5, checked by `pnpm --dir ../portuguese check:variety`).

## Build and deploy

```sh
pnpm --dir apps/portuguese-brasil build     # → apps/portuguese/dist-brasil, then the leak and base checks
pnpm --dir apps/portuguese-brasil cf:preview
pnpm --dir apps/portuguese-brasil deploy    # guarded deploy (scripts/deploy.mjs); first time: -- --bootstrap
```

The deploy guard checks this folder **and** `apps/portuguese` for uncommitted files
(`icanspeak.sources` in `package.json`). Deploy the Worker before the hub, so the hub's card never
links to a 404.
