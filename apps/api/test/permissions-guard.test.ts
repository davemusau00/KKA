import test from "node:test";
import assert from "node:assert/strict";
import { Reflector } from "@nestjs/core";
import { PermissionsGuard } from "../src/platform/auth/permissions.guard";
import { REQUIRED_ANY_PERMISSIONS } from "../src/platform/auth/decorators";

const handler = () => undefined;
Reflect.defineMetadata(REQUIRED_ANY_PERMISSIONS, ["task.edit", "task.complete"], handler);

function context(permissions: string[]) {
  return {
    getHandler: () => handler,
    getClass: () => class TestController {},
    switchToHttp: () => ({ getRequest: () => ({ authUser: { permissions } }) }),
  } as any;
}

test("permissions guard supports any-of permission contracts", () => {
  const guard = new PermissionsGuard(new Reflector());
  assert.equal(guard.canActivate(context(["task.complete"])), true);
  assert.equal(guard.canActivate(context(["task.edit"])), true);
  assert.throws(() => guard.canActivate(context(["task.view"])), /Requires one of permissions/);
});
