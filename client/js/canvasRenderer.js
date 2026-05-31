class CanvasRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.currentTab = 'typeplate';
        this.pressureData = null;
        this.inkAmount = 0.6;
        this.printProgress = 0;
        this.isAnimating = false;
        this.offsetX = 100;
        this.offsetY = 50;
        this.plateSize = { width: 700, height: 500 };
        this._hoverType = null;
        this._frameCount = 0;
    }

    getFontFamily(font) {
        const fontMap = {
            'songti': 'SimSun, "宋体", serif',
            'kaiti': 'KaiTi, "楷体", serif',
            'heiti': 'SimHei, "黑体", sans-serif',
            'fangsong': 'FangSong, "仿宋", serif',
            'lishu': 'LiSu, "隶书", serif'
        };
        return fontMap[font] || fontMap['songti'];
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

    clear() {
        this.ctx.fillStyle = '#0a0a0f';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawWoodTexture(x, y, width, height, dark = false) {
        const ctx = this.ctx;
        const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
        if (dark) {
            gradient.addColorStop(0, '#3a2a1a');
            gradient.addColorStop(0.3, '#4a3520');
            gradient.addColorStop(0.5, '#3d2b1c');
            gradient.addColorStop(0.7, '#453020');
            gradient.addColorStop(1, '#2a1a0a');
        } else {
            gradient.addColorStop(0, '#5c4033');
            gradient.addColorStop(0.3, '#8b6914');
            gradient.addColorStop(0.5, '#6b4423');
            gradient.addColorStop(0.7, '#7b5e2f');
            gradient.addColorStop(1, '#4a3728');
        }

        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, width, height);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i < height; i += 6) {
            ctx.beginPath();
            ctx.moveTo(x, y + i);
            ctx.lineTo(x + width, y + i + (Math.random() - 0.5) * 4);
            ctx.stroke();
        }

        ctx.strokeStyle = dark ? '#1a0f05' : '#2a1a0a';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, y, width, height);

        ctx.strokeStyle = dark ? 'rgba(100, 80, 50, 0.3)' : 'rgba(212, 175, 55, 0.15)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + 2, width - 4, height - 4);
    }

    drawTypeBlock(type, options = {}) {
        const ctx = this.ctx;
        const { showSource = false, highlight = false, plateOffset = { x: 0, y: 0 } } = options;
        const { x, y, width, height, char, fontSize, font, scale = 1, rotation = 0, effectivePressure = 0.7, heightOffset = 0 } = type;

        const drawX = x + plateOffset.x;
        const drawY = y + plateOffset.y;

        ctx.save();

        const centerX = drawX + width / 2;
        const centerY = drawY + height / 2;

        ctx.translate(centerX, centerY);
        ctx.rotate(rotation);
        ctx.scale(scale, scale);
        ctx.translate(-centerX, -centerY);

        const blockGradient = ctx.createLinearGradient(drawX, drawY, drawX, drawY + height);
        blockGradient.addColorStop(0, '#d4a574');
        blockGradient.addColorStop(0.5, '#c4956a');
        blockGradient.addColorStop(1, '#a67c52');

        ctx.fillStyle = blockGradient;
        ctx.fillRect(drawX, drawY, width, height);

        ctx.strokeStyle = highlight ? '#d4af37' : '#6b4423';
        ctx.lineWidth = highlight ? 3 : 2;
        ctx.strokeRect(drawX, drawY, width, height);

        const innerShade = Math.floor(245 - Math.abs(heightOffset) * 300);
        ctx.fillStyle = 'rgb(' + innerShade + ', ' + (innerShade - 10) + ', ' + (innerShade - 25) + ')';
        ctx.fillRect(drawX + 2, drawY + 2, width - 4, height - 4);

        ctx.font = 'bold ' + fontSize + 'px ' + this.getFontFamily(font);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const inkOpacity = 0.5 + effectivePressure * 0.5;
        ctx.fillStyle = 'rgba(20, 20, 20, ' + inkOpacity + ')';
        ctx.fillText(char, centerX, centerY);

        if (Math.abs(heightOffset) > 0.1) {
            const indicatorColor = heightOffset > 0 ? 'rgba(255, 80, 80, 0.8)' : 'rgba(80, 150, 255, 0.8)';
            ctx.fillStyle = indicatorColor;
            ctx.beginPath();
            ctx.arc(drawX + width - 6, drawY + 6, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        if (showSource && type.sourceX !== undefined) {
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(type.sourceX + width / 2 + plateOffset.x, type.sourceY + height / 2 + plateOffset.y);
            ctx.lineTo(centerX, centerY);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        if (highlight) {
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.6)';
            ctx.lineWidth = 2;
            ctx.shadowColor = '#d4af37';
            ctx.shadowBlur = 10;
            ctx.strokeRect(drawX - 2, drawY - 2, width + 4, height + 4);
            ctx.shadowBlur = 0;
        }

        ctx.restore();
    }

    drawTypeCase(types) {
        this.clear();
        this._frameCount++;

        this.drawWoodTexture(30, 30, 840, 540, false);

        this.ctx.fillStyle = '#d4af37';
        this.ctx.font = 'bold 20px SimSun, serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('字  盘', 450, 25);

        const plateX = 50;
        const plateY = 50;
        const plateW = 800;
        const plateH = 500;

        this.drawWoodTexture(plateX, plateY, plateW, plateH, true);

        this.ctx.strokeStyle = '#6b4423';
        this.ctx.lineWidth = 1;

        const cellSize = 60;
        for (let gx = plateX; gx <= plateX + plateW; gx += cellSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(gx, plateY);
            this.ctx.lineTo(gx, plateY + plateH);
            this.ctx.stroke();
        }
        for (let gy = plateY; gy <= plateY + plateH; gy += cellSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(plateX, gy);
            this.ctx.lineTo(plateX + plateW, gy);
            this.ctx.stroke();
        }

        const plateOffset = { x: 0, y: 0 };
        types.forEach(type => {
            this.drawTypeBlock(type, { plateOffset });
        });

        this.drawHeightLegend();

        this.ctx.fillStyle = '#888';
        this.ctx.font = '12px SimSun, serif';
        this.ctx.textAlign = 'left';
        this.ctx.fillText('红色点=偏高 蓝色点=偏低 | 点击"排版印刷"开始', 50, 565);
    }

    drawComposition(types, isAnimating = false) {
        this.clear();
        this._frameCount++;

        this.drawWoodTexture(30, 30, 840, 540, false);

        this.ctx.fillStyle = '#d4af37';
        this.ctx.font = 'bold 20px SimSun, serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('排  版  框', 450, 25);

        const plateX = this.offsetX;
        const plateY = this.offsetY;
        const ps = this.plateSize;

        this.drawWoodTexture(plateX - 20, plateY - 20, ps.width + 40, ps.height + 40, true);

        this.ctx.fillStyle = '#1a1a1a';
        this.ctx.fillRect(plateX, plateY, ps.width, ps.height);

        this.ctx.strokeStyle = '#d4af37';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([10, 5]);
        this.ctx.strokeRect(plateX + 5, plateY + 5, ps.width - 10, ps.height - 10);
        this.ctx.setLineDash([]);

        const plateOffset = { x: plateX, y: plateY };
        types.forEach(type => {
            this.drawTypeBlock(type, { plateOffset, showSource: isAnimating });
        });

        this.drawHeightLegend();
    }

    drawPressureMap(pressureData) {
        this.clear();

        this.drawWoodTexture(30, 30, 840, 540, false);

        this.ctx.fillStyle = '#d4af37';
        this.ctx.font = 'bold 20px SimSun, serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('压 力 分 布 图', 450, 25);

        if (!pressureData) {
            this.ctx.fillStyle = '#888';
            this.ctx.font = '16px SimSun, serif';
            this.ctx.fillText('请先排版并计算压力', 450, 300);
            return;
        }

        const plateX = this.offsetX;
        const plateY = this.offsetY;
        const ps = this.plateSize;

        this.ctx.fillStyle = '#1a1a1a';
        this.ctx.fillRect(plateX, plateY, ps.width, ps.height);

        const cellW = ps.width / pressureData.gridSize;
        const cellH = ps.height / pressureData.gridSize;

        for (let row = 0; row < pressureData.gridSize; row++) {
            for (let col = 0; col < pressureData.gridSize; col++) {
                const pressure = pressureData.grid[row][col];
                const x = plateX + col * cellW;
                const y = plateY + row * cellH;

                this.ctx.fillStyle = CanvasRenderer.getPressureColor(pressure);
                this.ctx.globalAlpha = 0.85;
                this.ctx.fillRect(x, y, cellW + 1, cellH + 1);
                this.ctx.globalAlpha = 1;
            }
        }

        this.drawPressureLegend();

        this.ctx.fillStyle = '#fff';
        this.ctx.font = '14px SimSun, serif';
        this.ctx.textAlign = 'left';
        this.ctx.fillText('平均压力: ' + pressureData.avgPressure.toFixed(3), plateX, plateY + ps.height + 30);
        this.ctx.fillText('压力方差: ' + pressureData.variance.toFixed(5), plateX, plateY + ps.height + 50);
        this.ctx.fillText('平整度: ' + pressureData.flatnessScore.toFixed(1), plateX + 250, plateY + ps.height + 30);
        this.ctx.fillText('高度均匀度: ' + (pressureData.heightUniformity || 0).toFixed(1), plateX + 250, plateY + ps.height + 50);
    }

    drawPressureLegend() {
        const legendX = 760;
        const legendY = 80;
        const legendW = 25;
        const legendH = 300;

        this.ctx.fillStyle = '#fff';
        this.ctx.font = 'bold 13px SimSun, serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('压力', legendX + legendW / 2, legendY - 12);

        for (let i = 0; i < legendH; i++) {
            const pressure = 1 - i / legendH;
            this.ctx.fillStyle = CanvasRenderer.getPressureColor(pressure);
            this.ctx.fillRect(legendX, legendY + i, legendW, 2);
        }

        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(legendX, legendY, legendW, legendH);

        this.ctx.fillStyle = '#fff';
        this.ctx.font = '12px SimSun, serif';
        this.ctx.textAlign = 'left';
        this.ctx.fillText('高', legendX + legendW + 8, legendY + 10);
        this.ctx.fillText('低', legendX + legendW + 8, legendY + legendH);
    }

    drawHeightLegend() {
        const legendX = 750;
        const legendY = 520;

        this.ctx.fillStyle = 'rgba(255, 80, 80, 0.8)';
        this.ctx.beginPath();
        this.ctx.arc(legendX, legendY, 4, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.fillStyle = '#aaa';
        this.ctx.font = '11px SimSun, serif';
        this.ctx.textAlign = 'left';
        this.ctx.fillText('偏高', legendX + 8, legendY + 4);

        this.ctx.fillStyle = 'rgba(80, 150, 255, 0.8)';
        this.ctx.beginPath();
        this.ctx.arc(legendX + 50, legendY, 4, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.fillStyle = '#aaa';
        this.ctx.fillText('偏低', legendX + 58, legendY + 4);
    }

    drawPrintPreview(types, pressureData, progress = 1) {
        this.clear();

        this.drawWoodTexture(30, 30, 840, 540, false);

        this.ctx.fillStyle = '#d4af37';
        this.ctx.font = 'bold 20px SimSun, serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('印 刷 预 览', 450, 25);

        const plateX = this.offsetX;
        const plateY = this.offsetY;
        const ps = this.plateSize;

        const paperGradient = this.ctx.createLinearGradient(plateX, plateY, plateX + ps.width, plateY + ps.height);
        paperGradient.addColorStop(0, '#f5f0e6');
        paperGradient.addColorStop(0.5, '#faf6ed');
        paperGradient.addColorStop(1, '#ebe6dc');

        this.ctx.fillStyle = paperGradient;
        this.ctx.fillRect(plateX, plateY, ps.width, ps.height);

        this.ctx.strokeStyle = '#d4af37';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(plateX, plateY, ps.width, ps.height);

        for (let i = 0; i < 60; i++) {
            const fx = plateX + Math.random() * ps.width;
            const fy = plateY + Math.random() * ps.height;
            this.ctx.fillStyle = 'rgba(200, 190, 170, ' + (Math.random() * 0.08) + ')';
            this.ctx.beginPath();
            this.ctx.arc(fx, fy, Math.random() * 25 + 5, 0, Math.PI * 2);
            this.ctx.fill();
        }

        for (let i = 0; i < 8; i++) {
            const fiberX = plateX + Math.random() * ps.width;
            const fiberY = plateY + Math.random() * ps.height;
            this.ctx.strokeStyle = 'rgba(180, 170, 150, 0.06)';
            this.ctx.lineWidth = 1;
            this.ctx.beginPath();
            this.ctx.moveTo(fiberX, fiberY);
            this.ctx.lineTo(fiberX + (Math.random() - 0.5) * 100, fiberY + Math.random() * 20);
            this.ctx.stroke();
        }

        types.forEach(type => {
            const ctx = this.ctx;
            const x = plateX + type.x;
            const y = plateY + type.y;

            ctx.save();

            const centerX = x + type.width / 2;
            const centerY = y + type.height / 2;

            ctx.translate(centerX, centerY);
            ctx.rotate(type.rotation || 0);
            ctx.translate(-centerX, -centerY);

            const effectivePressure = type.effectivePressure || type.pressure || 0.7;
            const heightOffset = type.heightOffset || 0;
            const inkOpacity = Math.min(1, this.inkAmount * effectivePressure * progress);

            const blur = Math.max(0, (1 - effectivePressure) * 2.0 + Math.abs(heightOffset) * 1.5);
            if (blur > 0.1) {
                ctx.filter = 'blur(' + blur.toFixed(1) + 'px)';
            }

            ctx.font = 'bold ' + type.fontSize + 'px ' + this.getFontFamily(type.font);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            const maxGray = 30;
            const grayValue = Math.floor(maxGray + (1 - effectivePressure) * 80);
            ctx.fillStyle = 'rgba(' + grayValue + ', ' + grayValue + ', ' + grayValue + ', ' + inkOpacity.toFixed(3) + ')';
            ctx.fillText(type.char, centerX, centerY);

            if (effectivePressure > 0.85 && Math.random() > 0.5) {
                ctx.filter = 'none';
                ctx.globalAlpha = inkOpacity * 0.12;
                ctx.fillText(type.char, centerX + (Math.random() - 0.5) * 2, centerY + (Math.random() - 0.5) * 2);
                ctx.globalAlpha = 1;
            }

            if (effectivePressure < 0.5) {
                ctx.filter = 'none';
                const fadeRadius = type.width * 0.35;
                const fadeGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, fadeRadius);
                fadeGradient.addColorStop(0, 'rgba(245, 240, 230, 0)');
                fadeGradient.addColorStop(1, 'rgba(245, 240, 230, ' + ((1 - effectivePressure) * 0.35).toFixed(3) + ')');
                ctx.fillStyle = fadeGradient;
                ctx.fillRect(x, y, type.width, type.height);
            }

            ctx.filter = 'none';
            ctx.restore();
        });

        if (progress < 1) {
            const barY = plateY + ps.height + 8;
            const barW = ps.width;
            this.ctx.fillStyle = 'rgba(100, 80, 50, 0.3)';
            this.ctx.fillRect(plateX, barY, barW, 6);
            this.ctx.fillStyle = '#d4af37';
            this.ctx.fillRect(plateX, barY, barW * progress, 6);

            this.ctx.fillStyle = '#d4af37';
            this.ctx.font = 'bold 14px SimSun, serif';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('印刷中... ' + Math.floor(progress * 100) + '%', plateX + ps.width / 2, barY + 24);
        }

        if (pressureData) {
            const qualityLabel = this._getQualityLabel(pressureData.qualityScore || (pressureData.flatnessScore || 0));
            this.ctx.fillStyle = qualityLabel.color;
            this.ctx.font = 'bold 16px SimSun, serif';
            this.ctx.textAlign = 'right';
            this.ctx.fillText('印刷质量: ' + qualityLabel.text + ' (' + (pressureData.qualityScore || pressureData.flatnessScore || 0).toFixed(1) + '分)', plateX + ps.width - 10, plateY + ps.height + 35);
        }
    }

    _getQualityLabel(score) {
        if (score >= 90) return { text: '优秀', color: '#4ade80' };
        if (score >= 75) return { text: '良好', color: '#60a5fa' };
        if (score >= 60) return { text: '合格', color: '#fbbf24' };
        if (score >= 40) return { text: '较差', color: '#f97316' };
        return { text: '不合格', color: '#ef4444' };
    }

    render(typeCase, composition, currentTab) {
        this.currentTab = currentTab;

        switch (currentTab) {
            case 'typeplate':
                this.drawTypeCase(typeCase);
                break;
            case 'composition':
                this.drawComposition(composition, this.isAnimating);
                break;
            case 'pressure':
                this.drawPressureMap(this.pressureData);
                break;
            case 'preview':
                this.drawPrintPreview(composition, this.pressureData, this.printProgress);
                break;
        }
    }

    animatePrint(callback) {
        this.printProgress = 0;
        animSystem.add({
            duration: 2.5,
            easing: animSystem.easeInOutCubic,
            onUpdate: (progress) => {
                this.printProgress = progress;
            },
            onComplete: () => {
                this.printProgress = 1;
                if (callback) callback();
            }
        });
    }
}
