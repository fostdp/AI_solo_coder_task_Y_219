class PrintingSimulationFramework {
    constructor(config = {}) {
        this.config = {
            plateWidth: config.plateWidth || 700,
            plateHeight: config.plateHeight || 500,
            margin: config.margin || 40,
            defaultFontSize: config.defaultFontSize || 36,
            defaultFont: config.defaultFont || 'songti',
            defaultDirection: config.defaultDirection || 'vertical',
            defaultPressure: config.defaultPressure || 0.7,
            defaultInkAmount: config.defaultInkAmount || 0.6,
            heightErrorRange: config.heightErrorRange || 0.4,
            randomImperfections: config.randomImperfections !== false,
            pressureGridSize: config.pressureGridSize || 20
        };

        this._typeCase = [];
        this._composition = [];
        this._pressureData = null;
        this._qualityReport = null;
        this._isDirty = true;
        this._eventListeners = {};
    }

    on(event, callback) {
        if (!this._eventListeners[event]) {
            this._eventListeners[event] = [];
        }
        this._eventListeners[event].push(callback);
        return this;
    }

    _emit(event, data) {
        const listeners = this._eventListeners[event] || [];
        listeners.forEach(cb => cb(data));
        return this;
    }

    getState() {
        return {
            typeCase: [...this._typeCase],
            composition: [...this._composition],
            pressureData: this._pressureData,
            qualityReport: this._qualityReport,
            config: { ...this.config }
        };
    }

    serialize() {
        return {
            version: '1.0.0',
            timestamp: Date.now(),
            config: { ...this.config },
            typeCase: this._typeCase.map(t => this._serializeType(t)),
            composition: this._composition.map(t => this._serializeType(t)),
            pressureData: this._pressureData,
            qualityReport: this._qualityReport
        };
    }

    static deserialize(data) {
        const framework = new PrintingSimulationFramework(data.config || {});
        framework._typeCase = data.typeCase || [];
        framework._composition = data.composition || [];
        framework._pressureData = data.pressureData || null;
        framework._qualityReport = data.qualityReport || null;
        return framework;
    }

    _serializeType(type) {
        return {
            id: type.id,
            char: type.char,
            fontSize: type.fontSize,
            font: type.font,
            width: type.width,
            height: type.height,
            x: type.x,
            y: type.y,
            compositionX: type.compositionX,
            compositionY: type.compositionY,
            heightOffset: type.heightOffset,
            pressure: type.pressure,
            effectivePressure: type.effectivePressure,
            rotation: type.rotation || 0,
            sourceX: type.sourceX || type.originalX,
            sourceY: type.sourceY || type.originalY,
            originalX: type.originalX,
            originalY: type.originalY,
            inComposition: type.inComposition,
            placed: type.placed
        };
    }

    createTypeCase(text, fontSize = this.config.defaultFontSize, font = this.config.defaultFont) {
        this._typeCase = [];
        const chars = [...new Set(text.split(''))];
        const cols = 10;
        const cellSize = fontSize + 20;
        const startX = 50;
        const startY = 50;

        chars.forEach((char, index) => {
            const row = Math.floor(index / cols);
            const col = index % cols;
            const heightOffset = (Math.random() - 0.5) * this.config.heightErrorRange;

            const type = {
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
                inComposition: false,
                scale: 1,
                rotation: 0,
                pressure: this.config.defaultPressure,
                effectivePressure: this.config.defaultPressure,
                placed: false
            };

            this._typeCase.push(type);
        });

        this._isDirty = true;
        this._emit('typeCaseCreated', { count: this._typeCase.length });
        return this._typeCase;
    }

    arrangeTypes(text, options = {}) {
        const {
            fontSize = this.config.defaultFontSize,
            font = this.config.defaultFont,
            direction = this.config.defaultDirection
        } = options;

        this.createTypeCase(text, fontSize, font);

        if (direction === 'vertical') {
            this._arrangeVertical(text, fontSize);
        } else {
            this._arrangeHorizontal(text, fontSize);
        }

        if (this.config.randomImperfections) {
            this._applyRandomImperfections();
        }

        this._applyPressureModel(this.config.defaultPressure);

        this._isDirty = true;
        this._emit('arranged', { count: this._composition.length, direction });
        return this._composition;
    }

    _arrangeVertical(text, fontSize) {
        this._composition = [];
        const chars = text.split('');
        const charWidth = fontSize + 4;
        const charHeight = fontSize + 4;
        const maxCharsPerCol = Math.floor((this.config.plateHeight - this.config.margin * 2) / charHeight);
        const maxCols = Math.floor((this.config.plateWidth - this.config.margin * 2) / charWidth);
        const numCols = Math.min(maxCols, Math.ceil(chars.length / maxCharsPerCol));
        const charsPerCol = Math.ceil(chars.length / numCols);
        const totalContentWidth = numCols * charWidth;
        const colSpacing = numCols > 1 ? (this.config.plateWidth - this.config.margin * 2 - totalContentWidth) / (numCols - 1) : 0;

        const availableTypes = {};
        this._typeCase.forEach(type => { availableTypes[type.char] = type; });

        let charIdx = 0;
        for (let col = 0; col < numCols && charIdx < chars.length; col++) {
            const charsInThisCol = Math.min(charsPerCol, chars.length - charIdx);
            const physicalCol = numCols - 1 - col;
            const x = this.config.plateWidth - this.config.margin - physicalCol * (charWidth + colSpacing) - charWidth;

            for (let row = 0; row < charsInThisCol && charIdx < chars.length; row++) {
                const char = chars[charIdx++];
                const type = availableTypes[char];
                const y = this.config.margin + row * charHeight;

                const composedType = {
                    ...type,
                    id: 'comp_' + Date.now() + '_' + charIdx,
                    x, y,
                    compositionX: x,
                    compositionY: y,
                    width: charWidth,
                    height: charHeight,
                    heightOffset: type ? type.heightOffset : 0,
                    pressure: this.config.defaultPressure,
                    effectivePressure: this.config.defaultPressure,
                    rotation: 0,
                    inComposition: true,
                    sourceX: type ? type.originalX : 50,
                    sourceY: type ? type.originalY : 50,
                    placed: true,
                    scale: 1
                };

                this._composition.push(composedType);
            }
        }
    }

    _arrangeHorizontal(text, fontSize) {
        this._composition = [];
        const chars = text.split('');
        const charWidth = fontSize + 4;
        const charHeight = fontSize + 4;
        const maxCharsPerLine = Math.floor((this.config.plateWidth - this.config.margin * 2) / charWidth);
        const numLines = Math.ceil(chars.length / maxCharsPerLine);
        const totalContentHeight = numLines * charHeight;
        const lineSpacing = numLines > 1 ? (this.config.plateHeight - this.config.margin * 2 - totalContentHeight) / (numLines - 1) : 0;

        const availableTypes = {};
        this._typeCase.forEach(type => { availableTypes[type.char] = type; });

        let charIdx = 0;
        for (let line = 0; line < numLines && charIdx < chars.length; line++) {
            const charsInThisLine = Math.min(maxCharsPerLine, chars.length - charIdx);
            const y = this.config.margin + line * (charHeight + lineSpacing);

            for (let col = 0; col < charsInThisLine && charIdx < chars.length; col++) {
                const char = chars[charIdx++];
                const type = availableTypes[char];
                const x = this.config.margin + col * charWidth;

                const composedType = {
                    ...type,
                    id: 'comp_' + Date.now() + '_' + charIdx,
                    x, y,
                    compositionX: x,
                    compositionY: y,
                    width: charWidth,
                    height: charHeight,
                    heightOffset: type ? type.heightOffset : 0,
                    pressure: this.config.defaultPressure,
                    effectivePressure: this.config.defaultPressure,
                    rotation: 0,
                    inComposition: true,
                    sourceX: type ? type.originalX : 50,
                    sourceY: type ? type.originalY : 50,
                    placed: true,
                    scale: 1
                };

                this._composition.push(composedType);
            }
        }
    }

    _applyRandomImperfections() {
        this._composition.forEach(type => {
            type.x += (Math.random() - 0.5) * 3;
            type.y += (Math.random() - 0.5) * 3;
            type.rotation += (Math.random() - 0.5) * 0.05;
        });
    }

    _applyPressureModel(globalPressure) {
        this._composition.forEach(type => {
            const heightFactor = 1 + type.heightOffset;
            type.effectivePressure = Math.min(1, Math.max(0.1, globalPressure * heightFactor));
            type.pressure = type.effectivePressure;
        });
        this._emit('pressureUpdated', { globalPressure });
    }

    updatePressure(globalPressure) {
        this.config.defaultPressure = globalPressure;
        this._applyPressureModel(globalPressure);
        this._isDirty = true;
        return this;
    }

    calculatePressure() {
        const pressureGrid = [];
        const typePositions = [];

        this._composition.forEach(item => {
            typePositions.push({
                x: item.x + item.width / 2,
                y: item.y + item.height / 2,
                radius: Math.max(item.width, item.height) / 2,
                pressure: item.effectivePressure,
                heightOffset: item.heightOffset
            });
        });

        const gridSize = this.config.pressureGridSize;
        for (let row = 0; row < gridSize; row++) {
            pressureGrid[row] = [];
            for (let col = 0; col < gridSize; col++) {
                const x = (col / gridSize) * this.config.plateWidth;
                const y = (row / gridSize) * this.config.plateHeight;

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

        this._pressureData = {
            grid: pressureGrid,
            gridSize,
            avgPressure,
            variance,
            stdDev,
            flatnessScore,
            heightUniformity,
            typeCount: typePositions.length,
            globalPressure: this.config.defaultPressure
        };

        this._emit('pressureCalculated', this._pressureData);
        return this._pressureData;
    }

    calculateQuality() {
        if (!this._pressureData) {
            this.calculatePressure();
        }

        const spacingScore = this._calculateSpacingScore();
        const alignmentScore = this._calculateAlignmentScore();

        const qualityScore = this._pressureData.flatnessScore * 0.3 +
            spacingScore * 0.25 +
            alignmentScore * 0.25 +
            this._pressureData.heightUniformity * 0.2;

        this._qualityReport = {
            overall: Math.min(100, Math.max(0, qualityScore)),
            flatness: this._pressureData.flatnessScore,
            heightUniformity: this._pressureData.heightUniformity,
            spacing: spacingScore,
            alignment: alignmentScore,
            details: {
                pressureVariance: this._pressureData.variance,
                avgPressure: this._pressureData.avgPressure,
                typeCount: this._composition.length,
                plateUtilization: this._calculatePlateUtilization()
            },
            grade: this._getQualityGrade(qualityScore),
            recommendations: this._generateRecommendations()
        };

        this._emit('qualityCalculated', this._qualityReport);
        return this._qualityReport;
    }

    _calculateSpacingScore() {
        if (this._composition.length < 2) return 100;

        const hSpacing = [];
        const sortedByY = [...this._composition].sort((a, b) => a.y - b.y || a.x - b.x);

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
        const accuracy = Math.max(0, 100 - Math.abs(avg) * 2);

        return accuracy * 0.4 + uniformity * 0.6;
    }

    _calculateAlignmentScore() {
        if (this._composition.length < 2) return 100;

        const rows = {};
        this._composition.forEach(item => {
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

    _calculatePlateUtilization() {
        const totalArea = this.config.plateWidth * this.config.plateHeight;
        const typeArea = this._composition.reduce((sum, t) => sum + t.width * t.height, 0);
        return typeArea / totalArea;
    }

    _getQualityGrade(score) {
        if (score >= 90) return { text: '优秀', color: '#4ade80', level: 'excellent' };
        if (score >= 75) return { text: '良好', color: '#60a5fa', level: 'good' };
        if (score >= 60) return { text: '合格', color: '#fbbf24', level: 'pass' };
        if (score >= 40) return { text: '较差', color: '#f97316', level: 'poor' };
        return { text: '不合格', color: '#ef4444', level: 'fail' };
    }

    _generateRecommendations() {
        const recs = [];

        if (this._pressureData && this._pressureData.flatnessScore < 70) {
            recs.push('建议检查活字高度一致性，选择更均匀的活字');
        }

        if (this._pressureData && this._pressureData.heightUniformity < 75) {
            recs.push('建议打磨活字顶面，提高高度均匀度');
        }

        if (this._qualityReport && this._qualityReport.spacing < 70) {
            recs.push('调整字间距，使其更加均匀');
        }

        if (this._qualityReport && this._qualityReport.alignment < 70) {
            recs.push('检查排版框，提高对齐度');
        }

        if (recs.length === 0) {
            recs.push('印刷质量良好，可直接印刷');
        }

        return recs;
    }

    getCompositionData() {
        return this._composition.map(t => this._serializeType(t));
    }

    getTypeCase() {
        return this._typeCase.map(t => this._serializeType(t));
    }

    getPressureData() {
        return this._pressureData;
    }

    getQualityReport() {
        return this._qualityReport;
    }

    getPlateSize() {
        return {
            width: this.config.plateWidth,
            height: this.config.plateHeight
        };
    }

    setConfig(newConfig) {
        Object.assign(this.config, newConfig);
        this._isDirty = true;
        return this;
    }

    reset() {
        this._typeCase = [];
        this._composition = [];
        this._pressureData = null;
        this._qualityReport = null;
        this._isDirty = true;
        this._emit('reset');
        return this;
    }

    exportSnapshot(name) {
        return {
            name,
            content: this._composition.map(t => t.char).join(''),
            font: this.config.defaultFont,
            direction: this.config.defaultDirection,
            font_size: this.config.defaultFontSize,
            global_pressure: this.config.defaultPressure,
            ink_amount: this.config.defaultInkAmount,
            arrangement: this.getCompositionData(),
            type_case: this.getTypeCase(),
            pressure_data: this._pressureData,
            quality_score: this._qualityReport?.overall || 0
        };
    }

    static importSnapshot(snapshot) {
        const framework = new PrintingSimulationFramework({
            plateWidth: 700,
            plateHeight: 500,
            defaultFont: snapshot.font,
            defaultDirection: snapshot.direction || 'vertical',
            defaultFontSize: snapshot.font_size || 36,
            defaultPressure: snapshot.global_pressure || 0.7,
            defaultInkAmount: snapshot.ink_amount || 0.6
        });

        framework._typeCase = (snapshot.type_case || []).map((t, idx) => ({
            ...t,
            id: 'type_' + Date.now() + '_' + idx,
            inComposition: false,
            placed: false,
            scale: 1,
            rotation: 0
        }));

        framework._composition = (snapshot.arrangement || []).map((item, idx) => ({
            ...item,
            id: 'comp_' + Date.now() + '_' + idx,
            inComposition: true,
            placed: true,
            scale: 1
        }));

        framework._pressureData = snapshot.pressure_data || null;

        return framework;
    }

    static getPressureColor(pressure) {
        const colors = [
            { p: 0.0, r: 30, g: 30, b: 60 },
            { p: 0.3, r: 65, g: 105, b: 225 },
            { p: 0.5, r: 0, g: 200, b: 150 },
            { p: 0.7, r: 255, g: 200, b: 50 },
            { p: 0.85, r: 255, g: 100, b: 50 },
            { p: 1.0, r: 255, g: 50, b: 50 }
        ];

        for (let i = 0; i < colors.length - 1; i++) {
            const c1 = colors[i];
            const c2 = colors[i + 1];

            if (pressure >= c1.p && pressure <= c2.p) {
                const t = (pressure - c1.p) / (c2.p - c1.p);
                const r = Math.round(c1.r + (c2.r - c1.r) * t);
                const g = Math.round(c1.g + (c2.g - c1.g) * t);
                const b = Math.round(c1.b + (c2.b - c1.b) * t);
                return 'rgb(' + r + ', ' + g + ', ' + b + ')';
            }
        }

        return pressure > 1.0 ? 'rgb(255, 50, 50)' : 'rgb(30, 30, 60)';
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = PrintingSimulationFramework;
}
