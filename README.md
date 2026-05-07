# NGS样本分析平台 V2

## 项目概述
基于CIViC数据库的NGS样本分析平台，支持从样本导入到报告签发的完整工作流。

## 功能模块
- 样本管理：Excel导入、列表展示、状态筛选
- 一级分析：变异查看、注释编辑、提交
- 二级分析：审核、驳回、通过
- 报告签发：预览、签发

## 技术栈
- 后端：Rails 8.1 + PostgreSQL
- 前端：Angular 17 + ng-zorro-antd
- 数据库：civic_local (双库架构中的本地库)

## 角色权限
- 提交人(submitter)：导入样本、执行一级分析
- 审核人(reviewer)：执行二级审核、可签发
- 签发人(signer)：签发报告

## 工作流状态机
已导入(0) → 注释中(1) → 待一级分析(2) → 一级分析中(3) → 待二级审核(4) → 二级审核中(5) → 待签发(6) → 已签发(7)

## 文件结构
```
client/src/app/
├── views/ngs/           # 前端页面
│   ├── login/           # 登录页
│   ├── samples/         # 样本管理
│   ├── level1/          # 一级分析
│   ├── level2/          # 二级分析
│   └── sign/            # 签发页面
├── core/services/       # API与认证服务
└── app-routing.module.ts # 路由配置

server/
├── app/controllers/api/v1/  # API控制器
├── app/models/ngs_*.rb      # 数据模型
├── app/services/ngs_*.rb    # 业务逻辑
├── db/local_migrate/        # 本地数据库迁移
├── db/migrate/              # 主数据库迁移
└── lib/templates/           # 报告模板
```
