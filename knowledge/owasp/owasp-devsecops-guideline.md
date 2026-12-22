---
title: "OWASP DevSecOps Guideline (Shift-Left CI/CD Security, SAST/SCA/IaC/DAST, SBOM & Policy-as-Code)"
category: owasp
tags:
  [
    owasp,
    devsecops,
    cicd-security,
    sast,
    dast,
    sca,
    iac-security,
    container-security,
    sbom,
    slsa,
    policy-as-code,
    secret-scanning,
  ]
summary: Operationalize the OWASP DevSecOps Guideline across People, Process, and Governance—embedding pre-commit secret scanning, SAST, SCA, IaC/container hardening, CI expression-injection defense, SLSA/SBOM provenance, staging DAST/IAST/fuzzing, and policy-as-code gates.
isCore: false
patterns:
  - patternName: Shift-Left Pre-Commit Secret Scanning & IDE Security Guardrails
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        devsecops pre-commit secret scanning gitleaks hardcoded credentials leaked in git,
        shift-left local ide security linting before push,
        accidental env file or private key committed to repository,
      ]
    whenToUse: "Catch leaked credentials, private keys, and high-risk sinks locally before code reaches remote branches by combining fast pre-commit hooks (`xim check`, `xim scan`, Gitleaks) with strict compiler/linter rules in the IDE."
    stopRule: "Keep pre-commit hooks under a few seconds—run heavy container, DAST, and full SCA scans in CI rather than blocking local commits with slow pipelines."
  - patternName: CI Static Analysis (SAST) & Reachability-Aware Dependency Auditing (SCA)
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        devsecops pipeline sast static analysis codeql sonarqube semgrep,
        sca software composition analysis npm audit trivy vulnerable transitive dependency,
        untracked open source license or high severity cve in ci build,
      ]
    whenToUse: "Run automated SAST (`xim scan`, CodeQL, SonarQube/Semgrep) and SCA (`npm audit`, Trivy, Socket) on every pull request with strict CRITICAL/HIGH failure gates, prioritizing reachable vulnerabilities and zero-dependency reductions over blind ignore lists."
    stopRule: "Never silence failing SAST/SCA gates globally or leave unreviewed false positives piling up—tune rules explicitly and fix root causes."
  - patternName: Hardened Container Builds, IaC Misconfiguration Scanning & Non-Root Runtime
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        dockerfile user root privileged container latest base image tag,
        iac infrastructure as code terraform kubernetes helm misconfiguration scan,
        container image bloated with build tools or unpatched os packages,
      ]
    whenToUse: "Use multi-stage Docker builds with pinned version/digest base images (never `:latest` or remote `ADD http://`), drop root privileges (`USER node`, `privileged: false`, `allowPrivilegeEscalation: false`), remove package managers from runtime stages, and scan Dockerfiles/Terraform/K8s manifests with Trivy config + `xim scan`."
    stopRule: "Never run application containers as UID 0 root or deploy unvalidated IaC templates directly to production clusters."
  - patternName: GitHub Actions / CI Pipeline Hardening (Least-Privilege Permissions & Zero Expression Injection)
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        github actions permissions write-all pull_request_target untrusted checkout,
        github actions script expression injection github.event.pull_request.title in run,
        unpinned third party github action at main master branch,
      ]
    whenToUse: "Declare top-level `permissions: { contents: read }` in every workflow, grant write scopes only on the exact release job that needs them, pin third-party actions to immutable tags or commit SHAs, and pass untrusted `github.event.*` values through an `env:` binding instead of interpolating `${{ ... }}` directly inside `run:` shell commands."
    stopRule: "Never combine `pull_request_target` with checking out untrusted fork HEAD code or grant `permissions: write-all` across an entire CI workflow."
  - patternName: Software Supply Chain Provenance (SLSA, OIDC Signing & CycloneDX/SPDX SBOM)
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        devsecops sbom cyclonedx spdx slsa provenance artifact signing,
        long lived static npm token or registry secret instead of oidc trusted publishing,
        unverified release build artifact integrity tampering,
      ]
    whenToUse: "Generate machine-readable SBOMs (CycloneDX/SPDX) during release builds, sign packages and container images via ephemeral OIDC Trusted Publishing (`npm publish --provenance`, Cosign/Sigstore) instead of long-lived static secrets, and preserve verifiable build attestations aligned with SLSA."
    stopRule: "Never store long-lived admin publish tokens in CI secrets when short-lived OIDC federation is supported by the registry."
  - patternName: Dynamic, Interactive & Fuzz Security Testing in Staging (DAST, IAST & API Fuzzing)
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        dast dynamic application security testing owasp zap staging environment,
        iast interactive runtime security testing api schema fuzzing,
        runtime auth bypass missing security headers not caught by static analysis,
      ]
    whenToUse: "Complement SAST/SCA with automated DAST (e.g., OWASP ZAP baseline/API scan), authenticated API security tests, and targeted fuzzing of parsers/protocols against isolated staging deployments to detect runtime misconfigurations, broken auth, and header omissions."
    stopRule: "Never run intrusive active DAST or fuzzing payloads against live production databases or third-party production APIs."
  - patternName: Policy-as-Code Quality Gates, GitOps Admission Control & Runtime Observability
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        policy as code opa kyverno admission control release security gate,
        gitops deployment drift runtime cnapp anomaly detection monitoring,
        manual inconsistent security sign off blocking deployments,
      ]
    whenToUse: "Codify release and cluster security gates as versioned Policy-as-Code (branch rulesets, OPA/Kyverno admission policies, automated `xim scan` + Trivy exit-code gates), deploy declaratively via GitOps, and wire runtime telemetry and security alerting into centralized observability."
    stopRule: "Never rely on ad-hoc manual checklist emails as the sole deployment security gate when deterministic automated policy checks can enforce the invariant."
  - patternName: DevSecOps Governance, ASPM Triage & AI-Assisted Code Verification
    classification: OWASP DevSecOps Guideline
    problemSignals:
      [
        devsecops governance aspm security posture management centralized sarif triage,
        ai generated code security review llm pipeline governance anti-slop,
        tool sprawl alert fatigue unprioritized security scanner findings,
      ]
    whenToUse: "Start with a lean, high-signal baseline (Secret Scan + SAST + SCA + Container/IaC) rather than noisy tool sprawl, aggregate findings via SARIF/ASPM with clear ownership SLAs, and subject all AI-generated code and prompts to the exact same TDD, `xim check`, `xim scan`, and human PR review gates as human-authored code."
    stopRule: "Never deploy a dozen overlapping scanners without triage ownership—alert fatigue defeats security faster than missing a niche tool."
