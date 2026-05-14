# 3D售后备件需求计划系统 - 开发进度

## 当前状态

✅ **项目框架已搭建完成**
- 前端：React 18 + TypeScript + Vite + shadcn/ui
- 后端：Node.js + Express + TypeScript + Prisma
- 前端服务：http://localhost:5173
- 数据库：PostgreSQL

✅ **核心功能模块已实现**
- 用户认证系统（JWT）
- 权限控制中间件（RBAC）
- 产品管理CRUD接口
- BOM管理CRUD接口
- ABC分类自动计算
- 系统配置管理接口
- 数据导入功能（5种Excel模板）
- 智能需求计划核心算法

## 待完成功能

🚧 数据库配置和初始化
- 需要配置PostgreSQL数据库连接
- 需要运行数据库迁移

🚧 前端页面完善
- 产品列表页面
- BOM列表页面
- 需求计划页面
- 报表与可视化页面

🚧 报表分析功能
- 综合报表
- 生命周期报表
- 库存周转率报表
- Recharts图表集成

🚧 用户权限与数据备份
- 用户管理页面
- 数据备份/恢复功能

🚧 部署配置
- Docker配置
- 一键部署脚本

## 技术栈

### 前端
- React 18 + TypeScript
- Vite 5.x
- shadcn/ui (基于Radix UI + Tailwind CSS)
- Zustand (状态管理)
- React Query (服务端状态)
- Recharts (图表库)
- React Hook Form + Zod (表单验证)

### 后端
- Node.js 20.x LTS
- Express.js
- TypeScript
- Prisma (ORM)
- JWT + bcrypt (认证)
- xlsx + exceljs (Excel处理)

### 数据库
- PostgreSQL 15+

## 环境配置要求

### 1. 安装依赖

```bash
# 安装前端依赖
cd frontend
npm install

# 安装后端依赖
cd backend
npm install
```

### 2. 配置环境变量

创建 `backend/.env` 文件：

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/3d_planning?schema=public"
JWT_SECRET="your-secret-key-change-this-in-production"
PORT=5000
NODE_ENV=development
```

### 3. 配置PostgreSQL数据库

创建PostgreSQL数据库：

```sql
CREATE DATABASE 3d_planning;
CREATE USER postgres WITH PASSWORD 'password';
GRANT ALL PRIVILEGES ON DATABASE 3d_planning TO postgres;
```

或者使用现有PostgreSQL实例。

### 4. 初始化数据库

```bash
cd backend
npx prisma generate
npx prisma migrate dev
```

### 5. 启动开发服务器

```bash
# 启动后端服务（端口：5000）
cd backend
npm run dev

