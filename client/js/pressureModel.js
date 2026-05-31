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
        const vSpacing = [];
        
        const sortedByY = [...arrangement].sort((a, b) => a.y - b.y || a.x - b.x);
        
        for (let i = 0; i < sortedByY.length - 1; i++) {
            const curr = sortedByY[i];
            const next = sortedByY[i + 1];
            
            if (Math.abs(curr.y - next.y) < curr.height * 0.5) {
                hSpacing.push(next.x - (curr.x + curr.width));
            }
        }
        
        const sortedByX = [...arrangement].sort((a, b) => a.x - b.x || a.y - b.y);
        
        for (let i = 0; i < sortedByX.length - 1; i++) {
            const curr = sortedByX[i];
            const next = sortedByX[i + 1];
            
            if (Math.abs(curr.x - next.x) < curr.width * 0.5) {
                vSpacing.push(next.y - (curr.y + curr.height));
            }
        }
        
        const allSpacing = [...hSpacing, ...vSpacing];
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
        const cols = {};
        
        arrangement.forEach(item => {
            const rowKey = Math.round(item.y / 5) * 5;
            const colKey = Math.round(item.x / 5) * 5;
            
            if (!rows[rowKey]) rows[rowKey] = [];
            rows[rowKey].push(item.y);
            
            if (!cols[colKey]) cols[colKey] = [];
            cols[colKey].push(item.x);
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
        
        let colVariance = 0;
        let colCount = 0;
        Object.values(cols).forEach(colXs => {
            if (colXs.length > 1) {
                const avg = colXs.reduce((a, b) => a + b, 0) / colXs.length;
                colVariance += colXs.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / colXs.length;
                colCount++;
            }
        });
        
        const avgRowVar = rowCount > 0 ? rowVariance / rowCount : 0;
        const avgColVar = colCount > 0 ? colVariance / colCount : 0;
        
        const rowScore = Math.max(0, 100 - avgRowVar * 8);
        const colScore = Math.max(0, 100 - avgColVar * 8);
        
        return rowScore * 0.5 + colScore * 0.5;
    }

    getPressureColor(pressure) {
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
                return `rgb(${r}, ${g}, ${b})`;
            }
        }

        return pressure > 1.0 ? 'rgb(255, 50, 50)' : 'rgb(30, 30, 60)';
    }

    getQualityLabel(score) {
        if (score >= 90) return { text: '优秀', color: '#4ade80' };
        if (score >= 75) return { text: '良好', color: '#60a5fa' };
        if (score >= 60) return { text: '合格', color: '#fbbf24' };
        if (score >= 40) return { text: '较差', color: '#f97316' };
        return { text: '不合格', color: '#ef4444' };
    }
}

const pressureModel = new PressureModel();
