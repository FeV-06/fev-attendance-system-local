# Authentication Contract

## 1. Login Logic
- **Endpoint**: `POST /auth/login`
- **Response Payload**:
  ```json
  {
    "token": "JWT_STRING",
    "user": {
      "id": "uuid",
      "email": "string",
      "role": "STUDENT|PROFESSOR|ADMIN",
      "name": "string"
    }
  }
  ```
- **JWT Claims**: Must include `id`, `email`, `role`, and `name` to support stateless hydration.

## 2. Frontend State Machine
1.  **Initial**: `isLoading = true`, `token = localStorage.getItem('token')`.
2.  **Hydration (Effect)**:
    - If `token` exists: Decode JWT. Set `user`. Set `isLoading = false`.
    - If `token` missing: Set `user = null`. Set `isLoading = false`.
3.  **Login Action**:
    - Call API.
    - Set `token` (State + LocalStorage).
    - Set `user` (State).
    - *Note*: State updates are eventually consistent; Routing must wait for propagation.

## 3. Routing Guards (ProtectedRoute)
- **Loading State**: If `isLoading` is true, render `Loading...` (Blocking). **No redirects**.
- **Unauthenticated**: If `!isLoading` AND (`!token` OR `!user`), redirect to `/login`.
- **Unauthorized**: If `user.role` not in `allowedRoles`, show 403 / Access Denied.

## 4. Invariants
- **No Redirect During Loading**: The app must never redirect to `/login` based on a stale `null` user state while `isLoading` is true.
- **Hydration Fidelity**: Reloading the page must restore the exact same `User` identity (including name) as the login session.
- **Strict Provisioning**: Authentication must never create identities. All users must be provisioned explicitly before login.

## 5. User Creation Authority
- **Exclusive Channels**: Users may only be created via:
  1.  **Database Seeding** (Development/Initialization)
  2.  **Explicit Admin API** (`POST /admin/users`) (secured by Admin Role)
- **Login Isolation**: The login flow is strictly prohibited from mutating user records (read-only).
