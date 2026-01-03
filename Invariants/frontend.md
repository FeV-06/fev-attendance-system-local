# Frontend Integration Invariants

1. **Frontend never computes attendance truth or percentages**
   - Must display values directly from Backend API (e.g., `summary.percentage`).

2. **Frontend never allows actions backend would reject**
   - UI states must reflect Backend session status (e.g., "Session Closed" -> No Scan Button).

3. **Frontend hard-disables submission once AttendanceRecord exists**
   - Prevent "retry" loops if a record (even FLAGGED) is already confirmed.

4. **Frontend never queues offline attendance**
   - Real-time submission only. No local queuing of QR tokens (expiry risk).

5. **Frontend never exposes audit or internal validation logic**
   - Display only public status/error codes. Hide internal "valid but flagged" heuristics unless exposed by API.

6. **Frontend always reflects backend state, even if surprising**
   - If Backend says `ABSENT` or `FLAGGED`, Frontend displays it faithfully.

7. **Frontend treats overrides as authoritative immediately**
   - Overrides received via API override any local state or previous caching.