# Stand-In

A short, first-person story game for the browser. You are the you who walked out at seventeen, standing in for one day in the life of the you who went back inside.

**Play:** https://tomsteuten.github.io/standin/ (desktop or phone)

**Where it's going:** https://tomsteuten.github.io/standin/?dollhouse, the house as rooms you turn in your hands, with no walking. The morning (the kitchen) and the evening (the verandah) are built.

- Design: [`docs/design.md`](docs/design.md) · Roadmap: [`docs/roadmap.md`](docs/roadmap.md) · Working rules: [`CLAUDE.md`](CLAUDE.md)
- Built with Three.js + TypeScript + Vite. Every model is a Python script for headless Blender (`tools/blender/`), with its lighting baked in Cycles.

```sh
npm ci
npm run dev
```