---

# OWASP DevSecOps Guideline (Shift-Left CI/CD Security)

Grounded in the official **OWASP DevSecOps Guideline** (`OWASP/DevSecOpsGuideline`), structured around **People, Process, and Governance** to shift security left across every stage of the Software Development Life Cycle (SDLC) without causing tool sprawl.

## 1. End-to-End DevSecOps Pipeline Matrix

| SDLC Stage         | Core Security Activities                           | Automated Controls & Tools                           |
| :----------------- | :------------------------------------------------- | :--------------------------------------------------- |
| **Plan & Design**  | Threat modeling, ASVS security requirements, NFRs  | `xim arch` (boundary/DFD audit), `owasp-01..10-2025` |
| **Pre-Commit**     | Local secret scanning, fast lint & boundary checks | `xim check`, `xim scan`, Gitleaks, ESLint/typecheck  |
| **Commit & Build** | SAST, SCA (CVE + reachability), license audit      | `xim scan`, CodeQL, SonarQube, `npm audit`, Trivy FS |
| **Package & IaC**  | Dockerfile/Terraform/K8s scan, SBOM, signing       | Trivy config/image, `xim scan` IaC rules, OIDC/SLSA  |
| **Test / Staging** | DAST, IAST, authenticated API security, fuzzing    | OWASP ZAP baseline/API, fuzzing on parsers/endpoints |
| **Release**        | Policy-as-Code gates, protected branches, reviews  | GitHub Rulesets, signed tags, `--provenance` publish |
| **Deploy/Operate** | Admission control, runtime monitoring, alerting    | GitOps, OPA/Kyverno, CNAPP, centralized audit alerts |

