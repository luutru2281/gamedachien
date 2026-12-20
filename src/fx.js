import Phaser from 'phaser';

const FONT = 'Tahoma, Verdana, Arial, sans-serif';

// Hiệu ứng hình ảnh: tia lửa, vòng chưởng, số sát thương bay lên…
export class Fx
{
    constructor (scene)
    {
        this.scene = scene;

        this.sparks = scene.add.particles(0, 0, 'spark', {
            emitting: false,
            speed: { min: 60, max: 260 },
            lifespan: { min: 250, max: 600 },
            scale: { start: 1.4, end: 0 },
            alpha: { start: 1, end: 0 },
            blendMode: 'ADD'
        }).setDepth(100000);

        this.motes = scene.add.particles(0, 0, 'soft', {
            emitting: false,
            speedY: { min: -90, max: -30 },
            speedX: { min: -30, max: 30 },
            lifespan: { min: 500, max: 1000 },
            scale: { start: 0.35, end: 0 },
            alpha: { start: 0.9, end: 0 },
            blendMode: 'ADD'
        }).setDepth(100000);
    }

    burst (x, y, color, count = 14)
    {
        this.sparks.setParticleTint(color);
        this.sparks.explode(count, x, y);
    }

    healBurst (x, y, color)
    {
        this.motes.setParticleTint(color);
        this.motes.explode(18, x, y - 20);
        this.ring(x, y, color, 60, 450);
    }

    ring (x, y, color, radius, duration = 400)
    {
        const r = this.scene.add.image(x, y, 'ring').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.1, 0.05).setDepth(y - 1).setAlpha(1);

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
        const g = this.scene.add.image(x, y, 'soft').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
            .setScale(size / 64).setDepth(100000).setAlpha(0.9);

        this.scene.tweens.add({ targets: g, alpha: 0, scale: (size / 64) * 1.6, duration, onComplete: () => g.destroy() });
    }

    slash (x, y, angle, color, size = 1)
    {
        const s = this.scene.add.image(x, y, 'slash').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
            .setRotation(angle).setScale(0.6 * size).setDepth(y + 5).setAlpha(1);

        this.scene.tweens.add({
            targets: s,
            scale: 1.05 * size,
            alpha: 0,
            rotation: angle + 0.6,
            duration: 260,
            onComplete: () => s.destroy()
        });
    }

    whirl (x, y, color, radius)
    {
        for (let i = 0; i < 3; i++)
        {
            const s = this.scene.add.image(x, y - 20, 'slash').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
                .setScale(radius / 64, radius / 110).setRotation(i * 2.1).setDepth(y + 5);

            this.scene.tweens.add({
                targets: s,
                rotation: s.rotation + Math.PI * 2,
                alpha: 0,
                duration: 480,
                onComplete: () => s.destroy()
            });
        }

        this.ring(x, y, color, radius, 420);
        this.burst(x, y - 10, color, 22);
    }

    lightning (x, y, color)
    {
        const l = this.scene.add.image(x, y, 'lightning').setOrigin(0.5, 1).setTint(color)
            .setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 10).setScale(1.2, 1.4);

        this.scene.tweens.add({ targets: l, alpha: 0, duration: 380, ease: 'Quad.easeIn', onComplete: () => l.destroy() });
        this.glow(x, y - 10, color, 120, 400);
        this.burst(x, y, color, 24);
    }

    telegraph (x, y, color, radius, delay)
    {
        const r = this.scene.add.image(x, y, 'ring').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
            .setScale(radius / 60, radius / 120).setAlpha(0.25).setDepth(y - 2);

        this.scene.tweens.add({ targets: r, alpha: 0.85, duration: delay, onComplete: () => r.destroy() });
    }

    damageNumber (x, y, amount, opts = {})
    {
        const { crit = false, color = '#ffffff', prefix = '' } = opts;
        const t = this.scene.add.text(x + Phaser.Math.Between(-12, 12), y, prefix + amount, {
            fontFamily: FONT,
            fontSize: crit ? '24px' : '17px',
            fontStyle: 'bold',
            color: crit ? '#ffe14a' : color,
            stroke: '#2a0a00',
            strokeThickness: 4
        }).setOrigin(0.5).setDepth(200000);

        if (crit)
        {
            t.setScale(1.6);
            this.scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.easeOut' });
        }

        this.scene.tweens.add({
            targets: t,
            y: y - 55,
            alpha: 0,
            delay: 250,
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

    levelUp (unit)
    {
        const { x, y } = unit;

        this.ring(x, y, 0xffe066, 120, 700);
        this.ring(x, y, 0xffffff, 80, 500);
        this.motes.setParticleTint(0xffe066);
        this.motes.explode(40, x, y - 30);
        this.glow(x, y - 30, 0xffd040, 180, 700);
        this.floatText(x, y - 90, 'THĂNG CẤP!', '#ffe14a', 26);
    }

    clickMarker (x, y)
    {
        const m = this.scene.add.image(x, y, 'clickmark').setDepth(y - 1).setScale(1.2);

        this.scene.tweens.add({ targets: m, scale: 0.4, alpha: 0, duration: 420, onComplete: () => m.destroy() });
    }
}
