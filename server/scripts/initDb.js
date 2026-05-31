const { initDatabase, db } = require('../database');

console.log('正在初始化活字印刷数据库...');

initDatabase().then(() => {
  console.log('数据库初始化成功！');
  db.close();
}).catch(err => {
  console.error('初始化失败:', err);
  process.exit(1);
});
