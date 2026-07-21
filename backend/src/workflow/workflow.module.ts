import { Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'
import { randomUUID } from 'crypto'
import { PrismaService } from '../prisma/prisma.service'
import { CurrentUser, Public, Roles, tenantId } from '../common/auth'
import { buildAssessmentReport } from './assessment-report'

@Injectable()
class WorkflowService {
  constructor(private db: PrismaService) {}

  async options(org: number) {
    const [leads, courses, teachers, students] = await Promise.all([
      this.db.lead.findMany({ where: { organizationId: org, status: { not: 'LOST' } }, include: { parent: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
      this.db.course.findMany({ where: { organizationId: org, status: 'PUBLISHED' }, orderBy: { id: 'desc' } }),
      this.db.user.findMany({ where: { organizationId: org, status: 'ACTIVE', role: { code: 'TEACHER' } }, include: { teacher: true }, orderBy: { id: 'desc' } }),
      this.db.student.findMany({ where: { organizationId: org, status: 'ACTIVE' }, orderBy: { id: 'desc' }, take: 300 })
    ])
    return { leads: leads.map(x => ({ id: x.id, label: `${x.childName}（${x.parent.name} ${x.parent.phone}）`, status: x.status })), courses, teachers: teachers.map(x => ({ id: x.teacher?.id, userId: x.id, name: x.name })).filter(x => x.id), students }
  }

  async trialList(org: number, query: any) {
    const where: any = { organizationId: org }
    if (query.status) where.status = query.status
    const rows = await this.db.trialAppointment.findMany({ where, orderBy: { scheduledAt: 'desc' } })
    const leadIds = [...new Set(rows.map(x => x.leadId))]
    const courseIds = [...new Set(rows.map(x => x.courseId).filter(Boolean) as number[])]
    const teacherIds = [...new Set(rows.map(x => x.teacherId).filter(Boolean) as number[])]
    const [leads, courses, teachers] = await Promise.all([
      this.db.lead.findMany({ where: { organizationId: org, id: { in: leadIds } }, include: { parent: true } }),
      this.db.course.findMany({ where: { organizationId: org, id: { in: courseIds } } }),
      this.db.teacher.findMany({ where: { organizationId: org, id: { in: teacherIds } }, include: { user: true } })
    ])
    return rows.map(row => ({ ...row, lead: leads.find(x => x.id === row.leadId), course: courses.find(x => x.id === row.courseId), teacher: teachers.find(x => x.id === row.teacherId)?.user }))
  }

  async saveTrial(org: number, data: any, id?: number) {
    const lead = await this.db.lead.findFirst({ where: { id: Number(data.leadId), organizationId: org } })
    if (!lead) throw new NotFoundException('客户不存在')
    if (data.courseId && !await this.db.course.findFirst({ where: { id: Number(data.courseId), organizationId: org } })) throw new NotFoundException('课程不存在')
    if (data.teacherId && !await this.db.teacher.findFirst({ where: { id: Number(data.teacherId), organizationId: org } })) throw new NotFoundException('教师不存在')
    const payload = { leadId: Number(data.leadId), courseId: data.courseId ? Number(data.courseId) : null, teacherId: data.teacherId ? Number(data.teacherId) : null, scheduledAt: new Date(data.scheduledAt), status: data.status || 'PENDING', remark: data.remark || null }
    const result = id ? await this.db.trialAppointment.update({ where: { id }, data: payload as any }) : await this.db.trialAppointment.create({ data: { organizationId: org, ...payload } as any })
    if (['PENDING', 'CONFIRMED'].includes(payload.status)) await this.db.lead.update({ where: { id: lead.id }, data: { status: 'TRIAL_BOOKED' } })
    if (payload.status === 'COMPLETED') await this.db.lead.update({ where: { id: lead.id }, data: { status: 'TRIAL_COMPLETED' } })
    return result
  }

  async testList(org: number) {
    const tests = await this.db.test.findMany({ where: { organizationId: org }, orderBy: { id: 'desc' } })
    return Promise.all(tests.map(async test => ({ ...test, questionCount: await this.db.testQuestion.count({ where: { organizationId: org, testId: test.id } }), resultCount: await this.db.testResult.count({ where: { organizationId: org, testId: test.id } }) })))
  }

  async saveTest(org: number, data: any, id?: number) {
    const questionIds = [...new Set((data.questionIds || []).map(Number))] as number[]
    const educationStage=data.educationStage||'PRIMARY'
    const validCount = await this.db.question.count({ where: { organizationId: org, id: { in: questionIds }, status: 'PUBLISHED',educationStage } })
    if (validCount !== questionIds.length) throw new NotFoundException('部分题目不存在或不可用')
    return this.db.$transaction(async tx => {
      const payload = { title: data.title, educationStage,description: data.description || null, durationMinutes: Number(data.durationMinutes || 20), totalScore: Number(data.totalScore || 100), status: data.status || 'DRAFT' }
      const test = id ? await tx.test.update({ where: { id }, data: payload as any }) : await tx.test.create({ data: { organizationId: org, publicSlug: randomUUID(), ...payload } as any })
      await tx.testQuestion.deleteMany({ where: { organizationId: org, testId: test.id } })
      if (questionIds.length) await tx.testQuestion.createMany({ data: questionIds.map((questionId, index) => ({ organizationId: org, testId: test.id, questionId, sortOrder: index + 1 })) })
      return test
    })
  }

  async testDetail(org: number, id: number) {
    const test = await this.db.test.findFirst({ where: { id, organizationId: org } })
    if (!test) throw new NotFoundException('测试不存在')
    const links = await this.db.testQuestion.findMany({ where: { organizationId: org, testId: id }, orderBy: { sortOrder: 'asc' } })
    return { ...test, questionIds: links.map(x => x.questionId) }
  }

  resultList(org: number, query: any) { return this.db.testResult.findMany({ where: { organizationId: org, ...(query.testId ? { testId: Number(query.testId) } : {}) }, orderBy: { submittedAt: 'desc' }, take: 300 }) }

  async studentProfile(org: number, id: number) {
    const student = await this.db.student.findFirst({ where: { id, organizationId: org }, include: { parent: true } })
    if (!student) throw new NotFoundException('学生不存在')
    const [links, results, reports] = await Promise.all([
      this.db.studentCourse.findMany({ where: { organizationId: org, studentId: id }, orderBy: { joinedAt: 'desc' } }),
      this.db.testResult.findMany({ where: { organizationId: org, studentId: id }, orderBy: { submittedAt: 'desc' } }),
      this.db.learningReport.findMany({ where: { organizationId: org, studentId: id }, orderBy: { createdAt: 'desc' } })
    ])
    const courses = await this.db.course.findMany({ where: { organizationId: org, id: { in: links.map(x => x.courseId) } } })
    return { ...student, courses: links.map(link => ({ ...link, course: courses.find(c => c.id === link.courseId) })), testResults: results, reports }
  }

  async bindCourse(org: number, studentId: number, courseId: number) {
    await this.studentProfile(org, studentId)
    if (!await this.db.course.findFirst({ where: { id: courseId, organizationId: org } })) throw new NotFoundException('课程不存在')
    return this.db.studentCourse.upsert({ where: { organizationId_studentId_courseId: { organizationId: org, studentId, courseId } }, update: { status: 'ACTIVE' }, create: { organizationId: org, studentId, courseId } })
  }

  async reportList(org: number) {
    const rows = await this.db.learningReport.findMany({ where: { organizationId: org }, orderBy: { createdAt: 'desc' } })
    const students = await this.db.student.findMany({ where: { organizationId: org, id: { in: rows.map(x => x.studentId) } } })
    const teachers = await this.db.teacher.findMany({ where: { organizationId: org, id: { in: rows.map(x => x.teacherId) } }, include: { user: true } })
    return rows.map(row => ({ ...row, student: students.find(x => x.id === row.studentId), teacher: teachers.find(x => x.id === row.teacherId)?.user }))
  }

  async saveReport(org: number, user: any, data: any) {
    const student = await this.db.student.findFirst({ where: { id: Number(data.studentId), organizationId: org } })
    if (!student) throw new NotFoundException('学生不存在')
    let teacherId = data.teacherId ? Number(data.teacherId) : undefined
    if (!teacherId) teacherId = (await this.db.teacher.findFirst({ where: { userId: user.sub, organizationId: org } }))?.id
    if (!teacherId) teacherId = (await this.db.teacher.findFirst({ where: { organizationId: org } }))?.id
    if (!teacherId) throw new NotFoundException('请先创建教师账号')
    return this.db.learningReport.create({ data: { organizationId: org, studentId: student.id, teacherId, courseId: data.courseId ? Number(data.courseId) : null, learningContent: data.learningContent, classroomPerformance: data.classroomPerformance, homeworkCompletion: data.homeworkCompletion, teacherAdvice: data.teacherAdvice } })
  }
}

@Controller('catalog') class CatalogController { constructor(private s: WorkflowService) {} @Get('options') options(@CurrentUser() u:any) { return this.s.options(tenantId(u)) } }
@Roles('ORG_ADMIN','STAFF') @Controller('trials') class TrialWorkflowController {
  constructor(private s: WorkflowService) {}
  @Get('schedule') list(@CurrentUser() u:any,@Query() q:any){return this.s.trialList(tenantId(u),q)}
  @Post('schedule') create(@CurrentUser() u:any,@Body() d:any){return this.s.saveTrial(tenantId(u),d)}
  @Patch('schedule/:id') update(@CurrentUser() u:any,@Param('id') id:string,@Body() d:any){return this.s.saveTrial(tenantId(u),d,+id)}
}
@Roles('ORG_ADMIN','TEACHER') @Controller('tests') class TestWorkflowController {
  constructor(private s: WorkflowService) {}
  @Get('manage') list(@CurrentUser() u:any){return this.s.testList(tenantId(u))}
  @Get('manage/:id') detail(@CurrentUser() u:any,@Param('id') id:string){return this.s.testDetail(tenantId(u),+id)}
  @Post('manage') create(@CurrentUser() u:any,@Body() d:any){return this.s.saveTest(tenantId(u),d)}
  @Patch('manage/:id') update(@CurrentUser() u:any,@Param('id') id:string,@Body() d:any){return this.s.saveTest(tenantId(u),d,+id)}
}
@Roles('ORG_ADMIN','TEACHER') @Controller('test-results') class ResultController { constructor(private s: WorkflowService) {} @Get() list(@CurrentUser() u:any,@Query() q:any){return this.s.resultList(tenantId(u),q)} }
@Roles('ORG_ADMIN','TEACHER') @Controller('students') class StudentWorkflowController {
  constructor(private s: WorkflowService,private db:PrismaService) {}
  @Get(':id/profile') profile(@CurrentUser() u:any,@Param('id') id:string){return this.s.studentProfile(tenantId(u),+id)}
  @Post(':id/courses') bind(@CurrentUser() u:any,@Param('id') id:string,@Body() d:any){return this.s.bindCourse(tenantId(u),+id,+d.courseId)}
  @Delete(':id/courses/:courseId') remove(@CurrentUser() u:any,@Param('id') id:string,@Param('courseId') courseId:string){return this.db.studentCourse.deleteMany({where:{organizationId:tenantId(u),studentId:+id,courseId:+courseId}})}
}
@Roles('ORG_ADMIN','TEACHER') @Controller('learning-reports') class ReportWorkflowController {
  constructor(private s:WorkflowService,private db:PrismaService){}
  @Get('manage') list(@CurrentUser()u:any){return this.s.reportList(tenantId(u))}
  @Post('manage') create(@CurrentUser()u:any,@Body()d:any){return this.s.saveReport(tenantId(u),u,d)}
  @Post('manage/:id/publish') async publish(@CurrentUser()u:any,@Param('id')id:string){const org=tenantId(u);const row=await this.db.learningReport.findFirst({where:{id:+id,organizationId:org}});if(!row)throw new NotFoundException();return this.db.learningReport.update({where:{id:+id},data:{shareToken:row.shareToken||randomUUID(),publishedAt:row.publishedAt||new Date()}})}
}
@Controller('public/tests') class PublicTestWorkflowController {
  constructor(private db:PrismaService){}
  @Public() @Post(':slug/submit') async submit(@Param('slug')slug:string,@Body()d:any){const test=await this.db.test.findFirst({where:{publicSlug:slug,status:'PUBLISHED'}});if(!test)throw new NotFoundException('测评不存在');if(!String(d.studentName||'').trim())throw new NotFoundException('请填写学生姓名');const links=await this.db.testQuestion.findMany({where:{organizationId:test.organizationId,testId:test.id},orderBy:{sortOrder:'asc'}});const questions=await this.db.question.findMany({where:{organizationId:test.organizationId,id:{in:links.map(x=>x.questionId)}}});const report=buildAssessmentReport(test.educationStage,questions,d.answers||{});const result=await this.db.testResult.create({data:{organizationId:test.organizationId,testId:test.id,studentName:String(d.studentName).trim(),educationStage:test.educationStage,answersJson:d.answers||{},score:report.score,maxScore:report.maxScore,percentage:report.percentage,level:report.level,recommendedCourse:report.recommendedCourse,reportJson:report}});return{...result,report}}
}
@Controller('public/reports') class PublicReportWorkflowController {
  constructor(private db:PrismaService){}
  @Public() @Get(':token') async report(@Param('token')token:string){const report=await this.db.learningReport.findFirst({where:{shareToken:token,publishedAt:{not:null}}});if(!report)throw new NotFoundException('报告不存在');const [student,teacher]=await Promise.all([this.db.student.findFirst({where:{id:report.studentId,organizationId:report.organizationId}}),this.db.teacher.findFirst({where:{id:report.teacherId,organizationId:report.organizationId},include:{user:true}})]);return{...report,student,teacher:teacher?.user}}
}

@Module({controllers:[CatalogController,TrialWorkflowController,TestWorkflowController,ResultController,StudentWorkflowController,ReportWorkflowController,PublicTestWorkflowController,PublicReportWorkflowController],providers:[WorkflowService]})
export class WorkflowModule {}