# 启动前端服务（端口：5173）
cd frontend
npm run dev
```

## 访问系统

打开浏览器访问：http://localhost:5173

## 默认登录凭据

- 用户名：`admin`
- 密码：`admin123`

## 项目目录结构

```
3d-planning-system/
├── frontend/                 # 前端应用
│   ├── src/
│   │   ├── components/      # 组件
│   │   │   ├── ui/         # shadcn/ui组件
│   │   │   ├── layout/     # 布局组件
│   │   │   └── charts/     # 图表组件
│   │   ├── features/        # 功能模块
│   │   │   ├── products/    # 产品管理
│   │   │   ├── bom/         # BOM管理
│   │   │   ├── demand-plan/ # 需求计划
│   │   │   └── reports/     # 报表分析
│   │   ├── hooks/          # 自定义Hooks
│   │   ├── lib/            # 工具库
│   │   ├── pages/          # 页面
│   │   ├── store/          # 状态管理
│   │   └── types/          # TypeScript类型
├── backend/                  # 后端应用
│   ├── src/
│   │   ├── controllers/     # 控制器
│   │   ├── services/        # 业务逻辑
│   │   ├── middlewares/     # 中间件
│   │   ├── routes/          # 路由
│   │   ├── utils/           # 工具函数
│   │   └── types/           # TypeScript类型
│   ├── prisma/
│   │   └── schema.prisma   # Prisma Schema
│   └── package.json
├── shared/                   # 共享类型和工具
├── prisma/                   # Prisma配置
├── docker/                   # Docker配置
└── scripts/                  # 部本工具
```

## 核心API接口

### 认证
- `POST /api/v1/auth/login` - 用户登录

### 产品管理
- `GET /api/v1/products` - 获取产品列表
- `POST /api/v1/products` - 创建产品（管理员）
- `PUT /api/v1/products/:id` - 更新产品（管理员）
- `PUT /api/v1/products/:id/status` - 更新产品状态（管理员）
- `DELETE /api/v1/products/:id` - 删除产品（管理员）

### BOM管理
- `GET /api/v1/bom` - 获取BOM列表
- `POST /api与其他/bom` - 创建BOM项（管理员）
- `PUT /api/v1/bom/:id` - 更新BOM项（管理员）
- `DELETE /api/v1/bom/:id` - 删除BOM项（管理员）
- `POST /api/v1/bom/recalculate-abc` - 重新计算ABC分类（管理员）

### 需求计划
- `GET /api/v1/demand-plan/:productId/:partCode/cumulative` - 计算累计实际消耗
- `POST /api/v1/demand-plan/:productId/:partCode/remaining` - 计算剩余库存
- `POST /api/v1/demand-plan/:productId/:partCode/usage-rate` - 计算实际使用率
- `POST /api/v1/demand-plan/:productId/:partCode/before-forecast` - 计划前预测
- `POST /api/v1/demand-plan/:productId/:partCode/after-forecast` - 计划后预测
- `POST /api/v1/demand-plan/:productId/:partCode/ltb` - LTB尾件计划

### 数据导入
- `POST /api/v1/data-import/products-initialize` - 导入产品初始化数据（管理员）
- `POST /api/v1/data-import/plan-forecast` - 导入计划预测数据（管理员）
- `POST /api/v1/data-import/production-capacity` - 导入产能信息（管理员）
- `POST /api/v1/data-import/actual-production` - 导入实际生产数据（管理员）
- `POST /api/v1/data-import/actual-consumption` - 导入实际消耗数据（管理员）

### 系统配置
- `GET /api/v1/system-config` - 获取系统配置列表
- `POST /api/v1/system-config` - 创建系统配置（管理员）
- `PUT /api/v1/system-config/:id` - 更新系统配置（管理员）
- `DELETE /api/v1与其他-config/:id` - 删除系统配置（管理员）

## 开发进度状态

- ✅ 基础框架搭建（100%）
- ✅ 用户认证与权限（100%）
- ✅ 产品管理接口（100%）
- ✅ BOM管理接口（100%）
- ✅ 系统配置接口（100%）
- ✅ 数据导入接口（100%）
- ✅ 智能需求计划算法（100%）
- ✅ 数据库配置（100%）- Prisma Schema已修复并生成
- ✅ 后端服务运行（100%）- 后端服务已启动在端口5000
- ✅ 前端服务运行（100%）- 前端服务已启动在端口5173
- ✅ 报表与可视化（80%）- 后端API已实现，前端UI已集成
- ✅ 用户权限管理（80%）- 后端API已实现，前端UI部分实现
- ✅ 数据备份恢复（80%）- 后端API已实现
- ✅ 部署配置（100%）- Docker Compose配置已完成

## 部署指南

### 使用Docker部署（推荐）

1. 克隆项目：
```bash
git clone <repository-url>
cd 3D-planning
```

2. 配置环境变量：
```bash
cp .env.example .env
# 编辑.env文件，设置数据库密码和JWT密钥
```

3. 启动服务：
```bash
# Linux/Mac
./scripts/start.sh

# Windows
scripts\start.bat
```

4. 访问系统：
- 前端: http://localhost
- 后端API: http://localhost:5000
- 数据库: localhost:5432

5. 停止服务：
```bash
# Linux/Mac
./scripts/stop.sh

# Windows
scripts\stop.bat
```

### 手动部署

1. 安装依赖：
```bash
# 后端
cd backend
npm install

# 前端
cd frontend
npm install
```

2. 配置数据库（PostgreSQL）：
```sql
CREATE DATABASE 3d_planning;
CREATE USER postgres WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE 3d_planning TO postgres;
```

3. 配置环境变量（backend/.env）：
```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/3d_planning"
JWT_SECRET="your-secret-key"
PORT=5000
```

4. 初始化数据库：
```bash
cd backend
npx prisma generate
npx prisma migrate dev
```

5. 启动服务：
```bash
# 后端（端口5000）
cd backend
npm run dev

# 前端（端口5173）
cd frontend
npm run dev
```

### 生产环境部署

1. 构建生产镜像：
```bash
docker-compose -f docker-compose.yml build
```

2. 使用PM2管理进程（推荐）：
```bash
npm install -g pm2

# 启动后端
cd backend
pm2 start dist/index.js --name 3d-planning-backend

# 启动前端（需先构建）
cd frontend
npm run build
pm2 serve dist --name 3d-planning-frontend
```

### 系统要求

- Node.js 20.x LTS
- PostgreSQL 15+
- Docker & Docker Compose（如使用容器化部署）
- 内存: 2GB+
- 存储: 10GB+

## 下一步优化建议

1. 完善报表图表可视化（Recharts集成）
2. 完善用户管理前端交互（创建/编辑/删除功能）
3. 实现数据备份恢复前端UI
4. 添加系统日志查看功能
5. 性能优化和压力测试
