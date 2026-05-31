class MovableTypeApp {
    constructor() {
        this.canvas = document.getElementById('mainCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.renderer = new CanvasRenderer(this.canvas);
        this.framework = new PrintingSimulationFramework();
        this.currentTab = 'typeplate';
        this.characters = [];
        this.fonts = [];
        this.snapshots = [];
        this.isAnimating = false;
        this.qualityReport = null;

        this.init();
    }

    async init() {
        await this.loadData();
        this.bindEvents();
        this.setupRenderLoop();
        this.updateCharGrid();
        this.loadSnapshots();

        document.getElementById('statusText').textContent = '就绪';
    }

    async loadData() {
        try {
            const [charRes, fontRes] = await Promise.all([
                fetch('/api/characters'),
                fetch('/api/fonts')
            ]);

            const charData = await charRes.json();
            const fontData = await fontRes.json();

            if (charData.success) {
                this.characters = charData.data;
            }
            if (fontData.success) {
                this.fonts = fontData.data;
            }
        } catch (err) {
            console.error('加载数据失败:', err);
        }
    }

    bindEvents() {
        document.getElementById('arrangeBtn').addEventListener('click', () => this.arrangeText());
        document.getElementById('animateBtn').addEventListener('click', () => this.startAnimation());
        document.getElementById('calculateBtn').addEventListener('click', () => this.calculateQuality());

        document.getElementById('fontSize').addEventListener('input', (e) => {
            document.getElementById('fontSizeValue').textContent = e.target.value + 'px';
        });

        document.getElementById('pressureSlider').addEventListener('input', (e) => {
            document.getElementById('pressureValue').textContent = e.target.value;
            if (this.framework._composition.length > 0) {
                this.framework.updatePressure(parseFloat(e.target.value));
                this.calculateQuality();
            }
        });

        document.getElementById('inkSlider').addEventListener('input', (e) => {
            document.getElementById('inkValue').textContent = e.target.value;
            this.renderer.inkAmount = parseFloat(e.target.value);
        });

        document.getElementById('charSearch').addEventListener('input', (e) => {
            this.searchCharacters(e.target.value);
        });

        document.getElementById('saveSnapshotBtn').addEventListener('click', () => this.saveSnapshot());

        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentTab = e.target.dataset.tab;
            });
        });
    }

    setupRenderLoop() {
        const render = () => {
            const typeCase = this.framework.getTypeCase();
            const composition = this.framework.getCompositionData();
            this.renderer.plateSize = this.framework.getPlateSize();
            this.renderer.render(typeCase, composition, this.currentTab);
            requestAnimationFrame(render);
        };
        render();
    }

    arrangeText() {
        const text = document.getElementById('textInput').value.trim();
        if (!text) {
            alert('请输入要排版的文字');
            return;
        }

        const font = document.getElementById('fontSelect').value;
        const fontSize = parseInt(document.getElementById('fontSize').value);
        const direction = document.getElementById('directionSelect').value;
        const globalPressure = parseFloat(document.getElementById('pressureSlider').value);

        document.getElementById('statusText').textContent = '正在排版...';

        this.framework.setConfig({
            defaultPressure: globalPressure
        });
        this.framework.arrangeTypes(text, { fontSize, font, direction });

        const pressureData = this.framework.calculatePressure();
        this.qualityReport = this.framework.calculateQuality();

        this.renderer.pressureData = {
            ...pressureData,
            qualityScore: this.qualityReport.overall,
            spacingScore: this.qualityReport.spacing,
            alignmentScore: this.qualityReport.alignment
        };
        this.updateQualityDisplay();
        this.updateStats();

        document.getElementById('statusText').textContent = '排版完成';
        this.currentTab = 'composition';
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === 'composition');
        });
    }

    startAnimation() {
        if (this.isAnimating) return;
        if (this.framework._composition.length === 0) {
            alert('请先进行排版');
            return;
        }

        this.isAnimating = true;
        this.renderer.isAnimating = true;
        document.getElementById('statusText').textContent = '动画演示中...';
        document.getElementById('animateBtn').disabled = true;

        const composition = this.framework._composition;
        const plateSize = this.framework.getPlateSize();
        const offsetX = this.renderer.offsetX;
        const offsetY = this.renderer.offsetY;

        composition.forEach(type => {
            type.x = type.sourceX;
            type.y = type.sourceY;
            type.scale = 0.5;
            type.rotation = 0;
        });

        let currentIndex = 0;

        const animateNext = () => {
            if (currentIndex >= composition.length) {
                this.isAnimating = false;
                this.renderer.isAnimating = false;
                document.getElementById('statusText').textContent = '动画完成';
                document.getElementById('animateBtn').disabled = false;

                this.renderer.animatePrint(() => {
                    document.getElementById('statusText').textContent = '印刷完成';
                    this.currentTab = 'preview';
                    document.querySelectorAll('.tab-btn').forEach(btn => {
                        btn.classList.toggle('active', btn.dataset.tab === 'preview');
                    });
                });

                return;
            }

            const type = composition[currentIndex];
            const targetX = type.compositionX;
            const targetY = type.compositionY;
            const startX = type.sourceX;
            const startY = type.sourceY;

            animSystem.add(animSystem.createTypePickAnimation(
                type,
                startX,
                startY,
                targetX,
                targetY,
                () => {
                    currentIndex++;
                    setTimeout(animateNext, 80);
                }
            ));

            currentIndex++;
            setTimeout(animateNext, 120);
        };

        this.currentTab = 'typeplate';
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === 'typeplate');
        });

        setTimeout(() => {
            this.currentTab = 'composition';
            document.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tab === 'composition');
            });
            animateNext();
        }, 500);
    }

    calculateQuality() {
        if (this.framework._composition.length === 0) {
            return;
        }

        const pressureData = this.framework.calculatePressure();
        this.qualityReport = this.framework.calculateQuality();

        this.renderer.pressureData = {
            ...pressureData,
            qualityScore: this.qualityReport.overall,
            spacingScore: this.qualityReport.spacing,
            alignmentScore: this.qualityReport.alignment
        };

        this.updateQualityDisplay();
        this.updateStats();

        document.getElementById('statusText').textContent = '质量计算完成';
    }

    updateQualityDisplay() {
        if (!this.qualityReport) return;

        document.getElementById('pressureBar').style.width = this.qualityReport.flatness + '%';
        document.getElementById('pressurePercent').textContent = this.qualityReport.flatness.toFixed(0) + '%';

        document.getElementById('spacingBar').style.width = this.qualityReport.spacing + '%';
        document.getElementById('spacingPercent').textContent = this.qualityReport.spacing.toFixed(0) + '%';

        document.getElementById('alignmentBar').style.width = this.qualityReport.alignment + '%';
        document.getElementById('alignmentPercent').textContent = this.qualityReport.alignment.toFixed(0) + '%';

        document.getElementById('heightBar').style.width = this.qualityReport.heightUniformity + '%';
        document.getElementById('heightPercent').textContent = this.qualityReport.heightUniformity.toFixed(0) + '%';

        document.getElementById('totalScore').textContent = this.qualityReport.overall.toFixed(1);
    }

    updateStats() {
        document.getElementById('typeCount').textContent = this.framework._composition.length;

        if (this.qualityReport) {
            document.getElementById('flatnessScore').textContent = this.qualityReport.flatness.toFixed(1);
            document.getElementById('heightUniformityScore').textContent = this.qualityReport.heightUniformity.toFixed(1);
            document.getElementById('qualityScore').textContent = this.qualityReport.overall.toFixed(1);
        }
    }

    updateCharGrid(chars = null) {
        const grid = document.getElementById('charGrid');
        const displayChars = chars || this.characters.slice(0, 50);

        grid.innerHTML = displayChars.map(c =>
            '<div class="char-item" title="' + c.char + '">' + c.char + '</div>'
        ).join('');

        grid.querySelectorAll('.char-item').forEach((el, idx) => {
            el.addEventListener('click', () => {
                const textarea = document.getElementById('textInput');
                textarea.value += displayChars[idx].char;
            });
        });
    }

    async searchCharacters(keyword) {
        if (!keyword) {
            this.updateCharGrid();
            return;
        }

        try {
            const response = fetch('/api/characters?keyword=' + encodeURIComponent(keyword));
            const data = await (await response).json();

            if (data.success) {
                this.updateCharGrid(data.data);
            }
        } catch (err) {
            const filtered = this.characters.filter(c =>
                c.char.includes(keyword) || (c.pinyin && c.pinyin.includes(keyword))
            );
            this.updateCharGrid(filtered);
        }
    }

    async saveSnapshot() {
        const name = document.getElementById('snapshotName').value.trim();
        if (!name) {
            alert('请输入快照名称');
            return;
        }

        if (this.framework._composition.length === 0) {
            alert('请先进行排版');
            return;
        }

        const snapshot = this.framework.exportSnapshot(name);
        snapshot.ink_amount = parseFloat(document.getElementById('inkSlider').value);

        try {
            const response = await fetch('/api/snapshots', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(snapshot)
            });

            const result = await response.json();

            if (result.success) {
                document.getElementById('snapshotName').value = '';
                this.loadSnapshots();
                alert('快照保存成功');
            }
        } catch (err) {
            console.error('保存快照失败:', err);
            alert('保存失败，请检查服务是否运行');
        }
    }

    async loadSnapshots() {
        try {
            const response = await fetch('/api/snapshots');
            const data = await response.json();

            if (data.success) {
                this.snapshots = data.data;
                this.renderSnapshotList();
            }
        } catch (err) {
            console.error('加载快照失败:', err);
        }
    }

    renderSnapshotList() {
        const list = document.getElementById('snapshotList');

        if (this.snapshots.length === 0) {
            list.innerHTML = '<div style="color: #888; font-size: 12px; text-align: center;">暂无快照</div>';
            return;
        }

        list.innerHTML = this.snapshots.map(s =>
            '<div class="snapshot-item" data-id="' + s.id + '">' +
            '<span>' + s.name + '</span>' +
            '<span class="delete-btn" data-id="' + s.id + '">✕</span>' +
            '</div>'
        ).join('');

        list.querySelectorAll('.snapshot-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('delete-btn')) {
                    e.stopPropagation();
                    this.deleteSnapshot(e.target.dataset.id);
                } else {
                    this.loadSnapshot(parseInt(item.dataset.id));
                }
            });
        });
    }

    async loadSnapshot(id) {
        try {
            const response = await fetch('/api/snapshots/' + id);
            const data = await response.json();

            if (data.success) {
                const snapshot = data.data;

                document.getElementById('textInput').value = snapshot.content;
                document.getElementById('fontSelect').value = snapshot.font;

                if (snapshot.direction) {
                    document.getElementById('directionSelect').value = snapshot.direction;
                }
                if (snapshot.font_size) {
                    document.getElementById('fontSize').value = snapshot.font_size;
                    document.getElementById('fontSizeValue').textContent = snapshot.font_size + 'px';
                }
                if (snapshot.global_pressure) {
                    document.getElementById('pressureSlider').value = snapshot.global_pressure;
                    document.getElementById('pressureValue').textContent = snapshot.global_pressure;
                }
                if (snapshot.ink_amount !== undefined && snapshot.ink_amount !== null) {
                    document.getElementById('inkSlider').value = snapshot.ink_amount;
                    document.getElementById('inkValue').textContent = snapshot.ink_amount;
                    this.renderer.inkAmount = snapshot.ink_amount;
                }

                this.framework = PrintingSimulationFramework.importSnapshot(snapshot);

                if (snapshot.pressure_data) {
                    this.renderer.pressureData = snapshot.pressure_data;
                }

                this.qualityReport = this.framework.calculateQuality();
                this.updateQualityDisplay();
                this.updateStats();

                this.currentTab = 'composition';
                document.querySelectorAll('.tab-btn').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.tab === 'composition');
                });

                document.getElementById('statusText').textContent = '快照已加载（结构化复原）';
            }
        } catch (err) {
            console.error('加载快照失败:', err);
        }
    }

    async deleteSnapshot(id) {
        if (!confirm('确定要删除这个快照吗？')) return;

        try {
            const response = await fetch('/api/snapshots/' + id, {
                method: 'DELETE'
            });

            const result = await response.json();

            if (result.success && result.data.deleted) {
                this.loadSnapshots();
            }
        } catch (err) {
            console.error('删除快照失败:', err);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new MovableTypeApp();
});
