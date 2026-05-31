const assert = require('assert');
const { initDatabase, saveSnapshot, getSnapshot } = require('./server/database');

class PressureModel {
    constructor() {
        this.gridSize = 20;
    }

    calculate(arrangement, plateWidth, plateHeight, globalPressure = 0.7) {
        const pressureGrid = [];
        const typePositions = [];

        arrangement.forEach(item => {
            const heightOffset = item.heightOffset || 0;
            const heightFactor = 1 + heightOffset;
            const effectivePressure = Math.min(1, Math.max(0.1, globalPressure * heightFactor));
            
            typePositions.push({
                x: item.x + item.width / 2,
                y: item.y + item.height / 2,
                radius: Math.max(item.width, item.height) / 2,
                pressure: effectivePressure,
                heightOffset
            });
        });

        for (let row = 0; row < this.gridSize; row++) {
            pressureGrid[row] = [];
            for (let col = 0; col < this.gridSize; col++) {
                const x = (col / this.gridSize) * plateWidth;
                const y = (row / this.gridSize) * plateHeight;
                
                let pressure = 0.2;
                typePositions.forEach(pos => {
                    const dist = Math.sqrt(Math.pow(x - pos.x, 2) + Math.pow(y - pos.y, 2));
                    if (dist < pos.radius * 1.8) {
                        const influence = Math.max(0, 1 - dist / (pos.radius * 1.8));
                        pressure += pos.pressure * influence * 0.8;
                    }
                });

                pressure += (Math.random() - 0.5) * 0.04;
                pressureGrid[row][col] = Math.min(1, Math.max(0.1, pressure));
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
        
        const spacingScore = this.calculateSpacingScore(arrangement);
        const alignmentScore = this.calculateAlignmentScore(arrangement);

        const qualityScore = flatnessScore * 0.3 + spacingScore * 0.25 + alignmentScore * 0.25 + heightUniformity * 0.2;

        return {
            grid: pressureGrid,
            gridSize: this.gridSize,
            avgPressure,
            variance,
            stdDev,
            flatnessScore,
            heightUniformity,
            spacingScore,
            alignmentScore,
            qualityScore: Math.min(100, Math.max(0, qualityScore)),
            typeCount: typePositions.length,
            globalPressure
        };
    }

    calculateSpacingScore(arrangement) {
        if (arrangement.length < 2) return 100;
        const hSpacing = [];
        const sortedByY = [...arrangement].sort((a, b) => a.y - b.y || a.x - b.x);
        for (let i = 0; i < sortedByY.length - 1; i++) {
            const curr = sortedByY[i];
            const next = sortedByY[i + 1];
            if (Math.abs(curr.y - next.y) < curr.height * 0.5) {
                hSpacing.push(next.x - (curr.x + curr.width));
            }
        }
        const allSpacing = hSpacing;
        if (allSpacing.length === 0) return 85;
        const avg = allSpacing.reduce((a, b) => a + b, 0) / allSpacing.length;
        const variance = allSpacing.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / allSpacing.length;
        const stdDev = Math.sqrt(variance);
        const uniformity = Math.max(0, 100 - stdDev * 3);
        const spacingAccuracy = Math.max(0, 100 - Math.abs(avg) * 2);
        return spacingAccuracy * 0.4 + uniformity * 0.6;
    }

    calculateAlignmentScore(arrangement) {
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
        const rowScore = Math.max(0, 100 - avgRowVar * 8);
        return rowScore;
    }
}

class TypeArrangement {
    constructor() {
        this.typeCase = [];
        this.composition = [];
        this.plateWidth = 700;
        this.plateHeight = 500;
        this.margin = 40;
    }

    createTypeCase(chars, fontSize, font) {
        this.typeCase = [];
        const cols = 10;
        const cellSize = fontSize + 20;
        const startX = 50;
        const startY = 50;
        const uniqueChars = [...new Set(chars)];
        uniqueChars.forEach((char, index) => {
            const row = Math.floor(index / cols);
            const col = index % cols;
            const heightOffset = (Math.random() - 0.5) * 0.4;
            this.typeCase.push({
                id: 'type_' + Date.now() + '_' + index,
                char,
                fontSize,
                font,
                width: fontSize + 8,
                height: fontSize + 8,
                heightOffset,
                x: startX + col * cellSize,
                y: startY + row * cellSize,
                originalX: startX + col * cellSize,
                originalY: startY + row * cellSize,
                pressure: 0.7,
                effectivePressure: 0.7
            });
        });
        return this.typeCase;
    }

    arrangeVertical(text, fontSize, font) {
        this.composition = [];
        const chars = text.split('');
        const charWidth = fontSize + 4;
        const charHeight = fontSize + 4;
        const maxCharsPerCol = Math.floor((this.plateHeight - this.margin * 2) / charHeight);
        const maxCols = Math.floor((this.plateWidth - this.margin * 2) / charWidth);
        const numCols = Math.min(maxCols, Math.ceil(chars.length / maxCharsPerCol));
        const charsPerCol = Math.ceil(chars.length / numCols);
        const totalContentWidth = numCols * charWidth;
        const colSpacing = numCols > 1 ? (this.plateWidth - this.margin * 2 - totalContentWidth) / (numCols - 1) : 0;
        
        const availableTypes = {};
        this.typeCase.forEach(type => { availableTypes[type.char] = type; });
        
        let charIdx = 0;
        for (let col = 0; col < numCols && charIdx < chars.length; col++) {
            const charsInThisCol = Math.min(charsPerCol, chars.length - charIdx);
            const physicalCol = numCols - 1 - col;
            const x = this.plateWidth - this.margin - physicalCol * (charWidth + colSpacing) - charWidth;
            
            for (let row = 0; row < charsInThisCol && charIdx < chars.length; row++) {
                const char = chars[charIdx++];
                const type = availableTypes[char];
                const y = this.margin + row * charHeight;
                this.composition.push({
                    ...type,
                    id: 'comp_' + Date.now() + '_' + charIdx,
                    x, y,
                    compositionX: x,
                    compositionY: y,
                    width: charWidth,
                    height: charHeight,
                    heightOffset: type ? type.heightOffset : 0,
                    pressure: 0.7,
                    effectivePressure: 0.7,
                    rotation: 0
                });
            }
        }
        return this.composition;
    }

    arrangeHorizontal(text, fontSize, font) {
        this.composition = [];
        const chars = text.split('');
        const charWidth = fontSize + 4;
        const charHeight = fontSize + 4;
        const maxCharsPerLine = Math.floor((this.plateWidth - this.margin * 2) / charWidth);
        const numLines = Math.ceil(chars.length / maxCharsPerLine);
        const totalContentHeight = numLines * charHeight;
        const lineSpacing = numLines > 1 ? (this.plateHeight - this.margin * 2 - totalContentHeight) / (numLines - 1) : 0;
        
        const availableTypes = {};
        this.typeCase.forEach(type => { availableTypes[type.char] = type; });
        
        let charIdx = 0;
        for (let line = 0; line < numLines && charIdx < chars.length; line++) {
            const charsInThisLine = Math.min(maxCharsPerLine, chars.length - charIdx);
            const y = this.margin + line * (charHeight + lineSpacing);
            
            for (let col = 0; col < charsInThisLine && charIdx < chars.length; col++) {
                const char = chars[charIdx++];
                const type = availableTypes[char];
                const x = this.margin + col * charWidth;
                this.composition.push({
                    ...type,
                    id: 'comp_' + Date.now() + '_' + charIdx,
                    x, y,
                    compositionX: x,
                    compositionY: y,
                    width: charWidth,
                    height: charHeight,
                    heightOffset: type ? type.heightOffset : 0,
                    pressure: 0.7,
                    effectivePressure: 0.7,
                    rotation: 0
                });
            }
        }
        return this.composition;
    }

    arrange(text, fontSize, font, direction = 'vertical') {
        this.createTypeCase(text.split(''), fontSize, font);
        return direction === 'vertical' 
            ? this.arrangeVertical(text, fontSize, font)
            : this.arrangeHorizontal(text, fontSize, font);
    }

    applyPressureModel(globalPressure) {
        this.composition.forEach(type => {
            const heightFactor = 1 + type.heightOffset;
            type.effectivePressure = Math.min(1, Math.max(0.1, globalPressure * heightFactor));
            type.pressure = type.effectivePressure;
        });
    }

    getArrangementData() {
        return this.composition.map(type => ({
            x: type.x, y: type.y,
            width: type.width, height: type.height,
            char: type.char,
            fontSize: type.fontSize,
            font: type.font,
            pressure: type.pressure,
            effectivePressure: type.effectivePressure,
            heightOffset: type.heightOffset,
            rotation: type.rotation || 0,
            compositionX: type.compositionX,
            compositionY: type.compositionY
        }));
    }

    getPlateSize() {
        return { width: this.plateWidth, height: this.plateHeight };
    }
}

let testResults = [];
let failedCases = [];

function addTestResult(testName, passed, assertion, expected, actual) {
    testResults.push({ testName, passed, assertion, expected, actual });
    if (!passed) {
        failedCases.push({ testName, assertion, expected, actual });
    }
    console.log(`${passed ? '✅' : '❌'} ${testName}: ${assertion}`);
    if (!passed) {
        const expStr = String(expected);
        const actStr = String(actual);
        console.log(`   期望: ${expStr.slice(0, 100)}${expStr.length > 100 ? '...' : ''}`);
        console.log(`   实际: ${actStr.slice(0, 100)}${actStr.length > 100 ? '...' : ''}`);
    }
}

async function test1_HeightVarianceInkVariance() {
    console.log('\n=== 测试1: 活字高度差与印品浓淡方差关系 ===\n');
    
    const pressureModel = new PressureModel();
    const typeArrangement = new TypeArrangement();
    
    const testText = '天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏';
    const fontSize = 36;
    
    typeArrangement.arrange(testText, fontSize, 'songti', 'vertical');
    
    typeArrangement.composition.forEach((t, i) => {
        t.heightOffset = 0;
        t.effectivePressure = 0.7;
    });
    
    const plateSize = typeArrangement.getPlateSize();
    const arrangementData1 = typeArrangement.getArrangementData();
    const result1 = pressureModel.calculate(arrangementData1, plateSize.width, plateSize.height, 0.7);
    
    const basePressures = arrangementData1.map(t => t.effectivePressure || t.pressure);
    const baseMean = basePressures.reduce((a, b) => a + b, 0) / basePressures.length;
    const baseVariance = basePressures.reduce((a, b) => a + Math.pow(b - baseMean, 2), 0) / basePressures.length;
    
    typeArrangement.composition.forEach(t => {
        t.heightOffset = (Math.random() - 0.5) * 0.4;
        t.effectivePressure = Math.min(1, Math.max(0.1, 0.7 * (1 + t.heightOffset)));
    });
    
    const arrangementData2 = typeArrangement.getArrangementData();
    const result2 = pressureModel.calculate(arrangementData2, plateSize.width, plateSize.height, 0.7);
    
    const varPressures = arrangementData2.map(t => t.effectivePressure || t.pressure);
    const varMean = varPressures.reduce((a, b) => a + b, 0) / varPressures.length;
    const varVariance = varPressures.reduce((a, b) => a + Math.pow(b - varMean, 2), 0) / varPressures.length;
    
    addTestResult(
        '高度差为0时压力方差应很小',
        baseVariance < 0.001,
        '方差 < 0.001',
        `方差 = ${baseVariance.toFixed(6)}`
    );
    
    addTestResult(
        '随机高度差时压力方差应显著增加',
        varVariance > baseVariance * 5,
        `方差 > ${(baseVariance * 5).toFixed(6)} (基础方差的5倍)`,
        `方差 = ${varVariance.toFixed(6)}`
    );
    
    addTestResult(
        '高度均匀度评分应随高度差增加而降低',
        result1.heightUniformity > result2.heightUniformity,
        `无高度差评分(${result1.heightUniformity.toFixed(1)}) > 有高度差评分(${result2.heightUniformity.toFixed(1)})`,
        `无高度差: ${result1.heightUniformity.toFixed(1)}, 有高度差: ${result2.heightUniformity.toFixed(1)}`
    );
    
    addTestResult(
        '平整度评分应随高度差增加而降低',
        result1.flatnessScore > result2.flatnessScore,
        `无高度差评分(${result1.flatnessScore.toFixed(1)}) > 有高度差评分(${result2.flatnessScore.toFixed(1)})`,
        `无高度差: ${result1.flatnessScore.toFixed(1)}, 有高度差: ${result2.flatnessScore.toFixed(1)}`
    );
    
    const pressureDifferences = arrangementData2.map(t => t.effectivePressure - 0.7);
    addTestResult(
        'effectivePressure应与heightOffset正相关',
        pressureDifferences.every((diff, i) => {
            const ho = arrangementData2[i].heightOffset;
            return (ho > 0 && diff > 0) || (ho < 0 && diff < 0) || Math.abs(ho) < 0.01;
        }),
        '每个活字的压力偏差与高度偏差符号一致',
        '检查所有活字的压力与高度偏差相关性'
    );
    
    console.log(`\n  统计: 无高度差压力方差 = ${baseVariance.toFixed(6)}`);
    console.log(`  统计: 有高度差压力方差 = ${varVariance.toFixed(6)}`);
    console.log(`  方差增长倍数 = ${(varVariance / Math.max(baseVariance, 0.000001)).toFixed(1)}x`);
}

async function test2_FontTypesettingSpeed() {
    console.log('\n=== 测试2: 不同字体的排版速度 ===\n');
    
    const typeArrangement = new TypeArrangement();
    
    const testText = '天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏闰余成岁律吕调阳云腾致雨露结为霜金生丽水玉出昆冈剑号巨阙珠称夜光果珍李柰菜重芥姜海咸河淡鳞潜羽翔龙师火帝鸟官人皇始制文字乃服衣裳推位让国有虞陶唐吊民伐罪周发殷汤坐朝问道垂拱平章';
    
    const fonts = ['songti', 'kaiti', 'heiti', 'fangsong', 'lishu'];
    const fontNames = { songti: '宋体', kaiti: '楷体', heiti: '黑体', fangsong: '仿宋', lishu: '隶书' };
    const results = {};
    const iterations = 50;
    
    for (const font of fonts) {
        const start = Date.now();
        for (let i = 0; i < iterations; i++) {
            typeArrangement.arrange(testText, 36, font, 'vertical');
        }
        const elapsed = Date.now() - start;
        const perArrangement = elapsed / iterations;
        results[font] = { totalMs: elapsed, perMs: perArrangement, charCount: testText.length };
        
        console.log(`  ${fontNames[font]}: ${elapsed}ms / ${iterations}次 = ${perArrangement.toFixed(3)}ms/次`);
    }
    
    const times = Object.values(results).map(r => r.perMs);
    const meanTime = times.reduce((a, b) => a + b, 0) / times.length;
    const maxDeviation = Math.max(...times.map(t => Math.abs(t - meanTime) / meanTime));
    
    addTestResult(
        '所有字体都能完成排版',
        Object.keys(results).length === fonts.length,
        `${fonts.length}种字体全部成功`,
        `成功字体数 = ${Object.keys(results).length}`
    );
    
    addTestResult(
        '不同字体排版速度差异应小于100%',
        maxDeviation < 1.0,
        `速度偏差 < 100%`,
        `最大偏差 = ${(maxDeviation * 100).toFixed(1)}%`
    );
    
    addTestResult(
        '单次排版应在50ms内完成',
        meanTime < 50,
        `平均时间 < 50ms`,
        `平均时间 = ${meanTime.toFixed(2)}ms`
    );
    
    const sortedFonts = fonts.sort((a, b) => results[a].perMs - results[b].perMs);
    console.log(`\n  速度排名: ${sortedFonts.map(f => fontNames[f]).join(' → ')}`);
    console.log(`  最快比最慢快: ${((results[sortedFonts[fonts.length-1]].perMs / results[sortedFonts[0]].perMs - 1) * 100).toFixed(0)}%`);
    
    return results;
}

async function test3_BackendStructuredSnapshot() {
    console.log('\n=== 测试3: 后端快照结构化数据 ===\n');
    
    await initDatabase();
    
    const testSnapshot = {
        name: '测试结构化快照_' + Date.now(),
        content: '测试文字',
        font: 'heiti',
        direction: 'horizontal',
        font_size: 42,
        global_pressure: 0.85,
        ink_amount: 0.75,
        arrangement: [
            {
                x: 50, y: 60, width: 50, height: 50,
                char: '测', fontSize: 42, font: 'heiti',
                pressure: 0.9, effectivePressure: 0.92,
                heightOffset: 0.08, rotation: 0.01,
                compositionX: 50, compositionY: 60
            },
            {
                x: 110, y: 60, width: 50, height: 50,
                char: '试', fontSize: 42, font: 'heiti',
                pressure: 0.78, effectivePressure: 0.75,
                heightOffset: -0.06, rotation: -0.02,
                compositionX: 110, compositionY: 60
            }
        ],
        type_case: [
            {
                char: '测', fontSize: 42, font: 'heiti',
                width: 50, height: 50,
                heightOffset: 0.08,
                originalX: 50, originalY: 50
            },
            {
                char: '试', fontSize: 42, font: 'heiti',
                width: 50, height: 50,
                heightOffset: -0.06,
                originalX: 110, originalY: 50
            }
        ],
        pressure_data: null,
        quality_score: 82.5
    };
    
    const saved = await saveSnapshot(testSnapshot);
    addTestResult(
        '快照保存成功',
        saved && saved.id > 0,
        '返回id > 0',
        `id = ${saved?.id}`
    );
    
    const loaded = await getSnapshot(saved.id);
    addTestResult(
        '快照加载成功',
        loaded !== null,
        '返回非null',
        `返回 = ${loaded ? '对象' : 'null'}`
    );
    
    const requiredFields = [
        'id', 'name', 'content', 'font', 'direction', 'font_size',
        'global_pressure', 'ink_amount', 'arrangement', 'type_case', 'quality_score'
    ];
    
    for (const field of requiredFields) {
        addTestResult(
            `快照包含字段 ${field}`,
            loaded[field] !== undefined && loaded[field] !== null,
            `${field} 存在且非空`,
            `${field} = ${JSON.stringify(loaded[field]).slice(0, 50)}`
        );
    }
    
    addTestResult(
        'direction 字段正确',
        loaded.direction === testSnapshot.direction,
        `direction = "${testSnapshot.direction}"`,
        `direction = "${loaded.direction}"`
    );
    
    addTestResult(
        'font_size 字段正确',
        loaded.font_size === testSnapshot.font_size,
        `font_size = ${testSnapshot.font_size}`,
        `font_size = ${loaded.font_size}`
    );
    
    addTestResult(
        'global_pressure 字段正确',
        Math.abs(loaded.global_pressure - testSnapshot.global_pressure) < 0.001,
        `global_pressure = ${testSnapshot.global_pressure}`,
        `global_pressure = ${loaded.global_pressure}`
    );
    
    addTestResult(
        'ink_amount 字段正确',
        Math.abs(loaded.ink_amount - testSnapshot.ink_amount) < 0.001,
        `ink_amount = ${testSnapshot.ink_amount}`,
        `ink_amount = ${loaded.ink_amount}`
    );
    
    addTestResult(
        'arrangement 是数组且长度正确',
        Array.isArray(loaded.arrangement) && loaded.arrangement.length === testSnapshot.arrangement.length,
        `arrangement 是长度为 ${testSnapshot.arrangement.length} 的数组`,
        `arrangement 类型 = ${Array.isArray(loaded.arrangement) ? '数组' : typeof loaded.arrangement}, 长度 = ${loaded.arrangement?.length}`
    );
    
    if (Array.isArray(loaded.arrangement) && loaded.arrangement.length > 0) {
        const firstType = loaded.arrangement[0];
        const typeFields = ['char', 'x', 'y', 'width', 'height', 'fontSize', 'font', 'heightOffset', 'effectivePressure', 'compositionX', 'compositionY'];
        
        for (const field of typeFields) {
            addTestResult(
                `arrangement[0] 包含字段 ${field}`,
                firstType[field] !== undefined,
                `${field} 存在`,
                `${field} = ${JSON.stringify(firstType[field])}`
            );
        }
    }
    
    addTestResult(
        'type_case 是数组且长度正确',
        Array.isArray(loaded.type_case) && loaded.type_case.length === testSnapshot.type_case.length,
        `type_case 是长度为 ${testSnapshot.type_case.length} 的数组`,
        `type_case 类型 = ${Array.isArray(loaded.type_case) ? '数组' : typeof loaded.type_case}, 长度 = ${loaded.type_case?.length}`
    );
    
    if (Array.isArray(loaded.type_case) && loaded.type_case.length > 0) {
        const firstType = loaded.type_case[0];
        const typeCaseFields = ['char', 'fontSize', 'font', 'width', 'height', 'heightOffset', 'originalX', 'originalY'];
        
        for (const field of typeCaseFields) {
            addTestResult(
                `type_case[0] 包含字段 ${field}`,
                firstType[field] !== undefined,
                `${field} 存在`,
                `${field} = ${JSON.stringify(firstType[field])}`
            );
        }
    }
    
    addTestResult(
        'heightOffset 字段在 arrangement 中正确传递',
        loaded.arrangement[0].heightOffset === testSnapshot.arrangement[0].heightOffset,
        `heightOffset = ${testSnapshot.arrangement[0].heightOffset}`,
        `heightOffset = ${loaded.arrangement[0].heightOffset}`
    );
    
    addTestResult(
        'effectivePressure 字段正确存储',
        Math.abs(loaded.arrangement[0].effectivePressure - testSnapshot.arrangement[0].effectivePressure) < 0.001,
        `effectivePressure = ${testSnapshot.arrangement[0].effectivePressure}`,
        `effectivePressure = ${loaded.arrangement[0].effectivePressure}`
    );
    
    addTestResult(
        'compositionX/Y 字段正确存储',
        loaded.arrangement[0].compositionX === testSnapshot.arrangement[0].compositionX &&
        loaded.arrangement[0].compositionY === testSnapshot.arrangement[0].compositionY,
        `composition = (${testSnapshot.arrangement[0].compositionX}, ${testSnapshot.arrangement[0].compositionY})`,
        `composition = (${loaded.arrangement[0].compositionX}, ${loaded.arrangement[0].compositionY})`
    );
}

async function runAllTests() {
    console.log('═══════════════════════════════════════════════════════');
    console.log('  活字印刷系统 - 自动化测试套件');
    console.log('═══════════════════════════════════════════════════════');
    
    try {
        await test1_HeightVarianceInkVariance();
    } catch (e) {
        console.log('❌ 测试1异常:', e.message);
        console.log(e.stack);
        failedCases.push({ testName: '测试1-整体异常', assertion: '测试执行', expected: '无异常', actual: e.message });
    }
    
    try {
        await test2_FontTypesettingSpeed();
    } catch (e) {
        console.log('❌ 测试2异常:', e.message);
        console.log(e.stack);
        failedCases.push({ testName: '测试2-整体异常', assertion: '测试执行', expected: '无异常', actual: e.message });
    }
    
    try {
        await test3_BackendStructuredSnapshot();
    } catch (e) {
        console.log('❌ 测试3异常:', e.message);
        console.log(e.stack);
        failedCases.push({ testName: '测试3-整体异常', assertion: '测试执行', expected: '无异常', actual: e.message });
    }
    
    console.log('\n═══════════════════════════════════════════════════════');
    console.log('  测试结果汇总');
    console.log('═══════════════════════════════════════════════════════');
    console.log(`  总测试数: ${testResults.length}`);
    console.log(`  通过: ${testResults.filter(r => r.passed).length}`);
    console.log(`  失败: ${testResults.filter(r => !r.passed).length}`);
    console.log(`  通过率: ${((testResults.filter(r => r.passed).length / testResults.length) * 100).toFixed(1)}%`);
    
    if (failedCases.length > 0) {
        console.log('\n═══════════════════════════════════════════════════════');
        console.log('  失败用例明细');
        console.log('═══════════════════════════════════════════════════════');
        failedCases.forEach((c, i) => {
            console.log(`\n  [${i + 1}] ${c.testName}`);
            console.log(`      断言: ${c.assertion}`);
            console.log(`      期望: ${JSON.stringify(c.expected)}`);
            console.log(`      实际: ${JSON.stringify(c.actual)}`);
        });
    }
    
    console.log('\n═══════════════════════════════════════════════════════');
    
    process.exit(failedCases.length > 0 ? 1 : 0);
}

runAllTests().catch(e => {
    console.error('测试运行失败:', e);
    console.error(e.stack);
    process.exit(1);
});
