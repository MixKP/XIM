---
title: Thai Cybersecurity Law, PDPA Compliance & NIST CSF 2.0 Mapping
category: workflow
tags:
  [
    thai-law,
    thai-cybersecurity,
    pdpa,
    pdpc,
    ncsa,
    thnca,
    cii,
    nist-csf,
    csf2,
    computer-crime-act,
    traffic-log,
    electronic-transactions-act,
    breach-notification,
    compliance,
  ]
summary: Operationalize Thailand's 4 core digital and cybersecurity statutes—Cybersecurity Act B.E. 2562 (NCSA/CII), PDPA B.E. 2562 (PDPC 72-hour breach notice and Section 37 security), Computer Crime Act (Section 26 90-day NTP-synced traffic logs), and Electronic Transactions Act—mapped to NIST CSF 2.0 and real Thai enforcement cases.
isCore: false
patterns:
  - patternName: NIST CSF 2.0 Six-Function Crosswalk to Thailand Digital Statutes
    classification: Thai Cybersecurity & Privacy Compliance
    problemSignals:
      [
        nist csf 2 0 govern identify protect detect respond recover,
        thai cybersecurity legal compliance mapping governance,
        thai digital law four acts cybersecurity pdpa computer crime electronic transactions,
      ]
    whenToUse: Map every compliance requirement cleanly onto the 6 NIST CSF 2.0 functions—Govern (board oversight, policies, DPO, CII coordinator), Identify (asset/data-flow inventory, annual risk assessment), Protect (PoLP, encryption, secure e-transactions), Detect (90-day NTP-synced traffic logs, SIEM), Respond (dual-track NCSA + 72-hour PDPC breach reporting), and Recover (verified clean backups and annual Cyber Drills).
    stopRule: Never treat legal compliance as isolated paperwork; bind every statutory obligation directly to a verifiable technical or operational NIST CSF 2.0 control.
  - patternName: Cybersecurity Act B.E. 2562 (NCSA Governance, CII Duties & 3 Threat Levels)
    classification: Thai Cybersecurity & Privacy Compliance
    problemSignals:
      [
        cybersecurity act 2562 ncsa thnca cii critical information infrastructure,
        section 44 46 54 56 57 58 cii annual audit risk assessment cyber drill,
        thai cyber threat level non critical serious critical crisis,
      ]
    whenToUse: When operating or supplying Critical Information Infrastructure (CII) across Thailand's 7+1 sectors, align with NCSA (สกมช.) governance and fulfill mandatory CII duties—Section 44 annual IRP review, Section 46 designated coordinator, Section 54 annual risk assessment plus annual independent cybersecurity audit, Section 56/57 prompt incident reporting to NCSA and sector regulators, and Section 58 Cyber Drill readiness across Non-Critical, Serious, and Critical threat levels.
    stopRule: Never delay incident escalation to NCSA or skip annual independent audits and Cyber Drills on CII systems.
  - patternName: PDPA B.E. 2562 Privacy Engineering, Section 37(1) Security & Cross-Border Controls
    classification: Thai Cybersecurity & Privacy Compliance
    problemSignals:
      [
        pdpa 2562 data controller data processor lawful basis consent,
        section 26 sensitive personal data health biometric religion,
        section 37 1 pdpc 2565 minimum security measures polp encryption audit trail,
        dpo data protection officer section 28 29 cross border transfer,
      ]
    whenToUse: Engineer privacy by design across the 6-step lawful personal data lifecycle, distinguish Data Controller vs Data Processor obligations, enforce heightened safeguards for Section 26 Sensitive Personal Data, implement PDPA Section 37(1) and the PDPC B.E. 2565 Minimum Security Notification (access control/PoLP, encryption, audit trails, periodic review), appoint a DPO where required, and validate Section 28-29 cross-border transfer adequacy or binding safeguards.
    stopRule: Never collect or process Section 26 sensitive personal data without explicit statutory basis and heightened access/encryption controls, and never omit a required DPO.
  - patternName: Dual-Track Thai Breach Notification Runbook (PDPA 72-Hour & NCSA CII)
    classification: Thai Cybersecurity & Privacy Compliance
    problemSignals:
      [
        pdpa section 37 4 72 hour breach notification pdpc,
        high risk personal data breach notify data subjects without delay,
        dual track breach reporting ncsa and pdpc civil criminal administrative penalty,
      ]
    whenToUse: Trigger a dual-track incident notification clock the moment a breach is confirmed—notify PDPC (สคส.) under PDPA Section 37(4) within 72 hours (unless the breach is unlikely to risk rights and freedoms), notify affected Data Subjects without delay if high risk exists, and notify NCSA + sector regulators immediately for CII threats to avoid Civil (up to 2x punitive damages), Criminal (up to 1 year / 1M THB), and Administrative (up to 5M THB per offense) penalties.
    stopRule: Never wait for full forensic completion before starting the 72-hour PDPC notification workflow; submit initial statutory notice with known facts and follow up with updates.
  - patternName: Computer Crime Act Section 26 Forensics (>=90-Day NTP-Synced Traffic Logs)
    classification: Thai Cybersecurity & Privacy Compliance
    problemSignals:
      [
        computer crime act 2550 2560 section 5 7 9 10 unauthorized access,
        section 26 mdes 2564 90 day traffic log retention,
        digital identity attribution log hashing global ntp clock sync,
      ]
    whenToUse: Protect systems against Computer Crime Act offenses (Sections 5, 7, 9, 10) and satisfy Section 26 plus the MDES B.E. 2564 Notification by retaining computer traffic logs for at least 90 days (extendable up to 2 years upon competent official order) with verifiable digital identity attribution, cryptographic hash integrity, and global NTP time synchronization across all servers and gateways.
    stopRule: Never run un-synchronized system clocks or rotate network/authentication logs below the 90-day statutory retention floor.
  - patternName: Electronic Transactions Act Secure Methods & Thai Enforcement Case Lessons
    classification: Thai Cybersecurity & Privacy Compliance
    problemSignals:
      [
        electronic transactions act 2544 section 9 e signature section 25,
        royal decree 2553 basic intermediate strict security levels,
        thai ransomware hospital saraburi 9near 55m pii 7m thb pdpc fine,
      ]
    whenToUse: Ensure legal enforceability of electronic records and Section 9 e-signatures under the Electronic Transactions Act B.E. 2544 using the Royal Decree B.E. 2553 three-tier security framework (Basic, Intermediate, Strict) and Royal Decree B.E. 2549 public-sector policies, and validate architecture against real Thai breach lessons (Healthcare CII ransomware, 9near 55M PII leak, and the 7M THB PDPC fine for missing PoLP, missing DPO, and missed 72-hour breach reporting).
    stopRule: Never deploy public-facing citizen or customer portals without PoLP, MFA, verified backups, and tested 72-hour breach escalation playbooks.
