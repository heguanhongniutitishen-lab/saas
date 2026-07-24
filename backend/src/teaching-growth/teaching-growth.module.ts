import {BadRequestException,Body,Controller,Delete,Get,Injectable,Module,Param,Patch,Post} from '@nestjs/common'
import {randomBytes} from 'crypto'
import {CurrentUser,Public,Roles,tenantId} from '../common/auth'
import {PrismaService} from '../prisma/prisma.service'

const READ:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER','COUNSELOR','STAFF']
const EDIT:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER']

@Controller('teacher-feedbacks')
export class TeacherFeedbackController{
  constructor(private db:PrismaService){}
  @Roles(...EDIT) @Post() async create(@CurrentUser()u:any,@Body()d:any){
    const organizationId=tenantId(u)
    await this.db.student.findFirstOrThrow({where:{id:+d.studentId,organizationId}})
    const teacher=await this.resolveTeacher(organizationId,u,+d.teacherId||undefined)
    if(!d.period)throw new BadRequestException('请填写反馈周期')
    const selectedTags=Array.isArray(d.evaluationTags)?d.evaluationTags:[]
    return this.db.teacherLearningFeedback.create({data:{organizationId,studentId:+d.studentId,teacherId:teacher.id,period:d.period,stagePerformance:d.stagePerformance,classroomPerformance:d.classroomPerformance,vocabularyComment:d.vocabularyComment,grammarComment:d.grammarComment,readingComment:d.readingComment,speakingComment:d.speakingComment,homeworkStatus:d.homeworkStatus,teacherComment:d.teacherComment,evaluationTagsJson:selectedTags,generatedSummary:selectedTags.length?`本阶段${selectedTags.join('、')}。${d.teacherComment||''}`:d.teacherComment,createdBy:u.sub}})
  }
  @Roles(...READ) @Get('student/:studentId') async student(@CurrentUser()u:any,@Param('studentId')studentId:string){const organizationId=tenantId(u);await this.db.student.findFirstOrThrow({where:{id:+studentId,organizationId}});return this.db.teacherLearningFeedback.findMany({where:{organizationId,studentId:+studentId,deletedAt:null},orderBy:{createdAt:'desc'}})}
  @Roles(...READ) @Get(':id') detail(@CurrentUser()u:any,@Param('id')id:string){return this.db.teacherLearningFeedback.findFirstOrThrow({where:{id:+id,organizationId:tenantId(u),deletedAt:null}})}
  @Roles(...EDIT) @Patch(':id') async update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const organizationId=tenantId(u);const row=await this.db.teacherLearningFeedback.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}});const data:any={};for(const key of ['period','stagePerformance','classroomPerformance','vocabularyComment','grammarComment','readingComment','speakingComment','homeworkStatus','teacherComment'])if(d[key]!==undefined)data[key]=d[key];if(Array.isArray(d.evaluationTags)){data.evaluationTagsJson=d.evaluationTags;data.generatedSummary=`本阶段${d.evaluationTags.join('、')}。${d.teacherComment??row.teacherComment??''}`}return this.db.teacherLearningFeedback.update({where:{id:row.id},data})}
  @Roles(...EDIT) @Delete(':id') async remove(@CurrentUser()u:any,@Param('id')id:string){const organizationId=tenantId(u);const row=await this.db.teacherLearningFeedback.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}});await this.db.teacherLearningFeedback.update({where:{id:row.id},data:{deletedAt:new Date()}});return{success:true}}
  private async resolveTeacher(organizationId:number,u:any,requested?:number){if(requested)return this.db.teacher.findFirstOrThrow({where:{id:requested,organizationId}});return this.db.teacher.findFirstOrThrow({where:{userId:u.sub,organizationId}})}
}

