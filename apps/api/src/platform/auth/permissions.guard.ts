import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { REQUIRED_ANY_PERMISSIONS, REQUIRED_PERMISSIONS } from "./decorators";
import type { AuthenticatedRequest } from "./auth.types";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS, [
        context.getHandler(),
        context.getClass()
      ]) ?? [];
    const requiredAny = this.reflector.getAllAndOverride<string[]>(REQUIRED_ANY_PERMISSIONS, [
      context.getHandler(),
      context.getClass()
    ]) ?? [];

    if (required.length === 0 && requiredAny.length === 0) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.authUser;
    if (!user) throw new ForbiddenException("No authenticated permission context");

    const missing = required.filter((permission) => !user.permissions.includes(permission));
    if (missing.length > 0) {
      throw new ForbiddenException(`Missing permissions: ${missing.join(", ")}`);
    }
    if (requiredAny.length > 0 && !requiredAny.some((permission) => user.permissions.includes(permission))) {
      throw new ForbiddenException(`Requires one of permissions: ${requiredAny.join(", ")}`);
    }
    return true;
  }
}
