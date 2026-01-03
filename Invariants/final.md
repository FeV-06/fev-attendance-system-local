# SYSTEM INVARIANTS — ROLE-BASED ONLINE ATTENDANCE SYSTEM

This document defines the **non-negotiable invariants** governing the behavior, data semantics, and authority boundaries of the Role-Based Online Attendance System.

These invariants represent **system laws**, not implementation details.  
Any future change, refactor, optimization, or feature **must preserve all invariants in this document**.

If an invariant is violated, it is considered a **regression**, not an iteration.

---

## 1. ATTENDANCE TRUTH INVARIANTS

### AT-1 — Single Source of Automated Truth
For any `(studentId, sessionId)` pair, **at most one AttendanceRecord may exist**.

- AttendanceRecord represents the **automated system outcome only**
- AttendanceRecord is **immutable**
- AttendanceRecord status ∈ `{ PRESENT, FLAGGED }`
- AttendanceRecord must never be deleted or updated after creation

---

### AT-2 — Rejected Attempts Are Not Attendance
Failed or rejected attendance submissions **must never** create, modify, or invalidate AttendanceRecords.

- Rejections exist only as AttendanceAttempt entries
- “Rejected” does **not** imply “Absent”
- Absence is **derived**, never stored

---

## 2. INTENT VS OUTCOME SEPARATION

### IO-1 — Every Submission Is Logged
Every attendance submission attempt — successful, failed, duplicate, or ambiguous — **must create exactly one AttendanceAttempt**.

- No silent failures
- No skipped logging
- AttendanceAttempt entries are append-only

---

### IO-2 — Attempts Do Not Decide Attendance
AttendanceAttempt entities **must never** be used as the authoritative source of attendance truth.

- Attempts explain **what happened**
- AttendanceRecords define **what counts**

---

## 3. AUTHORITY & OVERRIDE INVARIANTS

### AO-1 — Overrides Are Additive
Professor overrides **must never overwrite or mutate** AttendanceRecords.

- Overrides are additive authority signals
- Original automated truth must remain visible in history

---

### AO-2 — Overrides Are Retroactive
Any professor override must **immediately and retroactively** affect:

- Effective attendance status
- Attendance percentage calculations

No recalculation delays, caching, or deferred updates are permitted.

---

### AO-3 — Overrides Are Auditable
Every override action must generate a durable audit entry capturing:

- Actor identity
- Target (student + session)
- Timestamp
- Reason metadata

No silent corrections are allowed.

---

## 4. EFFECTIVE STATUS INVARIANTS

### ES-1 — Effective Status Is Derived
Effective attendance status **must be computed dynamically** and **must never be persisted**.

Effective status precedence (highest → lowest):

1. AttendanceOverride
2. AttendanceRecord
3. ABSENT (if the session is closed and no record exists)

---

### ES-2 — No Hidden States
No undocumented or hidden attendance states may exist beyond:

- PRESENT
- FLAGGED
- ABSENT
- EXCUSED

---

## 5. PERCENTAGE & ELIGIBILITY INVARIANTS

### P-1 — Percentages Are Never Stored
Attendance percentages **must always be computed at query time**.

- No cached percentage fields
- No denormalized counters

---

### P-2 — Percentage Formula Is Fixed
Attendance percentage is computed as:
(PRESENT + EXCUSED) / TotalCompletedSessions × 100


Rules:
- FLAGGED ≠ PRESENT
- ABSENT ≠ PRESENT
- Future or OPEN sessions are excluded from the denominator

---

## 6. PRIVACY & DATA HANDLING INVARIANTS

### PR-1 — No Raw Location Persistence
Raw location data (latitude, longitude), IP addresses, or network identifiers **must never be persisted**.

- Only derived, non-sensitive validation outcomes may be stored
- Metadata must remain privacy-safe

---

### PR-2 — Visibility Is Role-Bound
Attendance data visibility is strictly role-based:

- **Students** → only their own derived data
- **Professors** → students in their own courses only
- **Admins** → full audit visibility

---

## 7. FAILURE & FAIRNESS INVARIANTS

### FF-1 — Fail Loud, But Bounded
Attendance failures must return **explicit, student-safe feedback**.

- Timestamped
- Stable error codes
- No exposure of internal validation logic

---

### FF-2 — No Silent Punishment
The system must never silently penalize a student due to technical failure or ambiguity.

- Ambiguity → FLAGGED
- Resolution → human authority

---

## 8. TEST-ENFORCEABLE ARTIFACTS

The following behaviors **must be enforced via automated tests**.

### T-1 — Immutability Test
Submitting attendance twice must:

- Create two AttendanceAttempt entries
- Create exactly one AttendanceRecord
- Leave the AttendanceRecord unchanged

---

### T-2 — Override Precedence Test
Given:
- AttendanceRecord = FLAGGED
- AttendanceOverride = PRESENT

Effective attendance status **must be PRESENT**.

---

### T-3 — Percentage Recalculation Test
After a professor override, attendance percentage **must update immediately** without any database mutation.

---

### T-4 — Privacy Test
No database table may contain raw latitude, longitude, or IP fields.

---

## 9. FINAL NOTE

These invariants define the **identity of the system**.

Any implementation that violates them is not an alternative design —  
it is an incorrect system.

Preserve these laws.
