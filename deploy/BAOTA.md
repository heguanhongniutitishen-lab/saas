# 宝塔面板部署教程

1. 在宝塔安装 Nginx、MySQL 8.0、Node.js 20+，通过 Node 项目管理器安装 PM2。
2. 上传项目到 `/www/wwwroot/english-ops`，不要上传本地 `node_modules`。
3. MySQL 管理中导入 `database/init.sql`，修改生成的数据库密码。
4. 复制 `backend/.env.example` 为 `backend/.env`，填写生产数据库 URL、随机 JWT 密钥和正式域名。
5. 在项目根目录依次执行 `npm run install:all`、`npm run db:push`、`npm run db:seed`、`npm run build`。
6. 执行 `pm2 start ecosystem.config.cjs`，然后执行 `pm2 save` 和 `pm2 startup`。
7. 新建站点，将 `deploy/nginx.conf` 中域名与路径替换为实际值并保存；在宝塔申请 SSL 后开启强制 HTTPS。
8. 验证 `/api/v1/auth/login` 可访问，再访问站点首页登录。

升级时先备份数据库，然后上传源码，执行安装、`prisma db push`、构建和 `pm2 reload english-ops-api`。