---

# Thai Cybersecurity Law, PDPA Compliance & NIST CSF 2.0 Mapping

An engineering and compliance playbook aligning **NIST Cybersecurity Framework (CSF) 2.0** with Thailand's four foundational digital laws, based on NCSA/THNCA cybersecurity training and real Thai enforcement cases.

## 1. NIST CSF 2.0 Crosswalk to Thailand's Four Digital Laws

Map legal obligations directly into engineering controls across all six **NIST CSF 2.0** functions:

| NIST CSF 2.0      | Engineering & Operational Control                             | Primary Thai Legal Anchor                                             |
| ----------------- | ------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Govern (GV)**   | Board oversight, security policies, DPO, CII coordinator      | Cybersecurity Act Sec. 44/46, PDPA DPO, Royal Decree B.E. 2549        |
| **Identify (ID)** | Asset & personal data inventory, RoPA, annual risk assessment | Cybersecurity Act Sec. 54, PDPA Sec. 39                               |
| **Protect (PR)**  | PoLP, MFA, encryption, secure e-signatures, access reviews    | PDPA Sec. 37(1) + PDPC B.E. 2565, Electronic Transactions Act Sec. 25 |
| **Detect (DE)**   | >= 90-day NTP-synced traffic logs, SIEM, hash-verified trails | Computer Crime Act Sec. 26 + MDES B.E. 2564                           |
| **Respond (RS)**  | Dual-track breach notification (72h PDPC + NCSA), CSIRT       | PDPA Sec. 37(4), Cybersecurity Act Sec. 56/57                         |
| **Recover (RC)**  | Immutable clean backups, DRP failover, annual Cyber Drills    | Cybersecurity Act Sec. 58, BCP/DRP governance                         |

