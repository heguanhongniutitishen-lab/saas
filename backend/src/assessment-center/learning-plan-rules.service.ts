import {BadRequestException,Injectable} from '@nestjs/common'
import {PrismaService} from '../prisma/prisma.service'

export const DEFAULT_TEACHING_CAPABILITIES=[
  {moduleCode:'WORD',moduleName:'单词与词汇',enabled:true,weight:40,minLessons:8,maxLessons:48,sortOrder:10},
  {moduleCode:'GRAMMAR',moduleName:'语法',enabled:true,weight:25,minLessons:4,maxLessons:32,sortOrder:20},
  {moduleCode:'READING',moduleName:'阅读',enabled:true,weight:25,minLessons:4,maxLessons:32,sortOrder:30},
  {moduleCode:'SPEAKING',moduleName:'口语',enabled:true,weight:10,minLessons:0,maxLessons:24,sortOrder:40},
  {moduleCode:'LISTENING',moduleName:'听力',enabled:false,weight:0,minLessons:0,maxLessons:24,sortOrder:50},
  {moduleCode:'WRITING',moduleName:'写作',enabled:false,weight:0,minLessons:0,maxLessons:24,sortOrder:60}
]

const SCORE_CODES:Record<string,string[]>={
  WORD:['WORD','WORD_RECOGNITION','WORD_SPELLING','VOCABULARY','VOCABULARY_APPLICATION'],
  GRAMMAR:['GRAMMAR'],READING:['READING'],SPEAKING:['SPEAKING'],LISTENING:['LISTENING'],WRITING:['WRITING']
}

@Injectable()
export class LearningPlanRulesService{
  constructor(private db:PrismaService){}

  async capabilities(organizationId:number){
    await this.db.organizationTeachingCapability.createMany({data:DEFAULT_TEACHING_CAPABILITIES.map(x=>({organizationId,...x})),skipDuplicates:true})
    return this.db.organizationTeachingCapability.findMany({where:{organizationId},orderBy:{sortOrder:'asc'}})
  }

  async updateCapabilities(organizationId:number,rows:any[]){
    if(!Array.isArray(rows)||!rows.length)throw new BadRequestException('请提交至少一个教学能力维度')
    const allowed=new Set(DEFAULT_TEACHING_CAPABILITIES.map(x=>x.moduleCode))
    for(const row of rows){
      if(!allowed.has(row.moduleCode))throw new BadRequestException(`不支持的教学能力：${row.moduleCode}`)
      const weight=Number(row.weight),minLessons=Number(row.minLessons),maxLessons=Number(row.maxLessons)
      if(!Number.isInteger(weight)||weight<0||weight>100)throw new BadRequestException('维度权重必须是 0 到 100 的整数')
      if(!Number.isInteger(minLessons)||minLessons<0||!Number.isInteger(maxLessons)||maxLessons<minLessons)throw new BadRequestException('课时上下限设置不正确')
    }
    await this.db.$transaction(rows.map(row=>this.db.organizationTeachingCapability.upsert({
      where:{organizationId_moduleCode:{organizationId,moduleCode:row.moduleCode}},
      update:{moduleName:row.moduleName,enabled:row.enabled!==false,weight:+row.weight,minLessons:+row.minLessons,maxLessons:+row.maxLessons,sortOrder:+row.sortOrder||0},
      create:{organizationId,moduleCode:row.moduleCode,moduleName:row.moduleName,enabled:row.enabled!==false,weight:+row.weight,minLessons:+row.minLessons,maxLessons:+row.maxLessons,sortOrder:+row.sortOrder||0}
    })))
    return this.capabilities(organizationId)
  }

  async calculate(organizationId:number,details:any[],totalLessons:number,lessonUnit:number){
    const all=await this.capabilities(organizationId)
    const enabled=all.filter(x=>x.enabled)
    if(!enabled.length)throw new BadRequestException('机构未启用任何教学能力维度')
    if(!Number.isInteger(totalLessons)||totalLessons<=0)throw new BadRequestException('总课时必须是正整数')
    const unit=Math.max(1,Math.floor(lessonUnit||1))
    const minTotal=enabled.reduce((sum,x)=>sum+x.minLessons,0)
    const maxTotal=enabled.reduce((sum,x)=>sum+(x.maxLessons||totalLessons),0)
    if(minTotal>totalLessons||maxTotal<totalLessons)throw new BadRequestException('机构教学能力的课时上下限无法满足总课时')
    const score=(moduleCode:string)=>{
      const codes=SCORE_CODES[moduleCode]||[moduleCode]
      const hits=details.filter(x=>codes.includes(String(x.code).toUpperCase()))
      return hits.length?Math.round(hits.reduce((sum,x)=>sum+Number(x.scoreRate||0),0)/hits.length):50
    }
    const modules=enabled.map(x=>{
      const scoreRate=score(x.moduleCode),abilityGap=Math.max(0,100-scoreRate)
      return{moduleCode:x.moduleCode,moduleName:x.moduleName,weight:x.weight,minLessons:x.minLessons,maxLessons:x.maxLessons||totalLessons,scoreRate,abilityGap,demand:abilityGap*x.weight,lessons:x.minLessons}
    })
    let demandTotal=modules.reduce((sum,x)=>sum+x.demand,0)
    if(!demandTotal){modules.forEach(x=>x.demand=x.weight);demandTotal=modules.reduce((sum,x)=>sum+x.demand,0)||modules.length}
    const distributable=Math.max(0,totalLessons-minTotal)
    const targets=new Map(modules.map(x=>[x.moduleCode,x.minLessons+distributable*x.demand/demandTotal]))
    let remaining=totalLessons-minTotal,guard=0
    while(remaining>0&&guard++<10000){
      const candidates=modules.filter(x=>x.lessons<x.maxLessons).sort((a,b)=>(targets.get(b.moduleCode)!-b.lessons)-(targets.get(a.moduleCode)!-a.lessons)||b.demand-a.demand)
      if(!candidates.length)break
      const target=candidates[0],step=Math.min(unit,remaining,target.maxLessons-target.lessons)
      if(step<=0)break
      target.lessons+=step;remaining-=step
    }
    if(remaining!==0)throw new BadRequestException('机构教学能力的课时上下限无法满足总课时')
    const result=modules.map(x=>({code:x.moduleCode,name:x.moduleName,weight:x.weight,min:x.minLessons,max:x.maxLessons,scoreRate:x.scoreRate,abilityGap:x.abilityGap,lessons:x.lessons,percent:Math.round(x.lessons/totalLessons*100)}))
    return{modules:result,snapshot:{version:'1.0',formula:'abilityGap=(100-scoreRate); demand=abilityGap*weight',totalLessons,lessonUnit:unit,capabilities:result.map(x=>({moduleCode:x.code,weight:x.weight,minLessons:x.min,maxLessons:x.max,scoreRate:x.scoreRate,abilityGap:x.abilityGap,lessons:x.lessons}))}}
  }
}
