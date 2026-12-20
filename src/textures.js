// Vẽ toàn bộ hình ảnh của game bằng Canvas 2D lúc khởi động.
// Không dùng ảnh bên ngoài, nên game nhẹ và không vướng bản quyền.

import { CLASSES } from './data.js';

export const CHAR_W = 64;
export const CHAR_H = 80;
export const CHAR_FRAMES = [ 'idle', 'walk1', 'walk2', 'walk3', 'walk4', 'attack' ];

const MON_W = 110;
const MON_H = 80;
export const MON_FRAMES = [ 'idle', 'walk1', 'walk2', 'attack' ];

function hex(c, a = 1)
{
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;

    return a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}

function shade(c, f)
{
    const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * f)));
    const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * f)));
    const b = Math.min(255, Math.max(0, Math.round((c & 255) * f)));

    return (r << 16) | (g << 8) | b;
}

function makeCanvas(scene, key, w, h)
{
    if (scene.textures.exists(key))
    {
        scene.textures.remove(key);
    }

    const tex = scene.textures.createCanvas(key, w, h);

    return { tex, ctx: tex.getContext() };
}

// Bộ sinh số ngẫu nhiên có hạt giống, để hình vẽ ổn định mỗi lần chơi.
function seeded(seed)
{
    let s = seed >>> 0;

    return () =>
    {
        s = (s * 1664525 + 1013904223) >>> 0;

        return s / 4294967296;
    };
}

// ───────────────────────── Nhân vật người ─────────────────────────

function drawWeapon(ctx, kind, x, y, angle, color)
{
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (kind === 'sword')
    {
        ctx.fillStyle = '#6b4a22';
        ctx.fillRect(-2, -2, 4, 9);
        ctx.fillStyle = '#d9b44a';
        ctx.fillRect(-6, -4, 12, 3);
        const grad = ctx.createLinearGradient(-2, 0, 2, 0);

        grad.addColorStop(0, '#f4f8ff');
        grad.addColorStop(1, '#8fa3bd');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-2, -4);
        ctx.lineTo(2, -4);
        ctx.lineTo(1.5, -34);
        ctx.lineTo(0, -38);
        ctx.lineTo(-1.5, -34);
        ctx.closePath();
        ctx.fill();
    }
    else if (kind === 'blade')
    {
        ctx.fillStyle = '#4b3218';
        ctx.fillRect(-2, -2, 4, 12);
        ctx.fillStyle = '#c9a25a';
        ctx.fillRect(-5, -4, 10, 3);
        const grad = ctx.createLinearGradient(-5, 0, 6, 0);

        grad.addColorStop(0, '#e7ecf2');
        grad.addColorStop(1, '#7d8794');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-3, -4);
        ctx.lineTo(3, -4);
        ctx.quadraticCurveTo(9, -20, 4, -36);
        ctx.lineTo(-3, -30);
        ctx.closePath();
        ctx.fill();
    }
    else if (kind === 'fan')
    {
        ctx.fillStyle = hex(color);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 15, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3a2410';
        ctx.lineWidth = 1;

        for (let i = 0; i < 6; i++)
        {
            const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7;

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
            ctx.stroke();
        }
    }
    else if (kind === 'axe')
    {
        ctx.fillStyle = '#4b3218';
        ctx.fillRect(-2, -26, 4, 34);
        ctx.fillStyle = '#9aa3ad';
        ctx.beginPath();
        ctx.moveTo(1, -26);
        ctx.quadraticCurveTo(14, -24, 13, -12);
        ctx.lineTo(1, -16);
        ctx.closePath();
        ctx.fill();
    }

    ctx.restore();
}

