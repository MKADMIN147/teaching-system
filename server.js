const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 确保数据目录存在
const dataDir = path.join(__dirname, 'data');
const plansFile = path.join(dataDir, 'plans.json');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(plansFile)) fs.writeFileSync(plansFile, '[]');

// 文件上传配置
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// 获取所有教案
app.get('/api/plans', (req, res) => {
  const plans = JSON.parse(fs.readFileSync(plansFile, 'utf-8'));
  res.json(plans);
});

// 添加教案
app.post('/api/plans', upload.single('file'), (req, res) => {
  const plans = JSON.parse(fs.readFileSync(plansFile, 'utf-8'));
  
  const newPlan = {
    id: Date.now(),
    title: req.body.title,
    week: req.body.week,
    subject: req.body.subject,
    teacher: req.body.teacher,
    content: req.body.content,
    file: req.file ? req.file.filename : null,
    createdAt: new Date().toISOString(),
    status: 'pending'
  };
  
  // 自动检查规范
  newPlan.checkResult = checkPlan(newPlan);
  
  plans.push(newPlan);
  fs.writeFileSync(plansFile, JSON.stringify(plans, null, 2));
  res.json(newPlan);
});

// 删除教案
app.delete('/api/plans/:id', (req, res) => {
  let plans = JSON.parse(fs.readFileSync(plansFile, 'utf-8'));
  plans = plans.filter(p => p.id != req.params.id);
  fs.writeFileSync(plansFile, JSON.stringify(plans, null, 2));
  res.json({ success: true });
});

// 自动检查教案规范
function checkPlan(plan) {
  const issues = [];
  
  if (!plan.title || plan.title.trim() === '') {
    issues.push('❌ 缺少教案标题');
  }
  if (!plan.week || plan.week.trim() === '') {
    issues.push('❌ 未填写周次');
  }
  if (!plan.subject || plan.subject.trim() === '') {
    issues.push('❌ 未填写科目');
  }
  if (!plan.teacher || plan.teacher.trim() === '') {
    issues.push('❌ 未填写教师姓名');
  }
  if (!plan.content || plan.content.trim() === '') {
    issues.push('❌ 教案内容为空');
  }
  if (plan.content && plan.content.length < 50) {
    issues.push('⚠️ 教案内容过短（建议50字以上）');
  }
  if (!plan.file) {
    issues.push('⚠️ 未上传附件');
  }
  
  return {
    passed: issues.filter(i => i.startsWith('❌')).length === 0,
    issues
  };
}

app.listen(PORT, () => {
  console.log(`教学管理系统已启动: http://localhost:${PORT}`);
});