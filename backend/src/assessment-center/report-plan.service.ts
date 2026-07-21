import {BadRequestException,Injectable} from '@nestjs/common'
import {randomBytes} from 'crypto'
import {PrismaService} from '../prisma/prisma.service'
import {AssessmentTenantService} from './assessment-tenant.service'

type ModuleDraft={code:string,name:string,weight:number,min:number,maxPercent:number,scoreRate:number,lessons:number}
const MODULE_NAMES:any={WORD_MEMORY:'单词识记与拼写',PRIMARY_VOCAB:'小学词汇应用',JUNIOR_VOCAB:'初中词汇应用',SENIOR_VOCAB:'高中词汇应用',PRIMARY_GRAMMAR:'小学语法',JUNIOR_GRAMMAR:'初中语法',SENIOR_GRAMMAR:'高中语法',READING:'阅读理解',SPEAKING:'口语表达',REVIEW:'复习与学习习惯'}
const roundUnit=(n:number,unit:number)=>Math.max(0,Math.round(n/unit)*unit)

@Injectable()
export class AssessmentReportPlanService{
  constructor(private db:PrismaService,private tenant:AssessmentTenantService){}

  async generate(sessionId:number){
    const session=await this.db.assessmentSession.findUniqueOrThrow({where:{id:sessionId}})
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
    const modules=this.planModules(profile?.stage||'PRIMARY_LOWER',detail,config)
    const stages=this.planStages(config.defaultTotalLessons)
    return this.db.$transaction(async(tx:any)=>{
      const report=await tx.assessmentReport.upsert({where:{sessionId},update:{parentReportJson:parentReport,teacherReportJson:teacherReport},create:{organizationId:session.organizationId,sessionId,shareCode:randomBytes(12).toString('hex'),shareExpiresAt:new Date(Date.now()+config.reportShareExpireDays*86400000),parentReportJson:parentReport,teacherReportJson:teacherReport}})
      const oldPlan=await tx.studentLearningPlan.findFirst({where:{organizationId:session.organizationId,sessionId,deletedAt:null}})
      const plan=oldPlan?await tx.studentLearningPlan.update({where:{id:oldPlan.id},data:{currentLevel:session.abilityLevel||'待评定',totalLessons:config.defaultTotalLessons,weaknessesJson:weaknesses,teachingAdviceJson:teacherReport.teachingFocus}}):await tx.studentLearningPlan.create({data:{organizationId:session.organizationId,sessionId,studentId:session.studentId,leadId:session.leadId,name:`${profile?.name||'学生'}英语学习规划`,currentLevel:session.abilityLevel||'待评定',suggestedWeeks:24,totalLessons:config.defaultTotalLessons,weeklyLessons:2,dailyPracticeMinutes:20,weaknessesJson:weaknesses,teachingAdviceJson:teacherReport.teachingFocus,suggestedRetestAt:new Date(Date.now()+84*86400000),status:'AUTO_GENERATED'}})
      await tx.studentLearningPlanModule.deleteMany({where:{organizationId:session.organizationId,planId:plan.id}})
      await tx.studentLearningPlanModule.createMany({data:modules.map(m=>({organizationId:session.organizationId,planId:plan.id,moduleCode:m.code,moduleName:m.name,lessons:m.lessons,percent:Math.round(m.lessons/config.defaultTotalLessons*100),sourceScoreRate:m.scoreRate}))})
      await tx.studentLearningPlanStage.deleteMany({where:{organizationId:session.organizationId,planId:plan.id}})
      await tx.studentLearningPlanStage.createMany({data:stages.map((s,i)=>({organizationId:session.organizationId,planId:plan.id,name:s.name,percent:s.percent,lessons:s.lessons,goalsJson:s.goals,sortOrder:i}))})
      await tx.assessmentSession.update({where:{id:session.id},data:{status:'REPORT_READY'}})
      return report
    })
  }

  private summary(score:number){if(score>=90)return'英语基础扎实，综合应用能力突出，可进入高阶拓展。';if(score>=75)return'整体基础较好，个别薄弱维度需要专项强化。';if(score>=60)return'已具备对应学段基础，建议系统巩固并提升综合应用。';if(score>=40)return'基础知识存在断点，建议从核心词汇和基础语法开始补强。';return'当前基础较薄弱，建议降低起点、建立学习习惯并分步达标。'}

