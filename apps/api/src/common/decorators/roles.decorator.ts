import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@viziqo/database';

export const ROLES_KEY = 'roles';

/**
 * Decorator to specify required roles for an endpoint
 * Usage: @Roles(UserRole.ADMIN, UserRole.OWNER)
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

// Alias for backward compatibility
export const RequireRoles = Roles;

