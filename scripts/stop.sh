#!/bin/bash

echo "🛑 Stopping 3D售后备件需求计划系统..."

# 停止服务
docker-compose down

echo "✅ System stopped successfully!"
echo ""
echo "🗑️  To remove all data volumes, run: docker-compose down -v"
