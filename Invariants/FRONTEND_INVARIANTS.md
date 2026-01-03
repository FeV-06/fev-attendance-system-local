# FRONTEND INVARIANTS — ROLE-BASED ATTENDANCE SYSTEM

This document defines the **non-negotiable invariants** governing the behavior of the frontend (Web + PWA) for the Role-Based Online Attendance System.

The frontend is a **rendering and intent layer only**.
It must never reinterpret, recompute, or override backend truth.

Any frontend change that violates these invariants is a **system regression**, not a UX improvement.

---

## 1. TRUST & AUTHORITY INVARIANTS

### FE-1 — Backend Is the Only Source of Truth
The frontend must never compute, infer, or derive:
- effective attendance status
- attendance percentage
- eligibility thresholds (e.g. ≥70%)

All such values **must be obtained directly from backend APIs and rendered verbatim**.

---

### FE-2 — Client State Is Ephemeral
Frontend state:
- must be discardable at any time
- must not be treated as authoritative
- must be fully replaceable by a backend refresh

A hard refresh must always restore correct truth.

---

## 2. ROLE ISOLATION INVARIANTS

### FE-3 — Strict Role Separation
UI capabilities must be strictly separated by role:
- **Student** → intent + transparency
- **Professor** → session control + ambiguity resolution
- **Admin** → oversight + audit

No role may access UI actions or data belonging to another role.

Shared components are allowed, shared authority is not.

---

### FE-4 — Visibility Is Role-Bound
The frontend must enforce backend visibility rules:
- Students see **only their own** attendance data
- Professors see **only their own courses**
- Admins see system-wide data but cannot silently modify truth

---

## 3. STUDENT UI INVARIANTS

### FE-5 — Single-Submission Finality
Once an AttendanceRecord exists for a student and session:
- Attendance submission UI must be **hard-disabled**
- The UI must clearly communicate that attendance is final

The frontend must never encourage retry after finality.

---

### FE-6 — Retry Is Conditional
Retrying attendance submission is allowed **only if no AttendanceRecord exists yet**.

The frontend must:
- allow retry after transient failures (network, timeout)
- disallow retry after successful or flagged submission

---

### FE-7 — Fail Loud, But Bounded
On failure, the frontend must:
- show clear failure feedback
- include timestamps and stable error messages if provided
- never expose internal validation logic or heuristics

---

## 4. PROFESSOR UI INVARIANTS

### FE-8 — Authority Without History Mutation
The frontend must never allow professors to:
- edit AttendanceRecords
- delete AttendanceRecords
- rewrite automated truth

All professor actions affecting attendance must:
- create explicit overrides
- be auditable
- leave historical records untouched

---

### FE-9 — Flag Resolution Is Explicit
FLAGGED submissions must:
- be clearly surfaced in the UI
- require an explicit professor action to resolve
- immediately reflect override results in derived views

---

## 5. ADMIN UI INVARIANTS

### FE-10 — Oversight Without Silent Power
Admins may:
- observe
- audit
- configure system-level parameters

Admins must **never**:
- directly edit attendance records
- bypass audit logging
- perform silent corrections

---

## 6. OFFLINE & NETWORK INVARIANTS

### FE-11 — No Offline Attendance Authority
The frontend must never:
- queue attendance submissions offline
- submit attendance without immediate backend confirmation

Attendance authority is strictly real-time.

---

### FE-12 — Hybrid Retry Policy
If a submission fails due to connectivity:
- the frontend may perform **one automatic retry** if the connection is restored shortly
- if retry fails, the user must retry manually (if allowed)

No background retries beyond one attempt are permitted.

---

## 7. PRIVACY & SECURITY INVARIANTS

### FE-13 — No Sensitive Data Persistence
The frontend must not persist:
- raw location data
- IP addresses
- QR payloads
- tokens or derived attendance truth

Local storage must be treated as non-authoritative and minimal.

---

### FE-14 — No Audit Leakage
The frontend must never expose:
- audit logs
- internal validation outcomes
- security heuristics

Audit visibility is strictly backend- and role-controlled.

---

## 8. UI & UX INVARIANTS

### FE-15 — Rich UI, Thin Logic
The frontend may be:
- interactive
- animated
- visually rich

But it must remain:
- logically thin
- behaviorally constrained
- backend-driven

UX enhancements must not introduce business logic.

---

### FE-16 — Backend Surprise Wins
If backend state contradicts frontend expectations:
- backend truth always wins
- frontend must update immediately
- no “UI smoothing” that hides truth is allowed

---

## 9. FINAL NOTE

These invariants define the **identity of the frontend**.

If the UI feels restrictive at times, that is intentional.
The frontend exists to **protect backend guarantees**, not reinterpret them.

Preserve these laws.
