import {Injectable} from '@nestjs/common'
import {PrismaService} from '../prisma/prisma.service'

const DEFAULT_MODULES=['WORD_MEMORY','PRIMARY_VOCAB','JUNIOR_VOCAB','SENIOR_VOCAB','PRIMARY_GRAMMAR','JUNIOR_GRAMMAR','SENIOR_GRAMMAR','READING','SYNCHRONOUS']
const DEFAULT_WEIGHTS={WORD:35,GRAMMAR:25,READING:25,SPEAKING:10,REVIEW:5}
const DEFAULT_LIMITS={WORD:{min:8,maxPercent:60},GRAMMAR:{min:4,maxPercent:40},READING:{min:4,maxPercent:40},SPEAKING:{min:0,maxPercent:30},REVIEW:{min:2,maxPercent:20},ASSESSMENT:{min:2,maxPercent:10}}

@Injectable()
export class AssessmentTenantService{
  constructor(private db:PrismaService){}
  async config(organizationId:number){return this.db.organizationAssessmentConfig.upsert({where:{organizationId},update:{},create:{organizationId,enabledModulesJson:DEFAULT_MODULES,moduleWeightsJson:DEFAULT_WEIGHTS,moduleLimitsJson:DEFAULT_LIMITS}})}
  async updateConfig(organizationId:number,data:any,userId?:number){const allowed:any={};for(const key of ['enabledModulesJson','defaultLessonUnit','defaultTotalLessons','moduleWeightsJson','moduleLimitsJson','reportShareExpireDays','assessmentEnabled'])if(data[key]!==undefined)allowed[key]=data[key];const result=await this.db.organizationAssessmentConfig.upsert({where:{organizationId},update:allowed,create:{organizationId,enabledModulesJson:data.enabledModulesJson||DEFAULT_MODULES,moduleWeightsJson:data.moduleWeightsJson||DEFAULT_WEIGHTS,moduleLimitsJson:data.moduleLimitsJson||DEFAULT_LIMITS,...allowed}});await this.log(organizationId,userId,'SETTINGS','UPDATE',String(result.id),allowed);return result}
  log(organizationId:number,userId:number|undefined,module:string,action:string,targetId?:string,detail?:any){return this.db.assessmentOperationLog.create({data:{organizationId,userId,module,action,targetId,detailJson:detail||undefined}})}
}