@Injectable()
export class GrowthReportsService{
  constructor(private db:PrismaService){}
  async create(organizationId:number,userId:number,d:any){
    const student=await this.db.student.findFirstOrThrow({where:{id:+d.studentId,organizationId}})
    const periodEnd=d.periodEnd?new Date(d.periodEnd):new Date(),periodStart=d.periodStart?new Date(d.periodStart):new Date(periodEnd.getTime()-90*86400000)
    if(Number.isNaN(periodStart.getTime())||Number.isNaN(periodEnd.getTime())||periodStart>=periodEnd)throw new BadRequestException('学习周期设置不正确')
    const sessions=await this.db.assessmentSession.findMany({where:{organizationId,studentId:student.id,submittedAt:{gte:periodStart,lte:periodEnd},status:{in:['SCORED','REPORT_READY']}},orderBy:{submittedAt:'asc'}})
    const sessionIds=sessions.map(x=>x.id)
    const [records,feedbacks,plan,scores,lessons,attendance,homework,template]=await Promise.all([
      this.db.externalLearningRecord.findMany({where:{organizationId,studentId:student.id,recordDate:{gte:periodStart,lte:periodEnd}}}),
      this.db.teacherLearningFeedback.findMany({where:{organizationId,studentId:student.id,createdAt:{gte:periodStart,lte:periodEnd},deletedAt:null},orderBy:{createdAt:'asc'}}),
      this.db.studentLearningPlan.findFirst({where:{organizationId,studentId:student.id,deletedAt:null},orderBy:{createdAt:'desc'}}),
      sessionIds.length?this.db.assessmentDimensionScore.findMany({where:{organizationId,sessionId:{in:sessionIds}}}):Promise.resolve([]),
      this.db.studentLessonRecord.findMany({where:{organizationId,studentId:student.id,lessonDate:{gte:periodStart,lte:periodEnd}}}),
      this.db.studentAttendanceRecord.findMany({where:{organizationId,studentId:student.id,attendanceDate:{gte:periodStart,lte:periodEnd}}}),
      this.db.studentHomeworkRecord.findMany({where:{organizationId,studentId:student.id,assignedAt:{gte:periodStart,lte:periodEnd}}}),
      d.templateId?this.db.growthReportTemplate.findFirst({where:{id:+d.templateId,organizationId,status:'ACTIVE'}}):this.db.growthReportTemplate.findFirst({where:{organizationId,status:'ACTIVE'},orderBy:[{isDefault:'desc'},{id:'asc'}]})
    ])
    const dimensionIds=[...new Set(scores.map(x=>x.dimensionId))],dimensions=dimensionIds.length?await this.db.assessmentDimension.findMany({where:{id:{in:dimensionIds}}}):[]
    const dimensionMap=new Map(dimensions.map(x=>[x.id,x]))
    const abilityChanges=dimensionIds.map(dimensionId=>{const rows=scores.filter(x=>x.dimensionId===dimensionId).sort((a,b)=>sessionIds.indexOf(a.sessionId)-sessionIds.indexOf(b.sessionId));const dim=dimensionMap.get(dimensionId);return{dimensionId,code:dim?.code,name:dim?.name,firstScore:rows[0]?.scoreRate??0,currentScore:rows.at(-1)?.scoreRate??0,change:(rows.at(-1)?.scoreRate??0)-(rows[0]?.scoreRate??0)}})
    const plannedHours=lessons.reduce((s,x)=>s+Number(x.plannedHours),0),completedHours=lessons.reduce((s,x)=>s+Number(x.completedHours),0),externalHours=records.reduce((s,x)=>s+Number(x.learningHours),0)
    const attendanceCompleted=attendance.filter(x=>['PRESENT','LATE'].includes(x.status)).length,homeworkCompleted=homework.filter(x=>x.status==='COMPLETED').length
    const learningDates=[...lessons.map(x=>x.lessonDate),...records.map(x=>x.recordDate)]
    const statistics={dataSource:lessons.length?'SAAS':'EXTERNAL',learningHours:Number((lessons.length?completedHours:externalHours).toFixed(2)),plannedHours:Number(plannedHours.toFixed(2)),completedHours:Number(completedHours.toFixed(2)),courseCompletionRate:plannedHours?Math.round(completedHours/plannedHours*100):0,attendanceScheduled:attendance.length,attendanceCompleted,attendanceRate:attendance.length?Math.round(attendanceCompleted/attendance.length*100):0,homeworkAssigned:homework.length,homeworkCompleted,homeworkCompletionRate:homework.length?Math.round(homeworkCompleted/homework.length*100):0,completedTasks:lessons.length+records.reduce((s,x)=>s+x.learningCount,0),learningDays:new Set(learningDates.map(x=>x.toISOString().slice(0,10))).size,assessmentCount:sessions.length,vocabularyCount:records.reduce((s,x)=>s+x.vocabularyCount,0),readingCount:records.reduce((s,x)=>s+x.readingCount,0)}
    let nextPlan:any={}
    if(plan){const modules=await this.db.studentLearningPlanModule.findMany({where:{organizationId,planId:plan.id,enabled:true}});const planCompleted=lessons.filter(x=>x.learningPlanId===plan.id).reduce((s,x)=>s+Number(x.completedHours),0);nextPlan={planId:plan.id,name:plan.name,totalLessons:plan.totalLessons,completedLessons:Number(planCompleted.toFixed(2)),completionRate:plan.totalLessons?Math.round(planCompleted/plan.totalLessons*100):0,suggestedWeeks:plan.suggestedWeeks,teacherComment:plan.teacherComment,modules:modules.map(x=>({name:x.moduleName,lessons:x.lessons,scoreRate:x.sourceScoreRate}))}}
    const autoContent={student:{name:student.name,grade:student.grade,school:student.school,learningStage:student.learningStage},period:{start:periodStart,end:periodEnd},overview:`本周期累计完成 ${statistics.learningHours} 课时，出勤率 ${statistics.attendanceRate}%，作业完成率 ${statistics.homeworkCompletionRate}%，完成 ${statistics.assessmentCount} 次阶段测评。`,highlights:abilityChanges.filter(x=>x.change>0).sort((a,b)=>b.change-a.change).slice(0,3).map(x=>`${x.name}提升 ${x.change} 分`),sections:template?.sectionsJson||['OVERVIEW','ATTENDANCE','HOMEWORK','ABILITY','PLAN','TEACHER_FEEDBACK']}
    return this.db.studentGrowthReport.create({data:{organizationId,studentId:student.id,teacherId:d.teacherId?+d.teacherId:null,learningPlanId:plan?.id,templateId:template?.id,title:d.title||`${student.name}英语成长报告`,periodStart,periodEnd,courseStage:d.courseStage||student.learningStage,statisticsJson:statistics,abilityChangesJson:abilityChanges,teacherFeedbackJson:feedbacks,nextPlanJson:nextPlan,autoContentJson:autoContent,teacherContentJson:d.teacherContent||{},shareCode:randomBytes(12).toString('hex'),createdBy:userId}})
  }
}