// Vẽ một nhân vật hướng sang phải, góc nhìn 3/4.
function drawHuman(ctx, ox, oy, opts, pose)
{
    const { robe, trim, hair, skin = 0xf0c9a0, weapon = 'sword', mask = false, headband = null, hat = null } = opts;
    const cx = ox + CHAR_W / 2;
    const footY = oy + CHAR_H - 6;
    const legSwing = pose.leg || 0;
    const bob = pose.bob || 0;
    const top = footY - 54 + bob;

    // Chân
    ctx.fillStyle = hex(shade(robe, 0.35));
    ctx.save();
    ctx.translate(cx - 4, footY - 16 + bob);
    ctx.rotate(-legSwing);
    ctx.fillRect(-3, 0, 6, 15);
    ctx.fillStyle = '#1d1712';
    ctx.fillRect(-4, 13, 9, 4);
    ctx.restore();

    ctx.fillStyle = hex(shade(robe, 0.45));
    ctx.save();
    ctx.translate(cx + 5, footY - 16 + bob);
    ctx.rotate(legSwing);
    ctx.fillRect(-3, 0, 6, 15);
    ctx.fillStyle = '#1d1712';
    ctx.fillRect(-3, 13, 9, 4);
    ctx.restore();

    // Tay sau
    ctx.fillStyle = hex(shade(robe, 0.7));
    ctx.save();
    ctx.translate(cx - 7, top + 18);
    ctx.rotate(0.25 + legSwing * 0.8);
    ctx.fillRect(-3, 0, 6, 16);
    ctx.restore();

    // Áo choàng
    const grad = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);

    grad.addColorStop(0, hex(shade(robe, 0.7)));
    grad.addColorStop(0.5, hex(robe));
    grad.addColorStop(1, hex(shade(robe, 0.8)));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - 9, top + 14);
    ctx.lineTo(cx + 9, top + 14);
    ctx.lineTo(cx + 14, top + 44);
    ctx.quadraticCurveTo(cx, top + 48, cx - 14, top + 44);
    ctx.closePath();
    ctx.fill();

    // Viền áo + đai lưng
    ctx.strokeStyle = hex(trim);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 5, top + 14);
    ctx.lineTo(cx + 3, top + 30);
    ctx.stroke();
    ctx.fillStyle = hex(shade(trim, 0.85));
    ctx.fillRect(cx - 11, top + 29, 22, 4);

    // Đầu
    ctx.fillStyle = hex(skin);
    ctx.beginPath();
    ctx.arc(cx + 1, top + 7, 8, 0, Math.PI * 2);
    ctx.fill();

    // Tóc
    ctx.fillStyle = hex(hair);
    ctx.beginPath();
    ctx.arc(cx, top + 5, 8.5, Math.PI * 0.95, Math.PI * 2.1);
    ctx.fill();
    ctx.fillRect(cx - 8, top + 3, 5, 10);

    if (hat === 'straw')
    {
        ctx.fillStyle = '#c8a45a';
        ctx.beginPath();
        ctx.moveTo(cx - 16, top + 3);
        ctx.lineTo(cx + 1, top - 10);
        ctx.lineTo(cx + 18, top + 3);
        ctx.closePath();
        ctx.fill();
    }
    else
    {
        // búi tóc
        ctx.beginPath();
        ctx.arc(cx - 2, top - 4, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    if (headband)
    {
        ctx.fillStyle = hex(headband);
        ctx.fillRect(cx - 8, top + 1, 17, 3);
        ctx.fillRect(cx - 12, top + 2, 5, 2);
    }

    // Mắt
    ctx.fillStyle = '#1a1210';
    ctx.fillRect(cx + 4, top + 6, 2, 2);

    if (mask)
    {
        ctx.fillStyle = '#2b2522';
        ctx.fillRect(cx - 2, top + 9, 11, 5);
    }

    // Tay trước + vũ khí
    const armAngle = pose.attack ? -1.9 : -0.2 - legSwing * 0.8;

    ctx.fillStyle = hex(shade(robe, 0.95));
    ctx.save();
    ctx.translate(cx + 6, top + 17);
    ctx.rotate(armAngle + Math.PI);
    ctx.fillRect(-3, -16, 6, 16);
    ctx.restore();

    const hx = cx + 6 + Math.cos(armAngle + Math.PI / 2) * 15;
    const hy = top + 17 + Math.sin(armAngle + Math.PI / 2) * 15;

    ctx.fillStyle = hex(skin);
    ctx.beginPath();
    ctx.arc(hx, hy, 3, 0, Math.PI * 2);
    ctx.fill();
    drawWeapon(ctx, weapon, hx, hy, pose.attack ? 1.2 : 0.35, trim);
}

const HUMAN_POSES = {
    idle: { leg: 0, bob: 0 },
    walk1: { leg: 0.45, bob: -1 },
    walk2: { leg: 0, bob: -2 },
    walk3: { leg: -0.45, bob: -1 },
    walk4: { leg: 0, bob: 0 },
    attack: { leg: 0.25, bob: 0, attack: true }
};

function buildHumanSheet(scene, key, opts)
{
    const { tex, ctx } = makeCanvas(scene, key, CHAR_W * CHAR_FRAMES.length, CHAR_H);

    CHAR_FRAMES.forEach((f, i) =>
    {
        drawHuman(ctx, i * CHAR_W, 0, opts, HUMAN_POSES[f]);
        tex.add(f, 0, i * CHAR_W, 0, CHAR_W, CHAR_H);
    });
    tex.refresh();
}

// ───────────────────────── Quái vật bốn chân ─────────────────────────

function drawBeast(ctx, ox, oy, opts, pose)
{
    const { body, belly, dark, kind } = opts;
    const cx = ox + MON_W / 2;
    const groundY = oy + MON_H - 8;
    const swing = pose.leg || 0;
    const lunge = pose.attack ? 8 : 0;
    const bodyY = groundY - 30 + (pose.bob || 0);
    const bw = kind === 'boar' ? 30 : 34;
    const bh = kind === 'boar' ? 17 : 13;

    // Chân
    const legs = [ [ -20, swing ], [ -12, -swing ], [ 14, -swing ], [ 22, swing ] ];

    legs.forEach(([ dx, a ], i) =>
    {
        ctx.fillStyle = hex(i % 2 ? shade(body, 0.75) : shade(body, 0.6));
        ctx.save();
        ctx.translate(cx + dx + lunge * 0.4, bodyY + bh - 4);
        ctx.rotate(a);
        ctx.fillRect(-3, 0, 6, 20 - (kind === 'boar' ? 4 : 0));
        ctx.fillStyle = hex(dark);
        ctx.fillRect(-3, 15 - (kind === 'boar' ? 4 : 0), 7, 4);
        ctx.restore();
    });

    // Đuôi
    ctx.strokeStyle = hex(shade(body, 0.8));
    ctx.lineWidth = kind === 'tiger' ? 5 : 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - bw + 4, bodyY - 2);
    ctx.quadraticCurveTo(cx - bw - 14, bodyY - 14 - swing * 10, cx - bw - 18, bodyY + (kind === 'boar' ? -2 : 8));
    ctx.stroke();

    // Thân
    const grad = ctx.createLinearGradient(0, bodyY - bh, 0, bodyY + bh);

    grad.addColorStop(0, hex(shade(body, 1.15)));
    grad.addColorStop(0.6, hex(body));
    grad.addColorStop(1, hex(belly));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx + lunge * 0.4, bodyY, bw, bh, 0, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'tiger')
    {
        ctx.strokeStyle = hex(dark);
        ctx.lineWidth = 3;

        for (let i = -3; i <= 3; i++)
        {
            ctx.beginPath();
            ctx.moveTo(cx + i * 8 + lunge * 0.4, bodyY - bh + 1);
            ctx.quadraticCurveTo(cx + i * 8 + 4, bodyY - 2, cx + i * 8 - 1, bodyY + 5);
            ctx.stroke();
        }
    }

    if (kind === 'boar')
    {
        // bờm
        ctx.fillStyle = hex(dark);

        for (let i = 0; i < 7; i++)
        {
            ctx.beginPath();
            ctx.moveTo(cx - 14 + i * 6, bodyY - bh + 3);
            ctx.lineTo(cx - 11 + i * 6, bodyY - bh - 6);
            ctx.lineTo(cx - 8 + i * 6, bodyY - bh + 3);
            ctx.fill();
        }
    }

    // Đầu
    const hx = cx + bw - 2 + lunge;
    const hy = bodyY - (kind === 'boar' ? 2 : 8);

    ctx.fillStyle = hex(shade(body, 1.05));
    ctx.beginPath();
    ctx.ellipse(hx, hy, kind === 'boar' ? 13 : 12, kind === 'boar' ? 12 : 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mõm
    ctx.fillStyle = hex(kind === 'boar' ? shade(body, 0.8) : belly);
    ctx.beginPath();
    ctx.ellipse(hx + 12, hy + 3, kind === 'boar' ? 8 : 9, kind === 'boar' ? 7 : 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1412';
    ctx.beginPath();
    ctx.arc(hx + 19, hy + 1, 2, 0, Math.PI * 2);
    ctx.fill();

    if (pose.attack)
    {
        ctx.fillStyle = '#6b1414';
        ctx.fillRect(hx + 9, hy + 6, 11, 3);
    }

    // Tai
    ctx.fillStyle = hex(shade(body, 0.85));
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 6);
    ctx.lineTo(hx - 3, hy - (kind === 'wolf' ? 19 : 14));
    ctx.lineTo(hx + 2, hy - 8);
    ctx.fill();

    // Mắt
    ctx.fillStyle = opts.eye ? hex(opts.eye) : '#f5d84a';
    ctx.beginPath();
    ctx.arc(hx + 4, hy - 3, 2, 0, Math.PI * 2);
    ctx.fill();

    // Nanh heo
    if (kind === 'boar')
    {
        ctx.fillStyle = '#f3ecd8';
        ctx.beginPath();
        ctx.moveTo(hx + 10, hy + 6);
        ctx.quadraticCurveTo(hx + 16, hy + 2, hx + 14, hy - 4);
        ctx.lineTo(hx + 12, hy + 4);
        ctx.fill();
    }
}

