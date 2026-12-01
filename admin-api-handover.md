# Agrowtein Admin Panel — Backend API Handover

All admin endpoints are mounted under `/api/v1/admin` and require:
```http
Authorization: Bearer <admin_access_token>
```
Non-admin users receive `403 FORBIDDEN`. Unauthenticated requests receive `401 UNAUTHORIZED`.

---

## 1. Platform Overview
- **`GET /api/v1/admin/overview`**
  Returns `{ users, devices, commands24h, automation, services }` including `online`/`offline` counts (10-minute `lastSeen` window), `billingBreakdown`, 24h command statuses, `mqttConnected`, and `uptimeSeconds`.

---

## 2. User Management & Sessions
- **`GET /api/v1/admin/users`**
  Query: `limit` (1–100, default 20), `offset` (default 0), `role` (`user | admin`), `q` (name/email/phone search).
- **`GET /api/v1/admin/users/:userId`**
  Returns user profile (`isSuspended`, `suspendedReason`, `activeSessions`) and owned `devices`.
- **`PATCH /api/v1/admin/users/:userId/role`**
  Body: `{ "role": "user" | "admin" }` (blocks self-demotion).
- **`PATCH /api/v1/admin/users/:userId/status`**
  Body: `{ "isSuspended": true | false, "reason": "optional string" }`
  Suspending immediately clears all user sessions and blocks login/refresh (`403 ACCOUNT_SUSPENDED`).
- **`GET /api/v1/admin/users/:userId/sessions`** — list active sessions.
- **`DELETE /api/v1/admin/users/:userId/sessions`** — revoke all sessions for a user.
- **`DELETE /api/v1/admin/users/:userId/sessions/:jti`** — revoke a single session.

---

## 3. Fleet, Devices & Billing
- **`GET /api/v1/admin/devices`**
  Query: `limit`, `offset`, `billingStatus` (`ACTIVE | GRACE | SUSPENDED_BLOCKED`), `online` (`true | false`), `claimed` (`true | false`), `userId`, `q` (`uid` / `alias` / `customName`).
- **`POST /api/v1/admin/devices`**
  Pre-provision a device: `{ "uid": "abc001", "productId"?, "userId"?, "alias"?, "sensors"?, "controls"?, "billingStatus"? }`.
- **`PATCH /api/v1/admin/devices/:uid/assign`**
  Body: `{ "userId": "<id>", "alias"?: "..." }`
- **`PATCH /api/v1/admin/devices/:uid/unclaim`**
  Detaches `userId`, disables active schedules, and cancels active timers for `uid`.
- **`GET /api/v1/admin/devices/:uid/diagnostics`**
  Returns device metadata (`online`, `lastSeen`, `controls` + `stateVersion`, `sensors`), last 20 `CommandHistory` entries, `schedules`, and `activeTimers`.
- **`GET /api/v1/admin/devices/:uid/telemetry`**
  Query: `limit` (1–100, default 25). Returns latest `ProductData` rows.
- **`POST /api/v1/admin/devices/:uid/command`**
  Admin remote `SetPower`: `{ "pin": "P1", "state": "ON" | "OFF" }`.
- **`DELETE /api/v1/admin/devices/:uid/schedules/:scheduleId`**
  Delete a schedule on any device.
- **`GET /api/v1/admin/devices/:uid/billing-status`** & **`PATCH /api/v1/admin/devices/:uid/billing-status`**
  Get/update `billingStatus` (`ACTIVE | GRACE | SUSPENDED_BLOCKED`), `holdType`, and `reason`.

---

## 4. Support, Notifications & Audit Logs
- **`GET /api/v1/admin/enquiries`** — Query: `limit`, `offset`, `status` (`open | in_progress | resolved`), `q`.
- **`PATCH /api/v1/admin/enquiries/:id`** — Body: `{ "status"?, "adminNotes"? }`.
- **`GET /api/v1/admin/feedback`** — Query: `limit`, `offset`, `status` (`new | reviewed`), `rating` (1–5).
- **`PATCH /api/v1/admin/feedback/:id`** — Body: `{ "status": "new" | "reviewed" }`.
- **`POST /api/v1/admin/notifications/send`**
  Body: `{ "title": "...", "body": "...", "severity": "info" | "warning" | "critical", "type"?, "userId"?, "uid"?, "allUsers"?: true }`
  Persists in `Notification` and sends mobile FCM push.
- **`GET /api/v1/admin/audit-logs`**
  Query: `limit`, `offset`, `type` (`control | alert | config_change`), `uid`, `userId`, `startDate`, `endDate`, `q`.
