import { BadRequestException, Controller, Get, Module, Param, Post, Res, UploadedFile, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { diskStorage } from 'multer'
import { extname, resolve } from 'path'
import { mkdirSync } from 'fs'
import { randomUUID } from 'crypto'
import { CurrentUser, Public, Roles, tenantId } from '../common/auth'

const uploadDir=resolve(process.cwd(),'uploads')
mkdirSync(uploadDir,{recursive:true})

@Controller('uploads')
class UploadsController{
  @Roles('ORG_ADMIN') @Post('images') @UseInterceptors(FileInterceptor('file',{storage:diskStorage({destination:uploadDir,filename:(req:any,file,cb)=>{const ext=extname(file.originalname).toLowerCase()||'.jpg';cb(null,`${req.user?.organizationId||'platform'}-${randomUUID()}${ext}`)}}),limits:{fileSize:5*1024*1024},fileFilter:(_req,file,cb)=>cb(null,['image/jpeg','image/png','image/webp','image/gif'].includes(file.mimetype))}))
  upload(@CurrentUser()u:any,@UploadedFile()file:any){tenantId(u);if(!file)throw new BadRequestException('请选择 JPG、PNG、WebP 或 GIF 图片，且不超过 5MB');return{url:`/api/v1/uploads/images/${file.filename}`,name:file.filename,size:file.size}}
  @Public() @Get('images/:name') image(@Param('name')name:string,@Res()res:any){if(!/^[a-zA-Z0-9._-]+$/.test(name))throw new BadRequestException('文件名无效');return res.sendFile(name,{root:uploadDir})}
}
@Module({controllers:[UploadsController]}) export class UploadsModule{}