## 2. Shift-Left Pre-Commit & Local Guardrails

- Stop secrets (`.env`, private keys, cloud tokens) on the developer workstation before they ever enter Git history.
- Keep local pre-commit checks fast (`< 5s`): run `xim check`, `xim scan`, typecheck, and fast linters locally; offload deep container/SCA/DAST scans to CI.

## 3. SAST & Reachability-Aware SCA in CI

- Run SAST (`xim scan`, CodeQL, SonarQube) and SCA (`npm audit`, Trivy, Socket) on every pull request targeting `dev` and `main`.
- Fail builds on unfixed `CRITICAL`/`HIGH` findings and prefer eliminating unnecessary transitive dependencies over adding blanket ignore rules.

## 4. Container & IaC Hardening (Docker, Terraform, Kubernetes)

- **Multi-Stage Minimal Runtime:** Separate build toolchains from the final runtime stage, strip unused package managers (`npm`/`yarn`), and pin base images to explicit versions or digests (never `FROM ...:latest` or `ADD https://...`).
- **Least-Privilege Runtime:** Always switch to a non-root user (`USER node`), set `privileged: false` and `allowPrivilegeEscalation: false`, and scan `Dockerfile`, `.tf`, and `.yaml` manifests in CI.

## 5. CI/CD Pipeline Hardening (GitHub Actions)

- **Least-Privilege Tokens:** Set top-level `permissions: { contents: read }` and elevate individual scopes only on the specific release job. Never use `permissions: write-all` or check out untrusted fork code under `pull_request_target`.
- **Prevent Expression Injection:** Never interpolate untrusted `${{ github.event.pull_request.title }}` or `${{ github.head_ref }}` directly into `run:` shell commands—always pass through `env:` and quote the shell variable:

```yaml
steps:
  - name: Safely inspect PR title
    env:
      PR_TITLE: ${{ github.event.pull_request.title }}
    run: printf '%s\n' "$PR_TITLE"
```

## 6. Software Supply Chain Provenance (SLSA, OIDC & SBOM)

- Publish packages and container images using short-lived **OIDC Trusted Publishing** (`npm publish --provenance`) instead of long-lived static registry tokens.
- Generate CycloneDX/SPDX SBOMs on release builds and pin all third-party CI actions to immutable release tags or full commit SHAs.

## 7. Staging DAST, IAST & Policy-as-Code Gates

- Run automated DAST (OWASP ZAP) and API authorization tests against ephemeral staging environments to catch runtime header, CORS, and session issues invisible to static analysis.
- Enforce deterministic Policy-as-Code gates (branch protection, required CI checks, Kubernetes admission control) and ship structured security alerts to centralized monitoring.

## 8. Governance, Lean Tooling & `xim scan` Enforcement

- **Avoid Tool Sprawl:** Start with a focused high-signal baseline (Secret Scan + SAST + SCA + IaC/Container) and centralize findings via SARIF/ASPM with clear triage ownership.
- **AI-Assisted Code Parity:** Every AI-generated commit must pass the exact same TDD, `xim check`, `xim scan`, and human PR review gates.
- **`xim scan` (`xim_scan_code`) DevSecOps Rules:**
  - `owasp-02-2025-container-root-or-privileged`
  - `owasp-02-2025-ci-excessive-permissions`
  - `owasp-03-2025-unpinned-container-image`
  - `owasp-03-2025-unpinned-supply-chain`
  - `owasp-03-2025-remote-script-pipe`
  - `owasp-04-2025-secret-file` & `owasp-04-2025-hardcoded-secret`
  - `owasp-05-2025-ci-expression-injection`
