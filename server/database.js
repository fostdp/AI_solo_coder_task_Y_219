const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'movable_type.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    unicode TEXT NOT NULL,
    char TEXT NOT NULL,
    pinyin TEXT,
    radical TEXT,
    strokes INTEGER,
    category TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS fonts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    display_name TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    content TEXT NOT NULL,
    font TEXT NOT NULL,
    direction TEXT DEFAULT 'vertical',
    font_size INTEGER DEFAULT 36,
    global_pressure REAL DEFAULT 0.7,
    ink_amount REAL DEFAULT 0.6,
    arrangement TEXT NOT NULL,
    type_case TEXT,
    pressure_data TEXT,
    quality_score REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

function initDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      const charData = [
        ['tian','天'],['di','地'],['xuan','玄'],['huang','黄'],['yu','宇'],['zhou','宙'],['hong','洪'],['huang2','荒'],
        ['ri','日'],['yue','月'],['ying','盈'],['ze','昃'],['chen','辰'],['xiu','宿'],['lie','列'],['zhang','张'],
        ['han','寒'],['lai','来'],['shu','暑'],['wang','往'],['qiu','秋'],['shou','收'],['dong','冬'],['cang','藏'],
        ['run','闰'],['yu2','余'],['cheng','成'],['sui','岁'],['lv','律'],['lu','吕'],['tiao','调'],['yang','阳'],
        ['yun','云'],['teng','腾'],['zhi','致'],['yu3','雨'],['lu','露'],['jie','结'],['wei','为'],['shuang','霜'],
        ['jin','金'],['sheng','生'],['li','丽'],['shui','水'],['yu4','玉'],['chu','出'],['kun','昆'],['gang','冈'],
        ['jian','剑'],['hao','号'],['ju','巨'],['que','阙'],['zhu','珠'],['cheng2','称'],['ye','夜'],['guang','光'],
        ['guo','果'],['zhen','珍'],['li3','李'],['nai','柰'],['cai','菜'],['zhong','重'],['jie2','芥'],['jiang','姜'],
        ['hai','海'],['xian','咸'],['he','河'],['dan','淡'],['lin','鳞'],['qian','潜'],['yu5','羽'],['xiang','翔'],
        ['long','龙'],['shi','师'],['huo','火'],['di2','帝'],['niao','鸟'],['guan','官'],['ren','人'],['huang2','皇'],
        ['shi2','始'],['zhi2','制'],['wen','文'],['zi','字'],['nai2','乃'],['fu','服'],['yi','衣'],['shang','裳'],
        ['tui','推'],['wei2','位'],['rang','让'],['you','有'],['yu6','虞'],['tao','陶'],['tang','唐'],
        ['diao','吊'],['min','民'],['fa','伐'],['zui','罪'],['zhou2','周'],['fa2','发'],['yin','殷'],['tang2','汤'],
        ['zuo','坐'],['chao','朝'],['wen2','问'],['dao','道'],['chui','垂'],['gong','拱'],['ping','平'],['zhang2','章'],
        ['ai','爱'],['yu7','育'],['li2','黎'],['shou2','首'],['chen2','臣'],['fu2','伏'],['rong2','戎'],['qiang','羌'],
        ['xia','遐'],['er','迩'],['yi2','壹'],['ti2','体'],['shuai','率'],['bin','宾'],['gui','归'],['wang2','王'],
        ['ming2','明'],['qing','清'],['zheng','正'],['lian','廉'],['wei3','威'],['wu','武'],['xiong','雄'],['zhuang','壮'],
        ['mei','美'],['li3','丽'],['fang','芳'],['xiang2','香'],['ku','苦'],['tian2','甜'],['suan','酸'],['la','辣'],
        ['xian2','咸'],['xi','喜'],['nu','怒'],['ai2','哀'],['le','乐'],['en','恩'],['yuan','怨'],['qing2','情'],
        ['cheng2','成'],['bai','败'],['de','得'],['shi3','失'],['rong','荣'],['ru','辱'],['xing','兴'],['shuai2','衰'],
        ['gu','古'],['jin2','今'],['wai','外'],['wang3','往'],['lai2','来'],['qu','去'],['liu2','留'],['kai','开'],
        ['he2','合'],['qi','起'],['wo','卧'],['zuo2','坐'],['li3','立'],['zou','走'],['pao','跑'],['tiao2','跳'],
        ['fei','飞'],['xing2','行'],['you2','游'],['yi','衣'],['shi2','食'],['zhu','住'],['yong','用'],['dao2','刀'],
        ['qiang2','枪'],['bi','笔'],['mo','墨'],['zhi3','纸'],['yan','砚'],['cha','茶'],['jiu2','酒'],['hua','花'],
        ['hong2','红'],['lan','蓝'],['bai2','白'],['hei','黑'],['qing2','青'],['zi','紫'],['lu','绿'],['hui','灰'],
        ['da','大'],['xiao','小'],['duo','多'],['shao','少'],['chang','长'],['duan','短'],['gao','高'],['di3','低'],
        ['yuan3','远'],['jin3','近'],['shen','深'],['qian3','浅'],['qing3','轻'],['zhong3','重'],['kuai','快'],['man','慢'],
        ['xin','新'],['jiu3','旧'],['sheng2','生'],['si','死'],['yin2','阴'],['yang2','阳'],['qian2','乾'],['kun2','坤'],
        ['dao3','道'],['de2','德'],['ren2','仁'],['yi4','义'],['li3','礼'],['zhi4','智'],['xin2','信'],['zhong','忠'],
        ['xiao','孝'],['jie3','节'],['yong3','勇'],['shu','恕'],['gong','恭'],['jian','俭'],['rang2','让'],
        ['wen2','温'],['liang','良'],['qian','谦'],['he2','和'],['dong','东'],['nan','南'],['xi','西'],['bei','北'],
        ['zhong2','中'],['shang4','上'],['xia2','下'],['zuo3','左'],['you4','右'],['qian2','前'],['hou','后'],
        ['li3','里'],['wai2','外']
      ];

      const fontStyles = [
        { name: 'songti', display_name: '宋体', description: '标准印刷宋体，端正典雅，横细竖粗' },
        { name: 'kaiti', display_name: '楷体', description: '毛笔楷书，清秀挺拔，笔画流畅' },
        { name: 'heiti', display_name: '黑体', description: '粗壮黑体，庄重有力，横竖等粗' },
        { name: 'fangsong', display_name: '仿宋', description: '仿宋体，秀丽工整，横竖匀称' },
        { name: 'lishu', display_name: '隶书', description: '隶书风格，古朴典雅，蚕头燕尾' }
      ];

      const categories = {
        '天干地支': '天地玄黄宇宙洪荒日月辰宿',
        '千字文': '盈昃列张寒来暑往秋收冬藏闰余成岁律吕调阳云腾致雨露结为霜',
        '自然': '金生丽水玉出昆冈云雨露霜风雷水火土木',
        '人文': '道仁义礼智信忠孝节勇恕恭俭让温良谦和',
        '方位': '东南西北中上下左右前后里外',
        '动物': '龙鸟鳞羽翔飞潜游',
        '器物': '刀枪剑笔墨纸砚',
        '颜色': '红蓝白黑青紫绿灰',
        '情感': '喜怒哀乐恩怨情爱',
        '品德': '明清正廉威武雄壮美丽',
        '数量': '大小多少长短高低远近深浅轻重快慢'
      };

      db.run('DELETE FROM characters', (err) => {
        const insertChar = db.prepare('INSERT INTO characters (unicode, char, pinyin, category) VALUES (?, ?, ?, ?)');
        charData.forEach(([pinyin, char]) => {
          let category = '通用';
          for (const [cat, chars] of Object.entries(categories)) {
            if (chars.includes(char)) {
              category = cat;
              break;
            }
          }
          insertChar.run(char.charCodeAt(0).toString(16).toUpperCase(), char, pinyin, category);
        });
        insertChar.finalize(() => {
          db.run('DELETE FROM fonts', (err2) => {
            const insertFont = db.prepare('INSERT INTO fonts (name, display_name, description) VALUES (?, ?, ?)');
            fontStyles.forEach(font => {
              insertFont.run(font.name, font.display_name, font.description);
            });
            insertFont.finalize(() => {
              console.log('数据库初始化完成 (' + charData.length + '字, ' + fontStyles.length + '字体)');
              resolve();
            });
          });
        });
      });
    });
  });
}

