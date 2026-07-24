# 英语机构 SaaS 教学闭环升级实施方案

## 1. 现有系统结论

当前项目已经具备两套并存的教学数据链路：

- 新版测评中心：测评活动、能力维度、题库、测评会话、维度得分、测评报告、规则课时规划。
- 旧版教学模块：题目、测试、测试结果、成长报告，其中仍存在“推荐课程”等旧字段和页面展示。

本次升级不推翻新版测评中心，也不直接删除旧表。实施原则是：

1. 复用并扩展新版测评与学习计划模型。
2. 新建独立的教学能力、教师反馈、成长报告、外部学习记录模型。
3. 旧接口和旧数据先保留兼容读取，前端逐步切换到新接口。
4. 不再新增任何与特定外部教学系统绑定的业务表或业务判断。

## 2. 影响范围

### 数据库

- 扩展 `assessment_dimensions`：增加机构可配置权重。
- 扩展 `assessment_dimension_scores`：补充学生索引和薄弱知识点数据。
- 新增 `organization_teaching_capabilities`：机构可教授模块及课时上下限。
- 新增 `teacher_learning_feedbacks`：教师阶段反馈。
- 新增 `student_growth_reports`：可发布、可分享的综合成长报告。
- 新增 `external_learning_sources`：MANUAL / IMPORT / API / HUIPINDU 等来源配置。
- 新增 `external_learning_records`：统一外部学习记录。
- 新增 `external_import_tasks`：Excel 导入任务、校验结果和错误信息。

所有新增业务表都包含 `organization_id`，后端仅从 JWT 注入机构编号，不接受前端提交机构编号作为查询依据。

### 后端

- 扩展测评报告生成逻辑，输出“能力分析 + 学习建议”，停止生成推荐课程。
- 将课时规划规则服务独立为可复用模块，兼容现有测评完成后自动生成流程。
- 新增机构教学能力配置、教师反馈、成长报告、外部学习记录和导入模块。
- 新增外部数据适配接口；第一版只实现手工录入和 Excel 导入，API/HUIPINDU 仅保留适配器契约。
- CRM 在测评完成后同步测评等级、薄弱项、学习建议和跟进提示。

### 前端

- 后台菜单增加“英语教学中心”分组。
- 拆分为测评中心、能力分析、学习计划、成长报告、教师反馈、外部学习数据页面。
- 旧页面中的“推荐课程”统一替换为“学习建议”。
- 机构设置增加教学能力开关、权重、最低课时和最高课时。

## 3. 数据迁移方案

迁移采取非破坏式三步：

1. 创建新字段和新表，不删除、不重命名现有业务表。
2. 为所有已有机构初始化默认教学能力：单词 40%、语法 25%、阅读 25%、口语 10%；听力和写作默认关闭，可由机构开启。
3. 通过测评会话关联，为已有维度得分补齐 `student_id`；无法关联学生的数据保留为空，不阻断历史报告查看。

旧字段 `test_results.recommended_course` 暂不删除：

- 新代码停止写入该字段。
- 新接口不再对外返回推荐课程。
- 旧页面迁移完成并确认历史数据无依赖后，再在后续版本删除字段。

旧 `learning_reports` 暂保留用于历史报告，新成长报告写入 `student_growth_reports`。旧报告可以通过兼容查询展示，但不会被强制转换，以避免丢失人工填写内容。

## 4. 课时规划规则

默认能力差距：

`能力差距 = 100 - 维度得分`

默认需求值：

`维度需求值 = 能力差距 × 机构维度权重`

默认权重：

- 单词/词汇：40%
- 语法：25%
- 阅读：25%
- 口语：10%
- 听力、写作：机构启用后参与重新归一化分配

系统先按需求比例计算课时，再应用机构设置的最低课时、最高课时和课时单位。若上下限组合无法满足总课时，接口返回可理解的配置错误，不生成错误计划。

学习计划必须保存当次计算快照，包括：测评分数、权重、能力差距、课时上下限和最终课时，保证后续修改机构配置时不改变历史计划。

## 5. API 变化

### 学习计划

- `POST /learning-plans/generate`：按测评会话生成计划。
- `GET /learning-plans/student/:studentId`：查看学生计划与历史版本。
- `GET /learning-plans/:id`：查看计划详情。
- `PATCH /learning-plans/:id`：教师或管理员调整计划。
- `POST /learning-plans/:id/publish`：发布给家长。
- `GET /learning-plans/capabilities`：读取机构教学能力配置。
- `PATCH /learning-plans/capabilities`：更新机构教学能力配置。

现有 `/assessment-center/learning-plans` 接口在前端迁移完成前保留，内部调用同一服务。

### 教师反馈

- `POST /teacher-feedbacks`
- `GET /teacher-feedbacks/student/:studentId`
- `GET /teacher-feedbacks/:id`
- `PATCH /teacher-feedbacks/:id`
- `DELETE /teacher-feedbacks/:id`

### 成长报告

- `POST /growth-reports/generate`
- `GET /growth-reports/student/:studentId`
- `GET /growth-reports/:id`
- `PATCH /growth-reports/:id`
- `POST /growth-reports/:id/publish`
- `GET /public/growth-reports/:shareCode`

### 外部学习数据

- `GET /external-learning/sources`
- `POST /external-learning/sources`
- `PATCH /external-learning/sources/:id`
- `GET /external-learning/records`
- `POST /external-learning/records`
- `POST /external-learning/imports`
- `GET /external-learning/imports/:id`

## 6. 兼容与安全约束

- 每个详情、编辑、删除接口同时校验记录编号和 JWT 中的 `organization_id`。
- 平台管理员跨机构操作通过独立管理接口完成，不复用机构接口中的前端机构编号。
- 导入文件先校验表头、手机号/学生映射、日期和数值范围；校验失败不写入正式学习记录。
- 外部来源使用统一适配器接口，不在学生、报告或计划服务中判断具体厂商名称。
- 现有公开测评、报告分享和预约试听链路继续保留。

## 7. 实施顺序

1. 数据库升级、机构能力维度、独立学习计划模块。
2. 成长报告升级、教师反馈、家长分享展示。
3. 外部数据来源、学习记录、Excel 导入。
4. API/HUIPINDU 适配器占位、CRM 汇总增强和全流程回归测试。

