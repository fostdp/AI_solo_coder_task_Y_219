const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const {
  initDatabase,
  getAllCharacters,
  searchCharacters,
  getCharactersByCategory,
  getAllFonts,
  saveSnapshot,
  getAllSnapshots,
  getSnapshot,
  deleteSnapshot
} = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../client')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '活字印刷服务运行中', version: '1.0.0' });
});

app.get('/api/characters', async (req, res) => {
  try {
    const { keyword, category } = req.query;
    let characters;
    if (keyword) {
      characters = await searchCharacters(keyword);
    } else {
      characters = await getAllCharacters();
    }
    if (category) {
      characters = characters.filter(c => c.category === category);
    }
    res.json({ success: true, data: characters, count: characters.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/characters/categories', async (req, res) => {
  try {
    const categories = await getCharactersByCategory();
    res.json({ success: true, data: categories });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/fonts', async (req, res) => {
  try {
    const fonts = await getAllFonts();
    res.json({ success: true, data: fonts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/snapshots', async (req, res) => {
  try {
    const snapshot = await saveSnapshot(req.body);
    res.json({ success: true, data: snapshot });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/snapshots', async (req, res) => {
  try {
    const snapshots = await getAllSnapshots();
    res.json({ success: true, data: snapshots });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/snapshots/:id', async (req, res) => {
  try {
    const snapshot = await getSnapshot(req.params.id);
    if (snapshot) {
      res.json({ success: true, data: snapshot });
    } else {
      res.status(404).json({ success: false, error: '快照不存在' });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/snapshots/:id', async (req, res) => {
  try {
    const result = await deleteSnapshot(req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/calculate/pressure', (req, res) => {
  try {
    const { arrangement, plateSize, globalPressure } = req.body;
    const pressureData = calculatePressureModel(arrangement, plateSize, globalPressure || 0.7);
    const qualityData = calculatePrintQuality(arrangement, pressureData);
    res.json({
      success: true,
      data: {
        pressureData,
        qualityScore: qualityData.overall,
        flatnessScore: pressureData.flatnessScore,
        heightUniformity: pressureData.heightUniformity,
        quality: qualityData
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/optimize/arrangement', (req, res) => {
  try {
    const { text, fontSize, direction, plateSize } = req.body;
    const result = optimizeArrangement(text, fontSize || 36, direction || 'vertical', plateSize || { width: 700, height: 500 });
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

function calculatePressureModel(arrangement, plateSize, globalPressure) {
  const { width, height } = plateSize;
  const gridSize = 20;
  const pressureGrid = [];
  const typePositions = [];

  arrangement.forEach(item => {
    const heightOffset = item.heightOffset || 0;
    const basePressure = item.pressure || globalPressure || 0.7;
    const effectivePressure = Math.min(1, Math.max(0.1, basePressure * (1 + heightOffset)));

    typePositions.push({
      x: item.x + item.width / 2,
      y: item.y + item.height / 2,
      radius: Math.max(item.width, item.height) / 2,
      pressure: effectivePressure,
      heightOffset
    });
  });

  for (let row = 0; row < gridSize; row++) {
    pressureGrid[row] = [];
    for (let col = 0; col < gridSize; col++) {
      const x = (col / gridSize) * width;
      const y = (row / gridSize) * height;

      let pressure = 0.2;
      typePositions.forEach(pos => {
        const dist = Math.sqrt(Math.pow(x - pos.x, 2) + Math.pow(y - pos.y, 2));
        if (dist < pos.radius * 1.8) {
          const influence = Math.max(0, 1 - dist / (pos.radius * 1.8));
          pressure += pos.pressure * influence * 0.8;
        }
      });

      pressure += (Math.random() - 0.5) * 0.04;
      pressureGrid[row][col] = Math.min(1, Math.max(0, pressure));
    }
  }

  const allPressures = pressureGrid.flat();
  const avgPressure = allPressures.reduce((a, b) => a + b, 0) / allPressures.length;
  const variance = allPressures.reduce((a, b) => a + Math.pow(b - avgPressure, 2), 0) / allPressures.length;
  const stdDev = Math.sqrt(variance);
  const flatnessScore = Math.max(0, 100 - stdDev * 300);

  const heightVariance = typePositions.length > 0
    ? typePositions.reduce((a, p) => a + Math.pow(p.heightOffset, 2), 0) / typePositions.length
    : 0;
  const heightUniformity = Math.max(0, 100 - heightVariance * 2000);

  return {
    grid: pressureGrid,
    gridSize,
    avgPressure,
    variance,
    stdDev,
    flatnessScore,
    heightUniformity,
    typeCount: typePositions.length,
    globalPressure: globalPressure || 0.7
  };
}

function calculatePrintQuality(arrangement, pressureData) {
  const spacingScore = calculateSpacingScore(arrangement);
  const alignmentScore = calculateAlignmentScore(arrangement);

  const overall = Math.min(100, Math.max(0,
    pressureData.flatnessScore * 0.3 +
    spacingScore * 0.25 +
    alignmentScore * 0.25 +
    pressureData.heightUniformity * 0.2
  ));

  let grade = 'fail';
  if (overall >= 90) grade = 'excellent';
  else if (overall >= 75) grade = 'good';
  else if (overall >= 60) grade = 'pass';
  else if (overall >= 40) grade = 'poor';

  return {
    overall,
    flatness: pressureData.flatnessScore,
    heightUniformity: pressureData.heightUniformity,
    spacing: spacingScore,
    alignment: alignmentScore,
    grade
  };
}

function calculateSpacingScore(arrangement) {
  if (arrangement.length < 2) return 100;
  const hSpacing = [];
  const sorted = [...arrangement].sort((a, b) => a.y - b.y || a.x - b.x);
  for (let i = 0; i < sorted.length - 1; i++) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    if (Math.abs(curr.y - next.y) < curr.height * 0.5) {
      hSpacing.push(next.x - (curr.x + curr.width));
    }
  }
  if (hSpacing.length === 0) return 85;
  const avg = hSpacing.reduce((a, b) => a + b, 0) / hSpacing.length;
  const variance = hSpacing.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / hSpacing.length;
  const stdDev = Math.sqrt(variance);
  const uniformity = Math.max(0, 100 - stdDev * 3);
  const accuracy = Math.max(0, 100 - Math.abs(avg) * 2);
  return accuracy * 0.4 + uniformity * 0.6;
}

function calculateAlignmentScore(arrangement) {
  if (arrangement.length < 2) return 100;
  const rows = {};
  arrangement.forEach(item => {
    const rowKey = Math.round(item.y / 5) * 5;
    if (!rows[rowKey]) rows[rowKey] = [];
    rows[rowKey].push(item.y);
  });
  let rowVariance = 0;
  let rowCount = 0;
  Object.values(rows).forEach(rowYs => {
    if (rowYs.length > 1) {
      const avg = rowYs.reduce((a, b) => a + b, 0) / rowYs.length;
      rowVariance += rowYs.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / rowYs.length;
      rowCount++;
    }
  });
  const avgRowVar = rowCount > 0 ? rowVariance / rowCount : 0;
  return Math.max(0, 100 - avgRowVar * 8);
}

function optimizeArrangement(text, fontSize, direction, plateSize) {
  const chars = text.split('');
  const charWidth = fontSize + 4;
  const charHeight = fontSize + 4;
  const margin = 40;

  const maxWidth = plateSize.width - margin * 2;
  const maxHeight = plateSize.height - margin * 2;

  let cols, rows, arrangement;

  if (direction === 'vertical') {
    const maxCharsPerCol = Math.floor(maxHeight / charHeight);
    const numCols = Math.min(Math.floor(maxWidth / charWidth), Math.ceil(chars.length / maxCharsPerCol));
    const charsPerCol = Math.ceil(chars.length / numCols);
    cols = numCols;
    rows = charsPerCol;
  } else {
    const maxCharsPerLine = Math.floor(maxWidth / charWidth);
    const numLines = Math.ceil(chars.length / maxCharsPerLine);
    cols = maxCharsPerLine;
    rows = numLines;
  }

  const totalContentWidth = cols * charWidth;
  const totalContentHeight = rows * charHeight;
  const utilization = (totalContentWidth * totalContentHeight) / (plateSize.width * plateSize.height);

  const recommendations = [];
  if (utilization < 0.3) recommendations.push('版面利用率低，建议增大字号或减少字数');
  if (utilization > 0.85) recommendations.push('版面过于拥挤，建议减小字号或增加行数');
  if (rows > 10) recommendations.push('行数较多，建议考虑分页排版');

  return {
    charCount: chars.length,
    fontSize,
    direction,
    layout: { cols, rows, charWidth, charHeight },
    plateUtilization: utilization,
    totalArea: plateSize.width * plateSize.height,
    contentArea: totalContentWidth * totalContentHeight,
    recommendations: recommendations.length > 0 ? recommendations : ['排版参数合理']
  };
}

initDatabase().then(() => {
  const server = app.listen(PORT, () => {
    console.log('\n+================================================+');
    console.log('|   古代活字印刷排版模拟系统 v1.0                  |');
    console.log('|   服务器运行在: http://localhost:' + PORT + '            |');
    console.log('+================================================+\n');
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error('端口 ' + PORT + ' 被占用，尝试端口 ' + (PORT + 1) + '...');
      app.listen(PORT + 1, () => {
        console.log('\n+================================================+');
        console.log('|   古代活字印刷排版模拟系统 v1.0                  |');
        console.log('|   服务器运行在: http://localhost:' + (PORT + 1) + '            |');
        console.log('+================================================+\n');
      });
    } else {
      console.error('启动失败:', err);
    }
  });
}).catch(err => {
  console.error('启动失败:', err);
});