@Controller('growth-reports')
export class GrowthReportsController{
  constructor(private db:PrismaService,private service:GrowthReportsService){}
  @Roles(...EDIT) @Post('create') create(@CurrentUser()u:any,@Body()d:any){return this.service.create(tenantId(u),u.sub,d)}
  @Roles(...EDIT) @Post('generate') createAlias(@CurrentUser()u:any,@Body()d:any){return this.service.create(tenantId(u),u.sub,d)}
  @Roles(...READ) @Get('student/:studentId') async student(@CurrentUser()u:any,@Param('studentId')studentId:string){const organizationId=tenantId(u);await this.db.student.findFirstOrThrow({where:{id:+studentId,organizationId}});return this.db.studentGrowthReport.findMany({where:{organizationId,studentId:+studentId,deletedAt:null},orderBy:{periodEnd:'desc'}})}
  @Roles(...READ) @Get(':id') detail(@CurrentUser()u:any,@Param('id')id:string){return this.db.studentGrowthReport.findFirstOrThrow({where:{id:+id,organizationId:tenantId(u),deletedAt:null}})}
  @Roles(...EDIT) @Post(':id/publish') async publish(@CurrentUser()u:any,@Param('id')id:string){const organizationId=tenantId(u);const row=await this.db.studentGrowthReport.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}});if(row.reviewStatus!=='APPROVED')throw new BadRequestException('请先完成教师审核，再发布给家长');return this.db.studentGrowthReport.update({where:{id:row.id},data:{status:'PUBLISHED',publishedAt:new Date()}})}
}

@Controller('public/growth-reports')
export class PublicGrowthReportsController{
  constructor(private db:PrismaService){}
  @Public() @Get(':shareCode') async view(@Param('shareCode')shareCode:string){const report=await this.db.studentGrowthReport.findFirstOrThrow({where:{shareCode,status:'PUBLISHED',deletedAt:null}});await this.db.studentGrowthReport.update({where:{id:report.id},data:{viewedAt:new Date()}});const student=await this.db.student.findFirst({where:{id:report.studentId,organizationId:report.organizationId}});const organization=await this.db.organization.findUnique({where:{id:report.organizationId}});return{report,student:student?{name:student.name}:null,organization:organization?{name:organization.name,logo:organization.logo,phone:organization.phone}:null}}
}

@Module({controllers:[TeacherFeedbackController,GrowthReportsController,PublicGrowthReportsController],providers:[GrowthReportsService],exports:[GrowthReportsService]})
export class TeachingGrowthModule{}
