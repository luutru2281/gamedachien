import Phaser from 'phaser';

const FONT = 'Tahoma, Verdana, Arial, sans-serif';
const NUM_FONT = 'Impact, "Arial Black", Tahoma, sans-serif';
const ADD = Phaser.BlendModes.ADD;
const TOP = 100000;

// Chọn tông lửa (đỏ cam / vàng kim / băng lam) theo màu chiêu
function hueOf(color)
{
    const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;

    if (b > r && b > 140)
    {
        return 'Ice';
    }

    return g > 170 ? 'Gold' : '';
}

function cssColor(color)
{
    return '#' + color.toString(16).padStart(6, '0');
}

// Hiệu ứng hình ảnh: lửa cuộn, vòng phù văn, cột sáng, sét, kiếm khí, số sát thương…
export class Fx
{
    constructor (scene)
    {
        this.scene = scene;

        this.sparks = scene.add.particles(0, 0, 'ember', {
            emitting: false,
            speed: { min: 80, max: 300 },
            lifespan: { min: 300, max: 700 },
            scale: { start: 1.4, end: 0 },
            alpha: { start: 1, end: 0 },
            blendMode: 'ADD'
        }).setDepth(TOP);

        this.embers = scene.add.particles(0, 0, 'ember', {
            emitting: false,
            speed: { min: 40, max: 200 },
            angle: { min: 200, max: 340 },
            gravityY: -60,
            lifespan: { min: 600, max: 1300 },
            scale: { start: 1.2, end: 0 },
            alpha: { start: 1, end: 0 },
            blendMode: 'ADD'
        }).setDepth(TOP);

        this.motes = scene.add.particles(0, 0, 'sparkle', {
            emitting: false,
            speedY: { min: -110, max: -30 },
            speedX: { min: -40, max: 40 },
            lifespan: { min: 600, max: 1100 },
            scale: { start: 0.4, end: 0 },
            rotate: { min: 0, max: 90 },
            alpha: { start: 1, end: 0 },
            blendMode: 'ADD'
        }).setDepth(TOP);
    }

    add (key, x, y, depth, tint)
    {
        const img = this.scene.add.sprite(x, y, key).setBlendMode(ADD).setDepth(depth);

        if (tint !== undefined)
        {
            img.setTint(tint);
        }

        return img;
    }

    fade (target, delay, duration, extra = {})
    {
        this.scene.tweens.add({ targets: target, alpha: 0, delay, duration, ...extra, onComplete: () => target.destroy() });
    }

    // ───────── khối cơ bản ─────────

    burst (x, y, color, count = 14)
    {
        this.sparks.setParticleTint(color);
        this.sparks.explode(count, x, y);
    }

    emberBurst (x, y, color, count = 20)
    {
        this.embers.setParticleTint(color);
        this.embers.explode(count, x, y);
    }

    floorLight (x, y, color, size, hold = 300)
    {
        const l = this.add('glow', x, y, y - 3, color).setScale(size / 64, size / 160).setAlpha(0);

        this.scene.tweens.add({ targets: l, alpha: 0.85, duration: 110, yoyo: true, hold, onComplete: () => l.destroy() });
    }

