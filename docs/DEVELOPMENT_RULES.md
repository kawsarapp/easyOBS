# Development Guidelines (`DEVELOPMENT_RULES.md`)

Coding conventions, cross-platform rules, and documentation practices for **easyOBS**.

---

## 1. Fresh & Modular Code Standards
1. **Strict TypeScript Everywhere:** `"strict": true`, no implicit `any`, no unchecked JSON parsing (always validate external/WS/DB payloads with Zod).
2. **Pure Domain Logic Separation:** Keep business logic (e.g., Preview/On-Air state transitions, Cricket/Football scoring math, Ad scheduler intervals, RSS parsing) in pure TypeScript modules decoupled from React UI and Fastify HTTP so they are 100% unit-testable.
3. **No Monolithic Files:** Keep components and handlers focused and modular; split any feature domain into its own package/module under `packages/plugins/`.
4. **Zero Hardcoded Strings for Paths/Ports/Secrets:** Use centralized config & environment loaders with safe defaults.
5. **Performance Discipline for Overlays:**
   - Never trigger full-page reloads for live updates.
   - Animate only GPU-composited CSS properties (`transform`, `opacity`).
   - Always clean up timers, `requestAnimationFrame`, WebSocket listeners, and `URL.createObjectURL` handles to guarantee 24h zero-leak stability.

---

## 2. Mandatory Windows & Linux Cross-Platform Checklist
Before marking any task complete, verify:
- [ ] **Paths:** Always use `path.join` / `path.resolve`; never hardcode `/` or `\` or `C:\` or `/home/...`.
- [ ] **OBS Integration:** Always go through `osAdapter` supporting Windows (`%APPDATA%\obs-studio`) and Linux (`~/.config/obs-studio` + Flatpak `~/.var/app/com.obsproject.Studio/config/obs-studio`).
- [ ] **Shell/Spawn Calls:** Never invoke bash-only or PowerShell-only syntax inside core runtime code; use Node `child_process.spawn` with argument arrays (`shell: false`).
- [ ] **Fonts:** Never assume system-installed Bangla fonts exist on Windows or Linux; always load from bundled `assets/fonts/` (or user-uploaded fonts).
- [ ] **Case Sensitivity:** Linux filesystems are case-sensitive while Windows is not—match exact filename casing in every `import` and asset URL.
- [ ] **Line Endings:** Enforce LF (`\n`) via `.gitattributes` across all source files.

---

## 3. Mandatory Documentation & Upgrade-Note Protocol
**No feature or phase is considered complete until its documentation is updated.** For every feature/milestone:

1. **Feature Registry (`docs/FEATURES.md`):** Update the feature's status (`[~]` when starting, `[x]` only after tests & verification pass).
2. **Work Log (`docs/WORKLOG.md`):** Add a dated entry listing what was built, key technical decisions, commands/tests verified, and any known limitations.
3. **Upgrade Notes (`docs/UPGRADE_NOTES.md`):** Record any new config options, SQLite migrations (`migrations/NNN_*.sql`), JSON schema version bumps, new dependencies, or upgrade steps.
4. **Module Documentation (`docs/modules/<module>.md`):** Maintain a dedicated technical note for each module explaining its architecture, API/WS events, OBS setup notes, and how to extend it later.
5. **Release Changelog (`CHANGELOG.md`):** Summarize user-facing additions, fixes, and changes under `[Unreleased]` (moved to versioned headers on release).

---

## 4. Verification Before Done
- Unit tests (`npm test`) pass cleanly.
- Type check (`npm run typecheck`) and production build (`npm run build`) pass with zero errors.
- Overlay changes are verified visually (both `16:9` and `9:16`, Bangla & English text, zero console errors).
- Cross-platform checks (Windows + Linux path/adapter tests) pass.
