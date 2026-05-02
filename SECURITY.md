# SECURITY.md — CorpFlow Tenant Isolation Decisions

## Sensitive Fields and Access Policy

- `users.salary`: payroll-sensitive compensation data.
  - Admin: allowed
  - Manager: denied
  - User: denied
- `users.password_hash`: credential material.
  - Never returned in API responses for any role.
- `billing_details.card_last4`, `billing_details.expiry_date`, `billing_details.billing_address`: billing-sensitive metadata.
  - Stored for internal processing; not exposed via current API endpoints.

## Tenant Boundary Enforcement

Schema enforces tenant boundaries structurally:

- `users.tenant_id`, `projects.tenant_id`, `billing_details.tenant_id` are required and foreign keyed to `tenants(id)`.
- Cross-table references are tenant-safe using composite keys:
  - `projects(tenant_id, owner_user_id) -> users(tenant_id, id)`
  - `billing_details(tenant_id, user_id) -> users(tenant_id, id)`
  - `users(tenant_id, manager_id) -> users(tenant_id, id)`
- API middleware requires `x-tenant-id` and `x-user-id`, validates the user in that tenant, and attaches context to every protected route.

## Queries Using Tenant Boundaries

- Users list/detail:
  - Always filtered by `tenant_id`
  - Further constrained by role (admin/manager/user)
- Projects list/detail:
  - Always filtered by `tenant_id`
  - User scope: own projects only
  - Manager scope: own + direct-report-owned projects

## Cross-Tenant Risks and Mitigations

- **Risk:** ID-only lookups (`WHERE id = ?`) leak data across tenants.
  - **Mitigation:** every query includes `tenant_id` predicate.
- **Risk:** accidental cross-tenant FK references through joins.
  - **Mitigation:** composite FKs force same-tenant references at database level.
- **Risk:** sensitive columns exposed through `SELECT *`.
  - **Mitigation:** route-level response mapping removes restricted fields by role.
- **Risk:** large tenant datasets causing wide scans and timeout windows.
  - **Mitigation:** tenant-first indexes (`tenant_id, id`, `tenant_id, email`, `tenant_id, owner_user_id`, `tenant_id, user_id`).
