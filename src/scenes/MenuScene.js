import Phaser from 'phaser';
import { CLASSES, randomName } from '../data.js';
import { loadSave, writeSave, clearSave } from '../save.js';
import { FONT, TITLE_FONT, drawPanel, makeButton } from '../ui.js';

export class MenuScene extends Phaser.Scene
{
    constructor ()
    {
        super('Menu');
    }

    create ()
    {
        const { width, height } = this.scale;

        this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0);

        // cây trang trí hai bên
        [ [ 70, 330, 'tree1' ], [ 960, 300, 'tree2' ], [ 40, 760, 'tree2' ], [ 990, 770, 'tree1' ], [ 140, 560, 'bamboo' ], [ 900, 560, 'bamboo' ] ]
            .forEach(([ x, y, k ]) => this.add.image(x, y, k).setOrigin(0.5, 1).setDepth(y));

        const veil = this.add.graphics();

        veil.fillStyle(0x000000, 0.45);
        veil.fillRect(0, 0, width, height);
        veil.setDepth(1000);

        const title = this.add.text(width / 2, 92, 'ĐẢ CHIẾN GIANG HỒ', {
            fontFamily: TITLE_FONT, fontSize: '58px', fontStyle: 'bold', color: '#f3d27a', stroke: '#3a1a04', strokeThickness: 8
        }).setOrigin(0.5).setDepth(1001);

        this.tweens.add({ targets: title, scale: 1.03, yoyo: true, repeat: -1, duration: 1600, ease: 'Sine.easeInOut' });
        this.add.text(width / 2, 146, 'Minigame kiếm hiệp — luyện công, đánh quái, hạ Hắc Hổ Vương', {
            fontFamily: FONT, fontSize: '16px', color: '#e8dcc0', stroke: '#000', strokeThickness: 3
        }).setOrigin(0.5).setDepth(1001);

        const save = loadSave();
        let top = 200;

        if (save && CLASSES[save.cls])
        {
            const cls = CLASSES[save.cls];
            const btn = makeButton(this, width / 2, top, 420, 48, `▶  Tiếp tục: ${save.name} — ${cls.name} cấp ${save.level}`, () => this.startGame(save), { fontSize: 17 });

            btn.setDepth(1002);
            top += 56;
            this.add.text(width / 2, top - 18, 'hoặc tạo nhân vật mới bên dưới', { fontFamily: FONT, fontSize: '13px', color: '#bfae88' })
                .setOrigin(0.5).setDepth(1001);
        }

        this.add.text(width / 2, top + 28, 'Chọn môn phái', { fontFamily: TITLE_FONT, fontSize: '24px', color: '#f6e2a8', stroke: '#000', strokeThickness: 4 })
            .setOrigin(0.5).setDepth(1001);

        this.selected = 'kiem';
        this.cards = [];
        const ids = Object.keys(CLASSES);
        const cardW = 250, cardH = 250, cardY = top + 60;

        ids.forEach((id, i) =>
        {
            const cls = CLASSES[id];
            const cx = width / 2 + (i - 1) * (cardW + 24);
            const c = this.add.container(cx, cardY + cardH / 2).setDepth(1002);
            const g = this.add.graphics();
            const hero = this.add.sprite(0, 6, 'hero_' + id, 'idle').setScale(0.92).setOrigin(0.5, 0.95);

            hero.play('hero_' + id + '_idle');
            const name = this.add.text(0, 14, cls.name, { fontFamily: TITLE_FONT, fontSize: '22px', fontStyle: 'bold', color: '#f3d27a', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5, 0);
            const desc = this.add.text(0, 48, cls.desc, { fontFamily: FONT, fontSize: '13px', color: '#e8dcc0', align: 'center', wordWrap: { width: cardW - 30 } }).setOrigin(0.5, 0);
            const zone = this.add.zone(0, 0, cardW, cardH).setInteractive({ useHandCursor: true });

            zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.select(id));
            c.add([ g, hero, name, desc, zone ]);
            c.g = g;
            c.id = id;
            c.w = cardW;
            c.h = cardH;
            this.cards.push(c);
        });
        this.select('kiem');