function getAllCharacters() {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM characters ORDER BY category, id', (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function searchCharacters(keyword) {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM characters WHERE char LIKE ? OR pinyin LIKE ? OR category LIKE ? ORDER BY category, id',
      ['%' + keyword + '%', '%' + keyword + '%', '%' + keyword + '%'], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getCharactersByCategory() {
  return new Promise((resolve, reject) => {
    db.all('SELECT category, COUNT(*) as count, GROUP_CONCAT(char) as chars FROM characters GROUP BY category ORDER BY count DESC', (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getAllFonts() {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM fonts ORDER BY id', (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function saveSnapshot(snapshot) {
  return new Promise((resolve, reject) => {
    const { name, content, font, direction, font_size, global_pressure, ink_amount, arrangement, type_case, pressure_data, quality_score } = snapshot;
    db.run(`INSERT INTO snapshots (name, content, font, direction, font_size, global_pressure, ink_amount, arrangement, type_case, pressure_data, quality_score)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, content, font, direction || 'vertical', font_size || 36, global_pressure || 0.7, ink_amount || 0.6, JSON.stringify(arrangement), type_case ? JSON.stringify(type_case) : null, JSON.stringify(pressure_data), quality_score],
      function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, ...snapshot });
      }
    );
  });
}

function getAllSnapshots() {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM snapshots ORDER BY created_at DESC', (err, rows) => {
      if (err) reject(err);
      else resolve(rows.map(row => ({
        ...row,
        arrangement: JSON.parse(row.arrangement),
        type_case: row.type_case ? JSON.parse(row.type_case) : null,
        pressure_data: row.pressure_data ? JSON.parse(row.pressure_data) : null
      })));
    });
  });
}

function getSnapshot(id) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM snapshots WHERE id = ?', [id], (err, row) => {
      if (err) reject(err);
      else if (row) {
        resolve({
          ...row,
          arrangement: JSON.parse(row.arrangement),
          type_case: row.type_case ? JSON.parse(row.type_case) : null,
          pressure_data: row.pressure_data ? JSON.parse(row.pressure_data) : null
        });
      } else {
        resolve(null);
      }
    });
  });
}

function deleteSnapshot(id) {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM snapshots WHERE id = ?', [id], function(err) {
      if (err) reject(err);
      else resolve({ deleted: this.changes > 0 });
    });
  });
}

module.exports = {
  db,
  initDatabase,
  getAllCharacters,
  searchCharacters,
  getCharactersByCategory,
  getAllFonts,
  saveSnapshot,
  getAllSnapshots,
  getSnapshot,
  deleteSnapshot
};
