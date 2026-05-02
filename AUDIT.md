# Pre-Refactor Security Audit (CorpFlow)

## Structural Database Risks

- `users` table has no `tenant_id`, so `SELECT * FROM users` can return users from every organization.
- `projects` table has no `tenant_id`, so project data is globally visible and cannot be scoped to an organization.
- `billing_details` table has no `tenant_id`, which allows cross-tenant financial data exposure.
- `billing_details.user_id` references only `users.id` and does not enforce same-tenant ownership.
- There is no `tenants` table, so tenant boundaries are not represented at schema level.
- `users.email` is not tenant-scoped unique; identity constraints are not modeled per organization.
- `users.role` has no strict role check for multi-tenant RBAC (`admin`, `manager`, `user`).
- Sensitive fields are stored without any access policy modeling:
  - `users.salary`
  - `users.password_hash`
  - `billing_details.card_last4`
  - `billing_details.expiry_date`
  - `billing_details.billing_address`
- No tenant-focused indexes exist, so tenant-filtered queries would degrade to wider scans as data grows.

## API-Level Risks

- `routes/users.js` `GET /users` runs `SELECT * FROM users` (no tenant filter, exposes all columns including sensitive data).
- `routes/users.js` `GET /users/:id` fetches by id only (no tenant boundary check, cross-tenant ID probing possible).
- `routes/projects.js` `GET /projects` runs `SELECT * FROM projects` (global project leakage).
- `routes/projects.js` `GET /projects/:id` fetches by id only (no tenant boundary check).
- API returns raw database rows directly, exposing fields that should be role-restricted.
- There is no request identity/tenant context enforcement, so routes cannot apply RBAC rules consistently.

## Role Access Design Targets

- **Admin:** full tenant visibility, including sensitive salary and billing data.
- **Manager:** tenant team visibility, no sensitive financial fields.
- **User:** self profile and own/assigned projects only, no sensitive financial fields.
