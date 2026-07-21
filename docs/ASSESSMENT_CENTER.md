# 英语测评与学习规划中心

## 1. 模块定位

该模块在原 SaaS 的机构、账号、CRM、试听、学生、课程与成长报告之上新增完整闭环：

`测评活动 -> 学生建档 -> 分学段答题 -> 自动评分 -> 双版本报告 -> 学习规划 -> CRM跟进 -> 试听 -> 转学员 -> 复测`

旧的 `questions/tests/test_results` 与 `/assessment/:slug` 保留，新增功能全部使用 `assessment_*`、`learning_plan_*` 表和 `/assessment-center` API，不破坏已有简单测评。

## 2. 机构隔离与权限

- 所有新增业务表均包含 `organization_id`。
- 平台公共题、公共维度和公共模板使用 `organization_id = 0`。
- 机构只能读取公共资源与本机构资源，只能修改本机构私有资源。
- 角色：平台管理员、机构管理员、校区管理员、教师、课程顾问、员工、家长、学生。
- 题库、模板、报告、规划、转化操作写入 `assessment_operation_logs`。

## 3. 能力维度与学段

学段：小学低段、小学高段、初中、高中。

默认维度：单词识别、单词拼写、词汇应用、语法、阅读、口语、学习习惯。口语和学习习惯支持非计分或人工复核，不把自然拼读作为核心课程能力。

## 4. 规划规则

规划引擎读取机构配置：

- 已启用课程模块 `enabledModulesJson`
- 默认课时单位与总课时
- 模块基础权重
- 模块最低课时与最高占比

薄弱维度获得更高需求权重；禁用模块不参与分配；所有模块课时必须等于总课时。默认分三阶段：基础修复 25%、系统提升 50%、综合应用 25%。若上下限无法满足总课时，接口明确报错并要求管理员调整配置。

## 5. 核心 API

### 基础配置

- `GET /api/v1/assessment-center/bootstrap`
- `GET|PATCH /api/v1/assessment-center/settings`
- `GET|POST /api/v1/assessment-center/campuses`
- `PATCH /api/v1/assessment-center/campuses/:id`

### 题库与模板

- `GET /api/v1/assessment-center/dimensions`
- `GET|POST /api/v1/assessment-center/knowledge-points`
- `PATCH /api/v1/assessment-center/knowledge-points/:id`
- `GET|POST /api/v1/assessment-center/questions`
- `GET|PATCH|DELETE /api/v1/assessment-center/questions/:id`
- `POST /api/v1/assessment-center/questions/:id/copy`
- `GET|POST /api/v1/assessment-center/templates`
- `GET|PATCH /api/v1/assessment-center/templates/:id`
- `POST /api/v1/assessment-center/templates/:id/questions`
- `GET /api/v1/assessment-center/question-excel/template`
- `GET /api/v1/assessment-center/question-excel/export`
- `POST /api/v1/assessment-center/question-excel/import`（Base64 Excel，先整表校验，校验通过后事务入库）

### 活动与学生答题

- `GET|POST /api/v1/assessment-center/activities`
- `PATCH /api/v1/assessment-center/activities/:id`
- `GET /api/v1/public/assessment-center/activities/:code`
- `POST /api/v1/public/assessment-center/activities/:code/start`
- `GET /api/v1/public/assessment-center/sessions/:code`
- `POST /api/v1/public/assessment-center/sessions/:code/answers`
- `POST /api/v1/public/assessment-center/sessions/:code/submit`

### 报告与学习规划

- `GET /api/v1/assessment-center/reports`
- `GET|PATCH /api/v1/assessment-center/reports/:id`
- `POST /api/v1/assessment-center/sessions/:id/generate-report`
- `GET /api/v1/public/assessment-reports/:shareCode`
- `GET /api/v1/assessment-center/learning-plans`
- `GET|PATCH /api/v1/assessment-center/learning-plans/:id`
- `POST /api/v1/assessment-center/learning-plans/:id/publish`

### CRM 与看板

- `GET /api/v1/assessment-center/crm/sessions`
- `GET /api/v1/assessment-center/crm/sessions/:id`
- `POST /api/v1/assessment-center/crm/sessions/:id/follow`
- `POST /api/v1/assessment-center/crm/sessions/:id/trial`
- `POST /api/v1/assessment-center/crm/sessions/:id/convert-student`
- `GET /api/v1/assessment-center/dashboard`
- `GET /api/v1/assessment-center/dashboard/retests`

## 6. 前端入口

- 后台：`/assessment-center`
- 手机测评：`/english-assessment/:activityCode`
- 家长报告：`/assessment-report/:shareCode`

后台包括经营看板、测评活动、题库、模板、测评线索、学习规划和机构配置。手机端采用学生资料、逐题作答、提交报告三段式流程，支持断点保存。

## 7. 本地数据库更新

先启动 MySQL 8.0，并确认 `backend/.env` 的 `DATABASE_URL` 正确，然后执行：

```powershell
cd E:\穿刺成文\backend
npm.cmd run prisma:generate
npm.cmd run prisma:push
npm.cmd run prisma:seed
```

`backend/prisma/migrations/20260720_assessment_center_foundation/migration.sql` 是全量干净安装基线，仅用于全新数据库。已有数据库请先备份并使用 `prisma:push`，不要重复执行全量基线。

## 8. 本地运行

```powershell
cd E:\穿刺成文
npm.cmd run dev
```

默认前端：`http://127.0.0.1:5173`，默认后端健康检查：`http://127.0.0.1:3000/api/v1/health`。

## 9. 已执行验证

- Prisma schema validate：通过。
- Prisma Client generate：通过。
- NestJS production build：通过。
- Vue TypeScript + Vite production build：通过。
- 本轮未执行数据库接口联调，原因是本机 `127.0.0.1:3306` 没有 MySQL 服务监听。

## 10. 上线前检查

- 备份生产 MySQL。
- 在预发布数据库执行 `prisma db push` 并跑种子数据。
- 至少准备每学段一套已发布题目与模板。
- 创建 ACTIVE 状态活动，完成一次手机全流程。
- 验证报告分享有效期、机构隔离、课程模块开关、课时守恒和重复提交。
- 配置 Nginx history fallback，让 `/english-assessment/*` 与 `/assessment-report/*` 返回前端 `index.html`。
