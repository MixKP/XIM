---
title: Software Configuration Management (SCM), Release Discipline & Software Maintenance
category: workflow
tags:
  [
    maintenance,
    scm,
    configuration-management,
    baseline,
    change-control,
    semver,
    breaking-changes,
    corrective,
    adaptive,
    perfective,
    preventive,
    reverse-engineering,
    re-engineering,
    lehmans-laws,
  ]
summary: Manage long-lived software evolution with SCM Baselines and Change Control, the 4 IEEE 14764 Maintenance Types (Corrective, Adaptive, Perfective, Preventive), Legacy Reverse Engineering via xim arch import, Lehman's Laws (Belady-Lehman effort), and SemVer 2.0.0 Expand-and-Contract migrations.
isCore: false
patterns:
  - patternName: 4-Category Software Maintenance Strategy (Corrective, Adaptive, Perfective, Preventive)
    classification: SCM & Maintenance Practice
    problemSignals:
      [
        corrective adaptive perfective preventive software maintenance types,
        post delivery software maintenance,
        maintenance classification,
        reactive bug fix vs proactive refactoring,
        os runtime or dependency migration,
      ]
    whenToUse: Classify every post-delivery modification into Corrective (fix/* reactive defect repair with regression test first), Adaptive (build|ci|chore/* external runtime/OS/API compatibility), Perfective (feat|perf/* capability or measured performance upgrade), or Preventive (refactor|test|docs/* proactive complexity paydown) so each change follows its exact verification and release discipline.
    stopRule: Never mix Preventive structural cleanup with Corrective bug fixes or Perfective features inside a single commit—land them as separate verified commits.
  - patternName: Legacy Reverse Engineering & Re-engineering Pipeline (xim arch import -> Characterization -> Forward Slice)
    classification: SCM & Maintenance Practice
    problemSignals:
      [
        undocumented legacy codebase,
        reverse engineering,
        re-engineering,
        extract architecture from old source code,
        modernize legacy monolith,
        understand unfamiliar repository before editing,
      ]
    whenToUse: Modernizing or modifying an undocumented legacy repository—step backward first via Reverse Engineering (run xim arch import or xim_read_architecture with shouldAutoImportIfMissing=true to extract layers, modules, dependencies, and boundary violations), lock existing observable behavior with Characterization Tests, then Re-engineer incrementally via Strangler Fig forward slices.
    stopRule: Never launch a blind Big-Bang rewrite of undocumented production logic without first reverse-engineering its dependency graph and locking critical seams with Characterization Tests.
  - patternName: SCM Baselines, Formal Change Control & Impact Analysis
    classification: SCM & Maintenance Practice
    problemSignals:
      [
        scm baseline,
        change control,
        impact analysis,
        release tag,
        configuration item tracking,
        uncontrolled ad hoc production changes,
      ]
    whenToUse: Governing Configuration Items (source code, schemas, lockfiles, architecture diagrams, playbooks, and tests) across formal Baselines (dev integration baseline -> main tagged release baseline) via a 4-step Change Control loop (Change Request -> Impact Analysis -> Human Approval -> Verified Implementation & Audit).
    stopRule: Never allow unverified ad-hoc edits directly on protected release baselines (main or dev); every baseline transition must pass automated verification and human review.
  - patternName: Semantic Versioning (SemVer 2.0.0) & Expand-and-Contract Breaking Changes
    classification: SCM & Maintenance Practice
    problemSignals:
      [
        semantic versioning,
        semver major minor patch,
        breaking api migration,
        backward incompatible schema change,
        deprecating public cli flag or endpoint,
      ]
    whenToUse: Evolving public libraries, CLIs, schemas, or APIs—bump MAJOR on breaking changes (! or BREAKING CHANGE footer), MINOR on backward-compatible features, PATCH on backward-compatible fixes/perf/build updates, and execute risky contract changes via Expand-and-Contract (add new contract -> dual-support & migrate consumers -> deprecate -> remove in next MAJOR).
    stopRule: Never delete or rename an existing public API field, CLI flag, or database column in a single step while active consumers still depend on it.
  - patternName: Lehman's Laws & Proactive Complexity Decay Prevention (Belady-Lehman Model)
    classification: SCM & Maintenance Practice
    problemSignals:
      [
        lehman laws,
        software evolution,
        rising complexity maintenance cost,
        code rot entropy over releases,
        belady lehman maintenance effort,
      ]
    whenToUse: Countering Lehman's 2nd Law (Law of Increasing Complexity) and 7th Law (Law of Declining Quality)—recognize that Belady-Lehman maintenance effort M = P + K * e^(c - d) grows exponentially as complexity (c) rises and team familiarity (d) falls, so budget continuous Preventive Maintenance, complexity bounds (xim check), and up-to-date visual architecture maps (xim arch).
    stopRule: Do not defer complexity paydown indefinitely until velocity collapses—keep every module within McCabe CC <= 20, Nesting <= 4, Params <= 5, and File <= 650 lines on every slice.
---

# Software Configuration Management (SCM), Release Discipline & Software Maintenance

Software spends the majority of its total lifecycle cost in **post-delivery maintenance and evolution**. Grounded in IEEE 14764 (Software Maintenance), IEEE SCM Baselines & Change Control, Lehman's Laws of Software Evolution, and Semantic Versioning 2.0.0, this playbook keeps long-lived systems healthy and predictable.

## 1. Software Configuration Management (SCM): Configuration Items, Baselines & Change Control

**SCM** controls every artifact that defines a reproducible software product (**Configuration Items / CIs**): source files, schemas, `package-lock.json`, playbooks, `docs/architecture.drawio`, tests, and CI workflows.

1. **Baselines:**
   - **`dev` (Integration Baseline):** Linear, rebase-merged history where all automated quality gates pass.
   - **`main` + `vMAJOR.MINOR.PATCH` Tags (Release Baseline):** Human-approved, immutable production milestones.
2. **4-Step Change Control Process:**
   - **Change Request (CR):** Clear requirement, bug report, or maintenance intent.
   - **Impact Analysis:** Identify affected modules (`xim arch`), SemVer bump (`gitCommitService.classifyMaintenanceAndSemver`), security boundaries, and downstream consumers.
   - **Approval Gate:** Routine non-breaking slices integrate to `dev` via automated gates; breaking changes and `dev -> main` releases require explicit human approval.
   - **Verified Implementation & Audit:** Commit via Conventional Commits (`xim commit`), rebase-merge cleanly (`xim merge`), and verify zero regressions.

## 2. The 4 Types of Software Maintenance (IEEE 14764)

| Maintenance Category | Nature    | Trigger                                                   | Branch Prefix                    | Mandatory Discipline                                           |
| :------------------- | :-------- | :-------------------------------------------------------- | :------------------------------- | :------------------------------------------------------------- |
| **Corrective**       | Reactive  | Production bugs, crashes, or defect reports               | `fix/*`                          | Reproduce defect in a failing regression test first (**RED**)  |
| **Adaptive**         | Reactive  | OS, runtime, cloud, dependency, or regulatory API changes | `build/*`, `ci/*`, `chore/*`     | Update lockfiles, run compatibility & smoke verification       |
| **Perfective**       | Proactive | New user features, UX refinements, or latency gains       | `feat/*`, `perf/*`               | Full TDD + measurable before/after benchmark for `perf/*`      |
| **Preventive**       | Proactive | Latent faults, complexity hotspots, or test/doc decay     | `refactor/*`, `test/*`, `docs/*` | Zero behavioral change per refactor commit; full regression OK |

## 3. Legacy Reverse Engineering & Software Re-engineering Pipeline

When inheriting or modernizing an undocumented legacy codebase, follow **Reverse Engineering -> Restructuring -> Forward Engineering**:

1. **Reverse Engineering (Understand Before Editing):** Run **`xim arch import`** (or `xim_read_architecture({ shouldAutoImportIfMissing: true })`) to extract layers, components, dependency edges, Clean Architecture inversions, DFD violations, ADP cycles, and Fan-Out hotspots directly from existing code.
2. **Lock Observable Behavior:** Write **Characterization Tests** (`technical-debt-management`) around the exact seams being changed.
3. **Re-engineer Incrementally:** Restructure internal modules and replace legacy subsystems one verified seam at a time via **Strangler Fig** or **Branch by Abstraction**—never an untested Big-Bang rewrite.

## 4. Lehman's Laws of Software Evolution & Belady-Lehman Effort Model

- **Law 1 (Continuing Change):** Real-world software must evolve continuously or become progressively less useful.
- **Law 2 (Increasing Complexity):** As a system evolves, its complexity increases unless active **Preventive Maintenance** reduces it.
- **Law 7 (Declining Quality):** Perceived quality degrades unless continuously adapted to changing operational environments.
- **Belady-Lehman Maintenance Effort Model:** $M = P + K e^{(c - d)}$
  - $P$ = productive work, $K$ = empirical constant, $c$ = structural complexity, $d$ = developer familiarity.
  - **Key Engineering Lesson:** Because effort grows **exponentially** with $(c - d)$, keeping complexity $c$ bounded (`xim check`: `CC <= 20`, `Nesting <= 4`, `Params <= 5`) and keeping familiarity $d$ high (`xim arch` visual maps + self-documenting code) prevents exponential maintenance collapse.

## 5. Semantic Versioning (SemVer 2.0.0) & Expand-and-Contract Breaking Changes

- **`MAJOR` (`X.0.0`):** Breaking public API, CLI, or schema change (`!` or `BREAKING CHANGE:` footer) — requires human Change Control approval + migration guide.
- **`MINOR` (`0.Y.0`):** Backward-compatible new capability (`feat`).
- **`PATCH` (`0.0.Z`):** Backward-compatible bug fix (`fix`), performance win (`perf`), or runtime/build update (`build`).
- **Expand-and-Contract Pattern:** When changing a live contract, (1) **Expand** by adding the new field/endpoint alongside the old one, (2) **Migrate** all callers and emit deprecation notices, (3) **Contract** by removing the deprecated path in the next `MAJOR` release.
