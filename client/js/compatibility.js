console.log('印刷模拟框架初始化中...');

const printingFramework = new PrintingSimulationFramework();

const typeArrangement = {
    _framework: printingFramework,
    
    get typeCase() {
        return this._framework.getTypeCase();
    },
    
    get composition() {
        return this._framework.getCompositionData();
    },
    
    arrange(text, fontSize, font, direction = 'vertical') {
        return this._framework.arrangeTypes(text, { fontSize, font, direction });
    },
    
    applyPressureModel(globalPressure) {
        this._framework.updatePressure(globalPressure);
    },
    
    addRandomImperfections() {
        this._framework._applyRandomImperfections();
    },
    
    getArrangementData() {
        return this._framework.getCompositionData();
    },
    
    getPlateSize() {
        return this._framework.getPlateSize();
    },
    
    createTypeCase(chars, fontSize, font) {
        const text = chars.join ? chars.join('') : chars;
        return this._framework.createTypeCase(text, fontSize, font);
    }
};

const pressureModel = {
    _framework: printingFramework,
    
    calculate(arrangement, plateWidth, plateHeight, globalPressure) {
        this._framework.updatePressure(globalPressure);
        return this._framework.calculatePressure();
    },
    
    getPressureColor(pressure) {
        return PrintingSimulationFramework.getPressureColor(pressure);
    }
};

console.log('✅ 印刷模拟框架初始化完成！');
