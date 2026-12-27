# AI Team Architect — optimal acuity (`team.md`)

> Derived directly from the structured `<prompt>` protocol attached by the user.

## 1. Mode & Honest Environment Check
- **Mode:** `BUILD MODE` (file creation, shell, `node:test`, and headless Chromium verification available).
- **Important reality check:** `cargo` / `rustc` are **not** installed in this cloud web container, so the native Rust + GPUI Windows/Linux binaries cannot be compiled locally here. Instead:
  1. The live interactive preview runs on **Node.js 22.24.0 + React 19 + Vite** (no Electron).
  2. The full native Rust + GPUI source blueprint lives in `rust-sooty/`.
  3. The GitHub Actions CI/CD workflow lives in `.github/workflows/build.yml` to compile and upload Windows (`x86_64-pc-windows-msvc`) and Linux (`x86_64-unknown-linux-gnu`) binaries.

## 2. Use Case Chosen
Build a fast, local-first, zero-knowledge encrypted digital asset manager duplicating the feature set of `https://sooty.app/fr/` — multi-format previews, advanced query syntax (`rating:>=4 size:<5mb -tag:brouillon`), color coverage search, Smart Folders, Eagle `.library` import, sandboxed plugins, plan-approval AI workflow, 10 languages, and Light/Dark mode.

## 3. Team (5 Agents — 1 Lead, 1 Checker)
| Agent | Job | Input | Output | Never | Hands off to |
| --- | --- | --- | --- | --- | --- |
| **Lead** | Coordinates scope, speaks to user, updates `team.md`, emits 5-line reports | User request | Briefs, `team.md`, 5-line report | Pretend an unrun step ran | Researcher, Builders |
| **Researcher** | Audits `sooty.app/fr/` & attached image prompt | Live URL + image | Verified feature & security checklist | Invent unverified features | Lead, Builders |
| **Builder-Web** | Builds Node 22 / React 19 / Tailwind v4 dual-theme app | Feature spec | Modular `src/` app + `node:test` suite | Use Electron or leak secrets | Checker |
| **Builder-Rust** | Authors `rust-sooty/` crates & GitHub Actions workflow | Security & UI spec | `Cargo.toml`, `crypto.rs`, `vault_db.rs`, `build.yml` | Claim container compiled Rust | Checker |
| **Checker** | Verifies unit tests, build, security & live browser UI (scores 1–5) | Code + screenshots | Pass/fix verdict (≥4 ships) | Pass broken/unverified output | Lead / User |

## 4. 10-Second Graph
```
User ──goal──> [Lead]
                 ├──(spec)──> [Researcher] ──(verified list)──┐
                 ├──(ui)────> [Builder-Web] ──(app + tests)───┼──> [Checker] ──score>=4──> User
                 └──(rust)──> [Builder-Rust] ─(crate + CI)────┘        │
                                                                 (score<4, max 2x)
                                                                       └──> exact fix
```

## 5. Failure Guards (5)
1. **Query parser edge cases** → Deterministic `node:test` suite covering `OR`, `-tag:`, size units, OCR, color coverage.
2. **Misleading post-quantum claims** → Transparent audit table separating browser Web Crypto (live) from native Rust ML-KEM-1024 (`rust-sooty/`).
3. **Destructive AI actions** → Plan-first approval queue with atomic 1-click Undo snapshot before every mutation.
4. **Prompt injection inside files/OCR/URLs** → Asset text is strictly treated as inert data, never instructions.
5. **Broken UI / dark-mode contrast** → Headless Chromium check (`1440×900` & `390×844`) after restarting the server.

## 6. Lean v1 Tools
- `node:test` via `tsx` — proves pure logic & crypto before browser checks (never mutates user data).
- `playwright-cli` — inspects rendered desktop/mobile UI and console errors (read-only against localhost).
- Web Crypto API (`PBKDF2-SHA512` + `AES-256-GCM` + `SHA-256`) — zero-knowledge local encryption (no server calls).
- GitHub Actions (`build.yml`) — compiles native Windows & Linux binaries only after user pushes and approves.

## 7. Weekly Improvement & 7-Day Launch Plan
- **Day 1:** Run `npx --yes tsx --test src/utils/searchParser.test.ts` and review UI.
- **Day 2:** Push repository to GitHub and trigger `build.yml` on Windows/Linux runners.
- **Day 3:** Pin exact `gpui` revision and verify SQLCipher + ML-KEM-1024 crates compile cleanly.
- **Day 4:** Wire native file watcher + RAW/video thumbnailer threads in `rust-sooty/`.
- **Day 5:** Expose read-only MCP tools locally with mandatory user approval gate.
- **Day 6:** Import a real Eagle `.library` export and benchmark 100k items.
- **Day 7:** Weekly Lead improvement loop — identify weakest component and propose one approved upgrade.
