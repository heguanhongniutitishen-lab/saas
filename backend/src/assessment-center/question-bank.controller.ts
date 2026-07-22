import {BadRequestException,Body,Controller,Delete,Get,Injectable,Param,Patch,Post,Query} from '@nestjs/common'
import {PrismaService} from '../prisma/prisma.service'
import {CurrentUser,Roles,tenantId} from '../common/auth'
import {AssessmentTenantService} from './assessment-tenant.service'

const EDIT_ROLES:any[]=['PLATFORM_ADMIN','ORG_ADMIN','CAMPUS_ADMIN','TEACHER']
const READ_ROLES:any[]=[...EDIT_ROLES,'COUNSELOR','STAFF']
const int=(value:any,fallback?:number)=>value===undefined||value===''?fallback:Number(value)

@Injectable()
export class AssessmentBankService{
  constructor(private db:PrismaService,private audit:AssessmentTenantService){}
  org(user:any){return user.role==='PLATFORM_ADMIN'?0:tenantId(user)}
  visibleOrganizations(user:any){const org=this.org(user);return org===0?[0]:[0,org]}
  async ownedQuestion(user:any,id:number){const organizationId=this.org(user);return this.db.assessmentQuestion.findFirstOrThrow({where:{id,organizationId,deletedAt:null}})}
  async questionDetail(user:any,id:number){const organizations=this.visibleOrganizations(user);const question=await this.db.assessmentQuestion.findFirstOrThrow({where:{id,organizationId:{in:organizations},deletedAt:null}});const options=await this.db.assessmentQuestionOption.findMany({where:{questionId:id,organizationId:question.organizationId},orderBy:{sortOrder:'asc'}});return{...question,options}}
  async saveOptions(tx:any,organizationId:number,questionId:number,options:any[]){
    await tx.assessmentQuestionOption.deleteMany({where:{organizationId,questionId}})
    if(options?.length)await tx.assessmentQuestionOption.createMany({data:options.map((o:any,index:number)=>({organizationId,questionId,optionKey:String(o.optionKey||String.fromCharCode(65+index)),content:String(o.content||''),imageUrl:o.imageUrl||null,sortOrder:o.sortOrder??index}))})
  }
}

@Controller('assessment-center')
export class AssessmentBankController{
  constructor(private db:PrismaService,private bank:AssessmentBankService,private audit:AssessmentTenantService){}

  @Roles(...READ_ROLES) @Get('dimensions')
  dimensions(@CurrentUser()u:any){return this.db.assessmentDimension.findMany({where:{organizationId:{in:this.bank.visibleOrganizations(u)},deletedAt:null},orderBy:[{sortOrder:'asc'},{id:'asc'}]})}

  @Roles(...READ_ROLES) @Get('dimensions/manage')
  async managedDimensions(@CurrentUser()u:any){
    const organizationId=this.bank.org(u)
    const rows=await this.db.assessmentDimension.findMany({where:{organizationId:{in:this.bank.visibleOrganizations(u)},deletedAt:null},orderBy:[{organizationId:'asc'},{sortOrder:'asc'},{id:'asc'}]})
    const ids=rows.map(x=>x.id)
    const [questions,points,scores]=ids.length?await Promise.all([
      this.db.assessmentQuestion.groupBy({by:['dimensionId'],where:{dimensionId:{in:ids},deletedAt:null},_count:{_all:true}}),
      this.db.assessmentKnowledgePoint.groupBy({by:['dimensionId'],where:{dimensionId:{in:ids},deletedAt:null},_count:{_all:true}}),
      this.db.assessmentDimensionScore.groupBy({by:['dimensionId'],where:{dimensionId:{in:ids}},_count:{_all:true}})
    ]):[[],[],[]]
    const count=(items:any[],id:number)=>items.find(x=>x.dimensionId===id)?._count?._all||0
    return rows.map(row=>({
      ...row,
      source:row.organizationId===0?'PLATFORM_PUBLIC':'ORG_PRIVATE',
      editable:row.organizationId===organizationId,
      usage:{questions:count(questions,row.id),knowledgePoints:count(points,row.id),results:count(scores,row.id)}
    }))
  }