    blast (x, y, color, scale = 1)
    {
        const key = 'blast' + hueOf(color);
        const b = this.add(key, x, y, TOP - 1).setScale(scale);

        b.play(key + '_play');
        b.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => b.destroy());
    }

    flame (x, y, color, sx = 1, sy = 1, life = 700, depth = y + 2)
    {
        const key = 'flame' + hueOf(color);
        const f = this.add(key, x, y, depth).setOrigin(0.5, 0.95).setScale(sx * 0.3, sy * 0.1).setAlpha(0.95);

        const anim = this.scene.anims.get(key + '_burn');

        f.play({ key: anim.key, startFrame: Phaser.Math.Between(0, anim.frames.length - 1) });
        this.scene.tweens.add({ targets: f, scaleX: sx, scaleY: sy, duration: 200, ease: 'Back.easeOut' });
        this.fade(f, life, 350, { scaleY: sy * 1.4 });

        return f;
    }

    rune (x, y, color, radius, life = 900)
    {
        const r = this.add('rune', x, y, y - 2, color).setScale(0.1, 0.04).setAlpha(0);
        const s = radius / 150;

        this.scene.tweens.add({ targets: r, scaleX: s, scaleY: s * 0.36, alpha: 1, duration: 260, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: r, rotation: Math.PI * 0.8, duration: life + 300 });
        this.fade(r, life, 300);
    }

    pillars (x, y, color, radius, count = 6, height = 0.8)
    {
        for (let i = 0; i < count; i++)
        {
            const a = (i / count) * Math.PI * 2;
            const px = x + Math.cos(a) * radius, py = y + Math.sin(a) * radius * 0.36;
            const p = this.add('pillar', px, py, py, color).setOrigin(0.5, 1).setScale(0.45, 0).setAlpha(0.9);

            this.scene.tweens.add({ targets: p, scaleY: height * (0.8 + (i % 3) * 0.15), delay: i * 35, duration: 260, ease: 'Cubic.easeOut' });
            this.fade(p, 650 + i * 25, 300);
        }
    }

    ring (x, y, color, radius, duration = 400)
    {
        const r = this.add('ring', x, y, y - 1, color).setScale(0.1, 0.05);

        this.scene.tweens.add({
            targets: r,
            scaleX: radius / 60,
            scaleY: radius / 120,
            alpha: 0,
            duration,
            ease: 'Cubic.easeOut',
            onComplete: () => r.destroy()
        });
    }

    glow (x, y, color, size, duration = 350)
    {
        const g = this.add('glow', x, y, TOP, color).setScale(size / 128).setAlpha(0.9);

        this.fade(g, 0, duration, { scale: (size / 128) * 1.6 });
    }

    // Vệt kiếm khí hình lưỡi liềm
    slash (x, y, angle, color, size = 1)
    {
        const s = this.add('crescent', x, y, y + 5, color).setRotation(angle).setScale(0.3 * size, 0.42 * size);

        this.scene.tweens.add({ targets: s, scaleX: 0.5 * size, scaleY: 0.6 * size, duration: 120, ease: 'Cubic.easeOut' });
        this.fade(s, 90, 200, { rotation: angle + 0.35 });
    }

    // ───────── chiêu thức ─────────

    // Chiêu đánh lan quanh người (Phong Ảnh Trảm, Toàn Phong Đao, Băng Tâm Quyết…)
    whirl (x, y, color, radius, big = false)
    {
        for (let i = 0; i < 4; i++)
        {
            const c = this.add('crescent', x, y - 26, y + 6, color).setScale(radius / 150, radius / 240).setRotation(i * Math.PI / 2);

            this.scene.tweens.add({ targets: c, rotation: c.rotation + Math.PI * 2, duration: 520 });
            this.fade(c, 280, 260);
        }

        this.ring(x, y, color, radius, 420);
        this.burst(x, y - 10, color, 22);

        if (!big)
        {
            return;
        }

        this.rune(x, y, color, radius, 600);
        this.floorLight(x, y, color, radius * 2.2, 250);

        for (let i = 0; i < 8; i++)
        {
            const a = (i / 8) * Math.PI * 2;

            this.scene.time.delayedCall(i * 30, () => this.flame(x + Math.cos(a) * radius * 0.75, y + Math.sin(a) * radius * 0.28, color, 0.8, 0.8, 380));
        }

        this.emberBurst(x, y - 30, color, 30);
    }

    // Chiêu nện xuống vùng (Liệt Địa Trảm…)
    slam (x, y, color, radius)
    {
        this.floorLight(x, y, color, radius * 2.6, 350);
        this.blast(x, y - 40, color, radius / 80);
        this.ring(x, y, color, radius, 380);
        this.ring(x, y, 0xffffff, radius * 0.6, 300);

        for (let i = 0; i < 7; i++)
        {
            const a = (i / 7) * Math.PI * 2;

            this.flame(x + Math.cos(a) * radius * 0.6, y + Math.sin(a) * radius * 0.22, color, 1, 1.1, 450);
        }

        this.emberBurst(x, y - 30, color, 40);
    }

    // Sét giáng xuống
    lightning (x, y, color)
    {
        const bolt = this.add('bolt' + Phaser.Math.Between(0, 3), x, y, y + 10, color).setOrigin(0.5, 1).setScale(0.8, 0.9);

        this.fade(bolt, 60, 280);
        this.blast(x, y - 16, color, 0.9);
        this.floorLight(x, y, color, 220, 120);
        this.motes.setParticleTint(color);
        this.motes.explode(8, x, y - 30);
    }

    telegraph (x, y, color, radius, delay)
    {
        const r = this.add('rune', x, y, y - 2, color).setScale(radius / 150, radius / 420).setAlpha(0.2);

        this.scene.tweens.add({ targets: r, alpha: 0.9, rotation: 1.2, duration: delay, onComplete: () => r.destroy() });
    }

    // Hồi máu / hộ thể: vòng phù văn + cột sáng + lửa vàng bao quanh
    healBurst (x, y, color, big = false)
    {
        this.motes.setParticleTint(color);
        this.motes.explode(big ? 26 : 14, x, y - 30);
        this.ring(x, y, color, 60, 450);

        if (!big)
        {
            return;
        }

        this.rune(x, y, color, 90, 1100);
        this.pillars(x, y, color, 70, 6, 0.6);
        this.floorLight(x, y, color, 220, 900);
    }

    aura (unit, color, duration)
    {
        const f = this.flame(unit.x, unit.y - 2, color, 1.1, 0.95, duration, unit.depth - 1).setAlpha(0.6);

        const follow = () => f.active && f.setPosition(unit.x, unit.y - 2).setDepth(unit.depth - 1);

        this.scene.events.on(Phaser.Scenes.Events.UPDATE, follow);
        f.once(Phaser.GameObjects.Events.DESTROY, () => this.scene.events.off(Phaser.Scenes.Events.UPDATE, follow));
    }

    // ───────── chữ ─────────

    damageNumber (x, y, amount, opts = {})
    {
        const { crit = false, color = '#ffffff', prefix = '' } = opts;
        const t = this.scene.add.text(x + Phaser.Math.Between(-14, 14), y, prefix + amount, {
            fontFamily: NUM_FONT,
            fontSize: crit ? '30px' : '20px',
            color: crit ? '#ffd23a' : color,
            stroke: '#2a0800',
            strokeThickness: 5
        }).setOrigin(0.5).setDepth(200000);

        if (crit)
        {
            const grad = t.context.createLinearGradient(0, 0, 0, t.height);

            grad.addColorStop(0, '#fffbe0');
            grad.addColorStop(0.5, '#ffc93a');
            grad.addColorStop(1, '#ff5a00');
            t.setFill(grad);
            t.setScale(1.9);
            this.scene.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
        }

        this.scene.tweens.add({
            targets: t,
            y: y - 60,
            alpha: 0,
            delay: 300,
            duration: 750,
            ease: 'Cubic.easeOut',
            onComplete: () => t.destroy()
        });
    }

    floatText (x, y, text, color = '#ffe17a', size = 20)
    {
        const t = this.scene.add.text(x, y, text, {
            fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color, stroke: '#000', strokeThickness: 5
        }).setOrigin(0.5).setDepth(200001);

        this.scene.tweens.add({ targets: t, y: y - 70, alpha: 0, delay: 700, duration: 1100, onComplete: () => t.destroy() });
    }

    skillName (unit, name, color)
    {
        const t = this.scene.add.text(unit.x, unit.y - 120, name, {
            fontFamily: '"Palatino Linotype", "Book Antiqua", "Times New Roman", serif',
            fontSize: '20px', fontStyle: 'bold', color: cssColor(color), stroke: '#1a0a00', strokeThickness: 5
        }).setOrigin(0.5).setDepth(200002).setAlpha(0).setScale(0.6);

        this.scene.tweens.chain({
            targets: t,
            tweens: [
                { alpha: 1, scale: 1, duration: 180, ease: 'Back.easeOut' },
                { alpha: 0, y: t.y - 24, delay: 600, duration: 350 }
            ],
            onComplete: () => t.destroy()
        });
    }

    levelUp (unit)
    {
        const { x, y } = unit;

        this.rune(x, y, 0xffd040, 110, 1200);
        this.pillars(x, y, 0xffd040, 80, 8, 1);
        this.ring(x, y, 0xffffff, 80, 500);
        this.motes.setParticleTint(0xffe066);
        this.motes.explode(40, x, y - 30);
        this.glow(x, y - 30, 0xffd040, 180, 700);
        this.floatText(x, y - 110, 'THĂNG CẤP!', '#ffe14a', 26);
    }

    clickMarker (x, y)
    {
        const m = this.scene.add.image(x, y, 'clickmark').setDepth(y - 1).setScale(1.2);

        this.scene.tweens.add({ targets: m, scale: 0.4, alpha: 0, duration: 420, onComplete: () => m.destroy() });
    }
}
