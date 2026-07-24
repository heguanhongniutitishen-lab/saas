# 教务运营中心兼容升级设计

## 1. 当前架构审计

### Prisma

现有数据库已具备教务底座：

- `TeachingClass` 映射 `classes`
- `TeachingClassStudent` 映射 `class_students`
- `StudentCourseAccount` 映射 `student_course_accounts`
- `ClassSchedule` 映射 `class_schedules`
- `StudentQrCode` 映射 `student_qr_codes`
- `StudentAttendanceRecord` 映射 `student_attendance_records`
- `TeachingLeaveRequest` 映射 `teaching_leave_requests`
- `CourseHourTransaction` 映射 `course_hour_transactions`
- `StudentLessonRecord` 映射 `student_lesson_records`

这些表均包含 `organization_id`，已满足 SaaS 数据隔离要求。为避免双套课时余额、双套签到流水，本次不重复创建 `attendance_records`、`lesson_consumptions`、`leave_records`，而是在现有表上补充业务字段与兼容 API。

### NestJS

现有 `TeachingManagementModule` 已实现课程模块、班级、购课账户、单次/循环排课、手动签到、二维码令牌、请假审批、教学记录和统计。主要缺口是编辑/取消/调课、今日签到聚合、流水查询、续费预警明细和更清晰的权限边界。

### Vue

现有 `/teaching-center` 使用单页面多页签，基础操作可用，但后台菜单只有一个入口，尚未形成需求中的 8 个教务子菜单；部分状态仍显示英文编码，缺少日期筛选、续费预警明细和课时流水弹窗。

### 权限

- `ORG_ADMIN`：教务全部权限
- `CAMPUS_ADMIN`：班级、排课、签到、请假和课时账户操作
- `TEACHER`：排课读取、签到、请假审核、教学记录
- `COUNSELOR`、`STAFF`：教务数据只读
- 所有查询和写入必须从 JWT 获取 `organizationId`，禁止使用前端传入的机构 ID

## 2. 数据表设计

### 复用表

| 业务概念 | Prisma 模型 | 物理表 | 本次调整 |
| --- | --- | --- | --- |
| 班级 | `TeachingClass` | `classes` | 继续使用标准化 `room_id`，不新增文本房间字段 |
| 班级学员 | `TeachingClassStudent` | `class_students` | 不调整 |
| 课时账户 | `StudentCourseAccount` | `student_course_accounts` | 不存储预警状态，按余额和到期日实时计算 |
| 排课 | `ClassSchedule` | `class_schedules` | 使用 `PENDING/COMPLETED/CANCELLED/RESCHEDULED` |
| 学生二维码 | `StudentQrCode` | `student_qr_codes` | 保留随机 token、停用和重新生成功能 |
| 考勤 | `StudentAttendanceRecord` | `student_attendance_records` | 新增 `teacher_id`，保留唯一约束防重复签到 |
| 课时流水 | `CourseHourTransaction` | `course_hour_transactions` | 新增 `course_id`，`CONSUME` 类型即课时消费记录 |
| 请假 | `TeachingLeaveRequest` | `teaching_leave_requests` | 复用审核人和审核时间字段 |
| 教学记录 | `StudentLessonRecord` | `student_lesson_records` | 继续作为成长报告数据源 |

### 索引与约束

- 所有业务表保留 `organization_id` 索引
- 考勤唯一约束：`organization_id + schedule_id + student_id`
- 班级学员唯一约束：`organization_id + class_id + student_id`
- 排课冲突：同机构内教师或教室时间段不能重叠
- 课时扣减必须在数据库事务中完成，并校验余额不小于本节课时

## 3. API 清单

### 班级

- `GET /api/v1/teaching/classes`
- `POST /api/v1/teaching/classes`
- `PATCH /api/v1/teaching/classes/:id`
- `GET /api/v1/teaching/classes/:id/students`
- `POST /api/v1/teaching/classes/:id/students`
- `DELETE /api/v1/teaching/classes/:id/students/:studentId`

### 课时账户

- `GET /api/v1/teaching/accounts`
- `POST /api/v1/teaching/accounts`
- `POST /api/v1/teaching/accounts/:id/adjust`
- `GET /api/v1/teaching/accounts/:id/transactions`

### 排课

- `GET /api/v1/teaching/schedules`
- `GET /api/v1/teaching/schedules/today`
- `POST /api/v1/teaching/schedules`
- `POST /api/v1/teaching/schedules/batch`
- `PATCH /api/v1/teaching/schedules/:id`
- `POST /api/v1/teaching/schedules/:id/cancel`
- `POST /api/v1/teaching/schedules/:id/reschedule`

### 签到、请假和记录

- `GET /api/v1/teaching/schedules/:id/roster`
- `POST /api/v1/teaching/schedules/:id/attendance`
- `GET /api/v1/teaching/attendance-records`
- `GET /api/v1/teaching/lesson-records`
- `GET/POST /api/v1/teaching/leave-requests`
- `PATCH /api/v1/teaching/leave-requests/:id/review`
- `POST /api/v1/teaching/students/:id/qr`
- `POST /api/v1/teaching/attendance/scan-student`

### 运营统计

- `GET /api/v1/teaching/statistics`
- `GET /api/v1/teaching/renewal-warnings?remainingThreshold=10&expireDays=30`

## 4. 页面与菜单

| 菜单 | 路由 | 核心操作 |
| --- | --- | --- |
| 班级管理 | `/teaching/classes` | 新增、编辑、停用、学员维护 |
| 排课管理 | `/teaching/schedules` | 单次/循环排课、取消、调课 |
| 课时账户 | `/teaching/accounts` | 购课、余额、流水、人工调整 |
| 今日签到 | `/teaching/check-in` | 今日课程、花名册、批量签到、二维码 |
| 考勤记录 | `/teaching/attendance` | 日期、学生、状态筛选 |
| 请假管理 | `/teaching/leaves` | 登记、批准、拒绝 |
| 教学记录 | `/teaching/lesson-records` | 课堂内容、完成课时、成长报告入口 |
| 续费预警 | `/teaching/renewals` | 低课时、临近到期、已过期 |

旧路由 `/teaching-center` 保留并重定向到 `/teaching/classes`，避免已有收藏或菜单失效。

## 5. 本次兼容升级边界

- 不读取或同步慧拼读数据
- 不修改现有 CRM、活动、测评和成长报告主流程
- 不删除现有教务表与接口
- Excel 导入和第三方 API 继续通过现有外部数据扩展模块预留
- 需求原文在“续费预警规则2”处截断；当前按已存在的 30 天到期规则实现，收到后续规则后再增量调整