  @Roles('PLATFORM_ADMIN','ORG_ADMIN') @Post('dimensions')
  async createDimension(@CurrentUser()u:any,@Body()d:any){
    const organizationId=this.bank.org(u),code=String(d.code||'').trim().toUpperCase(),name=String(d.name||'').trim()
    if(!/^[A-Z][A-Z0-9_]{1,39}$/.test(code))throw new BadRequestException('维度编码须为2至40位大写字母、数字或下划线，并以字母开头')
    if(!name)throw new BadRequestException('请填写维度名称')
    if(await this.db.assessmentDimension.findFirst({where:{organizationId:{in:this.bank.visibleOrganizations(u)},code,deletedAt:null}}))throw new BadRequestException('当前机构可见范围内已存在相同维度编码')
    const row=await this.db.assessmentDimension.create({data:{organizationId,code,name,description:d.description||null,sortOrder:int(d.sortOrder,0)||0,countsTowardScore:d.countsTowardScore!==false,status:d.status||'PUBLISHED'}})
    await this.audit.log(organizationId,u.sub,'ASSESSMENT_DIMENSION','CREATE',String(row.id),{code:row.code,name:row.name})
    return row
  }

  @Roles('PLATFORM_ADMIN','ORG_ADMIN') @Patch('dimensions/:id')
  async updateDimension(@CurrentUser()u:any,@Param('id')idValue:string,@Body()d:any){
    const organizationId=this.bank.org(u)
    const current=await this.db.assessmentDimension.findFirstOrThrow({where:{id:+idValue,organizationId,deletedAt:null}})
    const data:any={}
    for(const key of ['name','description','sortOrder','countsTowardScore','status'])if(d[key]!==undefined)data[key]=d[key]
    if(data.name!==undefined&&!String(data.name).trim())throw new BadRequestException('维度名称不能为空')
    if(data.name!==undefined)data.name=String(data.name).trim()
    if(data.sortOrder!==undefined)data.sortOrder=int(data.sortOrder,0)||0
    const row=await this.db.assessmentDimension.update({where:{id:current.id},data})
    await this.audit.log(organizationId,u.sub,'ASSESSMENT_DIMENSION','UPDATE',idValue,data)
    return row
  }

  @Roles('PLATFORM_ADMIN','ORG_ADMIN') @Delete('dimensions/:id')
  async deleteDimension(@CurrentUser()u:any,@Param('id')idValue:string){
    const organizationId=this.bank.org(u)
    const current=await this.db.assessmentDimension.findFirstOrThrow({where:{id:+idValue,organizationId,deletedAt:null}})
    const [questions,points,scores]=await Promise.all([
      this.db.assessmentQuestion.count({where:{dimensionId:current.id,deletedAt:null}}),
      this.db.assessmentKnowledgePoint.count({where:{dimensionId:current.id,deletedAt:null}}),
      this.db.assessmentDimensionScore.count({where:{dimensionId:current.id}})
    ])
    if(questions||points||scores)throw new BadRequestException(`该维度已关联 ${questions} 道题、${points} 个知识点和 ${scores} 条测评结果，只能停用，不能删除`)
    await this.db.assessmentDimension.update({where:{id:current.id},data:{deletedAt:new Date(),status:'DISABLED'}})
    await this.audit.log(organizationId,u.sub,'ASSESSMENT_DIMENSION','DELETE',idValue)
    return{success:true}
  }

  @Roles(...READ_ROLES) @Get('knowledge-points')
  knowledgePoints(@CurrentUser()u:any,@Query()q:any){return this.db.assessmentKnowledgePoint.findMany({where:{organizationId:{in:this.bank.visibleOrganizations(u)},deletedAt:null,stage:q.stage||undefined,dimensionId:int(q.dimensionId)},orderBy:[{stage:'asc'},{id:'asc'}]})}

