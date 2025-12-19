import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DatabaseService } from '../database/database.service';
import { UserRole } from '@viziqo/database';

export const ROLES_KEY = 'roles';
export const RequireRoles = (...roles: UserRole[]) => {
  return (target: any, propertyKey?: string, descriptor?: PropertyDescriptor) => {
    const Reflector = require('@nestjs/core').Reflector;
    const reflector = new Reflector();
    reflector.set(ROLES_KEY, roles, descriptor?.value || target);
  };
};

@Injectable()
export class RBACGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly db: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // No roles required
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Get user's role from database
    const dbUser = await this.db.user.findUnique({
      where: { id: user.userId },
      select: { role: true },
    });

    if (!dbUser) {
      throw new ForbiddenException('User not found');
    }

    const userRole = dbUser.role as UserRole;

    // Check if user has required role
    // Role hierarchy: OWNER > ADMIN > MANAGER > MEMBER > READONLY
    const roleHierarchy: Record<UserRole, number> = {
      OWNER: 5,
      ADMIN: 4,
      MANAGER: 3,
      MEMBER: 2,
      READONLY: 1,
    };

    const userRoleLevel = roleHierarchy[userRole] || 0;
    const requiredRoleLevel = Math.min(...requiredRoles.map((r) => roleHierarchy[r]));

    if (userRoleLevel < requiredRoleLevel) {
      throw new ForbiddenException(
        `This action requires one of these roles: ${requiredRoles.join(', ')}. Your role: ${userRole}`,
      );
    }

    return true;
  }
}

