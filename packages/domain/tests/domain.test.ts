import { describe, it, expect } from 'vitest';
import { PERMISSIONS } from '@utkarsh/contracts';
import {
  assertApplicationTransition,
  assertLeadTransition,
  assertPermission,
  assertTicketTransition,
  resolvePermissionsForRoles,
} from '../src/index.js';

describe('@utkarsh/domain RBAC and state machines', () => {
  it('denies admin permissions to customer and staff roles', () => {
    const staffPerms = resolvePermissionsForRoles(['STAFF']);
    const staffActor = {
      userId: 'u1',
      sessionId: 's1',
      roles: ['STAFF' as const],
      permissions: staffPerms,
      staffProfileId: 'st1',
      customerId: null,
      regionScopes: ['GJ'],
      mfaVerified: true,
    };

    expect(() => assertPermission(staffActor, PERMISSIONS.LEAD_READ_OWN)).not.toThrow();
    expect(() => assertPermission(staffActor, PERMISSIONS.ROLE_MANAGE)).toThrow(
      expect.objectContaining({ name: 'ForbiddenError', code: 'FORBIDDEN' })
    );
  });

  it('enforces valid lead, application, and ticket state transitions', () => {
    expect(() => assertLeadTransition('NEW', 'QUEUED')).not.toThrow();
    expect(() => assertLeadTransition('WITHDRAWN', 'ASSIGNED')).toThrow(
      expect.objectContaining({ name: 'InvalidTransitionError', code: 'INVALID_TRANSITION' })
    );

    expect(() => assertApplicationTransition('DRAFT', 'SUBMITTED')).not.toThrow();
    expect(() => assertApplicationTransition('DRAFT', 'LENDER_CONFIRMED_APPROVED')).toThrow(
      expect.objectContaining({ name: 'InvalidTransitionError', code: 'INVALID_TRANSITION' })
    );

    expect(() => assertTicketTransition('RESOLVED', 'REOPENED')).not.toThrow();
    expect(() => assertTicketTransition('CLOSED', 'OPEN')).toThrow(
      expect.objectContaining({ name: 'InvalidTransitionError', code: 'INVALID_TRANSITION' })
    );
  });
});
