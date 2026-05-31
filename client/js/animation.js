class AnimationSystem {
    constructor() {
        this.animations = [];
        this.isRunning = false;
        this.lastTime = 0;
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.lastTime = performance.now();
        this.loop();
    }

    stop() {
        this.isRunning = false;
    }

    loop() {
        if (!this.isRunning) return;
        
        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;

        this.animations = this.animations.filter(anim => {
            if (anim.paused) return true;
            
            anim.elapsed += deltaTime;
            const progress = Math.min(1, anim.elapsed / anim.duration);
            const easedProgress = anim.easing(progress);
            
            anim.onUpdate(easedProgress, deltaTime);
            
            if (progress >= 1) {
                if (anim.onComplete) anim.onComplete();
                if (anim.loop) {
                    anim.elapsed = 0;
                    return true;
                }
                return false;
            }
            return true;
        });

        requestAnimationFrame(() => this.loop());
    }

    add(animation) {
        const defaultAnim = {
            duration: 1,
            elapsed: 0,
            paused: false,
            loop: false,
            easing: this.easeInOutCubic,
            onUpdate: () => {},
            onComplete: null
        };
        this.animations.push({ ...defaultAnim, ...animation });
        this.start();
    }

    clear() {
        this.animations = [];
    }

    pauseAll() {
        this.animations.forEach(anim => anim.paused = true);
    }

    resumeAll() {
        this.lastTime = performance.now();
        this.animations.forEach(anim => anim.paused = false);
    }

    createTypePickAnimation(type, fromX, fromY, toX, toY, onComplete) {
        const startX = fromX;
        const startY = fromY;
        const deltaX = toX - fromX;
        const deltaY = toY - fromY;
        
        return {
            duration: 0.8,
            easing: this.easeInOutBack,
            onUpdate: (progress) => {
                const bounce = Math.sin(progress * Math.PI) * 30;
                type.x = startX + deltaX * progress;
                type.y = startY + deltaY * progress - bounce;
                type.scale = 0.5 + progress * 0.5;
                type.rotation = (progress * Math.PI * 2) * 0.2;
            },
            onComplete: () => {
                type.x = toX;
                type.y = toY;
                type.scale = 1;
                type.rotation = 0;
                if (onComplete) onComplete();
            }
        };
    }

    createPressAnimation(pressCallback, duration = 0.5) {
        return {
            duration,
            easing: this.easeOutQuart,
            onUpdate: (progress) => {
                const pressDepth = Math.sin(progress * Math.PI) * 10;
                pressCallback(progress, pressDepth);
            }
        };
    }

    createInkSpreadAnimation(callback, duration = 1) {
        return {
            duration,
            easing: this.easeOutExpo,
            onUpdate: (progress) => {
                callback(progress);
            }
        };
    }

    createFloatingAnimation(x, y, amplitude = 5, speed = 2) {
        return {
            duration: 10,
            loop: true,
            easing: (t) => t,
            onUpdate: (progress) => {
                const floatX = Math.sin(progress * Math.PI * 2 * speed) * amplitude;
                const floatY = Math.cos(progress * Math.PI * 2 * speed * 0.7) * amplitude * 0.5;
                return { x: x + floatX, y: y + floatY };
            }
        };
    }

    easeLinear(t) { return t; }
    easeInQuad(t) { return t * t; }
    easeOutQuad(t) { return t * (2 - t); }
    easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; }
    easeInCubic(t) { return t * t * t; }
    easeOutCubic(t) { return (--t) * t * t + 1; }
    easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1; }
    easeInOutBack(t) { 
        const c1 = 1.70158;
        const c2 = c1 * 1.525;
        return t < 0.5
            ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
            : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
    }
    easeOutQuart(t) { return 1 - Math.pow(1 - t, 4); }
    easeOutExpo(t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); }
    easeOutElastic(t) {
        const c4 = (2 * Math.PI) / 3;
        return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
}

const animSystem = new AnimationSystem();