  private planModules(stage:string,details:any[],config:any){
    const enabled=new Set((config.enabledModulesJson as any[])||[]),weights:any=config.moduleWeightsJson||{},limits:any=config.moduleLimitsJson||{},total=config.defaultTotalLessons,unit=Math.max(1,config.defaultLessonUnit)
    const score=(codes:string[])=>{const hit=details.filter(x=>codes.includes(x.code));return hit.length?Math.round(hit.reduce((s,x)=>s+x.scoreRate,0)/hit.length):50}
    const vocab=stage==='JUNIOR'?'JUNIOR_VOCAB':stage==='SENIOR'?'SENIOR_VOCAB':'PRIMARY_VOCAB',grammar=stage==='JUNIOR'?'JUNIOR_GRAMMAR':stage==='SENIOR'?'SENIOR_GRAMMAR':'PRIMARY_GRAMMAR'
    const drafts:ModuleDraft[]=[
      {code:'WORD_MEMORY',name:MODULE_NAMES.WORD_MEMORY,weight:weights.WORD||35,min:limits.WORD?.min||0,maxPercent:limits.WORD?.maxPercent||60,scoreRate:score(['WORD_RECOGNITION','WORD_SPELLING']),lessons:0},
      {code:vocab,name:MODULE_NAMES[vocab],weight:Math.round((weights.WORD||35)*.35),min:0,maxPercent:35,scoreRate:score(['VOCABULARY_APPLICATION']),lessons:0},
      {code:grammar,name:MODULE_NAMES[grammar],weight:weights.GRAMMAR||25,min:limits.GRAMMAR?.min||0,maxPercent:limits.GRAMMAR?.maxPercent||40,scoreRate:score(['GRAMMAR']),lessons:0},
      {code:'READING',name:MODULE_NAMES.READING,weight:weights.READING||25,min:limits.READING?.min||0,maxPercent:limits.READING?.maxPercent||40,scoreRate:score(['READING']),lessons:0},
      {code:'SPEAKING',name:MODULE_NAMES.SPEAKING,weight:weights.SPEAKING||10,min:limits.SPEAKING?.min||0,maxPercent:limits.SPEAKING?.maxPercent||30,scoreRate:score(['SPEAKING']),lessons:0},
      {code:'REVIEW',name:MODULE_NAMES.REVIEW,weight:weights.REVIEW||5,min:limits.REVIEW?.min||0,maxPercent:limits.REVIEW?.maxPercent||20,scoreRate:score(['LEARNING_HABIT']),lessons:0}
    ].filter(x=>enabled.has(x.code))
    if(!drafts.length)throw new BadRequestException('机构未启用任何可规划课程模块')
    const demand=drafts.map(x=>x.weight*Math.max(15,100-x.scoreRate)),sum=demand.reduce((a,b)=>a+b,0)||1
    drafts.forEach((x,i)=>x.lessons=Math.max(x.min,Math.min(Math.floor(total*x.maxPercent/100),roundUnit(total*demand[i]/sum,unit))))
    let delta=total-drafts.reduce((s,x)=>s+x.lessons,0),guard=0
    while(delta!==0&&guard++<1000){const ordered=[...drafts].sort((a,b)=>delta>0?(b.weight*(100-b.scoreRate)-a.weight*(100-a.scoreRate)):(b.lessons-a.lessons));let changed=false;for(const x of ordered){const step=delta>0?Math.min(unit,delta):Math.max(-unit,delta),next=x.lessons+step;if(next>=x.min&&next<=Math.floor(total*x.maxPercent/100)){x.lessons=next;delta-=step;changed=true;if(delta===0)break}}if(!changed)break}
    if(delta!==0)throw new BadRequestException('机构模块上下限无法满足总课时，请调整测评设置')
    return drafts
  }

  private planStages(total:number){const a=Math.round(total*.25),b=Math.round(total*.5),c=total-a-b;return[{name:'基础修复期',percent:25,lessons:a,goals:['补齐核心知识断点','建立稳定学习习惯']},{name:'系统提升期',percent:50,lessons:b,goals:['强化词汇语法阅读联动','形成解题与表达方法']},{name:'综合应用期',percent:25,lessons:c,goals:['综合任务应用','复测并调整下一阶段目标']}]}
}