const BEAST_POSES = {
    idle: { leg: 0, bob: 0 },
    walk1: { leg: 0.4, bob: -1 },
    walk2: { leg: -0.4, bob: -1 },
    attack: { leg: 0.2, bob: -2, attack: true }
};

function buildBeastSheet(scene, key, opts)
{
    const { tex, ctx } = makeCanvas(scene, key, MON_W * MON_FRAMES.length, MON_H);

    MON_FRAMES.forEach((f, i) =>
    {
        drawBeast(ctx, i * MON_W, 0, opts, BEAST_POSES[f]);
        tex.add(f, 0, i * MON_W, 0, MON_W, MON_H);
    });
    tex.refresh();
}

// ───────────────────────── Cảnh vật ─────────────────────────

function buildGround(scene)
{
    const size = 256;
    const { tex, ctx } = makeCanvas(scene, 'ground', size, size);
    const rnd = seeded(7);

    ctx.fillStyle = '#5a5a2c';
    ctx.fillRect(0, 0, size, size);

    // mảng đất loang lổ
    for (let i = 0; i < 40; i++)
    {
        const x = rnd() * size, y = rnd() * size, r = 10 + rnd() * 34;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const brown = rnd() < 0.5;

        g.addColorStop(0, brown ? 'rgba(122,96,52,0.45)' : 'rgba(78,96,40,0.45)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;

        // vẽ lặp ở mép để ô gạch nối liền
        for (const dx of [ -size, 0, size ])
        {
            for (const dy of [ -size, 0, size ])
            {
                ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
            }
        }
    }

    // ngọn cỏ nhỏ
    for (let i = 0; i < 900; i++)
    {
        const x = rnd() * size, y = rnd() * size;
        const c = [ '#6f7a35', '#4b5226', '#7f7a40', '#3f4a20', '#8a8448' ][Math.floor(rnd() * 5)];

        ctx.strokeStyle = c;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4);
        ctx.stroke();
    }

    tex.refresh();
}

