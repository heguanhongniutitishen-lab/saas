import {BadRequestException,Body,Controller,Delete,Get,Module,Param,Patch,Post,Query} from '@nestjs/common'
import {CurrentUser,Roles,tenantId} from '../common/auth'
import {PrismaService} from '../prisma/prisma.service'
import {GrowthReportsService,TeachingGrowthModule} from '../teaching-growth/teaching-growth.module'

const READ:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER','COUNSELOR','STAFF']
const EDIT:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER']
const DEFAULT_SECTIONS=['OVERVIEW','ATTENDANCE','HOMEWORK','ABILITY','PLAN','TEACHER_FEEDBACK']
const DEFAULT_TAGS=[['LEARNING','学习主动'],['LEARNING','课堂专注'],['LEARNING','坚持练习'],['VOCABULARY','词汇积累明显'],['GRAMMAR','语法基础扎实'],['READING','阅读理解提升'],['SPEAKING','敢于开口表达'],['HOMEWORK','作业完成认真'],['PROGRESS','进步显著'],['PROGRESS','学习状态稳定']]

@Controller('growth-reports')
export class GrowthReportCenterController{
  constructor(private db:PrismaService,private generator:GrowthReportsService){}
  @Roles(...READ) @Get() list(@CurrentUser()u:any,@Query('status')status?:string,@Query('studentId')studentId?:string){const organizationId=tenantId(u);return this.db.studentGrowthReport.findMany({where:{organizationId,deletedAt:null,status:status||undefined,studentId:studentId?+studentId:undefined},orderBy:{createdAt:'desc'},take:300})}
  @Roles(...EDIT) @Post('auto-generate') generate(@CurrentUser()u:any,@Body()d:any){return this.generator.create(tenantId(u),u.sub,d)}
  @Roles(...EDIT) @Patch(':id/review') async review(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){
    const organizationId=tenantId(u),report=await this.db.studentGrowthReport.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}})
    const tagIds=(d.evaluationTagIds||[]).map(Number),tags=tagIds.length?await this.db.growthEvaluationTag.findMany({where:{organizationId,id:{in:tagIds},status:'ACTIVE'}}):[]
    if(tags.length!==tagIds.length)throw new BadRequestException('评价标签不存在或不属于当前机构')
    const teacherContent={...(report.teacherContentJson as any||{}),evaluationTags:tags.map(x=>({id:x.id,category:x.category,name:x.name,tone:x.tone})),teacherSuggestion:String(d.teacherSuggestion||''),sectionOverrides:d.sectionOverrides||{}}
    return this.db.studentGrowthReport.update({where:{id:report.id},data:{teacherContentJson:teacherContent,reviewStatus:d.action==='RETURNED'?'RETURNED':'APPROVED',reviewedBy:u.sub,reviewedAt:new Date(),reviewComment:d.reviewComment||null}})
  }
}

@Controller('growth-report-statistics')
export class GrowthReportStatisticsController{
  constructor(private db:PrismaService){}
  @Roles(...READ) @Get() async stats(@CurrentUser()u:any){const organizationId=tenantId(u),[total,drafts,published,viewed,pending]=await Promise.all([this.db.studentGrowthReport.count({where:{organizationId,deletedAt:null}}),this.db.studentGrowthReport.count({where:{organizationId,deletedAt:null,status:'DRAFT'}}),this.db.studentGrowthReport.count({where:{organizationId,deletedAt:null,status:'PUBLISHED'}}),this.db.studentGrowthReport.count({where:{organizationId,deletedAt:null,viewedAt:{not:null}}}),this.db.studentGrowthReport.count({where:{organizationId,deletedAt:null,reviewStatus:'PENDING'}})]);return{total,drafts,published,viewed,pendingReview:pending,viewRate:published?Math.round(viewed/published*100):0}}
}

@Controller('growth-report-templates')
export class GrowthReportTemplatesController{
  constructor(private db:PrismaService){}
  private async ensure(organizationId:number){await this.db.growthReportTemplate.createMany({data:[{organizationId,name:'标准成长报告',description:'适用于常规阶段学习反馈',sectionsJson:DEFAULT_SECTIONS,isDefault:true,status:'ACTIVE'}],skipDuplicates:true})}
  @Roles(...READ) @Get() async list(@CurrentUser()u:any){const organizationId=tenantId(u);await this.ensure(organizationId);return this.db.growthReportTemplate.findMany({where:{organizationId},orderBy:[{isDefault:'desc'},{id:'asc'}]})}
  @Roles('ORG_ADMIN') @Post() async create(@CurrentUser()u:any,@Body()d:any){const organizationId=tenantId(u);if(!d.name)throw new BadRequestException('请输入模板名称');if(d.isDefault)await this.db.growthReportTemplate.updateMany({where:{organizationId},data:{isDefault:false}});return this.db.growthReportTemplate.create({data:{organizationId,name:d.name,description:d.description,sectionsJson:d.sections||DEFAULT_SECTIONS,themeJson:d.theme||undefined,isDefault:!!d.isDefault,status:d.status||'ACTIVE'}})}
  @Roles('ORG_ADMIN') @Patch(':id') async update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const organizationId=tenantId(u),row=await this.db.growthReportTemplate.findFirstOrThrow({where:{id:+id,organizationId}});if(d.isDefault)await this.db.growthReportTemplate.updateMany({where:{organizationId},data:{isDefault:false}});const data:any={};for(const key of ['name','description','isDefault','status'])if(d[key]!==undefined)data[key]=d[key];if(d.sections)data.sectionsJson=d.sections;if(d.theme)data.themeJson=d.theme;return this.db.growthReportTemplate.update({where:{id:row.id},data})}
}

