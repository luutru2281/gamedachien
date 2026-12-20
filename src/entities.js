import Phaser from 'phaser';
import { HUMAN_SCALE, BEAST_SCALE } from './textures.js';

const FONT = 'Tahoma, Verdana, Arial, sans-serif';

// Nhân vật chung: người chơi, người chơi máy, quái, NPC.
export class Unit extends Phaser.GameObjects.Container
{
    constructor (scene, x, y, opts)
    {
        super(scene, x, y);

        this.kind = opts.kind;             // 'player' | 'bot' | 'monster' | 'npc'
        this.texKey = opts.tex;
        this.displayName = opts.name;
        this.level = opts.level || 1;
        this.maxHp = opts.maxHp || 100;
        this.hp = this.maxHp;
        this.maxMp = opts.maxMp || 0;
        this.mp = this.maxMp;
        this.atk = opts.atk || 10;
        this.def = opts.def || 0;
        this.speed = opts.speed || 150;
        this.alive = true;
        this.facing = 1;
        this.moving = false;
        this.dest = null;
        this.target = null;
        this.attackUntil = 0;
        this.nextAttack = 0;
        this.cooldowns = {};
        this.buffDefUntil = 0;
        this.buffDefMult = 1;
        this.slowUntil = 0;
        this.slowFactor = 1;
        this.stunUntil = 0;
        this.radius = opts.radius || 14;

        const scale = opts.scale || 1;
        const isHuman = !opts.tex.startsWith('m_') || opts.tex === 'm_bandit';
        const texScale = scene.textures.get(opts.tex).customData.hdScale || 1;   // hình đã thu nhỏ sẵn

        this.shadow = scene.add.image(0, 0, 'shadow').setScale((isHuman ? 0.9 : 1.35) * scale, (isHuman ? 0.35 : 0.42) * scale).setAlpha(0.9);
        this.sprite = scene.add.sprite(0, 0, opts.tex, 'idle').setOrigin(0.5, isHuman ? 0.91 : 0.9).setScale(scale * (isHuman ? HUMAN_SCALE : BEAST_SCALE) / texScale);
        this.add([ this.shadow, this.sprite ]);

        const nameY = -(isHuman ? 80 : 74) * scale;

        this.nameText = scene.add.text(0, nameY, opts.name, {
            fontFamily: FONT,
            fontSize: opts.kind === 'player' ? '13px' : '12px',
            fontStyle: 'bold',
            color: opts.nameColor || '#ffffff',
            stroke: '#000000',
            strokeThickness: 3,
            align: 'center'
        }).setOrigin(0.5, 1);
        this.add(this.nameText);

        if (opts.subtitle)
        {
            this.subText = scene.add.text(0, nameY - 15, opts.subtitle, {
                fontFamily: FONT, fontSize: '11px', color: opts.subColor || '#f2d16b', stroke: '#000', strokeThickness: 3
            }).setOrigin(0.5, 1);
            this.add(this.subText);
        }

        this.hpBar = scene.add.graphics();
        this.hpBarY = nameY + 3;
        this.add(this.hpBar);
        this.showHpBar = opts.kind !== 'npc';
        this.drawHpBar();

        this.sprite.play(opts.tex + '_idle');
        scene.add.existing(this);
        this.setDepth(y);
    }

    get defense ()
    {
        return this.def * (this.scene.time.now < this.buffDefUntil ? this.buffDefMult : 1);
    }

    drawHpBar ()
    {
        const g = this.hpBar;

        g.clear();

        if (!this.showHpBar || !this.alive)
        {
            return;
        }

        const w = this.kind === 'monster' && this.isBoss ? 70 : 40;
        const pct = Phaser.Math.Clamp(this.hp / this.maxHp, 0, 1);

        g.fillStyle(0x000000, 0.7);
        g.fillRect(-w / 2 - 1, this.hpBarY - 1, w + 2, 6);
        g.fillStyle(this.kind === 'monster' ? 0xd83a2a : 0x3ad84a, 1);
        g.fillRect(-w / 2, this.hpBarY, w * pct, 4);
    }

