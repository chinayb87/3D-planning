@echo off
echo 🚀 Starting 3D售后备件需求计划系统...

REM 检查Docker是否安装
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not installed. Please install Docker first.
    pause
    exit /b 1
)

REM 检查Docker Compose是否安装
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose is not installed. Please install Docker Compose first.
    pause
    exit /b 1
)

REM 创建必要的目录
if not exist "logs" mkdir logs
if not exist "data\backups" mkdir data\backups

REM 检查.env文件是否存在
if not exist ".env" (
    echo ⚠️  .env file not found. Creating from .env.example...
    copy .env.example .env
    echo ⚠️  Please update .env file with your configuration before starting.
    echo ⚠️  Especially change JWT_SECRET!
)

REM 启动服务
echo 📦 Building and starting containers...
docker-compose up -d --build

REM 等待服务启动
echo ⏳ Waiting for services to start...
timeout /t 10 /nobreak >nul

REM 检查服务状态
echo 🔍 Checking service status...
docker-compose.com ps

echo.
echo ✅ System started successfully!
echo 📱 Frontend: http://localhost
echo 🔧 Backend API: http://localhost:5000
echo 💾 Database: postgresql://postgres:postgres@localhost:5432/3d_planning
echo.
echo 📝 Default login credentials:
echo    Username: admin
echo    Password: admin123
echo.
echo 🔗 Health check: curl http://localhost:5000/api/health
pause
