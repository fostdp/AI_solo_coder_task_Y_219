class TypeArrangement {
    constructor() {
        this.typeCase = [];
        this.composition = [];
        this.fontMap = {};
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
                pressure: 0.7,
                effectivePressure: 0.7,
                placed: false
            };
            
            this.typeCase.push(type);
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
        const totalContentHeight = charsPerCol * charHeight;
        const colSpacing = numCols > 1 ? (this.plateWidth - this.margin * 2 - totalContentWidth) / (numCols - 1) : 0;
        const lineSpacing = charsPerCol > 1 ? (this.plateHeight - this.margin * 2 - totalContentHeight) / (charsPerCol - 1) : 0;
        
        const availableTypes = {};
        this.typeCase.forEach(type => {
            availableTypes[type.char] = type;
        });
        
        let charIdx = 0;
        for (let col = 0; col < numCols && charIdx < chars.length; col++) {
            const charsInThisCol = Math.min(charsPerCol, chars.length - charIdx);
            const colContentHeight = charsInThisCol * charHeight;
            const colLineSpacing = charsInThisCol > 1 ? (this.plateHeight - this.margin * 2 - colContentHeight) / (charsInThisCol - 1) : 0;
            
            const physicalCol = numCols - 1 - col;
            const x = this.plateWidth - this.margin - physicalCol * (charWidth + colSpacing) - charWidth;
            
            for (let row = 0; row < charsInThisCol && charIdx < chars.length; row++) {
                const char = chars[charIdx];
                const type = availableTypes[char];
                charIdx++;
                
                const y = this.margin + row * (charHeight + colLineSpacing);
                
                const composedType = {
                    ...type,
                    id: 'comp_' + Date.now() + '_' + charIdx,
                    x,
                    y,
                    compositionX: x,
                    compositionY: y,
                    width: charWidth,
                    height: charHeight,
                    heightOffset: type ? type.heightOffset : 0,
                    char,
                    fontSize,
                    font,
                    scale: 1,
                    rotation: 0,
                    pressure: 0.7,
                    effectivePressure: 0.7,
                    inComposition: true,
                    sourceX: type ? type.originalX : 50,
                    sourceY: type ? type.originalY : 50,
                    placed: true
                };
                
                this.composition.push(composedType);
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
        const maxLines = Math.floor((this.plateHeight - this.margin * 2) / charHeight);
        
        const numLines = Math.min(maxLines, Math.ceil(chars.length / maxCharsPerLine));
        const charsPerLine = Math.ceil(chars.length / numLines);
        
        const totalContentHeight = numLines * charHeight;
        const totalContentWidth = charsPerLine * charWidth;
        const lineSpacing = numLines > 1 ? (this.plateHeight - this.margin * 2 - totalContentHeight) / (numLines - 1) : 0;
        const charSpacing = charsPerLine > 1 ? (this.plateWidth - this.margin * 2 - totalContentWidth) / (charsPerLine - 1) : 0;
        
        const availableTypes = {};
        this.typeCase.forEach(type => {
            availableTypes[type.char] = type;
        });
        
        let charIdx = 0;
        for (let line = 0; line < numLines && charIdx < chars.length; line++) {
            const charsInThisLine = Math.min(charsPerLine, chars.length - charIdx);
            const lineContentWidth = charsInThisLine * charWidth;
            const lineCharSpacing = charsInThisLine > 1 ? (this.plateWidth - this.margin * 2 - lineContentWidth) / (charsInThisLine - 1) : 0;
            const lineStartX = charsInThisLine < charsPerLine 
                ? this.margin + (this.plateWidth - this.margin * 2 - lineContentWidth - lineCharSpacing * (charsInThisLine - 1)) / 2
                : this.margin;
            
            const y = this.margin + line * (charHeight + lineSpacing);
            
            for (let col = 0; col < charsInThisLine && charIdx < chars.length; col++) {
                const char = chars[charIdx];
                const type = availableTypes[char];
                charIdx++;
                
                const x = charsInThisLine < charsPerLine 
                    ? lineStartX + col * (charWidth + lineCharSpacing)
                    : this.margin + col * (charWidth + charSpacing);
                
                const composedType = {
                    ...type,
                    id: 'comp_' + Date.now() + '_' + charIdx,
                    x,
                    y,
                    compositionX: x,
                    compositionY: y,
                    width: charWidth,
                    height: charHeight,
                    heightOffset: type ? type.heightOffset : 0,
                    char,
                    fontSize,
                    font,
                    scale: 1,
                    rotation: 0,
                    pressure: 0.7,
                    effectivePressure: 0.7,
                    inComposition: true,
                    sourceX: type ? type.originalX : 50,
                    sourceY: type ? type.originalY : 50,
                    placed: true
                };
                
                this.composition.push(composedType);
            }
        }
        
        return this.composition;
    }

    arrange(text, fontSize, font, direction = 'vertical') {
        this.createTypeCase(text.split(''), fontSize, font);
        
        if (direction === 'vertical') {
            return this.arrangeVertical(text, fontSize, font);
        } else {
            return this.arrangeHorizontal(text, fontSize, font);
        }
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
            x: type.x,
            y: type.y,
            width: type.width,
            height: type.height,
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

    findTypeAtPosition(x, y) {
        for (let i = this.composition.length - 1; i >= 0; i--) {
            const type = this.composition[i];
            if (x >= type.x && x <= type.x + type.width &&
                y >= type.y && y <= type.y + type.height) {
                return type;
            }
        }
        return null;
    }

    addRandomImperfections() {
        this.composition.forEach(type => {
            type.x += (Math.random() - 0.5) * 3;
            type.y += (Math.random() - 0.5) * 3;
            type.rotation += (Math.random() - 0.5) * 0.05;
        });
    }

    autoAdjust() {
        this.composition.forEach(type => {
            type.x = type.compositionX;
            type.y = type.compositionY;
            type.rotation = 0;
        });
    }

    getPlateSize() {
        return { width: this.plateWidth, height: this.plateHeight };
    }
}

const typeArrangement = new TypeArrangement();