## 2. Cybersecurity Act B.E. 2562 (NCSA & CII Governance)

### Institutional Structure & CII Scope

- **Governance Bodies:** National Cyber Security Committee (`กมช.`), Cybersecurity Regulating Committee (`กกม.`), and the **National Cyber Security Agency (`สกมช.` / NCSA)**.
- **Critical Information Infrastructure (CII) — 7 + 1 Sectors:**
  1. National Security
  2. Substantive Public Service
  3. Banking and Finance
  4. Information Technology and Telecommunications
  5. Transportation and Logistics
  6. Energy and Public Utilities
  7. Public Health
  8. _Plus_ additional sectors designated by the Committee (such as education or critical digital platforms).

### Three Cyber Threat Levels

1. **Non-Critical (`ไม่ร้ายแรง`):** Handled internally by the organization with standard monitoring.
2. **Serious (`ร้ายแรง`):** Threatens CII or public systems; triggers NCSA coordination and mandatory reporting.
3. **Critical (`วิกฤติ`):** Widespread severe impact on national security, economy, or public safety; triggers national crisis powers.

### Mandatory CII Engineering & Operational Duties

- **Section 44:** Establish and review the organization's Cybersecurity Code of Practice and Incident Response Plan (IRP) **annually**.
- **Section 46:** Designate and register a **CII Coordinator** with NCSA.
- **Section 54:** Conduct an **annual cybersecurity risk assessment** and an **annual independent cybersecurity audit**, reporting results to NCSA.
- **Sections 56 & 57:** Report serious cyber threats and incidents promptly to **NCSA** and the sector regulator, and execute containment.
- **Section 58:** Conduct and participate in **Cyber Drills** to validate readiness.

## 3. PDPA B.E. 2562 (Privacy Engineering, Section 37 & Penalties)

### Roles, Lawful Lifecycle & Sensitive Data

- **Data Controller vs Data Processor:** The **Controller** decides _why and how_ personal data is processed and bears primary statutory accountability; the **Processor** acts strictly under the Controller's documented instructions and DPA contract.
- **6-Step Lawful Personal Data Lifecycle:** `Collection (lawful basis + notice) -> Storage (encrypted & access-controlled) -> Use (purpose limitation) -> Disclosure (authorized sharing only) -> Retention (bounded TTL) -> Deletion/Anonymization (verifiable erasure)`.
- **Section 26 (Sensitive Personal Data):** Race, ethnicity, political opinions, religious beliefs, sexual behavior, criminal records, **health data**, disability, trade union data, genetic data, and **biometric data** require explicit consent or strict statutory exemption plus heightened technical safeguards.

### Section 37(1) Minimum Security (PDPC Notification B.E. 2565)

Every Data Controller must implement appropriate organizational, technical, and physical safeguards:

1. **Identity & Access Control:** Enforce **Principle of Least Privilege (PoLP)**, unique user IDs, MFA on administrative/sensitive access, and immediate revocation on role change.
2. **Confidentiality & Integrity:** Encrypt personal data in transit (TLS 1.2+/1.3) and at rest, and segregate production PII from dev/test environments.
3. **Audit Trails & Availability:** Log access/modification of personal data, verify backup restoration, and review security measures periodically or after architecture changes.
4. **DPO & Cross-Border Transfers (Sections 28–29):** Appoint a **Data Protection Officer (DPO)** when core activities involve regular large-scale monitoring or Section 26 sensitive data; transfer personal data abroad only to adequate jurisdictions, under Binding Corporate Rules (BCRs), or with explicit contractual/statutory safeguards.

### Dual-Track Breach Notification (Section 37(4)) & Penalties

