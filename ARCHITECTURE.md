# 英语机构数字化运营平台 SaaS MVP 技术设计

## 1. 项目目录

```text
english-ops-saas/
├─ backend/                         # NestJS REST API
│  ├─ prisma/
│  │  ├─ schema.prisma             # MySQL 数据模型
│  │  └─ seed.ts                   # 演示机构、管理员、课程和题库
│  ├─ src/
│  │  ├─ common/                   # JWT、角色、租户守卫、异常与分页
│  │  ├─ prisma/                   # PrismaService
│  │  ├─ auth/                     # 注册、登录、当前用户
│  │  ├─ organizations/            # 平台机构管理
│  │  ├─ users/                    # 员工与教师账号
│  │  ├─ dashboard/                # 数据驾驶舱
│  │  ├─ activities/               # 招生活动及公开落地页
│  │  ├─ leads/                    # CRM 与跟进记录
│  │  ├─ trials/                   # 试听预约
│  │  ├─ courses/                  # 课程
│  │  ├─ students/                 # 学生档案
│  │  ├─ assessments/              # 题库、测试、答题、评分报告
│  │  ├─ reports/                  # 学习报告与公开分享
│  │  ├─ uploads/                  # 本地上传（可替换 OSS）
│  │  ├─ ai-extension/             # 仅定义未来 AI Provider 接口
│  │  ├─ app.module.ts
│  │  └─ main.ts
│  ├─ .env.example
│  ├─ nest-cli.json
│  ├─ package.json
│  └─ tsconfig.json
├─ frontend/                        # Vue3 + TypeScript + Element Plus
│  ├─ src/
│  │  ├─ api/                      # Axios 与业务 API
│  │  ├─ assets/
│  │  ├─ components/
│  │  ├─ layouts/                  # 管理后台响应式布局
│  │  ├─ router/                   # 权限路由与公开路由
│  │  ├─ stores/                   # Pinia 登录态
│  │  ├─ styles/
│  │  └─ views/                    # 登录、仪表盘、CRM、活动、测评等
│  ├─ .env.example
│  ├─ package.json
│  └─ vite.config.ts
├─ database/
│  └─ init.sql                      # Prisma 迁移之外的快速建库入口
├─ deploy/
│  ├─ nginx.conf
│  └─ BAOTA.md
├─ ecosystem.config.cjs             # PM2 配置
├─ package.json                     # 根目录统一脚本
└─ README.md
```

## 2. 多租户与权限边界

- `PLATFORM_ADMIN` 可跨机构访问平台机构管理接口；普通角色的 JWT 必须含 `organizationId`。
- `ORG_ADMIN` 管理本机构全部业务；`TEACHER` 只开放学生、测评、课程和学习报告相关操作。
- 所有业务查询由服务端从 JWT 注入 `organization_id`，不信任前端传入的租户编号。
- 公共活动、测评、报告使用不可枚举的 `public_slug/share_token` 定位，并在写入时继承所属机构。
- 复合唯一键与常用索引均带 `organization_id`，避免机构间误判重复。

## 3. 数据库表

| 表 | 关键字段与关系 |
|---|---|
| organizations | id, name, logo, phone, address, introduction, campus_images, status |
| roles | id, code, name；平台级角色字典 |
| users | organization_id, role_id, name, phone, password_hash, status |
| parents | organization_id, name, phone；手机号在机构内唯一 |
| teachers | organization_id, user_id, title, introduction |
| courses | organization_id, name, age_min/max, total_lessons, price, status |
| activities | organization_id, title, cover, introduction, advantages, teacher_intro, campus_info, contact_phone, public_slug, status |
| leads | organization_id, parent_id, activity_id, child_name, child_age, english_level, status, next_follow_at |
| lead_follow_records | organization_id, lead_id, user_id, content, followed_at, next_follow_at |
| trial_appointments | organization_id, lead_id, course_id, teacher_id, scheduled_at, status, remark |
| questions | organization_id, category, type, stem, options_json, correct_answer, score, explanation, status |
| tests | organization_id, title, description, duration_minutes, total_score, status, public_slug |
| test_questions | organization_id, test_id, question_id, sort_order |
| test_results | organization_id, test_id, student_id, lead_id, student_name, answers_json, score, level, recommended_course, submitted_at |
| students | organization_id, parent_id, name, gender, age, parent_phone, enrolled_at, status |
| student_courses | organization_id, student_id, course_id, joined_at, status |
| learning_reports | organization_id, student_id, teacher_id, course_id, learning_content, classroom_performance, homework_completion, teacher_advice, share_token, published_at |
| operation_logs | organization_id, user_id, module, action, target_id, detail_json, created_at |

所有业务表都包含 `organization_id`；仅角色字典 `roles` 属于平台基础数据，不承载机构业务。

## 4. REST API（统一前缀 `/api/v1`）

### 认证与平台

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | /auth/register | 公开 | 注册机构及首个机构管理员 |
| POST | /auth/login | 公开 | 手机号密码登录 |
| GET | /auth/me | 登录 | 当前用户与机构 |
| GET/POST | /organizations | PLATFORM_ADMIN | 机构列表/创建 |
| GET/PATCH | /organizations/:id | PLATFORM_ADMIN/本机构管理员 | 查看/编辑机构 |
| GET/POST | /users | ORG_ADMIN | 员工列表/创建 |
| PATCH | /users/:id | ORG_ADMIN | 编辑员工与状态 |

### 驾驶舱、CRM 与试听

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /dashboard/overview | 卡片指标、客户月趋势、试听转化率、报名趋势 |
| GET/POST | /leads | 分页筛选/新建客户 |
| GET/PATCH | /leads/:id | 客户详情/编辑状态 |
| POST | /leads/:id/follow-records | 新增跟进记录 |
| GET | /leads/:id/follow-records | 跟进时间线 |
| GET/POST | /trials | 试听列表/预约 |
| PATCH | /trials/:id | 到课、取消、完成 |

### 活动公开页

| 方法 | 路径 | 说明 |
|---|---|---|
| GET/POST | /activities | 活动列表/创建 |
| GET/PATCH/DELETE | /activities/:id | 活动详情/编辑/删除 |
| GET | /public/activities/:slug | 家长端活动详情 |
| POST | /public/activities/:slug/leads | 提交表单，自动创建家长与 CRM 线索 |

### 课程、学生、测评与报告

| 方法 | 路径 | 说明 |
|---|---|---|
| GET/POST | /courses | 课程列表/创建 |
| GET/PATCH/DELETE | /courses/:id | 课程详情/编辑/删除 |
| GET/POST | /students | 学生列表/创建 |
| GET/PATCH | /students/:id | 学生档案（含课程、测评、报告）/编辑 |
| GET/POST | /questions | 题库列表/创建 |
| PATCH/DELETE | /questions/:id | 编辑/删除题目 |
| GET/POST | /tests | 测试列表/组卷 |
| GET | /public/tests/:slug | 获取公开试卷（不返回答案） |
| POST | /public/tests/:slug/submit | 自动评分并生成测评结果 |
| GET | /test-results/:id | 测评报告 |
| GET/POST | /learning-reports | 报告列表/创建 |
| GET/PATCH | /learning-reports/:id | 查看/编辑报告 |
| POST | /learning-reports/:id/publish | 生成分享链接 |
| GET | /public/reports/:token | 家长查看成长报告 |

## 5. AI 扩展约定

第一版不调用任何 AI。后端保留 `AiProvider` 接口与 `AI_FEATURE_ENABLED=false` 配置；未来模块只能通过该接口调用模型，业务服务不直接依赖厂商 SDK。
