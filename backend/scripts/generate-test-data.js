const http = require('http');

const API_BASE = 'http://localhost:5000/api/v1';

function makeRequest(path, method, data, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(API_BASE + path);
    const options = {
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(url, options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve(body);
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

async function generateTestData() {
  console.log('🚀 开始生成测试数据...');

  // 登录获取token
  console.log('🔐 登录系统...');
  const loginResult = await makeRequest('/auth/login', 'POST', {
    username: 'admin',
    password: 'admin123'
  });

  if (!loginResult.success) {
    console.error('❌ 登录失败:', loginResult);
    return;
  }

  const token = loginResult.data.token;
  console.log('✅ 登录成功');

  // 获取现有产品
  console.log('📦 获取现有产品...');
  const productsResult = await makeRequest('/products?page=1&pageSize=100', 'GET', null, token);

  if (!productsResult.success || !productsResult.data.items.length) {
    console.log('📦 创建新产品数据...');
    const productSeries = ['D系列', 'E系列', 'F系列'];
    const productStatuses = ['LAUNCHED', 'LAUNCHED', 'SUSPENDED'];

    const products = [];

    for (let i = 1; i <= 15; i++) {
      const seriesIndex = i % 3;
      const productCode = `P${String(i).padStart(4, '0')}`;

      const productData = {
        productCode: productCode,
        productName: `${productSeries[seriesIndex]}3D打印机${i}`,
        productSeries: productSeries[seriesIndex],
        status: productStatuses[i % 3],
        initialStock: 100 + Math.floor(Math.random() * 200),
        createdBy: 'admin'
      };

      const result = await makeRequest('/products', 'POST', productData, token);
      if (result.success) {
        products.push({ productCode, id: result.data.id, productName: result.data.productName });
        console.log(`   ✅ 创建产品: ${productCode}`);
      } else {
        console.error(`   ❌ 创建产品失败: ${productCode}`, result);
      }
    }

    // 创建BOM明细
    console.log('📋 创建BOM明细数据...');
    const partTypes = ['打印喷头', '加热床', '控制板', '电机', '传感器', '挤出机', '风扇', '丝杆', '皮带', '电源'];
    let bomCount = 0;

    for (const product of products) {
      const bomItemCount = Math.floor(Math.random() * 8) + 5;

      for (let i = 0; i < bomItemCount; i++) {
        const abcClass = i < bomItemCount * 0.2 ? 'A' : i < bomItemCount * 0.5 ? 'B' : 'C';
        const partCode = `${product.productCode}-PART${String(i + 1).padStart(3, '0')}`;

        const bomData = {
          productId: product.id,
          partCode: partCode,
          partName: `${product.productName.split('3D')[0]}${partTypes[i % partTypes.length]}`,
          partSpecification: `SPEC-${partCode}`,
          abcClass: abcClass,
          usagePerUnit: 1 + Math.floor(Math.random() * 3),
          supplier: `供应商${String.fromCharCode(65 + (i % 5))}`,
          initialLeadTime: Math.floor(Math.random() * 15) + 5,
          minLeadTime: Math.floor(Math.random() * 10) + 3,
          maxLeadTime: Math.floor(Math.random() * 20) + 10,
          initialForecast: Math.floor(Math.random() * 50) + 20,
          remarks: `${abcClass}类备件`
        };

        const result = await makeRequest('/bom', 'POST', bomData, token);
        if (result.success) {
          bomCount++;
          console.log(`   ✅ 创建BOM: ${partCode}`);
        } else {
          console.error(`   ❌ 创建BOM失败: ${partCode}`, result.error?.message);
        }
      }
    }

    console.log('✅ 测试数据生成完成！');
    console.log('📊 产品数量:', products.length);
    console.log('📋 BOM明细数量:', bomCount);
    console.log('🌐 请访问 http://localhost:5176 查看系统数据');
  } else {
    const products = productsResult.data.items;
    console.log(`📦 已有 ${products.length} 个产品，直接创建BOM明细...`);

    // 创建BOM明细
    console.log('📋 创建BOM明细数据...');
    const partTypes = ['打印喷头', '加热床', '控制板', '电机', '传感器', '挤出机', '风扇', '丝杆', '皮带', '电源'];
    let bomCount = 0;

    for (const product of products) {
      const bomItemCount = Math.floor(Math.random() * 8) + 5;

      for (let i = 0; i < bomItemCount; i++) {
        const abcClass = i < bomItemCount * 0.2 ? 'A' : i < bomItemCount * 0.5 ? 'B' : 'C';
        const partCode = `${product.productCode}-PART${String(i + 1).padStart(3, '0')}`;

        const bomData = {
          productId: product.id,
          partCode: partCode,
          partName: `${product.productName.split('3D')[0]}${partTypes[i % partTypes.length]}`,
          partSpecification: `SPEC-${partCode}`,
          abcClass: abcClass,
          usagePerUnit: 1 + Math.floor(Math.random() * 3),
          supplier: `供应商${String.fromCharCode(65 + (i % 5))}`,
          initialLeadTime: Math.floor(Math.random() * 15) + 5,
          minLeadTime: Math.floor(Math.random() * 10) + 3,
          maxLeadTime: Math.floor(Math.random() * 20) + 10,
          initialForecast: Math.floor(Math.random() * 50) + 20,
          remarks: `${abcClass}类备件`
        };

        const result = await makeRequest('/bom', 'POST', bomData, token);
        if (result.success) {
          bomCount++;
          console.log(`   ✅ 创建BOM: ${partCode}`);
        } else {
          console.error(`   ❌ 创建BOM失败: ${partCode}`, result.error?.message);
        }
      }
    }

    console.log('✅ 测试数据生成完成！');
    console.log('📊 产品数量:', products.length);
    console.log('📋 BOM明细数量:', bomCount);
    console.log('🌐 请访问 http://localhost:5176 查看系统数据');
  }
}

generateTestData().catch(console.error);