- **Within 72 Hours of Becoming Aware:** Notify the **PDPC (`สคส.`)** unless the breach is unlikely to result in a risk to the rights and freedoms of individuals.
- **Without Undue Delay:** Notify affected **Data Subjects** directly (along with remediation guidance) when the breach poses a **high risk** to their rights and freedoms.
- **Parallel NCSA Track:** If the breached system is CII or involves a serious cyber threat, trigger NCSA reporting simultaneously—never serialize the two clocks.
- **Three-Tier PDPA Penalties:**
  - **Civil Liability:** Actual damages plus punitive damages up to **2x** actual damages.
  - **Criminal Liability:** Up to **1 year** imprisonment and/or up to **1,000,000 THB** fine (for unlawful disclosure/use of Section 26 sensitive data or breach of statutory secrecy).
  - **Administrative Fines:** Up to **5,000,000 THB** per offense (for failure to implement Section 37(1) security, missing DPO, or failing to report breaches within 72 hours).

## 4. Computer Crime Act B.E. 2550 & No. 2 B.E. 2560 (Section 26 Logs)

### Core Offenses to Defend Against

- **Section 5:** Illegal access to a computer system protected by access controls.
- **Section 7:** Illegal access to protected computer data.
- **Section 9:** Damaging, destroying, altering, or amending computer data without authorization.
- **Section 10:** Suspending, delaying, hindering, or disrupting a computer system (for example, DoS/DDoS or ransomware).

### Section 26 & MDES Notification B.E. 2564 (Forensic Traffic Log Rules)

Service providers and organizations operating network/application gateways must retain computer traffic logs with forensic admissibility:

- **Retention Floor:** Minimum **90 days** from the date the data enters the system (extendable up to **2 years** upon written order from a competent official).
- **Digital Identity Attribution:** Logs must uniquely link network sessions (source/destination IP, ports, timestamps, NAT/DHCP leases, user account IDs) back to an identifiable user.
- **Integrity & Time Synchronization:** Protect logs with append-only storage and cryptographic hashing, and synchronize all servers, firewalls, and authentication systems to a **global NTP time source** (such as `time.nist.gov` or national stratum NTP servers) so cross-system timelines align accurately.

## 5. Electronic Transactions Act B.E. 2544 & Real Thai Case Studies

### Legal Validity & Three-Tier Secure Methods

- **Section 9 (Electronic Signatures):** Electronic signatures are legally enforceable when they reliably identify the signatory, indicate intent, and detect post-signing tampering.
- **Section 25 & Royal Decree B.E. 2553:** Match technical security controls to transaction risk across three tiers:
  1. **Basic:** Standard identity verification and audit logging for low-risk transactions.
  2. **Intermediate:** Stronger authentication (MFA) and integrity protection for moderate-risk workflows.
  3. **Strict:** PKI digital certificates, hardware security modules, and non-repudiation for high-value financial or legal transactions.
- **Royal Decree B.E. 2549:** Requires public-sector agencies to maintain formal Information Security Policies and Business Continuity Plans.

### Lessons from Real Thai Cybersecurity & PDPA Cases

1. **Healthcare CII Ransomware (Saraburi Hospital / Bhumirajanagarindra Kidney Institute):**
   - _Failure Mode:_ Exposed entry vectors, lateral movement into clinical databases, and inadequate offline/immutable backup isolation disrupted patient care.
   - _Engineering Fix:_ Network microsegmentation, NCSA CII Cyber Drills, and air-gapped immutable 3-2-1 backups tested for clean restoration.
2. **`9near` 55 Million Thai Citizens PII Leak:**
   - _Failure Mode:_ Massive centralized citizen PII exposure highlighted weak access boundaries, insufficient anomaly detection on bulk database reads, and slow containment.
   - _Engineering Fix:_ Strict PoLP + Need-to-Know segmentation, query-volume anomaly alerting in off-host SIEM, and data minimization.
3. **August B.E. 2567 Landmark 7,000,000 THB PDPC Administrative Fine:**
   - _Failure Mode:_ A private company leaked customer PII and was fined across three distinct violations—(1) inadequate **Section 37(1)** security controls (missing PoLP and weak access protection), (2) failure to appoint a **DPO**, and (3) failure to notify PDPC within **72 hours** under Section 37(4).
   - _Engineering Fix:_ Enforce Section 37(1) technical controls from day one, register DPO ownership, and automate a tested 72-hour breach triage and notification runbook.
