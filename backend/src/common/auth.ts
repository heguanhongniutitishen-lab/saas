import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, createParamDecorator } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { RoleCode } from '@prisma/client';

export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: RoleCode[]) => SetMetadata('roles', roles);
export const CurrentUser = createParamDecorator((_data, ctx) => ctx.switchToHttp().getRequest().user);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) { super(); }
  canActivate(ctx: ExecutionContext) {
    return this.reflector.getAllAndOverride<boolean>('public', [ctx.getHandler(), ctx.getClass()]) || super.canActivate(ctx);
  }
}
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<RoleCode[]>('roles', [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const user = ctx.switchToHttp().getRequest().user;
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('无权执行此操作');
    return true;
  }
}
export function tenantId(user: any): number {
  if (!user?.organizationId) throw new ForbiddenException('当前账号未绑定机构');
  return Number(user.organizationId);
}
