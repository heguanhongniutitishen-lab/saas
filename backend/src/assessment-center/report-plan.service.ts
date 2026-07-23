import {Injectable} from '@nestjs/common'
import {randomBytes} from 'crypto'
import {PrismaService} from '../prisma/prisma.service'
import {AssessmentTenantService} from './assessment-tenant.service'
import {LearningPlanRulesService} from './learning-plan-rules.service'

@Injectable()
export class AssessmentReportPlanService{
  constructor(private db:PrismaService,private tenant:AssessmentTenantService,private rules:LearningPlanRulesService){}

  async generate(sessionId:number){
    const session=await this.db.assessmentSession.findUniqueOrThrow({where:{id:sessionId}})
    if(session.studentId)await this.db.assessmentDimensionScore.updateMany({where:{organizationId:session.organizationId,sessionId,studentId:null},data:{studentId:session.studentId}})
    const config=await this.tenant.config(session.organizationId)
    const scores=await this.db.assessmentDimensionScore.findMany({where:{organizationId:session.organizationId,sessionId}})
    const dimensions=await this.db.assessmentDimension.findMany({where:{id:{in:scores.map(x=>x.dimensionId)}}})
    const names=new Map(dimensions.map(x=>[x.id,x]))
    const detail=scores.map(s=>({dimensionId:s.dimensionId,code:names.get(s.dimensionId)?.code||`DIM_${s.dimensionId}`,name:names.get(s.dimensionId)?.name||'能力维度',scoreRate:s.scoreRate,level:s.levelCode}))
    const strengths=detail.filter(x=>x.scoreRate>=75).sort((a,b)=>b.scoreRate-a.scoreRate)
    const weaknesses=detail.filter(x=>x.scoreRate<60).sort((a,b)=>a.scoreRate-b.scoreRate)
    const profile:any=session.studentProfileJson
    const parentReport={student:profile,overall:{score:session.standardizedScore,level:session.abilityLevel},dimensions:detail,strengths:strengths.map(x=>`${x.name}表现较好（${x.scoreRate}分）`),weaknesses:weaknesses.map(x=>`${x.name}需要重点提升（${x.scoreRate}分）`),summary:this.summary(session.standardizedScore),nextStep:'建议结合测评结果制定分阶段学习计划，并在8至12周后复测。'}
    const teacherReport={...parentReport,scoring:{rawScore:session.rawScore,dimensionScores:detail},teachingFocus:weaknesses.map(x=>x.code),manualReviewRequired:detail.filter(x=>['SPEAKING','LEARNING_HABIT'].includes(x.code)).map(x=>x.code)}
    const calculated=await this.rules.calculate(session.organizationId,detail,config.defaultTotalLessons,config.defaultLessonUnit)
    const modules=calculated.modules
    const stages=this.planStages(config.defaultTotalLessons)
    return this.db.$transaction(async(tx:any)=>{
      const report=await tx.assessmentReport.upsert({where:{sessionId},update:{parentReportJson:parentReport,teacherReportJson:teacherReport},create:{organizationId:session.organizationId,sessionId,shareCode:randomBytes(12).toString('hex'),shareExpiresAt:new Date(Date.now()+config.reportShareExpireDays*86400000),parentReportJson:parentReport,teacherReportJson:teacherReport}})
      const oldPlan=await tx.studentLearningPlan.findFirst({where:{organizationId:session.organizationId,sessionId,deletedAt:null}})
      const plan=oldPlan?await tx.studentLearningPlan.update({where:{id:oldPlan.id},data:{currentLevel:session.abilityLevel||'待评定',totalLessons:config.defaultTotalLessons,weaknessesJson:weaknesses,teachingAdviceJson:teacherReport.teachingFocus,ruleSnapshotJson:calculated.snapshot}}):await tx.studentLearningPlan.create({data:{organizationId:session.organizationId,sessionId,studentId:session.studentId,leadId:session.leadId,name:`${profile?.name||'学生'}英语学习规划`,currentLevel:session.abilityLevel||'待评定',suggestedWeeks:24,totalLessons:config.defaultTotalLessons,weeklyLessons:2,dailyPracticeMinutes:20,weaknessesJson:weaknesses,teachingAdviceJson:teacherReport.teachingFocus,ruleSnapshotJson:calculated.snapshot,suggestedRetestAt:new Date(Date.now()+84*86400000),status:'AUTO_GENERATED'}})
      await tx.studentLearningPlanModule.deleteMany({where:{organizationId:session.organizationId,planId:plan.id}})
      await tx.studentLearningPlanModule.createMany({data:modules.map(m=>({organizationId:session.organizationId,planId:plan.id,moduleCode:m.code,moduleName:m.name,lessons:m.lessons,percent:m.percent,sourceScoreRate:m.scoreRate}))})
      await tx.studentLearningPlanStage.deleteMany({where:{organizationId:session.organizationId,planId:plan.id}})
      await tx.studentLearningPlanStage.createMany({data:stages.map((s,i)=>({organizationId:session.organizationId,planId:plan.id,name:s.name,percent:s.percent,lessons:s.lessons,goalsJson:s.goals,sortOrder:i}))})
      if(session.leadId)await tx.lead.updateMany({where:{id:session.leadId,organizationId:session.organizationId},data:{englishLevel:session.abilityLevel,assessmentSummaryJson:{source:'英语能力测评',abilityLevel:session.abilityLevel,mainProblems:weaknesses.slice(0,3).map(x=>x.name),suggestedWeeks:plan.suggestedWeeks,totalLessons:plan.totalLessons,summary:`孩子目前${weaknesses[0]?.name||'综合能力'}需要重点提升，建议${plan.suggestedWeeks}周、${plan.totalLessons}课时的分阶段方案。`}}})
      await tx.assessmentSession.update({where:{id:session.id},data:{status:'REPORT_READY'}})
      return report
    })
  }

  private summary(score:number){if(score>=90)return'英语基础扎实，综合应用能力突出，可进入高阶拓展。';if(score>=75)return'整体基础较好，个别薄弱维度需要专项强化。';if(score>=60)return'已具备对应学段基础，建议系统巩固并提升综合应用。';if(score>=40)return'基础知识存在断点，建议从核心词汇和基础语法开始补强。';return'当前基础较薄弱，建议降低起点、建立学习习惯并分步达标。'}

  private planStages(total:number){const a=Math.round(total*.25),b=Math.round(total*.5),c=total-a-b;return[{name:'基础修复期',percent:25,lessons:a,goals:['补齐核心知识断点','建立稳定学习习惯']},{name:'系统提升期',percent:50,lessons:b,goals:['强化词汇语法阅读联动','形成解题与表达方法']},{name:'综合应用期',percent:25,lessons:c,goals:['综合任务应用','复测并调整下一阶段目标']}]}
}
