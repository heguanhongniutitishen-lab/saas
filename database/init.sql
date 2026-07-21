-- 英语机构数字化运营平台 SaaS MVP
-- 第一步：在 MySQL 8.0 执行本文件；第二步：在 backend 目录执行 npm run prisma:push && npm run prisma:seed。
CREATE DATABASE IF NOT EXISTS `english_ops_saas` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'english_ops'@'localhost' IDENTIFIED BY 'ChangeThisStrongPassword!';
GRANT ALL PRIVILEGES ON `english_ops_saas`.* TO 'english_ops'@'localhost';
FLUSH PRIVILEGES;
USE `english_ops_saas`;
-- 完整表结构的唯一来源是 backend/prisma/schema.prisma，部署时 Prisma 会创建全部表、索引、外键及枚举。
