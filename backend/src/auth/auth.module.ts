import { Body, Controller, Get, Injectable, Module, Post, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { hash, compare } from 'bcryptjs';
import { IsNotEmpty, IsPhoneNumber, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Public } from '../common/auth';

class LoginDto { @IsNotEmpty() phone: string; @MinLength(6) password: string; }
class RegisterDto { @IsNotEmpty() organizationName: string; @IsNotEmpty() name: string; @IsNotEmpty() phone: string; @MinLength(6) password: string; }

@Injectable()
class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) { super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: config.getOrThrow('JWT_SECRET') }); }
  validate(payload: any) { return payload; }
}
@Injectable()
class AuthService {
  constructor(private db: PrismaService, private jwt: JwtService) {}
  private token(user: any) { return this.jwt.sign({ sub:user.id, organizationId:user.organizationId, role:user.role.code, name:user.name }); }
  async login(dto: LoginDto) {
    const users = await this.db.user.findMany({ where:{ phone:dto.phone, status:'ACTIVE' }, include:{ role:true, organization:true } });
    let user: (typeof users)[number] | undefined;
    for (const candidate of users) {
      if (await compare(dto.password, candidate.passwordHash)) { user = candidate; break; }
    }
    if (!user) throw new UnauthorizedException('手机号或密码错误');
    if (user.organization && user.organization.status !== 'ACTIVE') throw new UnauthorizedException('机构已停用，请联系平台管理员');
    return { accessToken:this.token(user), user:{ id:user.id,name:user.name,phone:user.phone,role:user.role.code,organization:user.organization } };
  }
  async register(dto: RegisterDto) {
    const exists = await this.db.user.findFirst({ where:{ phone:dto.phone } });
    if (exists) throw new ConflictException('手机号已注册');
    const role = await this.db.role.upsert({ where:{code:'ORG_ADMIN'},update:{},create:{code:'ORG_ADMIN',name:'机构管理员'} });
    const result = await this.db.$transaction(async (tx) => {
      const organization = await tx.organization.create({ data:{ name:dto.organizationName } });
      const user = await tx.user.create({ data:{ organizationId:organization.id,roleId:role.id,name:dto.name,phone:dto.phone,passwordHash:await hash(dto.password,10) }, include:{ role:true,organization:true } });
      return user;
    });
    return { accessToken:this.token(result), user:{id:result.id,name:result.name,role:result.role.code,organization:result.organization} };
  }
  async me(user:any) { return this.db.user.findUnique({where:{id:user.sub},select:{id:true,name:true,phone:true,position:true,status:true,organization:true,role:{select:{code:true,name:true}}}}); }
}
@Controller('auth')
class AuthController {
  constructor(private service:AuthService) {}
  @Public() @Post('login') login(@Body() dto:LoginDto){return this.service.login(dto);}
  @Public() @Post('register') register(@Body() dto:RegisterDto){return this.service.register(dto);}
  @Get('me') me(@CurrentUser() user:any){return this.service.me(user);}
}
@Module({imports:[PassportModule,JwtModule.registerAsync({imports:[ConfigModule],inject:[ConfigService],useFactory:(c:ConfigService)=>({secret:c.get('JWT_SECRET'),signOptions:{expiresIn:c.get('JWT_EXPIRES_IN')||'7d'}})})],controllers:[AuthController],providers:[AuthService,JwtStrategy],exports:[JwtModule]})
export class AuthModule {}
