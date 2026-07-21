# 英语机构数字化运营平台 SaaS MVP

面向英语培训机构的多租户运营平台，覆盖活动获客、客户 CRM、试听预约、学生与课程、在线测评、成长报告和数据驾驶舱。第一版不调用 AI，但保留统一 Provider 接口。

## 本地运行

环境要求：Node.js 20+、MySQL 8.0、npm 10+。

1. 执行 `database/init.sql`。
2. 将 `backend/.env.example` 复制为 `backend/.env`，修改 `DATABASE_URL` 与 `JWT_SECRET`。
3. 将 `frontend/.env.example` 复制为 `frontend/.env`。
4. 项目根目录执行 `npm run install:all`。
5. 执行 `npm run db:push` 与 `npm run db:seed`。
6. 分别执行 `npm run dev:backend` 和 `npm run dev:frontend`。
7. 浏览器打开 `http://127.0.0.1:5173`。

演示账号：`13800000000`，密码：`Admin123!`。

公开活动示例：`http://127.0.0.1:5173/activity/summer-phonics`。

## 环境变量

| 变量 | 用途 |
|---|---|
| DATABASE_URL | MySQL Prisma 连接串 |
| JWT_SECRET | JWT 签名密钥，生产环境必须为长随机值 |
| JWT_EXPIRES_IN | Token 有效期，默认 7d |
| PORT | API 端口，默认 3000 |
| CORS_ORIGIN | 允许访问 API 的前端域名，可用逗号分隔 |
| AI_FEATURE_ENABLED | MVP 固定为 false |
| VITE_API_BASE_URL | 前端 API 前缀，默认 /api/v1 |

## 生产构建与部署

执行 `npm run build`，前端产物在 `frontend/dist`，后端产物在 `backend/dist`。宝塔部署、Nginx 与 PM2 说明分别见 `deploy/BAOTA.md`、`deploy/nginx.conf` 和 `ecosystem.config.cjs`。

完整架构、数据表和接口设计见 `ARCHITECTURE.md`。