@Controller('growth-evaluation-tags')
export class GrowthEvaluationTagsController{
  constructor(private db:PrismaService){}
  private async ensure(organizationId:number){await this.db.growthEvaluationTag.createMany({data:DEFAULT_TAGS.map((x,i)=>({organizationId,category:x[0],name:x[1],sortOrder:(i+1)*10})),skipDuplicates:true})}
  @Roles(...READ) @Get() async list(@CurrentUser()u:any){const organizationId=tenantId(u);await this.ensure(organizationId);return this.db.growthEvaluationTag.findMany({where:{organizationId},orderBy:{sortOrder:'asc'}})}
  @Roles('ORG_ADMIN') @Post() create(@CurrentUser()u:any,@Body()d:any){const organizationId=tenantId(u);if(!d.name||!d.category)throw new BadRequestException('请输入标签名称和分类');return this.db.growthEvaluationTag.create({data:{organizationId,name:d.name,category:d.category,tone:d.tone||'POSITIVE',sortOrder:+d.sortOrder||0,status:d.status||'ACTIVE'}})}
  @Roles('ORG_ADMIN') @Patch(':id') async update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const organizationId=tenantId(u),row=await this.db.growthEvaluationTag.findFirstOrThrow({where:{id:+id,organizationId}});const data:any={};for(const key of ['name','category','tone','sortOrder','status'])if(d[key]!==undefined)data[key]=d[key];return this.db.growthEvaluationTag.update({where:{id:row.id},data})}
}

@Controller('teaching-records')
export class TeachingRecordsController{
  constructor(private db:PrismaService){}
  private async student(organizationId:number,id:any){return this.db.student.findFirstOrThrow({where:{id:+id,organizationId}})}
  @Roles(...READ) @Get('student/:studentId') async list(@CurrentUser()u:any,@Param('studentId')studentId:string,@Query('from')from?:string,@Query('to')to?:string){const organizationId=tenantId(u);await this.student(organizationId,studentId);const range:any={...(from?{gte:new Date(from)}:{}),...(to?{lte:new Date(to)}:{})};return{lessons:await this.db.studentLessonRecord.findMany({where:{organizationId,studentId:+studentId,lessonDate:Object.keys(range).length?range:undefined},orderBy:{lessonDate:'desc'}}),attendance:await this.db.studentAttendanceRecord.findMany({where:{organizationId,studentId:+studentId,attendanceDate:Object.keys(range).length?range:undefined},orderBy:{attendanceDate:'desc'}}),homework:await this.db.studentHomeworkRecord.findMany({where:{organizationId,studentId:+studentId,assignedAt:Object.keys(range).length?range:undefined},orderBy:{assignedAt:'desc'}})}}
  @Roles(...EDIT) @Post('lessons') async lesson(@CurrentUser()u:any,@Body()d:any){const organizationId=tenantId(u);await this.student(organizationId,d.studentId);return this.db.studentLessonRecord.create({data:{organizationId,studentId:+d.studentId,courseId:d.courseId?+d.courseId:null,learningPlanId:d.learningPlanId?+d.learningPlanId:null,lessonDate:new Date(d.lessonDate),plannedHours:+d.plannedHours||1,completedHours:+d.completedHours||0,status:d.status||'COMPLETED',learningContent:d.learningContent,createdBy:u.sub}})}
  @Roles(...EDIT) @Post('attendance') async attendance(@CurrentUser()u:any,@Body()d:any){const organizationId=tenantId(u);await this.student(organizationId,d.studentId);return this.db.studentAttendanceRecord.create({data:{organizationId,studentId:+d.studentId,lessonRecordId:d.lessonRecordId?+d.lessonRecordId:null,attendanceDate:new Date(d.attendanceDate),status:d.status||'PRESENT',remark:d.remark,createdBy:u.sub}})}
  @Roles(...EDIT) @Post('homework') async homework(@CurrentUser()u:any,@Body()d:any){const organizationId=tenantId(u);await this.student(organizationId,d.studentId);return this.db.studentHomeworkRecord.create({data:{organizationId,studentId:+d.studentId,lessonRecordId:d.lessonRecordId?+d.lessonRecordId:null,title:d.title||'阶段作业',assignedAt:new Date(d.assignedAt),completedAt:d.completedAt?new Date(d.completedAt):null,status:d.status||'ASSIGNED',score:d.score===undefined?null:+d.score,teacherComment:d.teacherComment,createdBy:u.sub}})}
  @Roles(...EDIT) @Delete(':type/:id') async remove(@CurrentUser()u:any,@Param('type')type:string,@Param('id')id:string){const organizationId=tenantId(u),model:any=type==='lessons'?this.db.studentLessonRecord:type==='attendance'?this.db.studentAttendanceRecord:type==='homework'?this.db.studentHomeworkRecord:null;if(!model)throw new BadRequestException('记录类型不正确');const row=await model.findFirstOrThrow({where:{id:+id,organizationId}});await model.delete({where:{id:row.id}});return{success:true}}
}

@Module({imports:[TeachingGrowthModule],controllers:[GrowthReportCenterController,GrowthReportStatisticsController,GrowthReportTemplatesController,GrowthEvaluationTagsController,TeachingRecordsController]})
export class GrowthReportCenterModule{}
