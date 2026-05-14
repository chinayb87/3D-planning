#!/bin/bash

# 登录获取token
TOKEN=$(curl -s http://localhost:5000/api/v1/auth/login \n  -X POST \n  -H "Content-Type: application/json" \n  -d '{"username":"admin","password":"admin123"}' | \n  grep -o '"token":"[^"]*' | \n  cut -d'"' -f4)

echo "✅ 已获取Token"

# 清空现有产品数据
echo "🧹 清空现有数据..."
curl -s http://localhost:5000/api/v1/products/clear-all \n  -X POST \n  -H "Authorization: Bearer $TOKEN" \n  -H "Content-Type: application/json"

# 创建产品
echo "📦 创建产品数据..."
for i in {1..15}; do
  series_index=$((i % 3))
  series=("D系列" "E系列" "F系列")
  status=("LAUNCHED" "LAUNCHED" "SUSPENDED")

  curl -s http://localhost:5000/api/v1/products \n    -X POST \n    -H "Authorization: Bearer $TOKEN" \n    -H "Content-Type: application/json" \n    -d "{
      "productCode": "P$(printf '%04d' $i)",
      "productName": "${series[series_index]}3D打印机$i",
      "productSeries": "${series[series_index]}",
      "status": "${status[i % 3]}",
      "initialStock": $((100 + RANDOM % 200))
    }" > /dev/null
done

echo "✅ 测试数据生成完成！"
echo "请访问 http://localhost:5176 查看系统数据"