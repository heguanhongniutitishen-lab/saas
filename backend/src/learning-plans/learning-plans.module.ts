import {BadRequestException,Body,Controller,Get,Module,Param,Patch,Post} from '@nestjs/common'
import {AssessmentCenterModule} from '../assessment-center/assessment-center.module'
import {AssessmentReportPlanService} from '../assessment-center/report-plan.service'
import {LearningPlanRulesService} from '../assessment-center/learning-plan-rules.service'
import {AssessmentTenantService} from '../assessment-center/assessment-tenant.service'
import {CurrentUser,Roles,tenantId} from '../common/auth'
import {PrismaService} from '../prisma/prisma.service'

const READ_ROLES:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER','COUNSELOR','STAFF']
const EDIT_ROLES:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER']

@Controller('learning-plans')
export class LearningPlansController{
  constructor(private db:PrismaService,private reports:AssessmentReportPlanService,private rules:LearningPlanRulesService,private audit:AssessmentTenantService){}

  @Roles(...READ_ROLES) @Get('capabilities') capabilities(@CurrentUser()u:any){return this.rules.capabilities(tenantId(u))}

  @Roles('ORG_ADMIN') @Patch('capabilities') async updateCapabilities(@CurrentUser()u:any,@Body()d:any){
    const organizationId=tenantId(u),rows=await this.rules.updateCapabilities(organizationId,d.capabilities||d)
    await this.audit.log(organizationId,u.sub,'TEACHING_CAPABILITY','UPDATE',undefined,{count:rows.length})
    return rows
  }

  @Roles(...EDIT_ROLES) @Post('generate') async generate(@CurrentUser()u:any,@Body()d:any){
    const organizationId=tenantId(u),sessionId=Number(d.assessmentSessionId||d.sessionId)
    if(!sessionId)throw new BadRequestException('请选择已完成的测评记录')
    const session=await this.db.assessmentSession.findFirstOrThrow({where:{id:sessionId,organizationId,status:{in:['SCORED','REPORT_READY']}}})
    await this.reports.generate(session.id)
    const plan=await this.db.studentLearningPlan.findFirstOrThrow({where:{organizationId,sessionId:session.id,deletedAt:null}})
    await this.audit.log(organizationId,u.sub,'LEARNING_PLAN','GENERATE',String(plan.id),{sessionId})
    return this.detail(u,String(plan.id))
  }

  @Roles(...READ_ROLES) @Get('student/:studentId') async byStudent(@CurrentUser()u:any,@Param('studentId')studentId:string){
    const organizationId=tenantId(u)
    await this.db.student.findFirstOrThrow({where:{id:+studentId,organizationId}})
    return this.db.studentLearningPlan.findMany({where:{organizationId,studentId:+studentId,deletedAt:null},orderBy:{createdAt:'desc'}})
  }

  @Roles(...READ_ROLES) @Get(':id') async detail(@CurrentUser()u:any,@Param('id')id:string){
    const organizationId=tenantId(u)
    const plan=await this.db.studentLearningPlan.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}})
    const [modules,stages,session]=await Promise.all([
      this.db.studentLearningPlanModule.findMany({where:{organizationId,planId:plan.id},orderBy:{id:'asc'}}),
      this.db.studentLearningPlanStage.findMany({where:{organizationId,planId:plan.id},orderBy:{sortOrder:'asc'}}),
      this.db.assessmentSession.findFirst({where:{id:plan.sessionId,organizationId}})
    ])
    return{plan,modules,stages,assessment:session?{id:session.id,score:session.standardizedScore,level:session.abilityLevel,submittedAt:session.submittedAt}:null}
  }

  @Roles(...EDIT_ROLES) @Patch(':id') async update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){
    const organizationId=tenantId(u)
    const plan=await this.db.studentLearningPlan.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}})
    const totalLessons=Number(d.totalLessons??plan.totalLessons)
    if(!Number.isInteger(totalLessons)||totalLessons<=0)throw new BadRequestException('总课时必须是正整数')
    if(Array.isArray(d.modules)){
      const enabled=d.modules.filter((x:any)=>x.enabled!==false)
      const enabledTotal=enabled.reduce((sum:number,x:any)=>sum+Number(x.lessons||0),0)
      if(enabledTotal!==totalLessons)throw new BadRequestException('启用维度课时之和必须等于总课时')
      for(const item of d.modules){
        const exists=await this.db.studentLearningPlanModule.findFirst({where:{organizationId,planId:plan.id,moduleCode:item.moduleCode}})
        if(!exists)throw new BadRequestException(`学习计划中不存在维度：${item.moduleCode}`)
        await this.db.studentLearningPlanModule.update({where:{id:exists.id},data:{lessons:Number(item.lessons||0),percent:Math.round(Number(item.lessons||0)/totalLessons*100),locked:!!item.locked,enabled:item.enabled!==false}})
      }
    }
    const data:any={}
    for(const key of ['name','suggestedWeeks','weeklyLessons','dailyPracticeMinutes','teacherComment','status'])if(d[key]!==undefined)data[key]=d[key]
    data.totalLessons=totalLessons
    for(const key of ['startAt','endAt','suggestedRetestAt'])if(d[key]!==undefined)data[key]=d[key]?new Date(d[key]):null
    await this.db.studentLearningPlan.update({where:{id:plan.id},data})
    await this.audit.log(organizationId,u.sub,'LEARNING_PLAN','UPDATE',id,d)
    return this.detail(u,id)
  }

  @Roles(...EDIT_ROLES) @Post(':id/publish') async publish(@CurrentUser()u:any,@Param('id')id:string){
    const organizationId=tenantId(u)
    const plan=await this.db.studentLearningPlan.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}})
    const updated=await this.db.studentLearningPlan.update({where:{id:plan.id},data:{status:'PUBLISHED',publishedAt:new Date()}})
    await this.audit.log(organizationId,u.sub,'LEARNING_PLAN','PUBLISH',id)
    return updated
  }
}

@Module({imports:[AssessmentCenterModule],controllers:[LearningPlansController]})
export class LearningPlansModule{}
