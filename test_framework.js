const PrintingSimulationFramework = require('./client/js/printingFramework.js');

console.log('═══════════════════════════════════════════════════════');
console.log('  印刷模拟框架 - 功能验证测试');
console.log('═══════════════════════════════════════════════════════\n');

let passed = 0;
let failed = 0;
let failures = [];

function test(name, fn) {
    try {
        fn();
        console.log(`✅ ${name}`);
        passed++;
    } catch (e) {
        console.log(`❌ ${name}: ${e.message}`);
        failed++;
        failures.push({ name, error: e.message });
    }
}

function assert(condition, message) {
    if (!condition) {
        throw new Error(message || '断言失败');
    }
}

const framework = new PrintingSimulationFramework();

test('框架初始化', () => {
    assert(framework.config.plateWidth === 700);
    assert(framework.config.plateHeight === 500);
    assert(framework.config.defaultPressure === 0.7);
});

test('活字高度误差存储', () => {
    framework.createTypeCase('测试文字', 36, 'songti');
    const types = framework.getTypeCase();
    assert(types.length > 0, '应创建活字');
    types.forEach(t => {
        assert('heightOffset' in t, '每个活字应有heightOffset字段');
        assert(typeof t.heightOffset === 'number', 'heightOffset应为数字');
    });
    console.log(`   ${types.length}个活字，heightOffset范围: ${Math.min(...types.map(t => t.heightOffset)).toFixed(3)} ~ ${Math.max(...types.map(t => t.heightOffset)).toFixed(3)}`);
});

test('活字排列', () => {
    const composition = framework.arrangeTypes('测试文字', { fontSize: 36, font: 'songti', direction: 'vertical' });
    assert(composition.length > 0, '应生成排版');
    composition.forEach(t => {
        assert('x' in t && 'y' in t, '每个活字有位置');
        assert('compositionX' in t && 'compositionY' in t, '保存排版位置');
    });
});

test('高度误差关联有效压力', () => {
    const composition = framework.getCompositionData();
    let hasVariation = false;
    let pressures = [];
    
    composition.forEach(t => {
        assert('effectivePressure' in t, '每个活字有effectivePressure');
        pressures.push(t.effectivePressure);
        if (t.effectivePressure !== 0.7) hasVariation = true;
    });
    
    const variance = pressures.reduce((a, p) => a + Math.pow(p - pressures.reduce((x, y) => x + y) / pressures.length, 2), 0) / pressures.length;
    console.log(`   压力方差: ${variance.toFixed(6)}, 有变化: ${hasVariation}`);
    assert(hasVariation || variance > 0.001, '高度误差应导致压力变化');
});

test('压力计算', () => {
    const pressureData = framework.calculatePressure();
    assert(pressureData, '应返回压力数据');
    assert('grid' in pressureData, '应有压力网格');
    assert('flatnessScore' in pressureData, '应有平整度评分');
    assert('heightUniformity' in pressureData, '应有高度均匀度评分');
    console.log(`   平整度: ${pressureData.flatnessScore.toFixed(1)}, 高度均匀度: ${pressureData.heightUniformity.toFixed(1)}`);
});

test('质量评估', () => {
    const qualityReport = framework.calculateQuality();
    assert(qualityReport, '应返回质量报告');
    assert('overall' in qualityReport, '应有综合评分');
    assert('flatness' in qualityReport, '应有平整度');
    assert('heightUniformity' in qualityReport, '应有高度均匀度');
    assert('spacing' in qualityReport, '应有间距评分');
    assert('alignment' in qualityReport, '应有对齐评分');
    assert('grade' in qualityReport, '应有质量等级');
    assert('recommendations' in qualityReport, '应有改进建议');
    console.log(`   综合质量: ${qualityReport.overall.toFixed(1)}, 等级: ${qualityReport.grade.text}`);
});

test('序列化与反序列化', () => {
    const serialized = framework.serialize();
    assert(serialized.version === '1.0.0', '版本号正确');
    assert('config' in serialized, '包含配置');
    assert('typeCase' in serialized, '包含字盘');
    assert('composition' in serialized, '包含排版');
    assert('pressureData' in serialized, '包含压力数据');
    
    const restored = PrintingSimulationFramework.deserialize(serialized);
    assert(restored.getCompositionData().length === framework.getCompositionData().length, '复原后活字数量一致');
});

test('快照导出', () => {
    const snapshot = framework.exportSnapshot('测试快照');
    assert(snapshot.name === '测试快照');
    assert('arrangement' in snapshot, '包含排版数据');
    assert('type_case' in snapshot, '包含字盘数据');
    assert('direction' in snapshot, '包含方向');
    assert('font_size' in snapshot, '包含字号');
    assert('global_pressure' in snapshot, '包含全局压力');
    assert('ink_amount' in snapshot, '包含墨量');
    snapshot.arrangement.forEach(t => {
        assert('heightOffset' in t, '活字高度误差已保存');
        assert('effectivePressure' in t, '有效压力已保存');
        assert('compositionX' in t, '排版位置已保存');
    });
});

test('快照导入', () => {
    const snapshot = framework.exportSnapshot('测试快照2');
    const imported = PrintingSimulationFramework.importSnapshot(snapshot);
    assert(imported.getCompositionData().length === framework.getCompositionData().length, '复原后数量一致');
    assert(imported.config.defaultFont === framework.config.defaultFont, '字体一致');
});

test('压力颜色映射', () => {
    const color = PrintingSimulationFramework.getPressureColor(0.7);
    assert(typeof color === 'string');
    assert(color.startsWith('rgb('), '应返回RGB颜色');
});

test('事件系统', () => {
    let eventFired = false;
    const fw = new PrintingSimulationFramework();
    fw.on('arranged', () => { eventFired = true; });
    fw.arrangeTypes('测试', { fontSize: 36 });
    assert(eventFired, '应触发arranged事件');
});

console.log('\n═══════════════════════════════════════════════════════');
console.log(`  测试结果: ${passed} 通过, ${failed} 失败`);
console.log(`  通过率: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
console.log('═══════════════════════════════════════════════════════');

if (failures.length > 0) {
    console.log('\n  失败详情:');
    failures.forEach((f, i) => {
        console.log(`  ${i + 1}. ${f.name}: ${f.error}`);
    });
    process.exit(1);
} else {
    console.log('\n  ✅ 所有测试通过！');
    process.exit(0);
}