    faceTo (x)
    {
        if (Math.abs(x - this.x) > 2)
        {
            this.facing = x < this.x ? -1 : 1;
            this.sprite.setFlipX(this.facing < 0);
        }
    }

    // Đi về phía (tx, ty). Trả về true khi đã tới nơi.
    moveToward (tx, ty, dt, stopDist = 4)
    {
        const now = this.scene.time.now;

        if (now < this.stunUntil)
        {
            this.moving = false;

            return false;
        }

        const dx = tx - this.x;
        const dy = ty - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= stopDist)
        {
            this.moving = false;

            return true;
        }

        const slow = now < this.slowUntil ? this.slowFactor : 1;
        const step = Math.min(dist - stopDist + 0.5, this.speed * slow * dt);
        let nx = this.x + (dx / dist) * step;
        let ny = this.y + (dy / dist) * step;

        [ nx, ny ] = this.scene.resolveCollision(nx, ny, this.radius);
        this.setPosition(nx, ny);
        this.faceTo(tx);
        this.moving = true;

        return false;
    }

    playAttack (tx)
    {
        if (tx !== undefined)
        {
            this.faceTo(tx);
        }

        this.attackUntil = this.scene.time.now + 300;
        this.sprite.play(this.texKey + '_attack');
    }

    flash ()
    {
        this.sprite.setTint(0xff7a6a);
        this.scene.time.delayedCall(90, () => this.sprite?.clearTint());
    }

    updateVisual ()
    {
        const now = this.scene.time.now;

        if (now < this.attackUntil)
        {
            return;
        }

        const anim = this.texKey + (this.moving ? '_walk' : '_idle');

        if (this.sprite.anims.currentAnim?.key !== anim || !this.sprite.anims.isPlaying)
        {
            this.sprite.play(anim);
        }

        this.setDepth(this.y);
    }
}

// ───────────────────────── Quái vật ─────────────────────────

export class Monster extends Unit
{
    constructor (scene, def, zone, level, x, y)
    {
        const grow = 1 + 0.16 * (level - def.minLv);

        super(scene, x, y, {
            kind: 'monster',
            tex: def.tex,
            name: `${def.name} (${level})`,
            nameColor: def.boss ? '#ff6af0' : '#ffd0c8',
            level,
            maxHp: Math.round(def.hp * grow),
            atk: Math.round(def.atk * grow),
            def: Math.round(def.def * grow),
            speed: def.speed,
            scale: def.scale,
            radius: 16 * def.scale,
            subtitle: def.boss ? '☠ Thủ Lĩnh ☠' : null,
            subColor: '#ff8a8a'
        });

        this.def0 = def;
        this.isBoss = !!def.boss;
        this.zone = zone;
        this.home = { x, y };
        this.range = def.range * (def.scale > 1 ? 1.1 : 1);
        this.aggroRange = def.aggro;
        this.expValue = Math.round(def.exp * grow);
        this.gold = def.gold;
        this.nextWander = 0;
        this.attackCd = def.boss ? 1300 : 1500;
        this.leash = zone.r + 260;
        this.lastHitBy = null;
        this.drawHpBar();
    }