function buildStone(scene)
{
    const size = 128;
    const { tex, ctx } = makeCanvas(scene, 'stone', size, size);
    const rnd = seeded(11);

    ctx.fillStyle = '#6d6658';
    ctx.fillRect(0, 0, size, size);
    const tile = 32;

    for (let y = 0; y < size; y += tile)
    {
        for (let x = 0; x < size; x += tile)
        {
            const off = (y / tile) % 2 ? tile / 2 : 0;
            const v = 0.85 + rnd() * 0.25;
            const base = shade(0x8a8270, v);

            ctx.fillStyle = hex(base);
            ctx.fillRect(((x + off) % size) + 1, y + 1, tile - 2, tile - 2);

            if (x + off + tile > size)
            {
                ctx.fillRect(x + off - size + 1, y + 1, tile - 2, tile - 2);
            }
        }
    }

    tex.refresh();
}

function buildTree(scene, key, seed, palette)
{
    const w = 170, h = 200;
    const { tex, ctx } = makeCanvas(scene, key, w, h);
    const rnd = seeded(seed);

    // thân cây
    const tg = ctx.createLinearGradient(w / 2 - 10, 0, w / 2 + 10, 0);

    tg.addColorStop(0, '#3a2614');
    tg.addColorStop(0.5, '#6b4826');
    tg.addColorStop(1, '#2e1e10');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 11, h - 6);
    ctx.lineTo(w / 2 - 6, h - 80);
    ctx.lineTo(w / 2 + 6, h - 80);
    ctx.lineTo(w / 2 + 12, h - 6);
    ctx.closePath();
    ctx.fill();

    // tán lá
    for (let i = 0; i < 26; i++)
    {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * 46;
        const x = w / 2 + Math.cos(a) * d * 1.2;
        const y = 78 + Math.sin(a) * d * 0.8 - rnd() * 10;
        const r = 18 + rnd() * 18;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r);

        g.addColorStop(0, palette[0]);
        g.addColorStop(0.7, palette[1]);
        g.addColorStop(1, palette[2]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    tex.refresh();
}

