import { BadRequestException, Body, ConflictException, Controller, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Public, Roles, tenantId } from '../common/auth';

@Controller('organizations') class OrganizationsController{
 constructor(private db:PrismaService){}
 @Roles('PLATFORM_ADMIN') @Get() list(){return this.db.organization.findMany({orderBy:{id:'desc'}})}
 @Roles('PLATFORM_ADMIN') @Post() create(@Body()d:any){return this.db.organization.create({data:d})}
 @Roles('PLATFORM_ADMIN') @Post(':id/admin') async createAdmin(@Param('id')id:string,@Body()d:any){const organizationId=+id;await this.db.organization.findUniqueOrThrow({where:{id:organizationId}});if(await this.db.user.findFirst({where:{phone:d.phone}}))throw new ConflictException('手机号已被使用');const role=await this.db.role.findUniqueOrThrow({where:{code:'ORG_ADMIN'}});return this.db.user.create({data:{organizationId,roleId:role.id,name:d.name,phone:d.phone,position:d.position||'机构管理员',passwordHash:await hash(d.password||'123456',10)},select:{id:true,name:true,phone:true,status:true}})}
 @Public() @Get('brand/:id') brand(@Param('id')id:string){return this.db.organization.findFirstOrThrow({where:{id:+id,status:'ACTIVE'},select:{id:true,name:true,logo:true}})}
 @Get(':id') get(@CurrentUser()u:any,@Param('id')id:string){const target=u.role==='PLATFORM_ADMIN'?+id:tenantId(u);return this.db.organization.findUnique({where:{id:target}})}
 @Patch(':id') update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const target=u.role==='PLATFORM_ADMIN'?+id:tenantId(u),data:any={};for(const key of ['name','logo','phone','address','introduction','campusImages'])if(d[key]!==undefined)data[key]=d[key];if(u.role==='PLATFORM_ADMIN'&&d.status!==undefined)data.status=d.status;return this.db.organization.update({where:{id:target},data})}
}
@Controller('users') class UsersController{
 constructor(private db:PrismaService){}
 @Roles('ORG_ADMIN') @Get() list(@CurrentUser()u:any){return this.db.user.findMany({where:{organizationId:tenantId(u)},select:{id:true,name:true,phone:true,position:true,status:true,role:true,teacher:true}})}
 @Roles('ORG_ADMIN') @Post() async create(@CurrentUser()u:any,@Body()d:any){const org=tenantId(u);if(await this.db.user.findFirst({where:{phone:d.phone}}))throw new ConflictException('手机号已被使用');const role=await this.db.role.findUniqueOrThrow({where:{code:d.role||'STAFF'}});return this.db.$transaction(async tx=>{const user=await tx.user.create({data:{organizationId:org,roleId:role.id,name:d.name,phone:d.phone,position:d.position,passwordHash:await hash(d.password||'123456',10)},select:{id:true,name:true,phone:true,position:true,status:true}});if(role.code==='TEACHER')await tx.teacher.create({data:{organizationId:org,userId:user.id,title:d.position||'英语教师',introduction:d.introduction}});return user})}
 @Roles('ORG_ADMIN') @Patch(':id') async update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const item=await this.db.user.findFirstOrThrow({where:{id:+id,organizationId:tenantId(u)}});const data:any={name:d.name,position:d.position,status:d.status};if(d.password){if(String(d.password).length<6)throw new BadRequestException('新密码不能少于6位');data.passwordHash=await hash(String(d.password),10)}return this.db.user.update({where:{id:item.id},data,select:{id:true,name:true,phone:true,position:true,status:true}})}
}
@Module({controllers:[OrganizationsController,UsersController]}) export class AdminModule{}
