import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from './prisma/prisma.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { BusinessModule } from './business/business.module';
import { AdminModule } from './admin/admin.module';
import { JwtAuthGuard, RolesGuard } from './common/auth';
import { WorkflowModule } from './workflow/workflow.module';
import { UploadsModule } from './uploads/uploads.module';
import { AssessmentCenterModule } from './assessment-center/assessment-center.module';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';
import { LearningPlansModule } from './learning-plans/learning-plans.module';
import { TeachingGrowthModule } from './teaching-growth/teaching-growth.module';
import { ExternalLearningModule } from './external-learning/external-learning.module';
import { GrowthReportCenterModule } from './growth-report-center/growth-report-center.module';
import { TeachingManagementModule } from './teaching-management/teaching-management.module';
@Module({imports:[ConfigModule.forRoot({isGlobal:true}),PrismaModule,AuthModule,UploadsModule,AssessmentCenterModule,LearningPlansModule,TeachingGrowthModule,GrowthReportCenterModule,TeachingManagementModule,ExternalLearningModule,WorkflowModule,BusinessModule,AdminModule],providers:[{provide:APP_GUARD,useClass:JwtAuthGuard},{provide:APP_GUARD,useClass:RolesGuard},{provide:APP_FILTER,useClass:PrismaExceptionFilter}]})
export class AppModule{}
