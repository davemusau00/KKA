import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { CreateTaskSchema, UpdateTaskSchema, UpdateTaskStatusSchema } from "@kka/contracts";
import { CurrentUser, RequireAnyPermissions, RequirePermissions } from "../../platform/auth/decorators";
import type { RequestUser } from "../../platform/auth/auth.types";
import { TasksService } from "./tasks.service";

@Controller("tasks")
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @RequirePermissions("task.view")
  list(
    @CurrentUser() user: RequestUser,
    @Query("matterId") matterId?: string,
    @Query("assignedToId") assignedToId?: string,
    @Query("status") status?: string
  ) {
    return this.tasks.list(user.firmId, { matterId, assignedToId, status }, user);
  }

  @Get(":id")
  @RequirePermissions("task.view")
  get(@CurrentUser() user: RequestUser, @Param("id") id: string) {
    return this.tasks.get(user.firmId, id, user);
  }

  @Post()
  @RequirePermissions("task.create")
  create(@CurrentUser() user: RequestUser, @Body() body: unknown) {
    return this.tasks.create(user.firmId, user.id, CreateTaskSchema.parse(body));
  }

  @Post(":id/status")
  @RequireAnyPermissions("task.edit", "task.complete")
  status(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    return this.tasks.setStatus(user.firmId, user.id, id, UpdateTaskStatusSchema.parse(body));
  }

  @Patch(":id")
  @RequirePermissions("task.edit")
  update(@CurrentUser() user: RequestUser, @Param("id") id: string, @Body() body: unknown) {
    return this.tasks.update(user.firmId, user.id, id, UpdateTaskSchema.parse(body));
  }

  @Delete(":id")
  @RequirePermissions("task.edit")
  archive(@CurrentUser() user: RequestUser, @Param("id") id: string) {
    return this.tasks.archive(user.firmId, user.id, id);
  }
}