        // Ô nhập tên (DOM để gõ được tiếng Việt có dấu)
        const nameY = cardY + cardH + 46;

        this.add.text(width / 2 - 200, nameY, 'Tên nhân vật:', { fontFamily: FONT, fontSize: '16px', color: '#f6e2a8', stroke: '#000', strokeThickness: 3 })
            .setOrigin(1, 0.5).setDepth(1001);
        this.createNameInput(width / 2 - 10, nameY, 300, 36);

        makeButton(this, width / 2 + 200, nameY, 74, 36, 'Đổi tên', () =>
        {
            this.nameInput.value = randomName();
        }, { fontSize: 13 }).setDepth(1002);

        makeButton(this, width / 2, nameY + 64, 280, 54, 'VÀO GIANG HỒ', () => this.newGame(save), { fontSize: 22 }).setDepth(1002);

        this.add.text(width / 2, height - 22, 'Chuột trái: đi / đánh  •  Chuột phải hoặc 1–4: chiêu thức  •  5, 6: bình máu / nội lực  •  Z: tự động đánh', {
            fontFamily: FONT, fontSize: '13px', color: '#cbbd98', stroke: '#000', strokeThickness: 3
        }).setOrigin(0.5).setDepth(1001);

        this.input.keyboard.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ENTER', () => this.newGame(save));
    }

    // Ô nhập HTML đặt chồng lên canvas, để gõ được tiếng Việt có dấu (bộ gõ Unikey/IME).
    createNameInput (cx, cy, w, h)
    {
        const input = document.createElement('input');

        input.type = 'text';
        input.maxLength = 16;
        input.value = randomName();
        input.setAttribute('aria-label', 'Tên nhân vật');
        Object.assign(input.style, {
            position: 'fixed', zIndex: '10', boxSizing: 'border-box', padding: '0 10px', outline: 'none',
            font: 'bold 17px Tahoma, sans-serif', color: '#f6e2a8', background: '#1a130a',
            border: '2px solid #c9a25a', borderRadius: '6px', transformOrigin: '0 0'
        });
        document.body.appendChild(input);
        this.nameInput = input;

        const place = () =>
        {
            const r = this.game.canvas.getBoundingClientRect();
            const sx = r.width / this.scale.width;
            const sy = r.height / this.scale.height;

            input.style.left = `${r.left + (cx - w / 2) * sx}px`;
            input.style.top = `${r.top + (cy - h / 2) * sy}px`;
            input.style.width = `${w}px`;
            input.style.height = `${h}px`;
            input.style.transform = `scale(${sx}, ${sy})`;
        };

        place();
        this.scale.on(Phaser.Scale.Events.RESIZE, place);
        window.addEventListener('resize', place);
        this.time.delayedCall(50, place);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            this.scale.off(Phaser.Scale.Events.RESIZE, place);
            window.removeEventListener('resize', place);
            input.remove();
        });
    }

    select (id)
    {
        this.selected = id;

        for (const c of this.cards)
        {
            const on = c.id === id;

            c.g.clear();
            drawPanel(c.g, -c.w / 2, -c.h / 2, c.w, c.h, { fill: on ? 0x3a2810 : 0x15110b, alpha: 0.92, border: on ? 0xffd76a : 0x7a5a2a });
            c.setScale(on ? 1.04 : 1);
        }
    }

    newGame (oldSave)
    {
        const name = (this.nameInput.value || '').trim().slice(0, 16) || randomName();

        if (oldSave)
        {
            clearSave();
        }

        const data = { name, cls: this.selected, level: 1, exp: 0, gold: 30, hpPot: 6, mpPot: 6 };

        writeSave(data);
        this.startGame(data);
    }

    startGame (save)
    {
        this.scene.start('World', { save });
    }
}
