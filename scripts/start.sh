#!/bin/bash

echo "🚀 Starting 3D售后备件需求计划系统..."

# 检查Docker是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# 检查Docker Compose是否安装
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# 创建必要的目录
mkdir -p logs
mkdir -p data/backups

# 检查.env文件是否存在
if [ ! -f .env. ]; then
    echo "⚠️  .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "⚠️  Please update .env file with your configuration before starting."
    echo "⚠️  Especially change the JWT_SECRET!"
fi

# 启动服务
echo "📦 Building and starting containers..."
docker-compose up -d --build

# 等待服务启动
echo "⏳ Waiting for services to start..."
sleep 10

# 检查服务状态
echo "🔍 Checking service status..."
docker-compose ps

echo ""
echo "✅ System started successfully!"
echo "📱 Frontend: http://localhost"
echo "🔧 Backend API: http://localhost:5000"
echo "💾 Database: postgresql://postgres:postgres@localhost:5432/3d_planning"
echo ""
echo "📝 Default login credentials:"
echo "   Username: admin"
echo "   Password: admin123"
echo ""
echo "🔗 Health check: curl http://localhost:5000/api/health"
