import Phaser from 'phaser';

export const FONT = 'Tahoma, Verdana, Arial, sans-serif';
// Phông có đủ dấu tiếng Việt dựng sẵn (Georgia thiếu nên dấu bị tách rời).
export const TITLE_FONT = '"Palatino Linotype", "Book Antiqua", "Times New Roman", Times, serif';

// Khung viền kiểu cổ phong: nền tối, viền vàng đồng.
export function drawPanel(g, x, y, w, h, opts = {})
{
    const { fill = 0x15110b, alpha = 0.88, border = 0x9a7a3a, radius = 6 } = opts;

    g.fillStyle(fill, alpha);
    g.fillRoundedRect(x, y, w, h, radius);
    g.lineStyle(2, border, 1);
    g.strokeRoundedRect(x, y, w, h, radius);
    g.lineStyle(1, 0x3a2a14, 1);
    g.strokeRoundedRect(x + 3, y + 3, w - 6, h - 6, Math.max(1, radius - 2));
}

export function makeButton(scene, x, y, w, h, label, onClick, opts = {})
{
    const { fontSize = 16, color = '#f6e2a8', fill = 0x3a2412, hover = 0x5a3818 } = opts;
    const c = scene.add.container(x, y);
    const g = scene.add.graphics();
    const draw = (f) =>
    {
        g.clear();
        drawPanel(g, -w / 2, -h / 2, w, h, { fill: f, alpha: 0.95, border: 0xc9a25a });
    };

    draw(fill);
    const t = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: fontSize + 'px', fontStyle: 'bold', color, stroke: '#000', strokeThickness: 3 }).setOrigin(0.5);
    const zone = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });

    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => draw(hover));
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => draw(fill));
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer, lx, ly, event) =>
    {
        event?.stopPropagation?.();
        onClick();
    });
    c.add([ g, t, zone ]);
    c.label = t;
    c.zone = zone;

    return c;
}
