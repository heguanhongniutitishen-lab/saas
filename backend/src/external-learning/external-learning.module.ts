import {BadRequestException,Body,Controller,Get,Module,Param,Patch,Post,Query,UploadedFile,UseInterceptors} from '@nestjs/common'
import {FileInterceptor} from '@nestjs/platform-express'
import * as ExcelJS from 'exceljs'
import {CurrentUser,Roles,tenantId} from '../common/auth'
import {PrismaService} from '../prisma/prisma.service'

const ROLES:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER','COUNSELOR','STAFF']
const SOURCE_TYPES=new Set(['MANUAL','IMPORT','API','HUIPINDU'])
const cell=(row:ExcelJS.Row,names:string[])=>{for(const c of row.worksheet.getRow(1).values as any[]){void c};const headers=(row.worksheet.getRow(1).values as any[]).map(x=>String(x||'').trim());const index=headers.findIndex(x=>names.includes(x));return index>=0?row.getCell(index).value:undefined}
const value=(v:any)=>v&&typeof v==='object'&&'text'in v?v.text:v instanceof Date?v:String(v??'').trim()

@Controller('external-learning')
export class ExternalLearningController{
  constructor(private db:PrismaService){}

  @Roles(...ROLES) @Get('sources') sources(@CurrentUser()u:any){return this.db.externalLearningSource.findMany({where:{organizationId:tenantId(u)},orderBy:{id:'desc'}})}
  @Roles('ORG_ADMIN') @Post('sources') async createSource(@CurrentUser()u:any,@Body()d:any){const organizationId=tenantId(u),type=String(d.type||'').toUpperCase();if(!d.name||!SOURCE_TYPES.has(type))throw new BadRequestException('来源名称或来源类型不正确');return this.db.externalLearningSource.create({data:{organizationId,name:d.name,type,description:d.description,status:d.status||'ACTIVE',configJson:type==='API'||type==='HUIPINDU'?d.config||undefined:undefined}})}
  @Roles('ORG_ADMIN') @Patch('sources/:id') async updateSource(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const organizationId=tenantId(u),row=await this.db.externalLearningSource.findFirstOrThrow({where:{id:+id,organizationId}});const data:any={};for(const key of ['name','description','status'])if(d[key]!==undefined)data[key]=d[key];if(d.config!==undefined)data.configJson=d.config;return this.db.externalLearningSource.update({where:{id:row.id},data})}

  @Roles(...ROLES) @Get('records') records(@CurrentUser()u:any,@Query('studentId')studentId?:string,@Query('from')from?:string,@Query('to')to?:string){const organizationId=tenantId(u),where:any={organizationId};if(studentId)where.studentId=+studentId;if(from||to)where.recordDate={...(from?{gte:new Date(from)}:{}),...(to?{lte:new Date(to)}:{})};return this.db.externalLearningRecord.findMany({where,orderBy:{recordDate:'desc'},take:500})}
  @Roles(...ROLES) @Post('records') async createRecord(@CurrentUser()u:any,@Body()d:any){const organizationId=tenantId(u);await this.db.student.findFirstOrThrow({where:{id:+d.studentId,organizationId}});let source:any=null;if(d.sourceId)source=await this.db.externalLearningSource.findFirstOrThrow({where:{id:+d.sourceId,organizationId,status:'ACTIVE'}});return this.db.externalLearningRecord.create({data:{organizationId,studentId:+d.studentId,sourceId:source?.id,sourceType:source?.type||'MANUAL',learningType:d.learningType||'GENERAL',learningCount:+d.learningCount||0,learningHours:+d.learningHours||0,vocabularyCount:+d.vocabularyCount||0,readingCount:+d.readingCount||0,score:d.score===undefined||d.score===null?null:+d.score,description:d.description,recordDate:d.recordDate?new Date(d.recordDate):new Date(),createdBy:u.sub}})}

  @Roles('ORG_ADMIN','CAMPUS_ADMIN','TEACHER') @Post('import') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:10*1024*1024}}))
  async importFile(@CurrentUser()u:any,@UploadedFile()file:any,@Body()d:any){
    const organizationId=tenantId(u)
    if(!file||!file.originalname.match(/\.xlsx$/i))throw new BadRequestException('请上传不超过 10MB 的 XLSX 文件')
    let source:any=null;if(d.sourceId)source=await this.db.externalLearningSource.findFirstOrThrow({where:{id:+d.sourceId,organizationId,status:'ACTIVE'}})
    const task=await this.db.externalImportTask.create({data:{organizationId,sourceType:source?.type||'IMPORT',sourceId:source?.id,fileUrl:`imports/${Date.now()}-${String(file.originalname).replace(/[^a-zA-Z0-9._-]/g,'_')}`,status:'PROCESSING',createdBy:u.sub}})
    try{
      const book=new ExcelJS.Workbook();await book.xlsx.load(file.buffer);const sheet=book.worksheets[0]
      if(!sheet)throw new BadRequestException('Excel 中没有可读取的工作表')
      const errors:any[]=[],records:any[]=[]
      for(let rowNumber=2;rowNumber<=sheet.rowCount;rowNumber++){
        const row=sheet.getRow(rowNumber);if(!row.hasValues)continue
        try{
          const studentId=Number(value(cell(row,['student_id','studentId','学生ID']))),studentName=String(value(cell(row,['student_name','studentName','学生姓名']))||'')
          const student=studentId?await this.db.student.findFirst({where:{id:studentId,organizationId}}):studentName?await this.db.student.findFirst({where:{name:studentName,organizationId}}):null
          if(!student)throw new Error('未找到本机构学生，请填写学生ID或准确学生姓名')
          const dateValue=value(cell(row,['record_date','recordDate','记录日期'])),recordDate=dateValue instanceof Date?dateValue:new Date(String(dateValue||''))
          if(Number.isNaN(recordDate.getTime()))throw new Error('记录日期格式错误')
          records.push({organizationId,studentId:student.id,sourceId:source?.id,sourceType:source?.type||'IMPORT',learningType:String(value(cell(row,['learning_type','learningType','学习类型']))||'GENERAL'),learningCount:Number(value(cell(row,['learning_count','learningCount','学习次数']))||0),learningHours:Number(value(cell(row,['learning_hours','learningHours','学习时长']))||0),vocabularyCount:Number(value(cell(row,['vocabulary_count','vocabularyCount','单词数量']))||0),readingCount:Number(value(cell(row,['reading_count','readingCount','阅读数量']))||0),score:value(cell(row,['score','成绩']))===''?null:Number(value(cell(row,['score','成绩']))),description:String(value(cell(row,['description','备注']))||''),recordDate,importTaskId:task.id,createdBy:u.sub})
        }catch(error:any){errors.push({row:rowNumber,message:error.message})}
      }
      if(records.length)await this.db.externalLearningRecord.createMany({data:records})
      return this.db.externalImportTask.update({where:{id:task.id},data:{status:errors.length?'PARTIAL_SUCCESS':'SUCCESS',totalRows:records.length+errors.length,successRows:records.length,failedRows:errors.length,errorMessage:errors.length?'部分数据校验失败':null,errorRowsJson:errors}})
    }catch(error:any){await this.db.externalImportTask.update({where:{id:task.id},data:{status:'FAILED',errorMessage:error.message}});throw error}
  }
  @Roles(...ROLES) @Get('imports/:id') importResult(@CurrentUser()u:any,@Param('id')id:string){return this.db.externalImportTask.findFirstOrThrow({where:{id:+id,organizationId:tenantId(u)}})}
}

@Module({controllers:[ExternalLearningController]})
export class ExternalLearningModule{}