  @Roles(...EDIT_ROLES) @Post('knowledge-points')
  async createKnowledgePoint(@CurrentUser()u:any,@Body()d:any){const organizationId=this.bank.org(u);if(!d.name||!d.code||!d.stage||!d.dimensionId)throw new BadRequestException('知识点名称、编码、学段和维度不能为空');const row=await this.db.assessmentKnowledgePoint.create({data:{organizationId,dimensionId:+d.dimensionId,stage:d.stage,code:d.code,name:d.name,parentId:int(d.parentId),status:d.status||'PUBLISHED'}});await this.audit.log(organizationId,u.sub,'KNOWLEDGE_POINT','CREATE',String(row.id),{name:row.name});return row}

  @Roles(...EDIT_ROLES) @Patch('knowledge-points/:id')
  async updateKnowledgePoint(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const organizationId=this.bank.org(u);await this.db.assessmentKnowledgePoint.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}});const row=await this.db.assessmentKnowledgePoint.update({where:{id:+id},data:{dimensionId:int(d.dimensionId),stage:d.stage,code:d.code,name:d.name,parentId:int(d.parentId),status:d.status}});await this.audit.log(organizationId,u.sub,'KNOWLEDGE_POINT','UPDATE',id,d);return row}

  @Roles(...READ_ROLES) @Get('questions')
  async questions(@CurrentUser()u:any,@Query()q:any){const page=Math.max(1,int(q.page,1)!);const pageSize=Math.min(100,Math.max(1,int(q.pageSize,20)!));const where:any={organizationId:{in:this.bank.visibleOrganizations(u)},deletedAt:null,stage:q.stage||undefined,dimensionId:int(q.dimensionId),knowledgePointId:int(q.knowledgePointId),type:q.type||undefined,difficulty:int(q.difficulty),status:q.status||undefined,source:q.source||undefined};if(q.keyword)where.stem={contains:q.keyword};const [items,total]=await Promise.all([this.db.assessmentQuestion.findMany({where,orderBy:{id:'desc'},skip:(page-1)*pageSize,take:pageSize}),this.db.assessmentQuestion.count({where})]);return{items,total,page,pageSize}}

  @Roles(...READ_ROLES) @Get('questions/:id')
  question(@CurrentUser()u:any,@Param('id')id:string){return this.bank.questionDetail(u,+id)}

  @Roles(...EDIT_ROLES) @Post('questions')
  async createQuestion(@CurrentUser()u:any,@Body()d:any){const organizationId=this.bank.org(u);if(!d.stage||!d.dimensionId||!d.type||!d.stem)throw new BadRequestException('学段、维度、题型和题干不能为空');const source=organizationId===0?'PLATFORM_PUBLIC':'ORG_PRIVATE';const row=await this.db.$transaction(async(tx:any)=>{const question=await tx.assessmentQuestion.create({data:{organizationId,source,stage:d.stage,gradeMin:int(d.gradeMin),gradeMax:int(d.gradeMax),dimensionId:+d.dimensionId,knowledgePointId:int(d.knowledgePointId),type:d.type,difficulty:int(d.difficulty,3),stem:d.stem,imageUrl:d.imageUrl,audioUrl:d.audioUrl,readingMaterial:d.readingMaterial,correctAnswerJson:d.correctAnswerJson,explanation:d.explanation,score:int(d.score,5),suggestedSeconds:int(d.suggestedSeconds,45),countsTowardScore:d.countsTowardScore!==false,status:d.status||'DRAFT',reviewStatus:d.reviewStatus||'DRAFT',createdBy:u.sub}});await this.bank.saveOptions(tx,organizationId,question.id,d.options||[]);return question});await this.audit.log(organizationId,u.sub,'QUESTION','CREATE',String(row.id),{stage:row.stage,type:row.type});return this.bank.questionDetail(u,row.id)}

  @Roles(...EDIT_ROLES) @Patch('questions/:id')
  async updateQuestion(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const current=await this.bank.ownedQuestion(u,+id);const data:any={};for(const key of ['stage','gradeMin','gradeMax','dimensionId','knowledgePointId','type','difficulty','stem','imageUrl','audioUrl','readingMaterial','correctAnswerJson','explanation','score','suggestedSeconds','countsTowardScore','status','reviewStatus'])if(d[key]!==undefined)data[key]=d[key];const row=await this.db.$transaction(async(tx:any)=>{const updated=await tx.assessmentQuestion.update({where:{id:current.id},data});if(d.options)await this.bank.saveOptions(tx,current.organizationId,current.id,d.options);return updated});await this.audit.log(current.organizationId,u.sub,'QUESTION','UPDATE',id,data);return this.bank.questionDetail(u,row.id)}

  @Roles(...EDIT_ROLES) @Delete('questions/:id')
  async deleteQuestion(@CurrentUser()u:any,@Param('id')id:string){const current=await this.bank.ownedQuestion(u,+id);await this.db.assessmentQuestion.update({where:{id:current.id},data:{deletedAt:new Date(),status:'DISABLED'}});await this.audit.log(current.organizationId,u.sub,'QUESTION','DELETE',id);return{success:true}}

  @Roles('ORG_ADMIN','CAMPUS_ADMIN','TEACHER') @Post('questions/:id/copy')
  async copyPublicQuestion(@CurrentUser()u:any,@Param('id')id:string){const organizationId=tenantId(u);const source=await this.db.assessmentQuestion.findFirstOrThrow({where:{id:+id,organizationId:0,source:'PLATFORM_PUBLIC',deletedAt:null}});const options=await this.db.assessmentQuestionOption.findMany({where:{organizationId:0,questionId:source.id},orderBy:{sortOrder:'asc'}});const row=await this.db.$transaction(async(tx:any)=>{const copy=await tx.assessmentQuestion.create({data:{organizationId,source:'ORG_PRIVATE',stage:source.stage,gradeMin:source.gradeMin,gradeMax:source.gradeMax,dimensionId:source.dimensionId,knowledgePointId:source.knowledgePointId,type:source.type,difficulty:source.difficulty,stem:source.stem,imageUrl:source.imageUrl,audioUrl:source.audioUrl,readingMaterial:source.readingMaterial,correctAnswerJson:source.correctAnswerJson as any,explanation:source.explanation,score:source.score,suggestedSeconds:source.suggestedSeconds,countsTowardScore:source.countsTowardScore,status:'DRAFT',reviewStatus:'DRAFT',createdBy:u.sub}});await this.bank.saveOptions(tx,organizationId,copy.id,options);return copy});await this.audit.log(organizationId,u.sub,'QUESTION','COPY',String(row.id),{sourceQuestionId:source.id});return this.bank.questionDetail(u,row.id)}

  @Roles(...READ_ROLES) @Get('templates')
  async templates(@CurrentUser()u:any,@Query()q:any){const where:any={organizationId:{in:this.bank.visibleOrganizations(u)},deletedAt:null,stage:q.stage||undefined,type:q.type||undefined,status:q.status||undefined};const items=await this.db.assessmentTemplate.findMany({where,orderBy:{id:'desc'}});return items}

  @Roles(...READ_ROLES) @Get('templates/:id')
  async template(@CurrentUser()u:any,@Param('id')id:string){const template=await this.db.assessmentTemplate.findFirstOrThrow({where:{id:+id,organizationId:{in:this.bank.visibleOrganizations(u)},deletedAt:null}});const links=await this.db.assessmentTemplateQuestion.findMany({where:{organizationId:template.organizationId,templateId:template.id},orderBy:{sortOrder:'asc'}});const questionIds=links.map((x:any)=>x.questionId);const questions=questionIds.length?await this.db.assessmentQuestion.findMany({where:{id:{in:questionIds},deletedAt:null}}):[];const byId=new Map(questions.map((x:any)=>[x.id,x]));return{...template,questions:links.map((x:any)=>({...x,question:byId.get(x.questionId)}))}}

  @Roles(...EDIT_ROLES) @Post('templates')
  async createTemplate(@CurrentUser()u:any,@Body()d:any){const organizationId=this.bank.org(u);if(!d.name||!d.stage)throw new BadRequestException('模板名称和学段不能为空');const row=await this.db.assessmentTemplate.create({data:{organizationId,source:organizationId===0?'PLATFORM_PUBLIC':'ORG_PRIVATE',name:d.name,type:d.type||'QUICK',stage:d.stage,gradeMin:int(d.gradeMin),gradeMax:int(d.gradeMax),estimatedMinutes:int(d.estimatedMinutes,15),totalQuestions:int(d.totalQuestions,20),totalScore:int(d.totalScore,100),randomQuestions:!!d.randomQuestions,fixedOrder:d.fixedOrder!==false,randomOptions:!!d.randomOptions,allowPrevious:d.allowPrevious!==false,allowSkip:!!d.allowSkip,showProgress:d.showProgress!==false,showRemainingTime:!!d.showRemainingTime,showInstantResult:!!d.showInstantResult,showExplanation:!!d.showExplanation,allowRepeat:!!d.allowRepeat,dimensionConfigJson:d.dimensionConfigJson||{},difficultyConfigJson:d.difficultyConfigJson,version:d.version||'1.0',status:d.status||'DRAFT',createdBy:u.sub}});await this.audit.log(organizationId,u.sub,'TEMPLATE','CREATE',String(row.id),{name:row.name});return row}

  @Roles(...EDIT_ROLES) @Patch('templates/:id')
  async updateTemplate(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const organizationId=this.bank.org(u);await this.db.assessmentTemplate.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}});const data:any={};for(const key of ['name','type','stage','gradeMin','gradeMax','estimatedMinutes','totalQuestions','totalScore','randomQuestions','fixedOrder','randomOptions','allowPrevious','allowSkip','showProgress','showRemainingTime','showInstantResult','showExplanation','allowRepeat','dimensionConfigJson','difficultyConfigJson','reportRuleId','scoringRuleId','learningPlanTemplateId','version','status'])if(d[key]!==undefined)data[key]=d[key];const row=await this.db.assessmentTemplate.update({where:{id:+id},data});await this.audit.log(organizationId,u.sub,'TEMPLATE','UPDATE',id,data);return row}

  @Roles(...EDIT_ROLES) @Post('templates/:id/questions')
  async replaceTemplateQuestions(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const organizationId=this.bank.org(u);const template=await this.db.assessmentTemplate.findFirstOrThrow({where:{id:+id,organizationId,deletedAt:null}});const questionIds=(d.questions||[]).map((x:any)=>+x.questionId);const visible=questionIds.length?await this.db.assessmentQuestion.count({where:{id:{in:questionIds},organizationId:{in:this.bank.visibleOrganizations(u)},deletedAt:null}}):0;if(visible!==new Set(questionIds).size)throw new BadRequestException('模板包含无权访问或已删除的题目');await this.db.$transaction(async(tx:any)=>{await tx.assessmentTemplateQuestion.deleteMany({where:{organizationId,templateId:template.id}});if(d.questions?.length)await tx.assessmentTemplateQuestion.createMany({data:d.questions.map((x:any,index:number)=>({organizationId,templateId:template.id,questionId:+x.questionId,sortOrder:x.sortOrder??index,scoreOverride:int(x.scoreOverride)}))});await tx.assessmentTemplate.update({where:{id:template.id},data:{totalQuestions:d.questions.length,totalScore:d.questions.reduce((sum:number,x:any)=>sum+(int(x.scoreOverride,0)||0),0)||template.totalScore}})});await this.audit.log(organizationId,u.sub,'TEMPLATE_QUESTIONS','REPLACE',id,{count:d.questions.length});return this.template(u,id)}
}
