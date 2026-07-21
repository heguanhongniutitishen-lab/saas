import {Controller,Get,Query} from '@nestjs/common'
import {PrismaService} from '../prisma/prisma.service'
import {CurrentUser,Roles,tenantId} from '../common/auth'

const ROLES:any[]=['ORG_ADMIN','CAMPUS_ADMIN','TEACHER','COUNSELOR','STAFF']

@Controller('assessment-center/dashboard')
export class AssessmentDashboardController{
  constructor(private db:PrismaService){}
  private range(q:any){const end=q.to?new Date(q.to):new Date(),start=q.from?new Date(q.from):new Date(end.getTime()-30*86400000);return{gte:start,lte:end}}

  @Roles(...ROLES) @Get()
  async dashboard(@CurrentUser()u:any,@Query()q:any){const organizationId=tenantId(u),createdAt=this.range(q);const [total,completed,reportsViewed,plansPublished,converted,trials,sessions,levels,retests]=await Promise.all([
    this.db.assessmentSession.count({where:{organizationId,createdAt}}),
    this.db.assessmentSession.count({where:{organizationId,createdAt,status:{in:['SCORED','REPORT_READY']}}}),
    this.db.assessmentReport.count({where:{organizationId,createdAt,viewedAt:{not:null},deletedAt:null}}),
    this.db.studentLearningPlan.count({where:{organizationId,createdAt,status:{in:['PUBLISHED','ACCEPTED','CONVERTED']},deletedAt:null}}),
    this.db.assessmentSession.count({where:{organizationId,createdAt,studentId:{not:null}}}),
    this.db.trialAppointment.count({where:{organizationId,createdAt}}),
    this.db.assessmentSession.findMany({where:{organizationId,createdAt,status:{in:['SCORED','REPORT_READY']}},select:{standardizedScore:true,abilityLevel:true,createdAt:true}}),
    this.db.assessmentSession.groupBy({by:['abilityLevel'],where:{organizationId,createdAt,status:{in:['SCORED','REPORT_READY']}},_count:{_all:true}}),
    this.db.studentLearningPlan.count({where:{organizationId,deletedAt:null,suggestedRetestAt:{lte:new Date()},status:{notIn:['VOID','CONVERTED']}}})
  ]);const averageScore=sessions.length?Math.round(sessions.reduce((s,x)=>s+x.standardizedScore,0)/sessions.length):0;const dimensionRows=await this.db.assessmentDimensionScore.groupBy({by:['dimensionId'],where:{organizationId,createdAt},_avg:{scoreRate:true},_count:{_all:true}});const dimensionIds=dimensionRows.map(x=>x.dimensionId),dimensions=dimensionIds.length?await this.db.assessmentDimension.findMany({where:{id:{in:dimensionIds}}}):[],dimensionNames=new Map(dimensions.map(x=>[x.id,x.name]));return{range:createdAt,cards:{total,completed,completionRate:total?Math.round(completed/total*100):0,averageScore,reportsViewed,reportViewRate:completed?Math.round(reportsViewed/completed*100):0,plansPublished,converted,conversionRate:completed?Math.round(converted/completed*100):0,trials,retestsDue:retests},levels:levels.map(x=>({level:x.abilityLevel||'未评定',count:x._count._all})),dimensions:dimensionRows.map(x=>({dimensionId:x.dimensionId,name:dimensionNames.get(x.dimensionId)||'能力维度',average:Math.round(x._avg.scoreRate||0),count:x._count._all})).sort((a,b)=>a.average-b.average)}}

  @Roles(...ROLES) @Get('retests')
  async retests(@CurrentUser()u:any){const organizationId=tenantId(u);return this.db.studentLearningPlan.findMany({where:{organizationId,deletedAt:null,suggestedRetestAt:{lte:new Date()},status:{notIn:['VOID','CONVERTED']}},orderBy:{suggestedRetestAt:'asc'},take:100})}
}
