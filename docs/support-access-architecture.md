# Support access architecture (design note only)

**Status:** Design only. Impersonation is **not** implemented in foundation Stages A–H.

## Future capabilities (when security/audit model is mature)

- Account lookup (non-sensitive identifiers)
- Resend verification
- Session revocation
- Account unlock
- Non-sensitive configuration view
- Time-limited, visible, audited impersonation

## Hard constraints (when built)

- No unrestricted access to SIN, banking, or full payroll payloads
- Every support action requires reason + correlation ID
- Impersonation banner visible to the support actor and logged to the tenant audit trail
- Short TTL; dual control for production tenants preferred
- Separate support role outside ordinary employer/accountant RBAC
