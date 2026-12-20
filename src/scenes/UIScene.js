import Phaser from 'phaser';
import { WORLD_SIZE, TOWN, ZONES, SHOP, expToNext } from '../data.js';
import { FONT, TITLE_FONT, drawPanel, makeButton } from '../ui.js';

const MM = { x: 846, y: 36, size: 170 };
const CHAT = { x: 8, y: 548, w: 400, h: 150, lines: 9 };
const SLOT = 50;
const BAR_Y = 712;

export class UIScene extends Phaser.Scene
{
    constructor ()
    {
        super('UI');
    }

    init (data)
    {
        this.world = data.world;
    }

    create ()
    {
        const { width } = this.scale;

        this.blockers = [];
        this.chatLines = [];
        this.shopOpen = false;

        this.buildTopBar(width);
        this.buildMinimap();
        this.buildTargetFrame(width);
        this.buildChat();
        this.buildSkillBar(width);
        this.buildButtons(width);
        this.buildDeathOverlay();

        const w = this.world.events;
        const onChat = (msg) => this.addChat(msg);
        const onTarget = (t) => this.setTarget(t);
        const onAuto = (on) => this.setAuto(on);
        const onShop = () => this.openShop();
        const onDead = (dead) => this.deathOverlay.setVisible(dead);

        w.on('chat', onChat);
        w.on('target', onTarget);
        w.on('auto', onAuto);
        w.on('openShop', onShop);
        w.on('dead', onDead);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            w.off('chat', onChat);
            w.off('target', onTarget);
            w.off('auto', onAuto);
            w.off('openShop', onShop);
            w.off('dead', onDead);
        });

        this.time.addEvent({ delay: 150, loop: true, callback: () => this.drawMinimapDots() });

        this.input.keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', () => this.closeShop());
    }

    block (x, y, w, h)
    {
        const r = new Phaser.Geom.Rectangle(x, y, w, h);

        this.blockers.push(r);

        return r;
    }

    isPointerOverUI (x, y)
    {
        if (this.shopOpen)
        {
            return true;
        }

        return this.blockers.some(r => r.contains(x, y));
    }

    // ───────────────────────── Thanh trên cùng ─────────────────────────

    buildTopBar (width)
    {
        const g = this.add.graphics();

        drawPanel(g, 0, 0, width, 30, { radius: 0, alpha: 0.9 });
        this.block(0, 0, width, 30);

        this.levelText = this.add.text(10, 15, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffe14a', stroke: '#000', strokeThickness: 3 }).setOrigin(0, 0.5);

        this.bars = this.add.graphics();
        this.barDefs = {
            hp: { x: 92, w: 230, color: 0xd8302a, back: 0x3a0a08 },
            mp: { x: 332, w: 200, color: 0x2f6ad8, back: 0x0a1a3a },
            exp: { x: 542, w: 200, color: 0xe0b020, back: 0x2a2008 }
        };
        this.barTexts = {};

        for (const [ k, d ] of Object.entries(this.barDefs))
        {
            this.barTexts[k] = this.add.text(d.x + d.w / 2, 15, '', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffffff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(2);
        }

        this.goldText = this.add.text(width - 180, 15, '', { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffd76a', stroke: '#000', strokeThickness: 3 }).setOrigin(0, 0.5);
        this.add.image(width - 192, 15, 'coin').setScale(0.9);
    }

    drawBars ()
    {
        const W = this.world;
        const p = W.player;
        const need = expToNext(W.level);
        const vals = {
            hp: [ p.hp, p.maxHp, `${Math.ceil(p.hp)}/${p.maxHp}` ],
            mp: [ p.mp, p.maxMp, `${Math.floor(p.mp)}/${p.maxMp}` ],
            exp: [ W.exp, need, `${((W.exp / need) * 100).toFixed(1)}%` ]
        };
        const g = this.bars;

        g.clear();

        for (const [ k, d ] of Object.entries(this.barDefs))
        {
            const [ v, max, label ] = vals[k];
            const pct = Phaser.Math.Clamp(v / max, 0, 1);

            g.fillStyle(d.back, 1);
            g.fillRect(d.x, 7, d.w, 16);
            g.fillStyle(d.color, 1);
            g.fillRect(d.x, 7, d.w * pct, 16);
            g.fillStyle(0xffffff, 0.18);
            g.fillRect(d.x, 7, d.w * pct, 6);
            g.lineStyle(1, 0x9a7a3a, 1);
            g.strokeRect(d.x, 7, d.w, 16);
            this.barTexts[k].setText(label);
        }

        this.levelText.setText(`Cấp ${W.level}`);
        this.goldText.setText(`${W.gold} lượng`);
    }

    // ───────────────────────── Bản đồ nhỏ ─────────────────────────

    buildMinimap ()
    {
        const { x, y, size } = MM;
        const s = size / WORLD_SIZE;
        const g = this.add.graphics();

        drawPanel(g, x - 6, y - 6, size + 12, size + 34, { alpha: 0.92 });
        g.fillStyle(0x4a4a22, 1);
        g.fillRect(x, y, size, size);

        for (const z of ZONES)
        {
            g.fillStyle(z.type === 'boss' ? 0x8a2a4a : 0x6a5a2a, 0.75);
            g.fillCircle(x + z.x * s, y + z.y * s, z.r * s);
        }

        g.lineStyle(3, 0x8a6e40, 0.8);

        for (const z of ZONES)
        {
            g.lineBetween(x + TOWN.x * s, y + TOWN.y * s, x + z.x * s, y + z.y * s);
        }

        g.fillStyle(0x9a9280, 1);
        g.fillRect(x + (TOWN.x - 230) * s, y + (TOWN.y - 230) * s, 460 * s, 460 * s);
        g.lineStyle(1, 0xc9a25a, 1);
        g.strokeRect(x, y, size, size);

        this.mmDots = this.add.graphics();
        this.mmLabel = this.add.text(x + size / 2, y + size + 13, '', { fontFamily: FONT, fontSize: '12px', color: '#f6e2a8', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5);

        this.block(x - 6, y - 6, size + 12, size + 34);

        const zone = this.add.zone(x, y, size, size).setOrigin(0).setInteractive({ useHandCursor: true });

        zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer, lx, ly) =>
        {
            this.world.walkTo(lx / s, ly / s);
            this.world.chat('Hệ thống', 'Đang tự tìm đường tới vị trí đã chọn…', '#f7d774', 'Hệ thống');
        });
    }

    drawMinimapDots ()
    {
        const W = this.world;
        const { x, y, size } = MM;
        const s = size / WORLD_SIZE;
        const g = this.mmDots;

        g.clear();

        for (const m of W.monsters)
        {
            if (m.alive)
            {
                g.fillStyle(m.isBoss ? 0xff40ff : 0xff3a2a, 1);
                g.fillRect(x + m.x * s - (m.isBoss ? 2 : 1), y + m.y * s - (m.isBoss ? 2 : 1), m.isBoss ? 5 : 2, m.isBoss ? 5 : 2);
            }
        }

        g.fillStyle(0x6aff6a, 1);

        for (const b of W.bots)
        {
            if (b.alive)
            {
                g.fillRect(x + b.x * s - 1, y + b.y * s - 1, 3, 3);
            }
        }

        g.fillStyle(0x6ad8ff, 1);

        for (const n of W.npcs)
        {
            g.fillRect(x + n.x * s - 1, y + n.y * s - 1, 3, 3);
        }

        const p = W.player;

        g.fillStyle(0xffff40, 1);
        g.fillCircle(x + p.x * s, y + p.y * s, 3);

        const cam = W.cameras.main;
        const v = cam.worldView;

        g.lineStyle(1, 0xffffff, 0.6);
        g.strokeRect(x + v.x * s, y + v.y * s, v.width * s, v.height * s);

        const zone = ZONES.find(z => Phaser.Math.Distance.Between(p.x, p.y, z.x, z.y) < z.r + 60);
        const inTown = Phaser.Math.Distance.Between(p.x, p.y, TOWN.x, TOWN.y) < TOWN.r;
        const place = inTown ? 'Thanh Phong Trấn' : zone ? zone.name : 'Ngoại thành';

        this.mmLabel.setText(`${place} (${Math.round(p.x / 10)},${Math.round(p.y / 10)})`);
    }

    // ───────────────────────── Khung mục tiêu ─────────────────────────

    buildTargetFrame (width)
    {
        this.tf = this.add.container(width / 2, 52).setVisible(false);
        const g = this.add.graphics();

        drawPanel(g, -140, -16, 280, 40, { alpha: 0.85 });
        this.tfName = this.add.text(0, -6, '', { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffd0c8', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5);
        this.tfBar = this.add.graphics();
        this.tfHp = this.add.text(0, 12, '', { fontFamily: FONT, fontSize: '10px', color: '#fff', stroke: '#000', strokeThickness: 2 }).setOrigin(0.5);
        this.tf.add([ g, this.tfBar, this.tfName, this.tfHp ]);
    }

    setTarget (t)
    {
        this.target = t;
        this.tf.setVisible(!!t);

        if (t)
        {
            this.tfName.setText(t.displayName);
        }
    }

    drawTargetFrame ()
    {
        const t = this.target;

        if (!t)
        {
            return;
        }

        if (!t.alive)
        {
            this.setTarget(null);

            return;
        }

        const pct = Phaser.Math.Clamp(t.hp / t.maxHp, 0, 1);

        this.tfBar.clear();
        this.tfBar.fillStyle(0x3a0a08, 1);
        this.tfBar.fillRect(-125, 7, 250, 10);
        this.tfBar.fillStyle(t.isBoss ? 0xc030c0 : 0xd8302a, 1);
        this.tfBar.fillRect(-125, 7, 250 * pct, 10);
        this.tfHp.setText(`${Math.max(0, Math.ceil(t.hp))}/${t.maxHp}`);
    }

    // ───────────────────────── Khung chat ─────────────────────────

    buildChat ()
    {
        const { x, y, w, h, lines } = CHAT;
        const g = this.add.graphics();

        g.fillStyle(0x000000, 0.35);
        g.fillRoundedRect(x, y, w, h, 4);

        for (let i = 0; i < lines; i++)
        {
            this.chatLines.push(this.add.text(x + 6, y + 4 + i * 16, '', { fontFamily: FONT, fontSize: '12px', color: '#fff', stroke: '#000', strokeThickness: 3 }));
        }

        this.chatLog = [];
        this.block(x, y, w, h);
    }

    addChat ({ channel, text, color, from })
    {
        const label = from && from !== 'Hệ thống' ? `[${channel}] ${from}: ${text}` : `[${channel}] ${text}`;
        const measure = this.chatLines[0];
        const words = label.split(' ');
        let line = '';

        // tự xuống dòng
        for (const word of words)
        {
            const test = line ? line + ' ' + word : word;

            measure.setText(test);

            if (measure.width > CHAT.w - 14 && line)
            {
                this.chatLog.push({ t: line, c: color });
                line = '   ' + word;
            }
            else
            {
                line = test;
            }
        }

        this.chatLog.push({ t: line, c: color });

        while (this.chatLog.length > CHAT.lines)
        {
            this.chatLog.shift();
        }

        this.chatLines.forEach((t, i) =>
        {
            const entry = this.chatLog[i];

            t.setText(entry ? entry.t : '');
            t.setColor(entry ? entry.c : '#fff');
        });
    }

    // ───────────────────────── Thanh chiêu thức ─────────────────────────

    drawIcon (g, type, cx, cy, color)
    {
        g.lineStyle(3, color, 1);
        g.fillStyle(color, 1);

        switch (type)
        {
            case 'arc':
            case 'spin':
                g.beginPath();
                g.arc(cx, cy, 14, -2.4, 0.9);
                g.strokePath();
                g.beginPath();
                g.arc(cx, cy, 8, 0.6, 3.6);
                g.strokePath();
                break;
            case 'dash':
                g.fillTriangle(cx + 15, cy, cx - 4, cy - 10, cx - 4, cy + 10);
                g.lineBetween(cx - 16, cy - 6, cx - 6, cy - 6);
                g.lineBetween(cx - 18, cy + 6, cx - 6, cy + 6);
                break;
            case 'bolt':
                g.fillTriangle(cx + 16, cy, cx - 14, cy - 5, cx - 14, cy + 5);
                g.fillCircle(cx + 10, cy, 5);
                break;
            case 'fire':
                g.fillCircle(cx, cy + 5, 9);
                g.fillTriangle(cx - 9, cy + 3, cx + 9, cy + 3, cx + 2, cy - 16);
                g.fillStyle(0xffe08a, 1);
                g.fillCircle(cx, cy + 6, 4);
                break;
            case 'thunder':
                g.beginPath();
                g.moveTo(cx + 4, cy - 16);
                g.lineTo(cx - 6, cy + 2);
                g.lineTo(cx + 2, cy + 2);
                g.lineTo(cx - 4, cy + 16);
                g.strokePath();
                break;
            case 'ice':
                for (let i = 0; i < 3; i++)
                {
                    const a = (i / 3) * Math.PI;

                    g.lineBetween(cx - Math.cos(a) * 14, cy - Math.sin(a) * 14, cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
                }

                break;
            case 'slam':
                g.fillRect(cx - 3, cy - 16, 6, 18);
                g.fillTriangle(cx - 14, cy + 14, cx + 14, cy + 14, cx, cy + 4);
                break;
            case 'shield':
                g.fillTriangle(cx - 12, cy - 12, cx + 12, cy - 12, cx, cy + 16);
                g.fillRect(cx - 12, cy - 14, 24, 8);
                break;
            case 'heal':
            default:
                g.fillRect(cx - 4, cy - 13, 8, 26);
                g.fillRect(cx - 13, cy - 4, 26, 8);
                break;
        }
    }

    buildSkillBar (width)
    {
        const W = this.world;
        const n = 6;
        const total = n * (SLOT + 6) + 10;
        const x0 = width / 2 - total / 2;
        const g = this.add.graphics();

        drawPanel(g, x0, BAR_Y - 6, total, SLOT + 12, { alpha: 0.92 });
        this.block(x0, BAR_Y - 6, total, SLOT + 12);

        this.slots = [];
        this.cdGfx = this.add.graphics().setDepth(5);
        const icons = this.add.graphics();

        for (let i = 0; i < n; i++)
        {
            const sx = x0 + 8 + i * (SLOT + 6);
            const sy = BAR_Y;

            icons.fillStyle(0x0a0805, 1);
            icons.fillRect(sx, sy, SLOT, SLOT);
            icons.lineStyle(2, 0x7a5a2a, 1);
            icons.strokeRect(sx, sy, SLOT, SLOT);

            let tip;

            if (i < 4)
            {
                const s = W.player.skills[i];

                this.drawIcon(icons, s.icon, sx + SLOT / 2, sy + SLOT / 2, s.color);
                tip = `${s.name}\nNội lực: ${s.mp}  •  Hồi chiêu: ${(s.cd / 1000).toFixed(1)}s\n(Chuột phải vào ô để gán cho chuột phải)`;
            }
            else
            {
                const type = i === 4 ? 'hp' : 'mp';

                icons.fillStyle(type === 'hp' ? 0xd8302a : 0x2f6ad8, 1);
                icons.fillCircle(sx + SLOT / 2, sy + SLOT / 2 + 4, 13);
                icons.fillStyle(0xdddddd, 1);
                icons.fillRect(sx + SLOT / 2 - 4, sy + 9, 8, 8);
                tip = `${SHOP[type].name}\nHồi ${Math.round(SHOP[type].heal * 100)}% ${type === 'hp' ? 'sinh lực' : 'nội lực'}`;
            }

            this.add.text(sx + 3, sy + 1, String(i + 1), { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe14a', stroke: '#000', strokeThickness: 3 }).setDepth(6);

            const count = i >= 4
                ? this.add.text(sx + SLOT - 3, sy + SLOT - 2, '', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#fff', stroke: '#000', strokeThickness: 3 }).setOrigin(1).setDepth(6)
                : null;
            const zone = this.add.zone(sx, sy, SLOT, SLOT).setOrigin(0).setInteractive({ useHandCursor: true });

            zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer) =>
            {
                if (i < 4)
                {
                    if (pointer.rightButtonDown())
                    {
                        W.rightSkill = i;
                        W.chat('Hệ thống', `Chuột phải: ${W.player.skills[i].name}`, '#f7d774', 'Hệ thống');
                    }
                    else
                    {
                        W.useSkill(i);
                    }
                }
                else
                {
                    W.usePotion(i === 4 ? 'hp' : 'mp');
                }
            });
            zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => this.showTip(tip, sx + SLOT / 2, sy - 8));
            zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => this.hideTip());

            this.slots.push({ x: sx, y: sy, count });
        }

        this.cdTexts = this.slots.slice(0, 4).map(s => this.add.text(s.x + SLOT / 2, s.y + SLOT / 2, '', {
            fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#fff', stroke: '#000', strokeThickness: 3
        }).setOrigin(0.5).setDepth(7));

        this.rightMark = this.add.graphics().setDepth(6);

        this.tip = this.add.container(0, 0).setDepth(50).setVisible(false);
        this.tipBg = this.add.graphics();
        this.tipText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '12px', color: '#f6e2a8', align: 'center', lineSpacing: 3 }).setOrigin(0.5, 1);
        this.tip.add([ this.tipBg, this.tipText ]);
    }

    showTip (text, x, y)
    {
        this.tipText.setText(text).setPosition(0, -6);
        const w = this.tipText.width + 16;
        const h = this.tipText.height + 10;

        this.tipBg.clear();
        drawPanel(this.tipBg, -w / 2, -h - 2, w, h, { alpha: 0.95 });
        this.tip.setPosition(Phaser.Math.Clamp(x, w / 2 + 4, this.scale.width - w / 2 - 4), y).setVisible(true);
    }

    hideTip ()
    {
        this.tip.setVisible(false);
    }

    drawSkillBar ()
    {
        const W = this.world;
        const p = W.player;
        const now = W.time.now;
        const g = this.cdGfx;

        g.clear();

        for (let i = 0; i < 4; i++)
        {
            const s = p.skills[i];
            const slot = this.slots[i];
            const left = (p.cooldowns[i] || 0) - now;

            if (left > 0)
            {
                const pct = left / s.cd;

                g.fillStyle(0x000000, 0.65);
                g.fillRect(slot.x, slot.y + SLOT * (1 - pct), SLOT, SLOT * pct);
                this.cdTexts[i].setText((left / 1000).toFixed(left < 1000 ? 1 : 0));
            }
            else
            {
                this.cdTexts[i].setText('');

                if (p.mp < s.mp)
                {
                    g.fillStyle(0x0a1a5a, 0.55);
                    g.fillRect(slot.x, slot.y, SLOT, SLOT);
                }
            }
        }

        this.slots[4].count.setText(String(W.potions.hp));
        this.slots[5].count.setText(String(W.potions.mp));

        const r = this.slots[W.rightSkill];

        this.rightMark.clear();
        this.rightMark.lineStyle(2, 0xffe14a, 1);
        this.rightMark.strokeRect(r.x - 2, r.y - 2, SLOT + 4, SLOT + 4);
    }

    // ───────────────────────── Nút bấm ─────────────────────────

    buildButtons (width)
    {
        const W = this.world;
        const bx = width - 78;

        this.autoBtn = makeButton(this, bx, 670, 136, 34, 'Tự động [Z]', () => W.toggleAuto(), { fontSize: 14 });
        makeButton(this, bx, 710, 136, 30, 'Lưu game', () =>
        {
            W.saveGame();
            W.chat('Hệ thống', 'Đã lưu tiến trình.', '#9dff9d', 'Hệ thống');
        }, { fontSize: 13 });
        makeButton(this, bx, 746, 136, 30, 'Về màn hình chính', () =>
        {
            W.saveGame();
            this.scene.stop('UI');
            W.scene.start('Menu');
        }, { fontSize: 12 });
        this.block(bx - 70, 650, 140, 118);

        this.add.text(width - 8, 638, 'Lăn chuột: phóng to/thu nhỏ  •  Tab: chọn quái', {
            fontFamily: FONT, fontSize: '11px', color: '#cbbd98', stroke: '#000', strokeThickness: 3
        }).setOrigin(1, 0.5);
    }

    setAuto (on)
    {
        this.autoBtn.label.setText(on ? 'Đang tự động…' : 'Tự động [Z]');
        this.autoBtn.label.setColor(on ? '#7dff8a' : '#f6e2a8');
    }

    // ───────────────────────── Cửa hàng ─────────────────────────

    openShop ()
    {
        if (this.shopOpen)
        {
            return;
        }

        const W = this.world;
        const { width, height } = this.scale;

        this.shopOpen = true;
        const c = this.add.container(width / 2, height / 2 - 40).setDepth(40);
        const g = this.add.graphics();

        drawPanel(g, -210, -130, 420, 260, { alpha: 0.96 });
        c.add(g);
        c.add(this.add.text(0, -105, 'Dược Điếm — Lão Dược Sư', { fontFamily: TITLE_FONT, fontSize: '20px', fontStyle: 'bold', color: '#f3d27a', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5));
        c.add(this.add.text(0, -78, '"Thuốc tốt giá hời, hiệp khách cứ chọn!"', { fontFamily: FONT, fontSize: '12px', fontStyle: 'italic', color: '#cbbd98' }).setOrigin(0.5));

        [ 'hp', 'mp' ].forEach((type, i) =>
        {
            const y = -30 + i * 64;
            const item = SHOP[type];
            const ig = this.add.graphics();

            ig.fillStyle(type === 'hp' ? 0xd8302a : 0x2f6ad8, 1);
            ig.fillCircle(-170, y, 14);
            c.add(ig);
            c.add(this.add.text(-145, y - 9, `${item.name} — ${item.price} lượng`, { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#fff', stroke: '#000', strokeThickness: 3 }).setOrigin(0, 0.5));
            c.add(this.add.text(-145, y + 10, `Hồi ${Math.round(item.heal * 100)}% ${type === 'hp' ? 'sinh lực' : 'nội lực'}`, { fontFamily: FONT, fontSize: '12px', color: '#cbbd98' }).setOrigin(0, 0.5));
            c.add(makeButton(this, 105, y, 64, 30, 'Mua 1', () => W.buy(type, 1), { fontSize: 13 }));
            c.add(makeButton(this, 170, y, 58, 30, 'Mua 10', () => W.buy(type, 10), { fontSize: 12 }));
        });

        c.add(makeButton(this, 0, 100, 120, 34, 'Đóng [Esc]', () => this.closeShop(), { fontSize: 14 }));
        this.shop = c;
    }

    closeShop ()
    {
        if (!this.shopOpen)
        {
            return;
        }

        this.shop.destroy();
        this.shop = null;

        // đợi qua cú click hiện tại rồi mới cho bấm xuống bản đồ
        this.time.delayedCall(50, () =>
        {
            this.shopOpen = false;
        });
    }

    // ───────────────────────── Trọng thương ─────────────────────────

    buildDeathOverlay ()
    {
        const { width, height } = this.scale;
        const c = this.add.container(0, 0).setDepth(60).setVisible(false);
        const g = this.add.graphics();

        g.fillStyle(0x200000, 0.45);
        g.fillRect(0, 0, width, height);
        c.add(g);
        c.add(this.add.text(width / 2, height / 2 - 40, 'BẠN ĐÃ TRỌNG THƯƠNG', { fontFamily: TITLE_FONT, fontSize: '40px', fontStyle: 'bold', color: '#ff5a4a', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5));
        c.add(this.add.text(width / 2, height / 2 + 10, 'Đang được đưa về Thanh Phong Trấn để chữa trị…', { fontFamily: FONT, fontSize: '16px', color: '#f6e2a8', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5));
        this.deathOverlay = c;
    }

    update ()
    {
        this.drawBars();
        this.drawTargetFrame();
        this.drawSkillBar();
    }
}
