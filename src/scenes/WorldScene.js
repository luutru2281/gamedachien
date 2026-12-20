import Phaser from 'phaser';
import {
    WORLD_SIZE, TOWN, CLASSES, MONSTERS, ZONES, TITLES, GUILDS, CHAT_LINES, CHAT_CHANNELS, SHOP,
    expToNext, randomName
} from '../data.js';
import { Unit, Monster, Bot } from '../entities.js';
import { BOT_LOOKS } from '../textures.js';
import { Fx } from '../fx.js';
import { writeSave } from '../save.js';
import { TITLE_FONT } from '../ui.js';

function rand(min, max)
{
    return min + Math.random() * (max - min);
}

export class WorldScene extends Phaser.Scene
{
    constructor ()
    {
        super('World');
    }

    init (data)
    {
        this.saveData = data.save;
    }

    create ()
    {
        this.cls = CLASSES[this.saveData.cls] || CLASSES.kiem;
        this.obstacles = [];
        this.monsters = [];
        this.bots = [];
        this.npcs = [];
        this.projectiles = [];
        this.autoFight = false;
        this.townArea = { x: TOWN.x, y: TOWN.y, r: TOWN.r - 60 };

        this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
        this.cameras.main.setBackgroundColor('#2a2a14');

        this.buildWorld();
        this.fx = new Fx(this);
        this.spawnNpcs();
        this.spawnPlayer();
        this.spawnMonsters();
        this.spawnBots();
        this.setupInput();

        this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
        this.cameras.main.fadeIn(500, 0, 0, 0);

        this.scene.launch('UI', { world: this });
        this.scene.bringToTop('UI');

        this.time.addEvent({ delay: 20000, loop: true, callback: () => this.saveGame() });
        this.time.addEvent({ delay: 1000, loop: true, callback: () => this.regenTick() });
        this.time.addEvent({ delay: 120, loop: true, callback: () => this.cull() });
        this.cull();
        this.scheduleChat();

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            this.saveGame();
            window.render_game_to_text = undefined;
        });

        window.render_game_to_text = () => JSON.stringify(this.debugState());

        this.time.delayedCall(600, () =>
        {
            this.chat('Hệ thống', `Chào mừng ${this.player.displayName} đến với Đả Chiến Giang Hồ!`, '#f7d774', 'Hệ thống');
            this.chat('Hệ thống', 'Nhấn chuột trái để đi hoặc đánh quái. Chuột phải / phím 1–4 để ra chiêu. Z để tự động đánh.', '#f7d774', 'Hệ thống');
        });
    }

    // ───────────────────────── Dựng bản đồ ─────────────────────────

    buildWorld ()
    {
        this.scenery = [];
        this.add.tileSprite(0, 0, WORLD_SIZE, WORLD_SIZE, 'ground').setOrigin(0).setDepth(-10000);

        // đường đất nối thành với các bãi luyện công
        const roads = this.add.graphics().setDepth(-9000);

        for (const z of ZONES)
        {
            for (const [ w, c, a ] of [ [ 70, 0x6b5530, 0.55 ], [ 44, 0x8a6e40, 0.55 ] ])
            {
                roads.lineStyle(w, c, a);
                roads.beginPath();
                roads.moveTo(TOWN.x, TOWN.y);
                const mx = (TOWN.x + z.x) / 2 + (z.y - TOWN.y) * 0.12;
                const my = (TOWN.y + z.y) / 2 - (z.x - TOWN.x) * 0.12;
                const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(TOWN.x, TOWN.y), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(z.x, z.y));

                curve.getPoints(24).forEach(p => roads.lineTo(p.x, p.y));
                roads.strokePath();
            }
        }

        // quảng trường lát đá
        const plaza = 460;

        this.add.tileSprite(TOWN.x - plaza / 2, TOWN.y - plaza / 2, plaza, plaza, 'stone').setOrigin(0).setDepth(-8000);
        const border = this.add.graphics().setDepth(-7999);

        border.lineStyle(6, 0x3e382c, 1);
        border.strokeRect(TOWN.x - plaza / 2, TOWN.y - plaza / 2, plaza, plaza);

        // nhà cửa quanh quảng trường
        const houses = [
            [ TOWN.x - 300, TOWN.y - 230, 'house1' ], [ TOWN.x + 300, TOWN.y - 230, 'house2' ],
            [ TOWN.x - 330, TOWN.y + 140, 'house2' ], [ TOWN.x + 330, TOWN.y + 140, 'house1' ],
            [ TOWN.x, TOWN.y - 320, 'house2' ]
        ];

        for (const [ x, y, k ] of houses)
        {
            this.add.image(x, y + 100, k).setOrigin(0.5, 1).setDepth(y + 90);
            this.addObstacle(x - 60, y + 70, 50);
            this.addObstacle(x + 60, y + 70, 50);
            this.addObstacle(x, y + 70, 50);
        }

        for (const [ dx, dy ] of [ [ -230, -230 ], [ 230, -230 ], [ -230, 230 ], [ 230, 230 ], [ -110, 230 ], [ 110, 230 ] ])
        {
            this.add.image(TOWN.x + dx, TOWN.y + dy, 'lantern').setOrigin(0.5, 1).setDepth(TOWN.y + dy);
            this.addObstacle(TOWN.x + dx, TOWN.y + dy - 4, 8);
        }

        // cây, tre, đá — đặt theo bộ số ngẫu nhiên cố định để bản đồ luôn giống nhau
        const rng = new Phaser.Math.RandomDataGenerator([ 'dachien' ]);
        const blocked = (x, y, pad) =>
        {
            if (Phaser.Math.Distance.Between(x, y, TOWN.x, TOWN.y) < TOWN.r + 40 + pad)
            {
                return true;
            }

            return ZONES.some(z => Phaser.Math.Distance.Between(x, y, z.x, z.y) < z.r * 0.55 + pad);
        };

        const place = (key, x, y, r, scale = 1) =>
        {
            this.scenery.push(this.add.image(x, y, key).setOrigin(0.5, 0.97).setDepth(y).setScale(scale));
            this.addObstacle(x, y - 6, r * scale);
        };

        // viền rừng quanh mép bản đồ
        for (let i = 0; i < 150; i++)
        {
            const side = i % 4;
            const t = rng.frac() * WORLD_SIZE;
            const d = rng.between(20, 170);
            const x = side === 0 ? t : side === 1 ? WORLD_SIZE - d : side === 2 ? t : d;
            const y = side === 0 ? d + 60 : side === 1 ? t : side === 2 ? WORLD_SIZE - d : t;

            place(rng.pick([ 'tree1', 'tree2', 'tree1' ]), x, y, 22, rng.realInRange(0.9, 1.25));
        }

        for (let i = 0; i < 210; i++)
        {
            const x = rng.between(220, WORLD_SIZE - 220);
            const y = rng.between(260, WORLD_SIZE - 220);

            if (blocked(x, y, 40))
            {
                continue;
            }

            const east = x > 2000 && y < 2000;
            const west = x < 1200;
            const south = y > 2100;
            let key = rng.pick([ 'tree1', 'tree2' ]);

            if (east && rng.frac() < 0.6)
            {
                key = 'bamboo';
            }
            else if (south && rng.frac() < 0.5)
            {
                key = 'tree3';
            }
            else if (west && rng.frac() < 0.45)
            {
                key = 'rock';
            }

            place(key, x, y, key === 'rock' ? 30 : key === 'bamboo' ? 26 : 22, rng.realInRange(0.85, 1.2));
        }

        // bụi cỏ, hoa (không cản đường)
        for (let i = 0; i < 520; i++)
        {
            const x = rng.between(60, WORLD_SIZE - 60);
            const y = rng.between(60, WORLD_SIZE - 60);

            if (Math.abs(x - TOWN.x) < 240 && Math.abs(y - TOWN.y) < 240)
            {
                continue;
            }

            this.scenery.push(this.add.image(x, y, 'tuft').setOrigin(0.5, 1).setDepth(y - 30).setScale(rng.realInRange(0.7, 1.3)).setAlpha(0.95));
        }

        // biển tên khu vực
        for (const z of ZONES)
        {
            const lvl = MONSTERS[z.type];

            this.add.text(z.x, z.y - z.r * 0.62, `${z.name}\n(cấp ${lvl.minLv}–${lvl.maxLv})`, {
                fontFamily: TITLE_FONT, fontSize: '16px', fontStyle: 'bold', color: '#f3e2b0', stroke: '#000', strokeThickness: 4, align: 'center'
            }).setOrigin(0.5).setDepth(-5000).setAlpha(0.75);
        }

        this.add.text(TOWN.x, TOWN.y - TOWN.r - 90, 'THANH PHONG TRẤN', {
            fontFamily: TITLE_FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffe3a0', stroke: '#000', strokeThickness: 5
        }).setOrigin(0.5).setDepth(-5000).setAlpha(0.85);
    }

    // Ẩn những thứ ngoài màn hình để đỡ tốn công vẽ (máy yếu vẫn mượt).
    cull ()
    {
        const v = this.cameras.main.worldView;
        const pad = 260;
        const x0 = v.x - pad, x1 = v.right + pad, y0 = v.y - pad / 2, y1 = v.bottom + pad * 1.5;
        const inView = o => o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1;

        for (const o of this.scenery)
        {
            o.setVisible(inView(o));
        }

        for (const list of [ this.monsters, this.bots, this.npcs ])
        {
            for (const u of list)
            {
                u.setVisible(inView(u));
            }
        }
    }

    addObstacle (x, y, r)
    {
        this.obstacles.push({ x, y, r });
    }

    // Đẩy nhân vật ra khỏi chướng ngại vật và mép bản đồ.
    resolveCollision (x, y, radius)
    {
        for (const o of this.obstacles)
        {
            const dx = x - o.x;
            const dy = y - o.y;
            const min = o.r + radius;

            if (Math.abs(dx) < min && Math.abs(dy) < min)
            {
                const d = Math.hypot(dx, dy) || 0.01;

                if (d < min)
                {
                    x = o.x + (dx / d) * min;
                    y = o.y + (dy / d) * min;
                }
            }
        }

        return [ Phaser.Math.Clamp(x, 40, WORLD_SIZE - 40), Phaser.Math.Clamp(y, 80, WORLD_SIZE - 30) ];
    }

    // ───────────────────────── Sinh nhân vật ─────────────────────────

    spawnNpcs ()
    {
        const x = TOWN.x + 130;
        const y = TOWN.y - 60;

        this.add.image(x, y + 6, 'stall').setOrigin(0.5, 1).setDepth(y - 2);
        const npc = new Unit(this, x, y + 22, {
            kind: 'npc', tex: 'npc_shop', name: 'Lão Dược Sư', nameColor: '#8fe9ff', subtitle: '[ Dược Điếm ]', subColor: '#9dff9d', radius: 10
        });

        npc.isShop = true;
        npc.faceTo(x - 100);
        this.npcs.push(npc);
        this.addObstacle(x, y + 10, 40);
    }

    spawnPlayer ()
    {
        const s = this.saveData;
        const cls = this.cls;

        this.player = new Unit(this, TOWN.x, TOWN.y + 60, {
            kind: 'player',
            tex: 'hero_' + cls.id,
            name: s.name,
            nameColor: '#ffe14a',
            subtitle: cls.name,
            subColor: '#9fd8ff',
            speed: cls.speed
        });
        this.level = s.level;
        this.exp = s.exp;
        this.gold = s.gold;
        this.potions = { hp: s.hpPot, mp: s.mpPot };
        this.applyStats(true);
        this.player.basic = cls.basic;
        this.player.skills = cls.skills;
    }

    applyStats (refill)
    {
        const c = this.cls;
        const L = this.level;
        const p = this.player;

        p.level = L;
        p.maxHp = Math.round(c.baseHp + c.hpGrow * (L - 1));
        p.maxMp = Math.round(c.baseMp + c.mpGrow * (L - 1));
        p.atk = c.atk + c.atkGrow * (L - 1);
        p.def = c.def + c.defGrow * (L - 1);

        if (refill)
        {
            p.hp = p.maxHp;
            p.mp = p.maxMp;
        }

        p.drawHpBar();
    }

    spawnMonsters ()
    {
        for (const zone of ZONES)
        {
            for (let i = 0; i < zone.count; i++)
            {
                this.spawnMonster(zone);
            }
        }
    }

    spawnMonster (zone)
    {
        const def = MONSTERS[zone.type];
        const a = Math.random() * Math.PI * 2;
        const r = def.boss ? 0 : Math.sqrt(Math.random()) * zone.r * 0.85;
        const [ x, y ] = this.resolveCollision(zone.x + Math.cos(a) * r, zone.y + Math.sin(a) * r, 18);
        const level = Phaser.Math.Between(def.minLv, def.maxLv);
        const m = new Monster(this, def, zone, level, x, y);

        m.setAlpha(0);
        this.tweens.add({ targets: m, alpha: 1, duration: 500 });
        this.monsters.push(m);

        return m;
    }

    spawnBots ()
    {
        const zoneByLevel = lv => ZONES.filter(z => !MONSTERS[z.type].boss && MONSTERS[z.type].minLv <= lv + 1).pop();
        const colors = [ '#ffffff', '#9dff9d', '#8fe9ff', '#ffb0f0', '#ffd27a' ];

        for (let i = 0; i < 26; i++)
        {
            const inTown = i < 6;
            const level = inTown ? Phaser.Math.Between(5, 40) : Phaser.Math.Between(1, 18);
            const zone = inTown ? null : zoneByLevel(level);
            const lookIdx = i % BOT_LOOKS.length;
            const look = BOT_LOOKS[lookIdx];
            const guild = Phaser.Utils.Array.GetRandom(GUILDS);
            const title = TITLES[Math.min(TITLES.length - 1, Math.floor(level / 7))];
            const area = zone || this.townArea;
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * area.r * 0.8;
            const [ x, y ] = this.resolveCollision(area.x + Math.cos(a) * r, area.y + Math.sin(a) * r, 14);

            const bot = new Bot(this, {
                x, y,
                tex: 'bot_' + lookIdx,
                name: randomName(),
                nameColor: Phaser.Utils.Array.GetRandom(colors),
                level,
                zone,
                ranged: look.weapon === 'fan',
                skillColor: look.trim,
                subtitle: guild ? `[${guild}] ${title}` : title,
                subColor: guild ? '#9dff9d' : '#f2d16b'
            });

            this.bots.push(bot);
        }
    }

    // ───────────────────────── Điều khiển ─────────────────────────

    setupInput ()
    {
        const kb = this.input.keyboard;

        this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false);
        kb.addCapture('TAB,SPACE');

        const keyEvent = Phaser.Input.Keyboard.Events.KEY_DOWN;
        const bind = (key, fn) => kb.on(keyEvent + key, fn);

        bind('ONE', () => this.useSkill(0));
        bind('TWO', () => this.useSkill(1));
        bind('THREE', () => this.useSkill(2));
        bind('FOUR', () => this.useSkill(3));
        bind('FIVE', () => this.usePotion('hp'));
        bind('SIX', () => this.usePotion('mp'));
        bind('Z', () => this.toggleAuto());
        bind('TAB', (e) =>
        {
            e.preventDefault?.();
            this.targetNearest();
        });
        bind('SPACE', () => this.targetNearest());

        this.rightSkill = 0;

        this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer) =>
        {
            if (this.uiBlocks(pointer))
            {
                return;
            }

            if (pointer.rightButtonDown())
            {
                this.useSkill(this.rightSkill, { x: pointer.worldX, y: pointer.worldY });

                return;
            }

            this.handleLeftClick(pointer.worldX, pointer.worldY);
            this.holdMove = true;
        });

        this.input.on(Phaser.Input.Events.POINTER_UP, () =>
        {
            this.holdMove = false;
        });

        this.input.on(Phaser.Input.Events.POINTER_WHEEL, (pointer, over, dx, dy) =>
        {
            const cam = this.cameras.main;

            cam.setZoom(Phaser.Math.Clamp(cam.zoom - dy * 0.001, 0.7, 1.4));
        });
    }

    uiBlocks (pointer)
    {
        const ui = this.scene.get('UI');

        return ui?.isPointerOverUI?.(pointer.x, pointer.y);
    }

    unitAt (x, y)
    {
        let best = null;
        let bestD = 46;

        for (const list of [ this.monsters, this.npcs ])
        {
            for (const u of list)
            {
                if (!u.alive)
                {
                    continue;
                }

                const s = u.isBoss ? 2 : 1;
                const d = Phaser.Math.Distance.Between(x, y, u.x, u.y - 22 * s);

                if (d < bestD * s)
                {
                    best = u;
                    bestD = d / s;
                }
            }
        }

        return best;
    }

    handleLeftClick (x, y)
    {
        const p = this.player;

        if (!p.alive)
        {
            return;
        }

        const u = this.unitAt(x, y);

        if (u && u.kind === 'npc')
        {
            p.target = null;
            p.interact = u;
            p.dest = { x: u.x, y: u.y + 30 };

            return;
        }

        if (u && u.kind === 'monster')
        {
            this.setTarget(u);
            p.dest = null;
            p.chasing = true;

            return;
        }

        p.interact = null;
        p.chasing = false;
        p.pendingSkill = null;
        p.dest = { x, y };
        this.fx.clickMarker(x, y);
    }

    setTarget (u)
    {
        this.player.target = u;
        this.events.emit('target', u);
    }

    targetNearest ()
    {
        const m = this.findNearestMonster(this.player.x, this.player.y, 600);

        if (m)
        {
            this.setTarget(m);
            this.player.chasing = true;
        }
    }

    toggleAuto ()
    {
        this.autoFight = !this.autoFight;
        this.events.emit('auto', this.autoFight);
        this.chat('Hệ thống', this.autoFight ? 'Bật tự động đánh quái.' : 'Tắt tự động đánh quái.', '#f7d774', 'Hệ thống');
    }

    walkTo (x, y)
    {
        const p = this.player;

        p.target = null;
        p.chasing = false;
        p.interact = null;
        p.dest = { x, y };
        this.events.emit('target', null);
    }

    // ───────────────────────── Vòng lặp ─────────────────────────

    update (time, deltaMs)
    {
        const dt = Math.min(deltaMs, 50) / 1000;

        this.updatePlayer(dt, time);

        for (const m of this.monsters)
        {
            m.aiUpdate(dt, time);
            m.updateVisual();
        }

        for (const b of this.bots)
        {
            b.aiUpdate(dt, time);
            b.updateVisual();
        }

        for (const n of this.npcs)
        {
            n.updateVisual();
        }

        this.updateProjectiles(dt);
        this.player.updateVisual();
    }

    updatePlayer (dt, time)
    {
        const p = this.player;

        if (!p.alive)
        {
            p.moving = false;

            return;
        }

        // Bàn phím WASD / mũi tên
        const k = this.keys;
        let kx = 0, ky = 0;

        if (k.A.isDown || k.LEFT.isDown) { kx -= 1; }
        if (k.D.isDown || k.RIGHT.isDown) { kx += 1; }
        if (k.W.isDown || k.UP.isDown) { ky -= 1; }
        if (k.S.isDown || k.DOWN.isDown) { ky += 1; }

        if (kx || ky)
        {
            p.chasing = false;
            p.pendingSkill = null;
            p.interact = null;
            p.dest = null;
            p.moveToward(p.x + kx * 100, p.y + ky * 100, dt, 0);

            return;
        }

        // Giữ chuột để đi theo con trỏ
        const ptr = this.input.activePointer;

        if (this.holdMove && ptr.isDown && !ptr.rightButtonDown() && !p.chasing && !p.interact)
        {
            ptr.updateWorldPoint(this.cameras.main);
            p.dest = { x: ptr.worldX, y: ptr.worldY };
        }

        if (p.target && !p.target.alive)
        {
            p.target = null;
            p.chasing = false;
            this.events.emit('target', null);
        }

        if (this.autoFight)
        {
            this.autoBrain(time);
        }

        // Chiêu đang chờ vì mục tiêu ở xa
        if (p.pendingSkill !== null && p.pendingSkill !== undefined && p.target)
        {
            const skill = p.skills[p.pendingSkill];
            const range = skill.range || 80;
            const d = Phaser.Math.Distance.Between(p.x, p.y, p.target.x, p.target.y);

            if (d > range)
            {
                p.moveToward(p.target.x, p.target.y, dt, range - 10);

                return;
            }

            const idx = p.pendingSkill;

            p.pendingSkill = null;
            this.useSkill(idx);
        }

        if (p.interact)
        {
            const n = p.interact;

            if (Phaser.Math.Distance.Between(p.x, p.y, n.x, n.y) < 90)
            {
                p.interact = null;
                p.dest = null;
                p.moving = false;
                p.faceTo(n.x);
                this.events.emit('openShop');

                return;
            }
        }

        if (p.chasing && p.target)
        {
            const t = p.target;
            const range = p.basic.range;
            const d = Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y);

            if (d > range)
            {
                p.moveToward(t.x, t.y, dt, range - 10);
            }
            else
            {
                p.moving = false;
                p.faceTo(t.x);

                if (time >= p.nextAttack && time >= p.stunUntil)
                {
                    p.nextAttack = time + p.basic.cd;
                    this.castSkill(p, p.basic, t, { x: t.x, y: t.y });
                }
            }

            return;
        }

        if (p.dest)
        {
            if (p.moveToward(p.dest.x, p.dest.y, dt, 4))
            {
                p.dest = null;
            }
        }
        else
        {
            p.moving = false;
        }
    }

    autoBrain (time)
    {
        const p = this.player;

        if (p.hp < p.maxHp * 0.45)
        {
            this.usePotion('hp', true);
        }

        if (p.mp < p.maxMp * 0.25)
        {
            this.usePotion('mp', true);
        }

        if (!p.target || !p.target.alive)
        {
            const m = this.findNearestMonster(p.x, p.y, 520);

            if (m)
            {
                this.setTarget(m);
                p.chasing = true;
                p.dest = null;
            }
            else if (!p.dest)
            {
                // Không có quái gần: tự đi tới bãi luyện công hợp cấp.
                const zone = ZONES.filter(z => !MONSTERS[z.type].boss && MONSTERS[z.type].minLv <= this.level + 1).pop() || ZONES[0];
                const a = Math.random() * Math.PI * 2;

                p.dest = { x: zone.x + Math.cos(a) * zone.r * 0.4, y: zone.y + Math.sin(a) * zone.r * 0.4 };
            }

            return;
        }

        p.chasing = true;

        if (p.pendingSkill !== null && p.pendingSkill !== undefined)
        {
            return;
        }

        // Dùng chiêu đã hồi xong (trừ chiêu hồi máu khi máu còn nhiều)
        for (let i = 0; i < p.skills.length; i++)
        {
            const s = p.skills[i];

            if (s.type === 'heal' && p.hp > p.maxHp * 0.6)
            {
                continue;
            }

            if ((p.cooldowns[i] || 0) <= time && p.mp >= s.mp)
            {
                this.useSkill(i, null, true);

                return;
            }
        }
    }

    // ───────────────────────── Chiêu thức ─────────────────────────

    useSkill (idx, point = null, silent = false)
    {
        const p = this.player;
        const skill = p.skills[idx];
        const now = this.time.now;

        if (!p.alive || !skill)
        {
            return;
        }

        if ((p.cooldowns[idx] || 0) > now)
        {
            return;
        }

        if (p.mp < skill.mp)
        {
            if (!silent)
            {
                this.fx.floatText(p.x, p.y - 80, 'Không đủ nội lực', '#8fc8ff', 15);
            }

            return;
        }

        const needsTarget = skill.type === 'dash';
        let target = p.target && p.target.alive ? p.target : null;

        if (!target && (needsTarget || !point))
        {
            target = this.findNearestMonster(p.x, p.y, (skill.range || 200) + 40);

            if (target)
            {
                this.setTarget(target);
            }
        }

        if (needsTarget && !target)
        {
            if (!silent)
            {
                this.fx.floatText(p.x, p.y - 80, 'Chưa có mục tiêu', '#ffb0a0', 15);
            }

            return;
        }

        // Mục tiêu ngoài tầm: đi tới gần rồi mới ra chiêu.
        if (target && skill.range && (skill.type === 'dash' || skill.type === 'aoeTarget' || !point))
        {
            const d = Phaser.Math.Distance.Between(p.x, p.y, target.x, target.y);

            if (d > skill.range && skill.type !== 'projectile')
            {
                p.pendingSkill = idx;
                p.chasing = false;

                return;
            }
        }

        const aim = target ? { x: target.x, y: target.y - 10 } : point || { x: p.x + p.facing * 100, y: p.y };

        p.mp -= skill.mp;
        p.cooldowns[idx] = now + skill.cd;
        this.castSkill(p, skill, target, aim);
        this.events.emit('skillUsed', idx);
    }

    castSkill (caster, skill, target, aim)
    {
        const now = this.time.now;
        const isPlayer = caster === this.player;

        caster.playAttack(aim.x);

        if (isPlayer && skill.mp)
        {
            this.fx.skillName(caster, skill.name, skill.color);
        }

        switch (skill.type)
        {
            case 'melee':
            {
                const ang = Phaser.Math.Angle.Between(caster.x, caster.y - 20, target.x, target.y - 20);

                this.fx.slash(caster.x + Math.cos(ang) * 30, caster.y - 22 + Math.sin(ang) * 20, ang, skill.color);

                if (target)
                {
                    this.hitUnit(caster, target, skill.mult);
                }

                break;
            }
            case 'projectile':
            {
                const base = Phaser.Math.Angle.Between(caster.x, caster.y - 24, aim.x, aim.y);
                const count = skill.count || 1;
                const spread = skill.spread || 0;

                for (let i = 0; i < count; i++)
                {
                    const off = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread * 2;

                    this.spawnProjectile(caster, base + off, skill, count === 1 ? target : null);
                }

                break;
            }
            case 'aoeSelf':
            {
                this.fx.whirl(caster.x, caster.y, skill.color, skill.radius, isPlayer);

                for (const m of this.monsters)
                {
                    if (m.alive && Phaser.Math.Distance.Between(caster.x, caster.y, m.x, m.y) <= skill.radius)
                    {
                        this.hitUnit(caster, m, skill.mult);

                        if (skill.slow)
                        {
                            m.slowUntil = now + skill.slowMs;
                            m.slowFactor = skill.slow;
                            m.sprite.setTint(0x9fe8ff);
                            this.time.delayedCall(skill.slowMs, () => m.alive && m.sprite.clearTint());
                        }
                    }
                }

                if (isPlayer)
                {
                    this.cameras.main.shake(120, 0.004);
                }

                break;
            }
            case 'aoeTarget':
            {
                let { x, y } = aim;
                const d = Phaser.Math.Distance.Between(caster.x, caster.y, x, y);

                if (d > skill.range)
                {
                    const a = Phaser.Math.Angle.Between(caster.x, caster.y, x, y);

                    x = caster.x + Math.cos(a) * skill.range;
                    y = caster.y + Math.sin(a) * skill.range;
                }

                y += 10;
                this.fx.telegraph(x, y, skill.color, skill.radius, skill.delay);
                this.time.delayedCall(skill.delay, () =>
                {
                    if (skill.icon === 'thunder')
                    {
                        for (let i = 0; i < 4; i++)
                        {
                            this.fx.lightning(x + rand(-skill.radius * 0.6, skill.radius * 0.6), y + rand(-skill.radius * 0.3, skill.radius * 0.3), skill.color);
                        }
                    }
                    else
                    {
                        this.fx.slam(x, y, skill.color, skill.radius);
                    }

                    if (isPlayer)
                    {
                        this.cameras.main.shake(180, 0.007);

                        if (skill.icon === 'thunder')
                        {
                            this.cameras.main.flash(90, 190, 200, 255);
                        }
                    }

                    for (const m of this.monsters)
                    {
                        if (m.alive && Phaser.Math.Distance.Between(x, y, m.x, m.y) <= skill.radius)
                        {
                            this.hitUnit(caster, m, skill.mult);

                            if (skill.stun)
                            {
                                m.stunUntil = this.time.now + skill.stun;
                            }
                        }
                    }
                });
                break;
            }
            case 'dash':
            {
                const a = Phaser.Math.Angle.Between(target.x, target.y, caster.x, caster.y);
                const tx = target.x + Math.cos(a) * 40;
                const ty = target.y + Math.sin(a) * 20;

                // bóng mờ dọc đường lướt
                for (let i = 0; i < 4; i++)
                {
                    const ghost = this.add.image(Phaser.Math.Linear(caster.x, tx, i / 4), Phaser.Math.Linear(caster.y, ty, i / 4), caster.texKey, 'attack')
                        .setOrigin(0.5, 0.91).setScale(caster.sprite.scaleX, caster.sprite.scaleY).setFlipX(caster.facing < 0).setAlpha(0.45).setTint(skill.color).setDepth(caster.y);

                    this.tweens.add({ targets: ghost, alpha: 0, duration: 300 + i * 60, onComplete: () => ghost.destroy() });
                }

                const [ nx, ny ] = this.resolveCollision(tx, ty, caster.radius);

                caster.setPosition(nx, ny);
                caster.faceTo(target.x);
                caster.dest = null;
                this.fx.slash(target.x, target.y - 25, 0, skill.color, 1.4);
                this.fx.slash(target.x, target.y - 25, Math.PI, skill.color, 1.2);
                this.hitUnit(caster, target, skill.mult);

                if (isPlayer)
                {
                    this.cameras.main.shake(140, 0.006);
                    caster.chasing = true;
                }

                break;
            }
            case 'heal':
            {
                const amount = Math.round(caster.maxHp * skill.heal);

                caster.hp = Math.min(caster.maxHp, caster.hp + amount);
                this.fx.healBurst(caster.x, caster.y, skill.color, isPlayer);
                this.fx.damageNumber(caster.x, caster.y - 70, amount, { color: '#7dff8a', prefix: '+' });

                if (skill.buffDef)
                {
                    caster.buffDefUntil = now + skill.buffMs;
                    caster.buffDefMult = skill.buffDef;
                    this.fx.floatText(caster.x, caster.y - 95, 'Phòng thủ tăng!', '#ffe066', 15);

                    if (isPlayer)
                    {
                        this.fx.aura(caster, 0xffc040, Math.min(skill.buffMs, 2500));
                    }
                }

                caster.drawHpBar();
                break;
            }
            default:
                break;
        }
    }

    spawnProjectile (caster, angle, skill, homing)
    {
        const img = this.add.image(caster.x, caster.y - 26, 'bolt').setTint(skill.color).setBlendMode(Phaser.BlendModes.ADD)
            .setRotation(angle).setDepth(100000).setScale(skill.count > 1 ? 0.8 : 1);
        const glow = this.add.image(caster.x, caster.y - 26, 'glow').setTint(skill.color).setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.55).setDepth(99999).setAlpha(0.85);

        this.projectiles.push({
            img, glow, caster, skill, homing,
            vx: Math.cos(angle) * skill.speed,
            vy: Math.sin(angle) * skill.speed,
            life: (skill.range + 60) / skill.speed,
            hit: new Set()
        });
    }

    updateProjectiles (dt)
    {
        for (let i = this.projectiles.length - 1; i >= 0; i--)
        {
            const pr = this.projectiles[i];

            if (pr.homing && pr.homing.alive)
            {
                const a = Phaser.Math.Angle.Between(pr.img.x, pr.img.y, pr.homing.x, pr.homing.y - 20);

                pr.vx = Math.cos(a) * pr.skill.speed;
                pr.vy = Math.sin(a) * pr.skill.speed;
                pr.img.setRotation(a);
            }

            pr.img.x += pr.vx * dt;
            pr.img.y += pr.vy * dt;
            pr.glow.setPosition(pr.img.x, pr.img.y);

            if (pr.caster === this.player && Math.random() < 0.5)
            {
                this.fx.emberBurst(pr.img.x, pr.img.y, pr.skill.color, 1);
            }
            pr.life -= dt;

            let done = pr.life <= 0;
            const targets = pr.caster.kind === 'monster' ? [ this.player ] : this.monsters;

            for (const m of targets)
            {
                if (!m.alive || pr.hit.has(m))
                {
                    continue;
                }

                if (Phaser.Math.Distance.Between(pr.img.x, pr.img.y, m.x, m.y - 22) < 26 + m.radius)
                {
                    pr.hit.add(m);
                    this.fx.burst(pr.img.x, pr.img.y, pr.skill.color, 10);

                    if (pr.caster === this.player)
                    {
                        this.fx.blast(pr.img.x, pr.img.y, pr.skill.color, 0.45);
                    }
                    this.hitUnit(pr.caster, m, pr.skill.mult);

                    if (!pr.skill.pierce)
                    {
                        done = true;
                        break;
                    }
                }
            }

            if (done)
            {
                pr.img.destroy();
                pr.glow.destroy();
                this.projectiles.splice(i, 1);
            }
        }
    }

    // ───────────────────────── Sát thương ─────────────────────────

    calcDamage (atk, mult, def)
    {
        const crit = Math.random() < 0.12;
        let dmg = atk * mult * rand(0.88, 1.12) * (100 / (100 + def * 4));

        if (crit)
        {
            dmg *= 1.6;
        }

        return { dmg: Math.max(1, Math.round(dmg)), crit };
    }

    hitUnit (attacker, victim, mult)
    {
        if (!victim.alive)
        {
            return;
        }

        const { dmg, crit } = this.calcDamage(attacker.atk, mult, victim.defense);

        victim.hp -= dmg;
        victim.flash();
        victim.drawHpBar();

        const fromPlayer = attacker === this.player;

        if (fromPlayer || victim === this.player || Phaser.Math.Distance.Between(victim.x, victim.y, this.player.x, this.player.y) < 500)
        {
            this.fx.damageNumber(victim.x, victim.y - 60 * (victim.isBoss ? 1.8 : 1), dmg, {
                crit,
                color: victim === this.player ? '#ff5a4a' : fromPlayer ? '#ffffff' : '#d8d8d8'
            });
        }

        if (crit && fromPlayer)
        {
            this.cameras.main.shake(90, 0.003);
        }

        if (victim.kind === 'monster')
        {
            victim.lastHitBy = attacker;

            if (!victim.target || (fromPlayer && Math.random() < 0.5))
            {
                victim.target = attacker;
                victim.returning = false;
            }
        }

        // giật lùi nhẹ
        if (victim.kind === 'monster' && !victim.isBoss)
        {
            const a = Phaser.Math.Angle.Between(attacker.x, attacker.y, victim.x, victim.y);
            const [ nx, ny ] = this.resolveCollision(victim.x + Math.cos(a) * 6, victim.y + Math.sin(a) * 6, victim.radius);

            victim.setPosition(nx, ny);
        }

        if (victim.hp <= 0)
        {
            this.killUnit(victim, attacker);
        }
    }

    monsterHit (monster, victim)
    {
        if (!victim.alive)
        {
            return;
        }

        const ang = Phaser.Math.Angle.Between(monster.x, monster.y, victim.x, victim.y);

        this.fx.slash(victim.x - Math.cos(ang) * 10, victim.y - 25, ang, monster.isBoss ? 0xff4a8a : 0xffaaaa, monster.isBoss ? 1.3 : 0.8);
        this.hitUnit(monster, victim, 1);

        if (monster.isBoss && Math.random() < 0.25)
        {
            // Hắc Hổ Vương gầm: sát thương lan quanh
            this.fx.ring(monster.x, monster.y, 0xff3a6a, 160, 500);
            this.fx.floatText(monster.x, monster.y - 140, 'GẦM!!', '#ff5a8a', 22);

            for (const u of [ this.player, ...this.bots ])
            {
                if (u.alive && u !== victim && Phaser.Math.Distance.Between(monster.x, monster.y, u.x, u.y) < 160)
                {
                    this.hitUnit(monster, u, 0.7);
                }
            }
        }
    }

    botHit (bot, monster)
    {
        if (bot.ranged)
        {
            this.spawnProjectile(bot, Phaser.Math.Angle.Between(bot.x, bot.y - 24, monster.x, monster.y - 20), {
                mult: 1, speed: 480, range: 300, color: bot.skillColor, count: 1
            }, monster);
        }
        else
        {
            const roll = Math.random();

            if (roll < 0.18)
            {
                this.fx.whirl(bot.x, bot.y, bot.skillColor, 100);

                for (const m of this.monsters)
                {
                    if (m.alive && Phaser.Math.Distance.Between(bot.x, bot.y, m.x, m.y) < 100)
                    {
                        this.hitUnit(bot, m, 1.3);
                    }
                }
            }
            else
            {
                const ang = Phaser.Math.Angle.Between(bot.x, bot.y, monster.x, monster.y);

                this.fx.slash(bot.x + Math.cos(ang) * 26, bot.y - 22, ang, bot.skillColor, 0.9);
                this.hitUnit(bot, monster, 1);
            }
        }
    }

    killUnit (unit, killer)
    {
        unit.alive = false;
        unit.hp = 0;
        unit.moving = false;
        unit.target = null;
        unit.drawHpBar();

        if (unit === this.player)
        {
            this.onPlayerDeath();

            return;
        }

        if (unit.kind === 'bot')
        {
            this.tweens.add({ targets: unit, alpha: 0, duration: 800 });
            this.time.delayedCall(8000, () =>
            {
                const [ x, y ] = this.resolveCollision(TOWN.x + rand(-120, 120), TOWN.y + rand(-80, 120), 14);

                unit.setPosition(x, y);
                unit.hp = unit.maxHp;
                unit.alive = true;
                unit.setAlpha(1);
                unit.drawHpBar();
            });

            return;
        }

        // Quái chết
        this.fx.burst(unit.x, unit.y - 20, 0xffe0a0, 18);
        this.tweens.add({ targets: unit, alpha: 0, y: unit.y + 6, duration: 700, delay: 200 });

        if (killer === this.player || (unit.isBoss && Phaser.Math.Distance.Between(unit.x, unit.y, this.player.x, this.player.y) < 500))
        {
            this.rewardPlayer(unit);
        }

        if (unit.isBoss)
        {
            const who = killer === this.player ? this.player.displayName : (killer?.displayName || 'Một hiệp khách');

            this.chat('Thế giới', `${who} đã hạ gục ${unit.def0.name}! Cả giang hồ chấn động!`, '#ff9af0', 'Hệ thống');
        }

        const zone = unit.zone;
        const delay = unit.def0.respawn || rand(6000, 11000);

        this.time.delayedCall(delay, () =>
        {
            Phaser.Utils.Array.Remove(this.monsters, unit);

            if (this.player.target === unit)
            {
                this.player.target = null;
            }

            unit.destroy();
            const m = this.spawnMonster(zone);

            if (m.isBoss)
            {
                this.chat('Thế giới', `${m.def0.name} đã xuất hiện tại Hang Hắc Hổ!`, '#ff9af0', 'Hệ thống');
            }
        });
    }

    rewardPlayer (monster)
    {
        const p = this.player;
        const lvDiff = monster.level - this.level;
        const factor = Phaser.Math.Clamp(1 + lvDiff * 0.12, 0.2, 1.6);
        const exp = Math.max(1, Math.round(monster.expValue * factor));
        const gold = Phaser.Math.Between(monster.gold[0], monster.gold[1]);

        this.gainExp(exp);
        this.fx.floatText(monster.x, monster.y - 70, `+${exp} kinh nghiệm`, '#c8a8ff', 15);

        // Đồng vàng bay về người chơi
        for (let i = 0; i < Math.min(6, 1 + Math.floor(gold / 4)); i++)
        {
            const c = this.add.image(monster.x, monster.y - 10, 'coin').setDepth(100001);

            this.tweens.chain({
                targets: c,
                tweens: [
                    { x: monster.x + rand(-40, 40), y: monster.y - rand(20, 60), duration: 260, ease: 'Quad.easeOut' },
                    { x: { getEnd: () => p.x }, y: { getEnd: () => p.y - 30 }, duration: 380, delay: 200 + i * 40, ease: 'Quad.easeIn' }
                ],
                onComplete: () => c.destroy()
            });
        }

        this.gold += gold;

        // Rơi bình thuốc
        if (Math.random() < 0.18)
        {
            const type = Math.random() < 0.55 ? 'hp' : 'mp';

            this.potions[type] += 1;
            this.chat('Hệ thống', `Nhặt được 1 ${SHOP[type].name}.`, '#9dff9d', 'Hệ thống');
        }

        if (monster.isBoss)
        {
            this.potions.hp += 5;
            this.potions.mp += 5;
            this.chat('Hệ thống', `Phần thưởng hạ boss: ${gold} lượng bạc, 5 ${SHOP.hp.name}, 5 ${SHOP.mp.name}!`, '#ffe14a', 'Hệ thống');
        }
    }

    gainExp (amount)
    {
        this.exp += amount;
        let leveled = false;

        while (this.exp >= expToNext(this.level) && this.level < 99)
        {
            this.exp -= expToNext(this.level);
            this.level += 1;
            leveled = true;
        }

        if (leveled)
        {
            this.applyStats(true);
            this.fx.levelUp(this.player);
            this.chat('Hệ thống', `Chúc mừng! Bạn đã đạt cấp ${this.level}.`, '#ffe14a', 'Hệ thống');
            this.saveGame();
        }
    }

    onPlayerDeath ()
    {
        const p = this.player;
        const lost = Math.floor(this.gold * 0.1);

        this.gold -= lost;
        p.sprite.setTint(0x666666);
        p.sprite.setRotation(p.facing * -1.4);
        this.autoFight = false;
        this.events.emit('auto', false);
        this.events.emit('dead', true);
        this.chat('Hệ thống', `Bạn đã trọng thương, mất ${lost} lượng bạc. Sẽ hồi sinh ở Thanh Phong Trấn.`, '#ff8a7a', 'Hệ thống');

        for (const m of this.monsters)
        {
            if (m.target === p)
            {
                m.target = null;
                m.returning = true;
            }
        }

        this.time.delayedCall(3500, () =>
        {
            p.setPosition(TOWN.x, TOWN.y + 60);
            p.sprite.clearTint();
            p.sprite.setRotation(0);
            p.alive = true;
            p.hp = p.maxHp;
            p.mp = p.maxMp;
            p.target = null;
            p.dest = null;
            p.chasing = false;
            p.drawHpBar();
            this.events.emit('dead', false);
            this.events.emit('target', null);
            this.fx.healBurst(p.x, p.y, 0xffffff);
        });
    }

    regenTick ()
    {
        const p = this.player;

        if (!p.alive)
        {
            return;
        }

        const inTown = Phaser.Math.Distance.Between(p.x, p.y, TOWN.x, TOWN.y) < TOWN.r;
        const mul = inTown ? 4 : 1;

        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.01 * mul);
        p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.02 * mul);
        p.drawHpBar();

        for (const b of this.bots)
        {
            if (b.alive && !b.target)
            {
                b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.03);
                b.drawHpBar();
            }
        }
    }

    // ───────────────────────── Vật phẩm ─────────────────────────

    usePotion (type, silent = false)
    {
        const p = this.player;
        const now = this.time.now;

        this.potionCd = this.potionCd || { hp: 0, mp: 0 };

        if (!p.alive || this.potionCd[type] > now)
        {
            return;
        }

        if (this.potions[type] <= 0)
        {
            if (!silent)
            {
                this.fx.floatText(p.x, p.y - 80, `Hết ${SHOP[type].name}`, '#ffb0a0', 15);
            }

            return;
        }

        if (type === 'hp' && p.hp >= p.maxHp)
        {
            return;
        }

        if (type === 'mp' && p.mp >= p.maxMp)
        {
            return;
        }

        this.potions[type] -= 1;
        this.potionCd[type] = now + 1500;

        if (type === 'hp')
        {
            const amt = Math.round(p.maxHp * SHOP.hp.heal);

            p.hp = Math.min(p.maxHp, p.hp + amt);
            this.fx.healBurst(p.x, p.y, 0xff7a7a);
            this.fx.damageNumber(p.x, p.y - 70, amt, { color: '#7dff8a', prefix: '+' });
        }
        else
        {
            const amt = Math.round(p.maxMp * SHOP.mp.heal);

            p.mp = Math.min(p.maxMp, p.mp + amt);
            this.fx.healBurst(p.x, p.y, 0x7ab0ff);
        }

        p.drawHpBar();
        this.events.emit('potionUsed', type);
    }

    buy (type, qty)
    {
        const cost = SHOP[type].price * qty;

        if (this.gold < cost)
        {
            this.chat('Hệ thống', 'Không đủ lượng bạc.', '#ff8a7a', 'Hệ thống');

            return false;
        }

        this.gold -= cost;
        this.potions[type] += qty;
        this.chat('Hệ thống', `Mua ${qty} ${SHOP[type].name} (-${cost} lượng).`, '#9dff9d', 'Hệ thống');
        this.saveGame();

        return true;
    }

    // ───────────────────────── Tìm kiếm ─────────────────────────

    findNearestMonster (x, y, maxDist)
    {
        let best = null;
        let bestD = maxDist;

        for (const m of this.monsters)
        {
            if (!m.alive || m.returning)
            {
                continue;
            }

            const d = Phaser.Math.Distance.Between(x, y, m.x, m.y);

            if (d < bestD)
            {
                best = m;
                bestD = d;
            }
        }

        return best;
    }

    findNearestHero (x, y, maxDist)
    {
        let best = null;
        let bestD = maxDist;

        for (const u of [ this.player, ...this.bots ])
        {
            if (!u.alive || u.alpha < 0.5)
            {
                continue;
            }

            const d = Phaser.Math.Distance.Between(x, y, u.x, u.y);

            if (d < bestD)
            {
                best = u;
                bestD = d;
            }
        }

        return best;
    }

    findMonsterForBot (bot)
    {
        let best = null;
        let bestD = bot.zone.r + 150;

        for (const m of this.monsters)
        {
            if (!m.alive || m.returning || m.isBoss || m.zone !== bot.zone)
            {
                continue;
            }

            // tránh tranh quái của người chơi
            if (this.player.target === m)
            {
                continue;
            }

            const d = Phaser.Math.Distance.Between(bot.x, bot.y, m.x, m.y);

            if (d < bestD)
            {
                best = m;
                bestD = d;
            }
        }

        return best;
    }

    // ───────────────────────── Trò chuyện ─────────────────────────

    chat (channel, text, color = '#ffffff', from = null)
    {
        this.events.emit('chat', { channel, text, color, from });
    }

    scheduleChat ()
    {
        this.time.delayedCall(rand(3500, 8000), () =>
        {
            const bot = Phaser.Utils.Array.GetRandom(this.bots);
            const ch = Phaser.Utils.Array.GetRandom(CHAT_CHANNELS);

            if (bot)
            {
                this.chat(ch.name, Phaser.Utils.Array.GetRandom(CHAT_LINES), ch.color, bot.displayName);
            }

            this.scheduleChat();
        });
    }

    // ───────────────────────── Lưu game ─────────────────────────

    saveGame ()
    {
        if (!this.player)
        {
            return;
        }

        writeSave({
            name: this.player.displayName,
            cls: this.cls.id,
            level: this.level,
            exp: this.exp,
            gold: this.gold,
            hpPot: this.potions.hp,
            mpPot: this.potions.mp
        });
    }

    debugState ()
    {
        const p = this.player;

        return {
            scene: 'World',
            name: p.displayName,
            cls: this.cls.id,
            level: this.level,
            exp: this.exp,
            hp: Math.round(p.hp),
            maxHp: p.maxHp,
            mp: Math.round(p.mp),
            x: Math.round(p.x),
            y: Math.round(p.y),
            alive: p.alive,
            gold: this.gold,
            hpPot: this.potions.hp,
            mpPot: this.potions.mp,
            auto: this.autoFight,
            target: p.target ? p.target.displayName : null,
            monstersAlive: this.monsters.filter(m => m.alive).length,
            bots: this.bots.length
        };
    }
}
