import {ArgumentsHost,Catch,ExceptionFilter,HttpStatus} from '@nestjs/common'
import {Prisma} from '@prisma/client'

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter{
  catch(exception:Prisma.PrismaClientKnownRequestError,host:ArgumentsHost){const response=host.switchToHttp().getResponse();if(exception.code==='P2025')return response.status(HttpStatus.NOT_FOUND).json({statusCode:404,message:'请求的数据不存在'});if(exception.code==='P2002')return response.status(HttpStatus.CONFLICT).json({statusCode:409,message:'数据已存在，请勿重复提交'});return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({statusCode:500,message:'数据库操作失败',code:exception.code})}
}