    aiUpdate (dt, now)
    {
        if (!this.alive)
        {
            return;
        }

        const scene = this.scene;
        const t = this.target;

        if (t && (!t.alive || Phaser.Math.Distance.Between(this.x, this.y, this.home.x, this.home.y) > this.leash))
        {
            this.target = null;
            this.returning = true;
        }

        if (this.returning)
        {
            if (this.moveToward(this.home.x, this.home.y, dt * 1.4, 6))
            {
                this.returning = false;
                this.hp = this.maxHp;
                this.drawHpBar();
            }

            return;
        }

        if (this.target)
        {
            const d = Phaser.Math.Distance.Between(this.x, this.y, this.target.x, this.target.y);

            if (d > this.range)
            {
                this.moveToward(this.target.x, this.target.y, dt, this.range - 6);
            }
            else
            {
                this.moving = false;
                this.faceTo(this.target.x);

                if (now >= this.nextAttack && now >= this.stunUntil)
                {
                    this.nextAttack = now + this.attackCd;
                    this.playAttack(this.target.x);
                    scene.monsterHit(this, this.target);
                }
            }

            return;
        }

        // Quái hung hãn tự lao vào người ở gần.
        if (this.aggroRange > 0)
        {
            const victim = scene.findNearestHero(this.x, this.y, this.aggroRange);

            if (victim)
            {
                this.target = victim;

                return;
            }
        }

        // Đi lang thang quanh chỗ sinh ra.
        if (!this.dest && now > this.nextWander)
        {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * 110;

            this.dest = { x: this.home.x + Math.cos(a) * r, y: this.home.y + Math.sin(a) * r };
            this.nextWander = now + 2500 + Math.random() * 4000;
        }

        if (this.dest)
        {
            const prev = this.speed;

            this.speed = prev * 0.45;

            if (this.moveToward(this.dest.x, this.dest.y, dt))
            {
                this.dest = null;
            }

            this.speed = prev;
        }
        else
        {
            this.moving = false;
        }
    }
}

// ───────────────────────── Người chơi máy ─────────────────────────

export class Bot extends Unit
{
    constructor (scene, opts)
    {
        super(scene, opts.x, opts.y, {
            kind: 'bot',
            tex: opts.tex,
            name: opts.name,
            nameColor: opts.nameColor,
            level: opts.level,
            maxHp: 120 + opts.level * 28,
            atk: (12 + opts.level * 3.4) * 0.55,
            def: 6 + opts.level * 1.5,
            speed: 150 + Math.random() * 30,
            subtitle: opts.subtitle,
            subColor: opts.subColor
        });

        this.zone = opts.zone;           // null = dạo trong thành
        this.ranged = opts.ranged;
        this.attackRange = opts.ranged ? 230 : 65;
        this.attackCd = 1200 + Math.random() * 600;
        this.skillColor = opts.skillColor;
        this.nextThink = 0;
        this.nextPotion = 0;
        this.idleUntil = 0;
    }

    aiUpdate (dt, now)
    {
        if (!this.alive)
        {
            return;
        }

        const scene = this.scene;

        // Uống thuốc khi yếu máu.
        if (this.hp < this.maxHp * 0.35 && now > this.nextPotion)
        {
            this.nextPotion = now + 9000;
            this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.6);
            scene.fx.healBurst(this.x, this.y, 0x7dff8a);
            this.drawHpBar();
        }

        if (this.target && !this.target.alive)
        {
            this.target = null;
        }

        if (!this.zone)
        {
            this.wander(dt, now, scene.townArea, 0.5);

            return;
        }

        if (!this.target && now > this.nextThink)
        {
            this.nextThink = now + 600 + Math.random() * 600;
            this.target = scene.findMonsterForBot(this);
        }

        if (this.target)
        {
            const d = Phaser.Math.Distance.Between(this.x, this.y, this.target.x, this.target.y);

            if (d > this.attackRange)
            {
                this.moveToward(this.target.x, this.target.y, dt, this.attackRange - 8);
            }
            else
            {
                this.moving = false;
                this.faceTo(this.target.x);

                if (now >= this.nextAttack && now >= this.stunUntil)
                {
                    this.nextAttack = now + this.attackCd;
                    this.playAttack(this.target.x);
                    scene.botHit(this, this.target);
                }
            }

            return;
        }

        this.wander(dt, now, this.zone, 0.7);
    }

    wander (dt, now, area, speedMul)
    {
        if (!this.dest && now > this.idleUntil)
        {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * area.r * 0.85;

            this.dest = { x: area.x + Math.cos(a) * r, y: area.y + Math.sin(a) * r };
        }

        if (this.dest)
        {
            const prev = this.speed;

            this.speed = prev * speedMul;

            if (this.moveToward(this.dest.x, this.dest.y, dt, 6))
            {
                this.dest = null;
                this.idleUntil = now + 1500 + Math.random() * 5000;
            }

            this.speed = prev;
        }
        else
        {
            this.moving = false;
        }
    }
}
