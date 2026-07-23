import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Public, Roles, tenantId } from '../common/auth';
import { buildAssessmentReport } from '../workflow/assessment-report';

const pageArgs=(q:any)=>({skip:(Math.max(1,Number(q.page)||1)-1)*Math.min(100,Number(q.pageSize)||20),take:Math.min(100,Number(q.pageSize)||20)});
@Injectable()
class BusinessService {
  constructor(private db:PrismaService){}
  async dashboard(org:number){
    const start=new Date(); start.setDate(1); start.setHours(0,0,0,0);
    const [students,newTrials,pending,wons,courses,leads,trialTotal,trialDone]=await Promise.all([
      this.db.student.count({where:{organizationId:org,status:'ACTIVE'}}),this.db.trialAppointment.count({where:{organizationId:org,createdAt:{gte:start}}}),
      this.db.lead.count({where:{organizationId:org,status:{in:['NEW','CONTACTED']}}}),this.db.lead.count({where:{organizationId:org,status:'WON'}}),
      this.db.course.count({where:{organizationId:org,status:'PUBLISHED'}}),this.db.lead.findMany({where:{organizationId:org,createdAt:{gte:new Date(new Date().setMonth(new Date().getMonth()-11))}},select:{createdAt:true,status:true}}),
      this.db.trialAppointment.count({where:{organizationId:org}}),this.db.trialAppointment.count({where:{organizationId:org,status:'COMPLETED'}})
    ]);
    const months=Array.from({length:12},(_,i)=>{const d=new Date();d.setMonth(d.getMonth()-11+i);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`});
    const trend=months.map(month=>({month,count:leads.filter(x=>x.createdAt.toISOString().startsWith(month)).length,enrolled:leads.filter(x=>x.createdAt.toISOString().startsWith(month)&&x.status==='WON').length}));
    return {cards:{students,newTrials,pendingLeads:pending,enrolled:wons,courses},trialConversionRate:trialTotal?Math.round(trialDone/trialTotal*100):0,leadTrend:trend,enrollmentTrend:trend.map(x=>({month:x.month,count:x.enrolled}))};
  }
  list(model:string,org:number,q:any,include:any={}){const where:any={organizationId:org}; if(q.status)where.status=q.status; const keywordFields:any={course:['name'],student:['name'],activity:['title'],test:['title']};if(q.keyword&&keywordFields[model])where.OR=keywordFields[model].map((field:string)=>({[field]:{contains:q.keyword}}));return (this.db as any)[model].findMany({where,...pageArgs(q),include,orderBy:{id:'desc'}});}
  create(model:string,org:number,data:any){return (this.db as any)[model].create({data:{...data,organizationId:org}});}
  async update(model:string,org:number,id:number,data:any){const found=await (this.db as any)[model].findFirst({where:{id,organizationId:org}});if(!found)throw new NotFoundException();return (this.db as any)[model].update({where:{id},data});}
  async remove(model:string,org:number,id:number){await this.update(model,org,id,{});if(model==='question'&&await this.db.testQuestion.count({where:{organizationId:org,questionId:id}}))throw new ConflictException('题目已被试卷引用，请先从试卷中移除');if(model==='course'&&(await this.db.studentCourse.count({where:{organizationId:org,courseId:id}})||await this.db.trialAppointment.count({where:{organizationId:org,courseId:id}})))throw new ConflictException('课程已有学生或试听记录，不能删除');if(model==='activity'&&await this.db.lead.count({where:{organizationId:org,activityId:id}}))throw new ConflictException('活动已有客户线索，建议改为停用');return (this.db as any)[model].delete({where:{id}});}
}

@Controller('dashboard') class DashboardController{constructor(private s:BusinessService){} @Get('overview') overview(@CurrentUser()u:any){return this.s.dashboard(tenantId(u));}}

const coursePayload=(d:any)=>{
  if(!String(d.name||'').trim())throw new BadRequestException('请填写课程名称');
  const numberOrNull=(value:any)=>value===''||value===null||value===undefined?null:Number(value);
  const payload:any={name:String(d.name).trim(),category:d.category||null,gradeRange:d.gradeRange||null,level:d.level||null,ageMin:numberOrNull(d.ageMin),ageMax:numberOrNull(d.ageMax),introduction:d.description??d.introduction??null,totalLessons:Number(d.totalLessons??d.totalHours??0),totalHours:Number(d.totalHours??d.totalLessons??0),validDays:Number(d.validDays||365),price:Number(d.price||0),status:d.status||'PUBLISHED'};
  if([payload.ageMin,payload.ageMax,payload.totalLessons,payload.totalHours,payload.validDays,payload.price].some((x:any)=>x!==null&&!Number.isFinite(x)))throw new BadRequestException('课程数字字段格式不正确');
  if(payload.ageMin!==null&&payload.ageMax!==null&&payload.ageMin>payload.ageMax)throw new BadRequestException('最小年龄不能大于最大年龄');
  return payload;
}
@Roles('ORG_ADMIN') @Controller('courses') class CoursesController{constructor(private s:BusinessService){} @Get()list(@CurrentUser()u:any,@Query()q:any){return this.s.list('course',tenantId(u),q)} @Post()create(@CurrentUser()u:any,@Body()d:any){return this.s.create('course',tenantId(u),coursePayload(d))} @Patch(':id')update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){return this.s.update('course',tenantId(u),+id,coursePayload(d))} @Delete(':id')remove(@CurrentUser()u:any,@Param('id')id:string){return this.s.remove('course',tenantId(u),+id)}}
@Roles('ORG_ADMIN','TEACHER') @Controller('students') class StudentsController{constructor(private s:BusinessService){} @Get()list(@CurrentUser()u:any,@Query()q:any){return this.s.list('student',tenantId(u),q)} @Post()create(@CurrentUser()u:any,@Body()d:any){return this.s.create('student',tenantId(u),d)} @Patch(':id')update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){return this.s.update('student',tenantId(u),+id,d)}}
@Roles('ORG_ADMIN','TEACHER') @Controller('questions') class QuestionsController{constructor(private s:BusinessService){} @Get()list(@CurrentUser()u:any,@Query()q:any){return this.s.list('question',tenantId(u),q)} @Post()create(@CurrentUser()u:any,@Body()d:any){return this.s.create('question',tenantId(u),d)} @Patch(':id')update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){return this.s.update('question',tenantId(u),+id,d)} @Delete(':id')remove(@CurrentUser()u:any,@Param('id')id:string){return this.s.remove('question',tenantId(u),+id)}}
@Roles('ORG_ADMIN','TEACHER') @Controller('tests') class TestsController{constructor(private s:BusinessService){} @Get()list(@CurrentUser()u:any,@Query()q:any){return this.s.list('test',tenantId(u),q)} @Post()create(@CurrentUser()u:any,@Body()d:any){return this.s.create('test',tenantId(u),{...d,publicSlug:d.publicSlug||randomUUID()})}}
@Roles('ORG_ADMIN') @Controller('activities') class ActivitiesController{constructor(private s:BusinessService){} @Get()list(@CurrentUser()u:any,@Query()q:any){return this.s.list('activity',tenantId(u),q)} @Post()create(@CurrentUser()u:any,@Body()d:any){return this.s.create('activity',tenantId(u),{...d,publicSlug:d.publicSlug||randomUUID()})} @Patch(':id')update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){return this.s.update('activity',tenantId(u),+id,d)} @Delete(':id')remove(@CurrentUser()u:any,@Param('id')id:string){return this.s.remove('activity',tenantId(u),+id)}}

@Roles('ORG_ADMIN','STAFF') @Controller('leads') class LeadsController{
  constructor(private db:PrismaService,private s:BusinessService){}
  @Get() list(@CurrentUser()u:any,@Query()q:any){const org=tenantId(u),where:any={organizationId:org};if(q.status)where.status=q.status;if(q.keyword)where.OR=[{childName:{contains:q.keyword}},{parent:{name:{contains:q.keyword}}},{parent:{phone:{contains:q.keyword}}}];return this.db.lead.findMany({where,...pageArgs(q),include:{parent:true,activity:{select:{id:true,title:true}},followRecords:{orderBy:{followedAt:'desc'},take:1}},orderBy:{createdAt:'desc'}})}
  @Post() async create(@CurrentUser()u:any,@Body()d:any){
    const org=tenantId(u);this.validateLead(d);
    const parent=await this.db.parent.upsert({where:{organizationId_phone:{organizationId:org,phone:String(d.phone).trim()}},update:{name:String(d.parentName).trim()},create:{organizationId:org,name:String(d.parentName).trim(),phone:String(d.phone).trim()}});
    return this.db.lead.create({data:{organizationId:org,parentId:parent.id,childName:String(d.childName).trim(),childAge:this.optionalNumber(d.childAge),englishLevel:d.englishLevel||null,activityId:this.optionalNumber(d.activityId),status:d.status||'NEW',nextFollowAt:this.optionalDate(d.nextFollowAt)}})
  }
  @Get(':id') async detail(@CurrentUser()u:any,@Param('id')id:string){const row=await this.db.lead.findFirst({where:{id:+id,organizationId:tenantId(u)},include:{parent:true,activity:{select:{id:true,title:true}},followRecords:{orderBy:{followedAt:'desc'}}}});if(!row)throw new NotFoundException('客户不存在');return row}
  @Patch(':id') async update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){
    const org=tenantId(u),lead=await this.db.lead.findFirst({where:{id:+id,organizationId:org},include:{parent:true}});if(!lead)throw new NotFoundException('客户不存在');
    if(d.parentName!==undefined||d.phone!==undefined){this.validateLead({...lead,...d,parentName:d.parentName??lead.parent.name,phone:d.phone??lead.parent.phone});}
    return this.db.$transaction(async tx=>{
      let parentId=lead.parentId;
      const phone=String(d.phone??lead.parent.phone).trim(),name=String(d.parentName??lead.parent.name).trim();
      if(phone!==lead.parent.phone){const existing=await tx.parent.findUnique({where:{organizationId_phone:{organizationId:org,phone}}});if(existing){parentId=existing.id;await tx.parent.update({where:{id:existing.id},data:{name}})}else{const parent=await tx.parent.create({data:{organizationId:org,name,phone}});parentId=parent.id}}else if(name!==lead.parent.name){await tx.parent.update({where:{id:lead.parentId},data:{name}})}
      const payload:any={parentId};
      for(const key of ['childName','englishLevel','status'])if(d[key]!==undefined)payload[key]=d[key]||null;
      if(d.childAge!==undefined)payload.childAge=this.optionalNumber(d.childAge);
      if(d.activityId!==undefined)payload.activityId=this.optionalNumber(d.activityId);
      if(d.nextFollowAt!==undefined)payload.nextFollowAt=this.optionalDate(d.nextFollowAt);
      return tx.lead.update({where:{id:lead.id},data:payload,include:{parent:true,activity:{select:{id:true,title:true}}}})
    })
  }
  @Get(':id/follow-records') async records(@CurrentUser()u:any,@Param('id')id:string){const org=tenantId(u);if(!await this.db.lead.findFirst({where:{id:+id,organizationId:org}}))throw new NotFoundException('客户不存在');const records=await this.db.leadFollowRecord.findMany({where:{organizationId:org,leadId:+id},orderBy:{followedAt:'desc'}});const users=await this.db.user.findMany({where:{organizationId:org,id:{in:[...new Set(records.map(x=>x.userId))]}},select:{id:true,name:true}});return records.map(x=>({...x,user:users.find(user=>user.id===x.userId)||null}))}
  @Post(':id/follow-records') async follow(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const org=tenantId(u),content=String(d.content||'').trim();if(!content)throw new BadRequestException('请填写跟进内容');const lead=await this.db.lead.findFirst({where:{id:+id,organizationId:org}});if(!lead)throw new NotFoundException('客户不存在');const nextFollowAt=this.optionalDate(d.nextFollowAt);await this.s.update('lead',org,+id,{nextFollowAt,...(lead.status==='NEW'?{status:'CONTACTED'}:{})});return this.db.leadFollowRecord.create({data:{organizationId:org,leadId:+id,userId:u.sub,content,nextFollowAt}})}
  private validateLead(d:any){if(!String(d.parentName||'').trim()||!String(d.childName||'').trim())throw new BadRequestException('请填写家长姓名和孩子姓名');if(!/^1\d{10}$/.test(String(d.phone||'').trim()))throw new BadRequestException('请输入正确的11位手机号')}
  private optionalNumber(value:any){if(value===''||value===null||value===undefined)return null;const result=Number(value);if(!Number.isFinite(result))throw new BadRequestException('数字字段格式不正确');return result}
  private optionalDate(value:any){if(!value)return null;const result=new Date(value);if(Number.isNaN(result.getTime()))throw new BadRequestException('日期时间格式不正确');return result}
}
@Roles('ORG_ADMIN','STAFF') @Controller('trials') class TrialsController{constructor(private s:BusinessService){} @Get()list(@CurrentUser()u:any,@Query()q:any){return this.s.list('trialAppointment',tenantId(u),q)} @Post()create(@CurrentUser()u:any,@Body()d:any){return this.s.create('trialAppointment',tenantId(u),d)} @Patch(':id')update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){return this.s.update('trialAppointment',tenantId(u),+id,d)}}

@Roles('ORG_ADMIN','TEACHER') @Controller('learning-reports') class ReportsController{constructor(private db:PrismaService,private s:BusinessService){} @Get()list(@CurrentUser()u:any,@Query()q:any){return this.s.list('learningReport',tenantId(u),q)} @Post()create(@CurrentUser()u:any,@Body()d:any){return this.s.create('learningReport',tenantId(u),d)} @Patch(':id')update(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){return this.s.update('learningReport',tenantId(u),+id,d)} @Post(':id/publish')publish(@CurrentUser()u:any,@Param('id')id:string){return this.s.update('learningReport',tenantId(u),+id,{shareToken:randomUUID(),publishedAt:new Date()})}}

@Controller('public') class PublicController{
  constructor(private db:PrismaService){}
  @Public() @Get('activities/:slug') async activity(@Param('slug')slug:string){const activity=await this.db.activity.findFirst({where:{publicSlug:slug,status:'PUBLISHED'}});if(!activity)throw new NotFoundException('活动不存在');const [assessments,assessmentCenter]=await Promise.all([this.db.test.findMany({where:{organizationId:activity.organizationId,status:'PUBLISHED'},orderBy:[{educationStage:'asc'},{createdAt:'desc'}],select:{title:true,description:true,publicSlug:true,durationMinutes:true,totalScore:true,educationStage:true}}),this.db.assessmentActivity.findFirst({where:{organizationId:activity.organizationId,status:'ACTIVE',deletedAt:null},orderBy:{id:'desc'},select:{title:true,subtitle:true,activityCode:true,stagesJson:true}})]);return{...activity,assessment:assessments[0]||null,assessments,assessmentCenter}}
  @Public() @Post('activities/:slug/leads') async lead(@Param('slug')slug:string,@Body()d:any){const activity=await this.db.activity.findFirst({where:{publicSlug:slug,status:'PUBLISHED'}});if(!activity)throw new NotFoundException();if(!/^1\d{10}$/.test(String(d.phone||''))||!d.parentName||!d.childName)throw new ConflictException('请填写完整姓名和正确手机号');const parent=await this.db.parent.upsert({where:{organizationId_phone:{organizationId:activity.organizationId,phone:d.phone}},update:{name:d.parentName},create:{organizationId:activity.organizationId,name:d.parentName,phone:d.phone}});const recent=await this.db.lead.findFirst({where:{organizationId:activity.organizationId,parentId:parent.id,activityId:activity.id,childName:d.childName,createdAt:{gte:new Date(Date.now()-24*60*60*1000)}}});if(recent)return this.db.lead.update({where:{id:recent.id},data:{childAge:d.childAge,englishLevel:d.englishLevel}});return this.db.lead.create({data:{organizationId:activity.organizationId,parentId:parent.id,activityId:activity.id,childName:d.childName,childAge:d.childAge,englishLevel:d.englishLevel}})}
  @Public() @Get('tests/:slug') async test(@Param('slug')slug:string){const test=await this.db.test.findFirst({where:{publicSlug:slug,status:'PUBLISHED'}});if(!test)throw new NotFoundException();const links=await this.db.testQuestion.findMany({where:{organizationId:test.organizationId,testId:test.id},orderBy:{sortOrder:'asc'}});const questions=await this.db.question.findMany({where:{id:{in:links.map(x=>x.questionId)},organizationId:test.organizationId},select:{id:true,category:true,educationStage:true,type:true,stem:true,optionsJson:true,score:true}});const ordered=links.map(link=>questions.find(q=>q.id===link.questionId)).filter(Boolean);return {...test,questions:ordered};}
  @Public() @Post('tests/:slug/submit') async submit(@Param('slug')slug:string,@Body()d:any){const test=await this.db.test.findFirst({where:{publicSlug:slug,status:'PUBLISHED'}});if(!test)throw new NotFoundException();if(!String(d.studentName||'').trim())throw new NotFoundException('请填写学生姓名');const links=await this.db.testQuestion.findMany({where:{organizationId:test.organizationId,testId:test.id}});const qs=await this.db.question.findMany({where:{organizationId:test.organizationId,id:{in:links.map(x=>x.questionId)}}});const report=buildAssessmentReport(test.educationStage,qs,d.answers||{});const result=await this.db.testResult.create({data:{organizationId:test.organizationId,testId:test.id,studentName:String(d.studentName).trim(),educationStage:test.educationStage,answersJson:d.answers||{},score:report.score,maxScore:report.maxScore,percentage:report.percentage,level:report.level,recommendedCourse:report.recommendedCourse,reportJson:report}});return{...result,report}}
  @Public() @Get('reports/:token') report(@Param('token')token:string){return this.db.learningReport.findFirst({where:{shareToken:token,publishedAt:{not:null}}})}
}

@Module({controllers:[DashboardController,CoursesController,StudentsController,QuestionsController,TestsController,ActivitiesController,LeadsController,TrialsController,ReportsController,PublicController],providers:[BusinessService]}) export class BusinessModule{}
