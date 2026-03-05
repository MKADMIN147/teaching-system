const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 飞书配置
const FEISHU_APP_ID = 'cli_a92d686a0ebb9ccb';
const FEISHU_APP_SECRET = 'tcWkwXu7mXGaJtnKW4hEAf4QbP0cOTgm';
const BITABLE_TOKEN = 'Rx5lbpICRa3HOcsy3TFcdu2Bnne';
const BITABLE_TABLE_ID = 'tblO1bOT9OHftSHg';

// 缓存access_token
let accessToken = null;
let tokenExpire = 0;

async function getAccessToken() {
  if (accessToken && Date.now() < tokenExpire) {
    return accessToken;
  }
  
  const response = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app_id: FEISHU_APP_ID, app_secret: FEISHU_APP_SECRET })
  });
  
  const data = await response.json();
  if (data.tenant_access_token) {
    accessToken = data.tenant_access_token;
    tokenExpire = Date.now() + data.expire * 1000 - 60000;
    return accessToken;
  }
  throw new Error('获取token失败');
}

async function getBitableData(type) {
  const token = await getAccessToken();
  const response = await fetch(`https://open.feishu.cn/open-apis/bitable/v1/apps/${BITABLE_TOKEN}/tables/${BITABLE_TABLE_ID}/records?filter=Property["类型"]="${type}"`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const data = await response.json();
  if (data.data && data.data.items) {
    return data.data.items;
  }
  return [];
}

async function updateBitableData(type, jsonData) {
  const token = await getAccessToken();
  
  // 先查找是否已存在
  const records = await getBitableData(type);
  
  if (records.length > 0) {
    // 更新
    const recordId = records[0].record_id;
    await fetch(`https://open.feishu.cn/open-apis/bitable/v1/apps/${BITABLE_TOKEN}/tables/${BITABLE_TABLE_ID}/records/${recordId}`, {
      method: 'PUT',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: { "数据": jsonData }
      })
    });
  } else {
    // 创建
    await fetch(`https://open.feishu.cn/open-apis/bitable/v1/apps/${BITABLE_TOKEN}/tables/${BITABLE_TABLE_ID}/records`, {
      method: 'POST',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: { "类型": type, "数据": jsonData }
      })
    });
  }
}

// API: 登录
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const records = await getBitableData('users');
    
    if (records.length === 0) {
      return res.json({ success: false, message: '系统未初始化' });
    }
    
    const users = JSON.parse(records[0].fields["数据"] || '[]');
    const user = users.find(u => u.u === username && u.p === password);
    
    if (user) {
      res.json({ success: true, user });
    } else {
      res.json({ success: false, message: '用户名或密码错误' });
    }
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// API: 获取数据
app.get('/api/:type', async (req, res) => {
  try {
    const type = req.params.type;
    const records = await getBitableData(type);
    
    if (records.length > 0) {
      const data = JSON.parse(records[0].fields["数据"] || '[]');
      res.json({ success: true, data });
    } else {
      res.json({ success: true, data: [] });
    }
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// API: 保存数据
app.post('/api/:type', async (req, res) => {
  try {
    const type = req.params.type;
    const { data } = req.body;
    await updateBitableData(type, JSON.stringify(data));
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// 静态文件
app.use(express.static('public'));

app.listen(PORT, () => {
  console.log(`教学管理系统已启动: http://localhost:${PORT}`);
});