function buildBamboo(scene)
{
    const w = 90, h = 210;
    const { tex, ctx } = makeCanvas(scene, 'bamboo', w, h);
    const rnd = seeded(5);

    for (let s = 0; s < 5; s++)
    {
        const x = 15 + s * 15 + rnd() * 6;
        const top = 10 + rnd() * 40;

        ctx.fillStyle = s % 2 ? '#7f9a3a' : '#6a8a30';
        ctx.fillRect(x, top, 6, h - top - 4);
        ctx.fillStyle = '#4c6422';

        for (let y = top + 20; y < h - 10; y += 26)
        {
            ctx.fillRect(x - 1, y, 8, 2);
        }

        ctx.fillStyle = '#8fb24a';

        for (let k = 0; k < 5; k++)
        {
            const ly = top + rnd() * 80;

            ctx.beginPath();
            ctx.ellipse(x + (rnd() < 0.5 ? -10 : 14), ly, 12, 3, rnd() - 0.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    tex.refresh();
}

function buildRock(scene)
{
    const { tex, ctx } = makeCanvas(scene, 'rock', 90, 60);
    const g = ctx.createLinearGradient(0, 0, 0, 60);

    g.addColorStop(0, '#a49e92');
    g.addColorStop(1, '#55514a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(8, 55);
    ctx.lineTo(4, 34);
    ctx.lineTo(22, 12);
    ctx.lineTo(52, 6);
    ctx.lineTo(78, 22);
    ctx.lineTo(86, 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,30,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, 18);
    ctx.lineTo(40, 40);
    ctx.lineTo(60, 44);
    ctx.stroke();
    tex.refresh();
}

function buildTuft(scene)
{
    const { tex, ctx } = makeCanvas(scene, 'tuft', 40, 30);
    const rnd = seeded(3);

    for (let i = 0; i < 14; i++)
    {
        ctx.strokeStyle = [ '#6c7a2e', '#8a9a3c', '#4d5a22' ][i % 3];
        ctx.lineWidth = 2;
        ctx.beginPath();
        const x = 8 + rnd() * 24;

        ctx.moveTo(x, 29);
        ctx.quadraticCurveTo(x + (rnd() - 0.5) * 10, 15, x + (rnd() - 0.5) * 14, 2 + rnd() * 10);
        ctx.stroke();
    }

    ctx.fillStyle = '#e8d36a';
    ctx.beginPath();
    ctx.arc(14, 8, 2.5, 0, Math.PI * 2);
    ctx.arc(27, 12, 2.5, 0, Math.PI * 2);
    ctx.fill();
    tex.refresh();
}

function buildHouse(scene, key, roof, wall)
{
    const w = 260, h = 220;
    const { tex, ctx } = makeCanvas(scene, key, w, h);

    // tường
    const wg = ctx.createLinearGradient(0, 100, 0, 210);

    wg.addColorStop(0, hex(wall));
    wg.addColorStop(1, hex(shade(wall, 0.7)));
    ctx.fillStyle = wg;
    ctx.fillRect(40, 105, 180, 105);

    // cột
    ctx.fillStyle = '#7a2b1c';

    for (const x of [ 40, 95, 160, 212 ])
    {
        ctx.fillRect(x, 100, 9, 112);
    }

    // cửa
    ctx.fillStyle = '#3b2414';
    ctx.fillRect(112, 145, 38, 65);
    ctx.strokeStyle = '#c99a4a';
    ctx.lineWidth = 2;
    ctx.strokeRect(112, 145, 38, 65);

    // cửa sổ
    ctx.fillStyle = '#f3d38a';
    ctx.fillRect(60, 130, 24, 22);
    ctx.fillRect(176, 130, 24, 22);
    ctx.strokeStyle = '#5a3418';

    for (const x of [ 60, 176 ])
    {
        ctx.beginPath();
        ctx.moveTo(x + 12, 130);
        ctx.lineTo(x + 12, 152);
        ctx.moveTo(x, 141);
        ctx.lineTo(x + 24, 141);
        ctx.stroke();
    }

    // mái cong
    const rg = ctx.createLinearGradient(0, 20, 0, 110);

    rg.addColorStop(0, hex(shade(roof, 1.2)));
    rg.addColorStop(1, hex(shade(roof, 0.7)));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(4, 98);
    ctx.quadraticCurveTo(30, 100, 50, 70);
    ctx.lineTo(90, 26);
    ctx.lineTo(170, 26);
    ctx.lineTo(210, 70);
    ctx.quadraticCurveTo(230, 100, 256, 98);
    ctx.lineTo(240, 112);
    ctx.lineTo(20, 112);
    ctx.closePath();
    ctx.fill();

    // ngói
    ctx.strokeStyle = hex(shade(roof, 0.55), 0.8);
    ctx.lineWidth = 2;

    for (let x = 30; x < 236; x += 12)
    {
        ctx.beginPath();
        ctx.moveTo(130 + (x - 130) * 0.32, 28);
        ctx.lineTo(x, 110);
        ctx.stroke();
    }

    // nóc
    ctx.fillStyle = hex(shade(roof, 0.5));
    ctx.fillRect(82, 20, 96, 8);
    ctx.beginPath();
    ctx.moveTo(82, 24);
    ctx.quadraticCurveTo(72, 22, 68, 10);
    ctx.lineTo(84, 20);
    ctx.moveTo(178, 24);
    ctx.quadraticCurveTo(188, 22, 192, 10);
    ctx.lineTo(176, 20);
    ctx.fill();

    // đèn lồng
    for (const x of [ 70, 190 ])
    {
        ctx.strokeStyle = '#3b2414';
        ctx.beginPath();
        ctx.moveTo(x, 112);
        ctx.lineTo(x, 118);
        ctx.stroke();
        const lg = ctx.createRadialGradient(x, 126, 1, x, 126, 9);

        lg.addColorStop(0, '#ffe28a');
        lg.addColorStop(1, '#c42a1c');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.ellipse(x, 126, 7, 9, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    tex.refresh();
}

function buildStall(scene)
{
    const { tex, ctx } = makeCanvas(scene, 'stall', 140, 120);

    ctx.fillStyle = '#5a3a1c';
    ctx.fillRect(14, 40, 6, 76);
    ctx.fillRect(120, 40, 6, 76);
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(8, 80, 124, 30);

    for (let i = 0; i < 7; i++)
    {
        ctx.fillStyle = i % 2 ? '#e9e0c8' : '#b8322a';
        ctx.beginPath();
        ctx.moveTo(4 + i * 19, 40);
        ctx.lineTo(14 + i * 19, 22);
        ctx.lineTo(24 + i * 19, 40);
        ctx.lineTo(24 + i * 19, 48);
        ctx.lineTo(4 + i * 19, 48);
        ctx.fill();
    }

    // bình thuốc
    const colors = [ '#d33', '#36c', '#d33', '#36c', '#3a3' ];

    colors.forEach((c, i) =>
    {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(26 + i * 22, 76, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ddd';
        ctx.fillRect(24 + i * 22, 66, 4, 4);
    });

    tex.refresh();
}

function buildLantern(scene)
{
    const { tex, ctx } = makeCanvas(scene, 'lantern', 30, 90);

    ctx.fillStyle = '#3b2a1a';
    ctx.fillRect(13, 20, 4, 70);
    const g = ctx.createRadialGradient(15, 18, 2, 15, 18, 14);

    g.addColorStop(0, '#fff2b0');
    g.addColorStop(0.6, '#f2a33a');
    g.addColorStop(1, '#8a2a14');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(15, 18, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    tex.refresh();
}

// ───────────────────────── Hiệu ứng ─────────────────────────

function buildSoft(scene, key, size, stops)
{
    const { tex, ctx } = makeCanvas(scene, key, size, size);
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);

    stops.forEach(([ p, c ]) => g.addColorStop(p, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
}

function buildEffects(scene)
{
    buildSoft(scene, 'soft', 64, [ [ 0, 'rgba(255,255,255,1)' ], [ 0.35, 'rgba(255,255,255,0.6)' ], [ 1, 'rgba(255,255,255,0)' ] ]);
    buildSoft(scene, 'spark', 16, [ [ 0, 'rgba(255,255,255,1)' ], [ 0.5, 'rgba(255,255,255,0.7)' ], [ 1, 'rgba(255,255,255,0)' ] ]);
    buildSoft(scene, 'shadow', 64, [ [ 0, 'rgba(0,0,0,0.55)' ], [ 0.7, 'rgba(0,0,0,0.25)' ], [ 1, 'rgba(0,0,0,0)' ] ]);

    // vòng tròn
    {
        const { tex, ctx } = makeCanvas(scene, 'ring', 128, 128);

        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(64, 64, 58, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(64, 64, 52, 0, Math.PI * 2);
        ctx.stroke();
        tex.refresh();
    }

    // vệt chém hình trăng khuyết
    {
        const { tex, ctx } = makeCanvas(scene, 'slash', 128, 128);
        const g = ctx.createLinearGradient(0, 0, 128, 0);

        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.9)');
        g.addColorStop(1, 'rgba(255,255,255,1)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(64, 64, 58, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.arc(48, 64, 50, Math.PI * 0.42, -Math.PI * 0.42, true);
        ctx.closePath();
        ctx.fill();
        tex.refresh();
    }

    // tia chưởng lực
    {
        const { tex, ctx } = makeCanvas(scene, 'bolt', 64, 24);
        const g = ctx.createLinearGradient(0, 0, 64, 0);

        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.8)');
        g.addColorStop(1, 'rgba(255,255,255,1)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(36, 12, 28, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(54, 12, 6, 0, Math.PI * 2);
        ctx.fill();
        tex.refresh();
    }

    // tia sét
    {
        const { tex, ctx } = makeCanvas(scene, 'lightning', 40, 220);
        const rnd = seeded(9);

        ctx.strokeStyle = 'rgba(255,255,255,1)';
        ctx.lineWidth = 3;
        ctx.shadowColor = 'white';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(20, 0);

        for (let y = 20; y <= 220; y += 20)
        {
            ctx.lineTo(20 + (rnd() - 0.5) * 26, y);
        }

        ctx.stroke();
        tex.refresh();
    }

    // dấu click
    {
        const { tex, ctx } = makeCanvas(scene, 'clickmark', 48, 24);

        ctx.strokeStyle = '#ffe17a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(24, 12, 20, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        tex.refresh();
    }

    // đồng vàng
    {
        const { tex, ctx } = makeCanvas(scene, 'coin', 20, 20);
        const g = ctx.createRadialGradient(8, 8, 1, 10, 10, 9);

        g.addColorStop(0, '#fff6b0');
        g.addColorStop(1, '#c48a12');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(10, 10, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a5a08';
        ctx.fillRect(8, 8, 4, 4);
        tex.refresh();
    }

    // vòng chọn mục tiêu
    {
        const { tex, ctx } = makeCanvas(scene, 'selring', 80, 40);

        ctx.strokeStyle = '#ff5a4a';
        ctx.lineWidth = 2;
        ctx.setLineDash([ 8, 5 ]);
        ctx.beginPath();
        ctx.ellipse(40, 20, 36, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
        tex.refresh();
    }
}

// ───────────────────────── Bảng màu cho người chơi máy ─────────────────────────

export const BOT_LOOKS = [
    { robe: 0x2f7a5a, trim: 0xe8e0c0, hair: 0x1a1410, weapon: 'sword' },
    { robe: 0x7a2f6a, trim: 0xf0c8ff, hair: 0x2a1820, weapon: 'fan' },
    { robe: 0xd8d2c0, trim: 0x5a8ad8, hair: 0x111111, weapon: 'sword' },
    { robe: 0x3a3a46, trim: 0xd84a4a, hair: 0x111111, weapon: 'blade' },
    { robe: 0xc98a2a, trim: 0x5a2a10, hair: 0x2a1a10, weapon: 'blade', hat: 'straw' },
    { robe: 0x2a4aa8, trim: 0xffd76a, hair: 0x3a2414, weapon: 'fan' },
    { robe: 0x8a1f1f, trim: 0x1a1a1a, hair: 0x050505, weapon: 'axe' },
    { robe: 0x5f8a2a, trim: 0xfff2a0, hair: 0x5a3a20, weapon: 'sword', hat: 'straw' }
];

export function buildAllTextures(scene)
{
    buildGround(scene);
    buildStone(scene);
    buildTree(scene, 'tree1', 21, [ '#7aa040', '#3d6420', '#1f3510' ]);
    buildTree(scene, 'tree2', 42, [ '#9a9a3a', '#5a6a22', '#2e3812' ]);
    buildTree(scene, 'tree3', 77, [ '#b86a3a', '#7a3a1a', '#3a1a0a' ]);
    buildBamboo(scene);
    buildRock(scene);
    buildTuft(scene);
    buildHouse(scene, 'house1', 0x3a4a5a, 0xd8c8a0);
    buildHouse(scene, 'house2', 0x7a2a1a, 0xe0d0b0);
    buildStall(scene);
    buildLantern(scene);
    buildEffects(scene);

    for (const cls of Object.values(CLASSES))
    {
        buildHumanSheet(scene, 'hero_' + cls.id, cls);
    }

    BOT_LOOKS.forEach((look, i) => buildHumanSheet(scene, 'bot_' + i, look));

    buildHumanSheet(scene, 'npc_shop', { robe: 0x6a5a3a, trim: 0xf0e0a0, hair: 0x9a9a9a, weapon: 'fan' });
    buildHumanSheet(scene, 'm_bandit', { robe: 0x3a2e26, trim: 0x9a2a1a, hair: 0x111111, weapon: 'blade', mask: true, headband: 0xb82a1a });

    buildBeastSheet(scene, 'm_wolf', { kind: 'wolf', body: 0x8a8a90, belly: 0xc8c8c8, dark: 0x3a3a40 });
    buildBeastSheet(scene, 'm_boar', { kind: 'boar', body: 0x6a4a30, belly: 0x8a6a4a, dark: 0x2a1a10 });
    buildBeastSheet(scene, 'm_tiger', { kind: 'tiger', body: 0xe08a2a, belly: 0xf6e2c0, dark: 0x2a1408 });
    buildBeastSheet(scene, 'm_tiger_boss', { kind: 'tiger', body: 0x3a2a4a, belly: 0x8a7a9a, dark: 0x0a0510, eye: 0xff3030 });
}

// Tạo hoạt ảnh đi/đứng/đánh cho mọi bảng hình nhân vật.
export function buildAnimations(scene)
{
    const humans = [ ...Object.keys(CLASSES).map(id => 'hero_' + id), ...BOT_LOOKS.map((_, i) => 'bot_' + i), 'npc_shop', 'm_bandit' ];

    for (const key of humans)
    {
        scene.anims.create({ key: key + '_walk', frames: [ 'walk1', 'walk2', 'walk3', 'walk4' ].map(frame => ({ key, frame })), frameRate: 9, repeat: -1 });
        scene.anims.create({ key: key + '_idle', frames: [ { key, frame: 'idle' } ], frameRate: 1, repeat: -1 });
    }

    for (const key of [ 'm_wolf', 'm_boar', 'm_tiger', 'm_tiger_boss' ])
    {
        scene.anims.create({ key: key + '_walk', frames: [ 'walk1', 'idle', 'walk2', 'idle' ].map(frame => ({ key, frame })), frameRate: 8, repeat: -1 });
        scene.anims.create({ key: key + '_idle', frames: [ { key, frame: 'idle' } ], frameRate: 1, repeat: -1 });
    }
}
