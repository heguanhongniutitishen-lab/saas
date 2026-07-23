import {Body,Controller,Get,Module,Param,Patch,Post} from '@nestjs/common'
import {PrismaService} from '../prisma/prisma.service'
import {CurrentUser,Roles,tenantId} from '../common/auth'
import {AssessmentBankController,AssessmentBankService} from './question-bank.controller'
import {AssessmentTenantService} from './assessment-tenant.service'
import {AssessmentActivityController,PublicAssessmentSessionController} from './assessment-session.controller'
import {AssessmentReportPlanService} from './report-plan.service'
import {AssessmentReportPlanController,PublicAssessmentReportController} from './report-plan.controller'
import {AssessmentCrmController} from './assessment-crm.controller'
import {AssessmentDashboardController} from './assessment-dashboard.controller'
import {AssessmentExcelController} from './assessment-excel.controller'
import {LearningPlanRulesService} from './learning-plan-rules.service'

@Controller('assessment-center')
export class AssessmentCenterController{
  constructor(private db:PrismaService,private tenant:AssessmentTenantService){}
  @Roles('ORG_ADMIN','CAMPUS_ADMIN','TEACHER','COUNSELOR','STAFF') @Get('bootstrap') async bootstrap(@CurrentUser()u:any){const org=tenantId(u);const [config,campuses,dimensions]=await Promise.all([this.tenant.config(org),this.db.campus.findMany({where:{organizationId:org,deletedAt:null},orderBy:{id:'asc'}}),this.db.assessmentDimension.findMany({where:{organizationId:{in:[0,org]},deletedAt:null,status:'PUBLISHED'},orderBy:{sortOrder:'asc'}})]);return{config,campuses,dimensions}}
  @Roles('ORG_ADMIN') @Get('settings') settings(@CurrentUser()u:any){return this.tenant.config(tenantId(u))}
  @Roles('ORG_ADMIN') @Patch('settings') settingsUpdate(@CurrentUser()u:any,@Body()d:any){return this.tenant.updateConfig(tenantId(u),d,u.sub)}
  @Roles('ORG_ADMIN','CAMPUS_ADMIN','TEACHER','COUNSELOR','STAFF') @Get('campuses') campuses(@CurrentUser()u:any){return this.db.campus.findMany({where:{organizationId:tenantId(u),deletedAt:null},orderBy:{id:'desc'}})}
  @Roles('ORG_ADMIN') @Post('campuses') async campusCreate(@CurrentUser()u:any,@Body()d:any){const org=tenantId(u);const row=await this.db.campus.create({data:{organizationId:org,name:d.name,address:d.address,phone:d.phone}});await this.tenant.log(org,u.sub,'CAMPUS','CREATE',String(row.id),{name:row.name});return row}
  @Roles('ORG_ADMIN') @Patch('campuses/:id') async campusUpdate(@CurrentUser()u:any,@Param('id')id:string,@Body()d:any){const org=tenantId(u);const exists=await this.db.campus.findFirstOrThrow({where:{id:+id,organizationId:org,deletedAt:null}});const row=await this.db.campus.update({where:{id:exists.id},data:{name:d.name,address:d.address,phone:d.phone,status:d.status}});await this.tenant.log(org,u.sub,'CAMPUS','UPDATE',id,d);return row}
}

@Module({controllers:[AssessmentCenterController,AssessmentBankController,AssessmentActivityController,PublicAssessmentSessionController,AssessmentReportPlanController,PublicAssessmentReportController,AssessmentCrmController,AssessmentDashboardController,AssessmentExcelController],providers:[AssessmentTenantService,AssessmentBankService,LearningPlanRulesService,AssessmentReportPlanService],exports:[AssessmentTenantService,AssessmentBankService,LearningPlanRulesService,AssessmentReportPlanService]})
export class AssessmentCenterModule{}
