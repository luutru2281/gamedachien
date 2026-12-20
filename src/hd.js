// Đồ họa HD của game: nhân vật độ phân giải cao có viền và đổ bóng,
// lửa cuộn sinh bằng nhiễu (noise), vòng phù văn, cột sáng, sét phân nhánh, nền đá thoi.

// ───────────────────────── Tiện ích ─────────────────────────

function canvasTex(scene, key, w, h)
{
    if (scene.textures.exists(key))
    {
        scene.textures.remove(key);
    }

    const { c, ctx } = offscreen(w, h);
    const tex = scene.textures.addCanvas(key, c);

    return { tex, ctx };
}

function offscreen(w, h)
{
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    // canvas nháp chạy trên CPU: tránh phải chờ GPU mỗi lần vẽ
    return { c, ctx: c.getContext('2d', { willReadFrequently: true }) };
}

function seeded(seed)
{
    let s = seed >>> 0;

    return () =>
    {
        s = (s * 1664525 + 1013904223) >>> 0;

        return s / 4294967296;
    };
}

function rgb(c, a = 1)
{
    return `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
}

function shade(c, f)
{
    const k = v => Math.max(0, Math.min(255, Math.round(v * f)));

    return (k((c >> 16) & 255) << 16) | (k((c >> 8) & 255) << 8) | k(c & 255);
}

// Nhiễu giá trị 2D có lát liền theo chu kỳ (để lửa lặp mượt).
function makeNoise(seed, period = 256)
{
    const rnd = seeded(seed);
    const N = 256;
    const table = new Float32Array(N * N);

    for (let i = 0; i < table.length; i++)
    {
        table[i] = rnd();
    }

    const m = period - 1;   // period là lũy thừa của 2
    const at = (x, y) => table[(y & m) * N + (x & m)];
    const smooth = t => t * t * (3 - 2 * t);

    return (x, y) =>
    {
        const xi = Math.floor(x), yi = Math.floor(y);
        const xf = smooth(x - xi), yf = smooth(y - yi);
        const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);

        return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
}

function fbm(noise, x, y, oct = 4)
{
    let v = 0, amp = 0.5, f = 1;

    for (let i = 0; i < oct; i++)
    {
        v += noise(x * f, y * f) * amp;
        f *= 2;
        amp *= 0.5;
    }

    return v;
}

// Bảng màu lửa: trong suốt → đỏ thẫm → cam → vàng → trắng
function fireColor(t, hue = 'fire')
{
    const ramps = {
        fire: [ [ 0, 0, 0, 0 ], [ 0.25, 120, 10, 0 ], [ 0.45, 230, 70, 10 ], [ 0.65, 255, 160, 30 ], [ 0.85, 255, 235, 140 ], [ 1, 255, 255, 240 ] ],
        gold: [ [ 0, 0, 0, 0 ], [ 0.25, 110, 60, 0 ], [ 0.45, 220, 150, 20 ], [ 0.65, 255, 210, 60 ], [ 0.85, 255, 245, 170 ], [ 1, 255, 255, 255 ] ],
        ice: [ [ 0, 0, 0, 0 ], [ 0.25, 0, 40, 120 ], [ 0.45, 30, 120, 230 ], [ 0.65, 90, 200, 255 ], [ 0.85, 200, 245, 255 ], [ 1, 255, 255, 255 ] ]
    }[hue];

    for (let i = 1; i < ramps.length; i++)
    {
        if (t <= ramps[i][0])
        {
            const [ p0, r0, g0, b0 ] = ramps[i - 1];
            const [ p1, r1, g1, b1 ] = ramps[i];
            const k = (t - p0) / (p1 - p0);

            return [ r0 + (r1 - r0) * k, g0 + (g1 - g0) * k, b0 + (b1 - b0) * k, Math.min(1, t * 2.2) ];
        }
    }

    return [ 255, 255, 255, 1 ];
}

// Vẽ viền tối quanh hình (giúp nhân vật nổi bật trên nền như game nhập vai cổ điển).
function outline(srcCanvas, color = 'rgba(15,8,4,0.95)', width = 2)
{
    const { c, ctx } = offscreen(srcCanvas.width, srcCanvas.height);
    const { c: sil, ctx: sctx } = offscreen(srcCanvas.width, srcCanvas.height);

    sctx.drawImage(srcCanvas, 0, 0);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = color;
    sctx.fillRect(0, 0, sil.width, sil.height);

    for (let a = 0; a < 8; a++)
    {
        const ang = (a / 8) * Math.PI * 2;

        ctx.drawImage(sil, Math.round(Math.cos(ang) * width), Math.round(Math.sin(ang) * width));
    }

    ctx.drawImage(srcCanvas, 0, 0);

    return c;
}

// ───────────────────────── Nền đá hình thoi ─────────────────────────

export function buildIsoFloor(scene)
{
    const W = 256, H = 128;
    const { tex, ctx } = canvasTex(scene, 'isofloor', W, H);
    const rnd = seeded(31);
    const noise = makeNoise(5, 64);

    // nền vữa
    ctx.fillStyle = '#4a4134';
    ctx.fillRect(0, 0, W, H);

    // mỗi viên đá là một hình thoi, lặp liền mép
    const stones = [ [ 0, 0 ], [ W / 2, H / 2 ], [ W, 0 ], [ 0, H ], [ W, H ], [ W / 2, -H / 2 ], [ W / 2, H * 1.5 ], [ -W / 2, H / 2 ], [ W * 1.5, H / 2 ] ];

    for (const [ cx, cy ] of stones)
    {
        const base = 0.95 + rnd() * 0.3;
        const g = ctx.createLinearGradient(cx - 60, cy - 30, cx + 60, cy + 30);

        g.addColorStop(0, rgb(shade(0x8b7d68, base * 1.15)));
        g.addColorStop(0.5, rgb(shade(0x6e6252, base)));
        g.addColorStop(1, rgb(shade(0x4a4136, base)));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx, cy - H / 2 + 2);
        ctx.lineTo(cx + W / 2 - 4, cy);
        ctx.lineTo(cx, cy + H / 2 - 2);
        ctx.lineTo(cx - W / 2 + 4, cy);
        ctx.closePath();
        ctx.fill();

        // mép sáng phía trên, tối phía dưới (cảm giác nổi khối)
        ctx.strokeStyle = 'rgba(255,240,210,0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - W / 2 + 10, cy);
        ctx.lineTo(cx, cy - H / 2 + 6);
        ctx.lineTo(cx + W / 2 - 10, cy);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.moveTo(cx - W / 2 + 10, cy);
        ctx.lineTo(cx, cy + H / 2 - 6);
        ctx.lineTo(cx + W / 2 - 10, cy);
        ctx.stroke();
    }

    // vết rạn, rêu, bụi
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;

    for (let y = 0; y < H; y++)
    {
        for (let x = 0; x < W; x++)
        {
            const n = fbm(noise, x / 16, y / 16, 4);
            const i = (y * W + x) * 4;
            const k = 0.82 + n * 0.36;

            d[i] *= k;
            d[i + 1] *= k * (n > 0.62 ? 1.06 : 1);
            d[i + 2] *= k * 0.97;
        }
    }

    ctx.putImageData(img, 0, 0);

    ctx.strokeStyle = 'rgba(20,14,10,0.5)';
    ctx.lineWidth = 1;

    for (let i = 0; i < 14; i++)
    {
        let x = rnd() * W, y = rnd() * H;

        ctx.beginPath();
        ctx.moveTo(x, y);

        for (let k = 0; k < 4; k++)
        {
            x += (rnd() - 0.5) * 18;
            y += (rnd() - 0.5) * 10;
            ctx.lineTo(x, y);
        }

        ctx.stroke();
    }

    tex.refresh();
}

// ───────────────────────── Nhân vật HD ─────────────────────────

export const HERO_W = 128;
export const HERO_H = 160;

function drawHeroHD(ctx, o, p)
{
    const { robe, inner, sash, hair, skin, blade } = o;
    const cx = HERO_W / 2 + (p.lean || 0);
    const foot = HERO_H - 14;
    const bob = p.bob || 0;
    const top = foot - 104 + bob;
    const sway = p.sway || 0;

    const grad = (x0, y0, x1, y1, stops) =>
    {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);

        stops.forEach(([ s, c ]) => g.addColorStop(s, c));

        return g;
    };

    // ── khăn lụa mỏng vắt qua vai, bay phía sau
    for (const [ off, alpha ] of [ [ 0, 0.45 ], [ 6, 0.75 ] ])
    {
        ctx.fillStyle = grad(cx - 10, top + 30, cx - 60, top + 100, [ [ 0, rgb(shade(sash, 1.15), alpha) ], [ 1, rgb(sash, alpha * 0.15) ] ]);
        ctx.beginPath();
        ctx.moveTo(cx - 12, top + 30 + off);
        ctx.bezierCurveTo(cx - 36, top + 38 + sway * 5 + off, cx - 44, top + 70 - sway * 7, cx - 58 + sway * 5, top + 92 + off);
        ctx.quadraticCurveTo(cx - 60 + sway * 5, top + 100 + off, cx - 52 + sway * 4, top + 98 + off);
        ctx.bezierCurveTo(cx - 40, top + 74 - sway * 5, cx - 30, top + 50 + sway * 3, cx - 8, top + 40 + off);
        ctx.closePath();
        ctx.fill();
    }

    // ── tóc dài phía sau
    ctx.fillStyle = grad(cx - 20, top, cx - 10, top + 60, [ [ 0, rgb(hair) ], [ 1, rgb(shade(hair, 0.6)) ] ]);
    ctx.beginPath();
    ctx.moveTo(cx - 12, top + 8);
    ctx.bezierCurveTo(cx - 26, top + 24, cx - 24 + sway * 3, top + 50, cx - 18 + sway * 5, top + 66);
    ctx.lineTo(cx - 8 + sway * 3, top + 60);
    ctx.bezierCurveTo(cx - 12, top + 40, cx - 6, top + 22, cx - 2, top + 12);
    ctx.closePath();
    ctx.fill();

    // ── chân
    const leg = (dx, ang, dark) =>
    {
        ctx.save();
        ctx.translate(cx + dx, top + 74);
        ctx.rotate(ang);
        ctx.fillStyle = grad(-6, 0, 6, 0, [ [ 0, rgb(shade(inner, dark * 0.7)) ], [ 1, rgb(shade(inner, dark)) ] ]);
        ctx.fillRect(-6, 0, 12, 26);
        ctx.fillStyle = '#1b1410';
        ctx.beginPath();
        ctx.moveTo(-7, 22);
        ctx.lineTo(7, 22);
        ctx.lineTo(11, 31);
        ctx.lineTo(-7, 31);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    };

    leg(-8, -(p.leg || 0), 0.55);
    leg(7, p.leg || 0, 0.75);

    // ── vạt áo sau
    ctx.fillStyle = grad(cx - 24, 0, cx + 24, 0, [ [ 0, rgb(shade(robe, 0.45)) ], [ 1, rgb(shade(robe, 0.65)) ] ]);
    ctx.beginPath();
    ctx.moveTo(cx - 16, top + 54);
    ctx.lineTo(cx - 28 - sway * 3, top + 96);
    ctx.lineTo(cx + 4, top + 92);
    ctx.closePath();
    ctx.fill();

    // ── tay sau + tay áo rộng
    ctx.save();
    ctx.translate(cx - 14, top + 34);
    ctx.rotate(0.35 + (p.armBack || 0));
    ctx.fillStyle = grad(-10, 0, 10, 0, [ [ 0, rgb(shade(robe, 0.55)) ], [ 1, rgb(shade(robe, 0.8)) ] ]);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.lineTo(12, 30);
    ctx.lineTo(-10, 32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // ── thân áo
    ctx.fillStyle = grad(cx - 22, 0, cx + 22, 0, [ [ 0, rgb(shade(robe, 0.62)) ], [ 0.45, rgb(robe) ], [ 0.7, rgb(shade(robe, 1.12)) ], [ 1, rgb(shade(robe, 0.7)) ] ]);
    ctx.beginPath();
    ctx.moveTo(cx - 15, top + 30);
    ctx.quadraticCurveTo(cx, top + 25, cx + 15, top + 30);
    ctx.lineTo(cx + 20, top + 62);
    ctx.lineTo(cx + 26 + sway * 2, top + 94);
    ctx.quadraticCurveTo(cx + 2, top + 100, cx - 22 - sway * 2, top + 92);
    ctx.lineTo(cx - 18, top + 62);
    ctx.closePath();
    ctx.fill();

    // nếp gấp áo
    ctx.strokeStyle = rgb(shade(robe, 0.5), 0.7);
    ctx.lineWidth = 1.5;

    for (const [ x0, x1 ] of [ [ -6, -10 ], [ 6, 12 ], [ 14, 20 ] ])
    {
        ctx.beginPath();
        ctx.moveTo(cx + x0, top + 66);
        ctx.quadraticCurveTo(cx + (x0 + x1) / 2 + sway, top + 80, cx + x1 + sway * 2, top + 94);
        ctx.stroke();
    }

    // cổ áo trong (bắt chéo)
    ctx.fillStyle = rgb(inner);
    ctx.beginPath();
    ctx.moveTo(cx - 8, top + 28);
    ctx.lineTo(cx + 9, top + 28);
    ctx.lineTo(cx + 2, top + 50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgb(shade(robe, 1.35));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 9, top + 29);
    ctx.lineTo(cx + 5, top + 52);
    ctx.stroke();

    // đai lưng + nút thắt + dải buông
    ctx.fillStyle = grad(0, top + 56, 0, top + 64, [ [ 0, rgb(shade(sash, 1.2)) ], [ 1, rgb(shade(sash, 0.7)) ] ]);
    ctx.fillRect(cx - 19, top + 56, 39, 8);
    ctx.fillStyle = rgb(shade(sash, 1.3));
    ctx.beginPath();
    ctx.arc(cx + 6, top + 60, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgb(sash);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 6, top + 62);
    ctx.quadraticCurveTo(cx + 10 + sway * 4, top + 78, cx + 6 + sway * 7, top + 92);
    ctx.moveTo(cx + 8, top + 62);
    ctx.quadraticCurveTo(cx + 16 + sway * 4, top + 74, cx + 16 + sway * 8, top + 86);
    ctx.stroke();

    // ── đầu
    ctx.fillStyle = grad(cx - 5, 0, cx + 12, 0, [ [ 0, rgb(shade(skin, 0.85)) ], [ 1, rgb(skin) ] ]);
    ctx.fillRect(cx - 4, top + 20, 9, 9);
    ctx.beginPath();
    ctx.ellipse(cx + 2, top + 12, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // tóc mái + búi tóc + trâm
    ctx.fillStyle = grad(cx - 12, top - 6, cx + 12, top + 12, [ [ 0, rgb(shade(hair, 1.4)) ], [ 1, rgb(hair) ] ]);
    ctx.beginPath();
    ctx.moveTo(cx - 10, top + 16);
    ctx.quadraticCurveTo(cx - 12, top - 4, cx + 3, top - 2);
    ctx.quadraticCurveTo(cx + 15, top - 1, cx + 13, top + 9);
    ctx.quadraticCurveTo(cx + 6, top + 4, cx - 2, top + 8);
    ctx.quadraticCurveTo(cx - 6, top + 12, cx - 10, top + 16);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - 2, top - 6, 7, 6, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8c66a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 12, top - 3);
    ctx.lineTo(cx + 8, top - 10);
    ctx.stroke();

    // mắt, chân mày
    ctx.fillStyle = '#1a1210';
    ctx.fillRect(cx + 6, top + 11, 3, 2);
    ctx.fillRect(cx + 5, top + 7, 5, 1.5);

    if (o.mask)
    {
        ctx.fillStyle = '#2b2522';
        ctx.beginPath();
        ctx.moveTo(cx - 4, top + 14);
        ctx.lineTo(cx + 14, top + 13);
        ctx.lineTo(cx + 10, top + 24);
        ctx.lineTo(cx - 3, top + 23);
        ctx.closePath();
        ctx.fill();
    }

    if (o.headband)
    {
        ctx.fillStyle = rgb(o.headband);
        ctx.fillRect(cx - 9, top + 2, 23, 4);
        ctx.beginPath();
        ctx.moveTo(cx - 9, top + 3);
        ctx.quadraticCurveTo(cx - 18, top + 6 + sway * 2, cx - 22, top + 14 + sway * 3);
        ctx.lineTo(cx - 19, top + 15 + sway * 3);
        ctx.quadraticCurveTo(cx - 14, top + 8, cx - 9, top + 6);
        ctx.fill();
    }

    if (o.hat === 'straw')
    {
        const hg = ctx.createLinearGradient(0, top - 16, 0, top + 4);

        hg.addColorStop(0, '#e6c67a');
        hg.addColorStop(1, '#9a7a3a');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(cx - 24, top + 3);
        ctx.lineTo(cx + 2, top - 17);
        ctx.lineTo(cx + 28, top + 3);
        ctx.quadraticCurveTo(cx + 2, top + 7, cx - 24, top + 3);
        ctx.fill();
    }

    // ── tay trước + kiếm
    const armA = p.arm !== undefined ? p.arm : -0.15;

    ctx.save();
    ctx.translate(cx + 10, top + 33);
    ctx.rotate(armA);
    ctx.fillStyle = grad(-10, 0, 10, 0, [ [ 0, rgb(shade(robe, 0.85)) ], [ 1, rgb(shade(robe, 1.15)) ] ]);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.lineTo(13, 28);
    ctx.lineTo(-9, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgb(skin);
    ctx.beginPath();
    ctx.arc(2, 32, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(2, 32);
    ctx.rotate(p.blade !== undefined ? p.blade : 0.5);
    drawWeaponHD(ctx, o.weapon || 'sword', blade, sash, sway);
    ctx.restore();
}

function drawWeaponHD(ctx, kind, blade, accent, sway)
{
    const steel = (x0, x1) =>
    {
        const g = ctx.createLinearGradient(x0, 0, x1, 0);

        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, rgb(blade));
        g.addColorStop(1, '#5f6f86');

        return g;
    };

    if (kind === 'fan')
    {
        // quạt xếp
        ctx.rotate(-0.6);

        for (let i = 0; i < 9; i++)
        {
            const a = -Math.PI * 0.9 + (i / 8) * Math.PI * 0.8;

            ctx.fillStyle = i % 2 ? rgb(accent) : rgb(shade(accent, 1.25));
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 30, a, a + Math.PI * 0.1);
            ctx.closePath();
            ctx.fill();
        }

        ctx.strokeStyle = '#3a2410';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 30, -Math.PI * 0.9, -Math.PI * 0.1);
        ctx.stroke();

        return;
    }

    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-2.5, -2, 5, kind === 'axe' ? 22 : 14);

    if (kind === 'axe')
    {
        ctx.fillRect(-2.5, -46, 5, 46);
        ctx.fillStyle = steel(0, 24);
        ctx.beginPath();
        ctx.moveTo(2, -46);
        ctx.quadraticCurveTo(26, -44, 24, -22);
        ctx.lineTo(2, -28);
        ctx.closePath();
        ctx.fill();

        return;
    }

    ctx.fillStyle = '#e2b84a';
    ctx.fillRect(-8, -5, 16, 4);
    ctx.fillStyle = kind === 'blade' ? steel(-7, 10) : steel(-3, 3);
    ctx.beginPath();

    if (kind === 'blade')
    {
        // đại đao lưng dày, mũi cong
        ctx.moveTo(-5, -5);
        ctx.lineTo(5, -5);
        ctx.quadraticCurveTo(14, -36, 6, -64);
        ctx.lineTo(-5, -52);
    }
    else
    {
        ctx.moveTo(-3, -5);
        ctx.lineTo(3, -5);
        ctx.lineTo(2.2, -62);
        ctx.lineTo(0, -70);
        ctx.lineTo(-2.2, -62);
    }

    ctx.closePath();
    ctx.fill();

    // tua
    ctx.strokeStyle = '#c0301e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(4 + sway * 3, 20, 2 + sway * 5, 28);
    ctx.stroke();
}

const HERO_POSES = {
    idle0: { bob: 0, sway: 0 },
    idle1: { bob: 1, sway: 0.5 },
    idle2: { bob: 2, sway: 1 },
    idle3: { bob: 1, sway: 0.5 },
    walk0: { leg: 0.42, bob: -1, sway: 1.2, armBack: -0.3, arm: 0.1 },
    walk1: { leg: 0.2, bob: -3, sway: 1.6, armBack: -0.15, arm: 0 },
    walk2: { leg: -0.1, bob: -1, sway: 2, armBack: 0.1, arm: -0.2 },
    walk3: { leg: -0.42, bob: -1, sway: 1.2, armBack: 0.3, arm: -0.3 },
    walk4: { leg: -0.2, bob: -3, sway: 1.6, armBack: 0.15, arm: -0.2 },
    walk5: { leg: 0.1, bob: -1, sway: 2, armBack: -0.1, arm: 0 },
    atk0: { leg: 0.2, bob: 1, sway: -1, lean: -4, arm: -2.6, blade: 0.2 },
    atk1: { leg: 0.35, bob: 0, sway: 2.5, lean: 6, arm: -0.9, blade: 1.3 },
    atk2: { leg: 0.3, bob: 1, sway: 3, lean: 8, arm: 0.4, blade: 1.9 },
    cast: { leg: 0.1, bob: -2, sway: 3, arm: -2.9, blade: -0.2, armBack: -1.2 }
};

export const HERO_FRAMES = Object.keys(HERO_POSES);

// scale < 1: thu nhỏ sẵn về cỡ hiển thị (nhẹ cho máy yếu, viền mịn hơn)
export function buildHeroHD(scene, key, opts, scale = 1)
{
    const fw = Math.round(HERO_W * scale), fh = Math.round(HERO_H * scale);
    const { tex, ctx } = canvasTex(scene, key, fw * HERO_FRAMES.length, fh);

    ctx.imageSmoothingQuality = 'high';

    HERO_FRAMES.forEach((f, i) =>
    {
        const { c, ctx: fctx } = offscreen(HERO_W, HERO_H);

        drawHeroHD(fctx, opts, HERO_POSES[f]);
        ctx.drawImage(outline(c), i * fw, 0, fw, fh);
        tex.add(f, 0, i * fw, 0, fw, fh);
    });

    // tên khung tương thích với code game cũ ('idle', 'attack')
    tex.add('idle', 0, 0, 0, fw, fh);
    tex.add('attack', 0, HERO_FRAMES.indexOf('atk1') * fw, 0, fw, fh);
    tex.customData.hdScale = scale;
    tex.refresh();

    scene.anims.create({ key: key + '_idle', frames: [ 'idle0', 'idle1', 'idle2', 'idle3' ].map(frame => ({ key, frame })), frameRate: 4, repeat: -1 });
    scene.anims.create({ key: key + '_walk', frames: [ 'walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5' ].map(frame => ({ key, frame })), frameRate: 11, repeat: -1 });
    scene.anims.create({ key: key + '_attack', frames: [ 'atk0', 'atk1', 'atk2', 'atk2' ].map(frame => ({ key, frame })), frameRate: 14, repeat: 0 });
    scene.anims.create({ key: key + '_cast', frames: [ 'atk0', 'cast', 'cast', 'cast', 'cast' ].map(frame => ({ key, frame })), frameRate: 10, repeat: 0 });
}

// ───────────────────────── Mãnh hổ HD ─────────────────────────

export const BEAST_W = 200;
export const BEAST_H = 140;

function grad2(ctx, x0, y0, x1, y1, a, b)
{
    const g = ctx.createLinearGradient(x0, y0, x1, y1);

    g.addColorStop(0, a);
    g.addColorStop(1, b);

    return g;
}

function drawTigerHD(ctx, o, p)
{
    const { body, belly, stripe } = o;
    const gy = BEAST_H - 14;
    const by = gy - 54 + (p.bob || 0);
    const cx = BEAST_W / 2 - 6 + (p.lunge || 0) * 0.4;
    const leg = p.leg || 0;
    const noise = makeNoise(77, 64);

    const legDraw = (x, a, f) =>
    {
        ctx.save();
        ctx.translate(x, by + 14);
        ctx.rotate(a);
        const g = ctx.createLinearGradient(-8, 0, 8, 0);

        g.addColorStop(0, rgb(shade(body, f * 0.8)));
        g.addColorStop(1, rgb(shade(body, f)));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(9, 0);
        ctx.lineTo(7, 34);
        ctx.lineTo(-7, 34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = rgb(belly);
        ctx.beginPath();
        ctx.ellipse(1, 36, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    };

    legDraw(cx - 36, leg, 0.6);
    legDraw(cx + 34, -leg, 0.6);

    // đuôi
    const kind = o.kind || 'tiger';

    ctx.lineCap = 'round';

    if (kind === 'wolf')
    {
        ctx.fillStyle = grad2(ctx, cx - 60, by - 10, cx - 96, by + 20, rgb(body), rgb(shade(body, 0.6)));
        ctx.beginPath();
        ctx.moveTo(cx - 54, by - 10);
        ctx.bezierCurveTo(cx - 80, by - 14 - leg * 16, cx - 100, by + 8, cx - 94, by + 22);
        ctx.bezierCurveTo(cx - 84, by + 14, cx - 70, by + 6, cx - 54, by + 4);
        ctx.fill();
    }
    else if (kind === 'boar')
    {
        ctx.strokeStyle = rgb(shade(body, 0.8));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 58, by - 8);
        ctx.quadraticCurveTo(cx - 72, by - 18 - leg * 10, cx - 66, by - 2);
        ctx.stroke();
    }
    else
    {
        ctx.strokeStyle = rgb(body);
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(cx - 56, by - 6);
        ctx.bezierCurveTo(cx - 84, by - 30 - leg * 20, cx - 92, by + 10, cx - 78, by + 20);
        ctx.stroke();
        ctx.strokeStyle = rgb(stripe);
        ctx.setLineDash([ 5, 7 ]);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // thân
    const g = ctx.createLinearGradient(0, by - 30, 0, by + 28);

    g.addColorStop(0, rgb(shade(body, 1.25)));
    g.addColorStop(0.55, rgb(body));
    g.addColorStop(0.8, rgb(shade(body, 0.85)));
    g.addColorStop(1, rgb(belly));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 60, by - 4);
    ctx.bezierCurveTo(cx - 58, by - 34, cx + 30, by - 38, cx + 52, by - 16);
    ctx.bezierCurveTo(cx + 62, by + 4, cx + 48, by + 26, cx + 20, by + 26);
    ctx.lineTo(cx - 40, by + 24);
    ctx.bezierCurveTo(cx - 60, by + 22, cx - 64, by + 10, cx - 60, by - 4);
    ctx.fill();

    if (kind === 'boar')
    {
        // bờm lông cứng dọc sống lưng
        ctx.fillStyle = rgb(stripe);

        for (let i = 0; i < 14; i++)
        {
            const x = cx - 44 + i * 7;
            const y = by - 30 + Math.abs(i - 6) * 0.8;

            ctx.beginPath();
            ctx.moveTo(x - 4, y + 6);
            ctx.lineTo(x + 1, y - 7 - noise(i, 2) * 5);
            ctx.lineTo(x + 5, y + 6);
            ctx.fill();
        }
    }
    else if (kind === 'wolf')
    {
        // lông sẫm trên lưng
        ctx.fillStyle = rgb(stripe, 0.55);
        ctx.beginPath();
        ctx.moveTo(cx - 54, by - 10);
        ctx.bezierCurveTo(cx - 40, by - 34, cx + 30, by - 38, cx + 46, by - 18);
        ctx.bezierCurveTo(cx + 20, by - 22, cx - 20, by - 20, cx - 54, by - 10);
        ctx.fill();
    }

    // vằn hổ (theo nhiễu để không đều)
    ctx.fillStyle = rgb(stripe, 0.9);

    for (let i = 0; i < (kind === 'tiger' ? 9 : 0); i++)
    {
        const x = cx - 48 + i * 11 + noise(i, 3) * 4;
        const w = 3 + noise(i, 7) * 3;

        ctx.beginPath();
        ctx.moveTo(x - w, by - 30 + Math.abs(i - 4) * 1.5);
        ctx.quadraticCurveTo(x + 6, by - 8, x - 2, by + 8 + noise(i, 1) * 8);
        ctx.quadraticCurveTo(x + 4, by - 8, x + w, by - 30 + Math.abs(i - 4) * 1.5);
        ctx.fill();
    }

    legDraw(cx - 26, -leg, 0.95);
    legDraw(cx + 44, leg, 0.95);

    // đầu
    const hx = cx + 58 + (p.lunge || 0) * 0.6;
    const hy = by - 22 + (p.headDip || 0);
    const hg = ctx.createRadialGradient(hx - 6, hy - 8, 4, hx, hy, 28);

    hg.addColorStop(0, rgb(shade(body, 1.3)));
    hg.addColorStop(1, rgb(shade(body, 0.85)));
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 24, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // má + mõm
    if (kind === 'wolf')
    {
        ctx.fillStyle = grad2(ctx, hx, hy, hx + 40, hy + 10, rgb(shade(body, 1.1)), rgb(belly));
        ctx.beginPath();
        ctx.moveTo(hx + 4, hy - 6);
        ctx.lineTo(hx + 40, hy + 4);
        ctx.lineTo(hx + 38, hy + 12);
        ctx.lineTo(hx + 4, hy + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1a1414';
        ctx.beginPath();
        ctx.ellipse(hx + 39, hy + 5, 4, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (kind === 'boar')
    {
        ctx.fillStyle = rgb(shade(body, 1.15));
        ctx.beginPath();
        ctx.moveTo(hx + 4, hy - 4);
        ctx.lineTo(hx + 34, hy + 6);
        ctx.lineTo(hx + 34, hy + 20);
        ctx.lineTo(hx + 2, hy + 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d89a8a';
        ctx.beginPath();
        ctx.ellipse(hx + 35, hy + 13, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // nanh
        ctx.fillStyle = '#fff6e0';
        ctx.beginPath();
        ctx.moveTo(hx + 22, hy + 16);
        ctx.quadraticCurveTo(hx + 30, hy + 12, hx + 28, hy + 2);
        ctx.lineTo(hx + 25, hy + 16);
        ctx.fill();
    }
    else
    {
        ctx.fillStyle = rgb(belly);
        ctx.beginPath();
        ctx.ellipse(hx + 12, hy + 9, 15, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2a1a14';
        ctx.beginPath();
        ctx.ellipse(hx + 25, hy + 3, 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    if (p.roar)
    {
        ctx.fillStyle = '#5a0f12';
        ctx.beginPath();
        ctx.ellipse(hx + 16, hy + 15, 10, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(hx + 9, hy + 9, 3, 6);
        ctx.fillRect(hx + 20, hy + 9, 3, 6);
    }

    // vằn trán, tai, mắt
    if (kind === 'tiger')
    {
        ctx.strokeStyle = rgb(stripe);
        ctx.lineWidth = 3;

        for (let i = 0; i < 3; i++)
        {
            ctx.beginPath();
            ctx.moveTo(hx - 4 + i * 6, hy - 20);
            ctx.lineTo(hx - 2 + i * 6, hy - 10);
            ctx.stroke();
        }

        ctx.fillStyle = rgb(shade(body, 0.8));
        ctx.beginPath();
        ctx.arc(hx - 12, hy - 18, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgb(belly);
        ctx.beginPath();
        ctx.arc(hx - 12, hy - 17, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    else
    {
        // tai nhọn
        const ear = kind === 'wolf' ? 20 : 11;

        ctx.fillStyle = rgb(shade(body, 0.75));
        ctx.beginPath();
        ctx.moveTo(hx - 16, hy - 10);
        ctx.lineTo(hx - 12, hy - 14 - ear);
        ctx.lineTo(hx - 2, hy - 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = rgb(belly, 0.8);
        ctx.beginPath();
        ctx.moveTo(hx - 12, hy - 12);
        ctx.lineTo(hx - 11, hy - 10 - ear);
        ctx.lineTo(hx - 6, hy - 13);
        ctx.closePath();
        ctx.fill();
    }

    ctx.fillStyle = o.eye ? rgb(o.eye) : '#ffe14a';
    ctx.beginPath();
    ctx.ellipse(hx + 9, hy - 5, 4, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.fillRect(hx + 9, hy - 7, 1.5, 4);
}

const TIGER_POSES = {
    idle0: { bob: 0 }, idle1: { bob: 1 },
    walk0: { leg: 0.35, bob: -1 }, walk1: { leg: 0, bob: -2 }, walk2: { leg: -0.35, bob: -1 }, walk3: { leg: 0, bob: 0 },
    atk0: { leg: 0.2, bob: -4, lunge: -6, headDip: -4 }, atk1: { leg: 0.4, bob: -2, lunge: 22, roar: true }, atk2: { leg: 0.2, bob: 0, lunge: 10, roar: true }
};

export function buildTigerHD(scene, key, opts, scale = 1)
{
    const frames = Object.keys(TIGER_POSES);
    const fw = Math.round(BEAST_W * scale), fh = Math.round(BEAST_H * scale);
    const { tex, ctx } = canvasTex(scene, key, fw * frames.length, fh);

    ctx.imageSmoothingQuality = 'high';

    frames.forEach((f, i) =>
    {
        const { c, ctx: fctx } = offscreen(BEAST_W, BEAST_H);

        drawTigerHD(fctx, opts, TIGER_POSES[f]);
        ctx.drawImage(outline(c), i * fw, 0, fw, fh);
        tex.add(f, 0, i * fw, 0, fw, fh);
    });

    tex.add('idle', 0, 0, 0, fw, fh);
    tex.add('attack', 0, frames.indexOf('atk1') * fw, 0, fw, fh);
    tex.customData.hdScale = scale;
    tex.refresh();
    scene.anims.create({ key: key + '_idle', frames: [ 'idle0', 'idle1' ].map(frame => ({ key, frame })), frameRate: 3, repeat: -1 });
    scene.anims.create({ key: key + '_walk', frames: [ 'walk0', 'walk1', 'walk2', 'walk3' ].map(frame => ({ key, frame })), frameRate: 9, repeat: -1 });
    scene.anims.create({ key: key + '_attack', frames: [ 'atk0', 'atk1', 'atk2', 'idle0' ].map(frame => ({ key, frame })), frameRate: 9, repeat: 0 });
}

// ───────────────────────── Hiệu ứng: lửa cuộn ─────────────────────────

// Bảng tra màu lửa 256 mức cho từng tông (tránh tính lại cho mỗi điểm ảnh)
const FIRE_LUT = {};

function fireLut(hue)
{
    if (!FIRE_LUT[hue])
    {
        const lut = new Uint8ClampedArray(256 * 4);

        for (let i = 0; i < 256; i++)
        {
            const [ r, g, b, a ] = fireColor(i / 255, hue);

            lut.set([ r, g, b, a * 255 ], i * 4);
        }

        FIRE_LUT[hue] = lut;
    }

    return FIRE_LUT[hue];
}

// Tính trường "độ nóng" (0..1) cho cả dải hình một lần, rồi tô ra nhiều tông màu.
function paintSheets(scene, entries, frameW, frameH, frames, heatAt, q = 0.5)
{
    // tính ở độ phân giải thấp (q) rồi phóng to mượt: lửa vốn mềm nên không thấy khác
    const fw = Math.round(frameW * q), fh = Math.round(frameH * q);
    const W = fw * frames;
    const heat = new Uint8Array(W * fh);

    for (let f = 0; f < frames; f++)
    {
        for (let y = 0; y < fh; y++)
        {
            for (let x = 0; x < fw; x++)
            {
                heat[y * W + f * fw + x] = heatAt(f, x / q, y / q) * 255;
            }
        }
    }

    for (const [ key, hue ] of entries)
    {
        const { c: small, ctx: sctx } = offscreen(W, fh);
        const img = sctx.createImageData(W, fh);
        const d = img.data;
        const lut = fireLut(hue);

        for (let i = 0; i < heat.length; i++)
        {
            const h = heat[i] * 4;

            d[i * 4] = lut[h];
            d[i * 4 + 1] = lut[h + 1];
            d[i * 4 + 2] = lut[h + 2];
            d[i * 4 + 3] = lut[h + 3];
        }

        sctx.putImageData(img, 0, 0);

        const { tex, ctx } = canvasTex(scene, key, frameW * frames, frameH);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        for (let f = 0; f < frames; f++)
        {
            ctx.drawImage(small, f * fw, 0, fw, fh, f * frameW, 0, frameW, frameH);
            tex.add('f' + f, 0, f * frameW, 0, frameW, frameH);
        }

        tex.refresh();
    }
}
// Cột lửa bốc lên. entries: [[key, 'fire'|'gold'|'ice'], …] dùng chung một hình dạng.
export function buildFlameSheets(scene, entries, frames = 14, W = 80, H = 136)
{
    const noise = makeNoise(53, 64);

    paintSheets(scene, entries, W, H, frames, (f, x, y) =>
    {
        const t = (f / frames) * 64;
        const v = y / H;                    // 0 đỉnh → 1 đáy
        const u = (x / W - 0.5) * 2;        // -1..1
        const body = Math.max(0, 1 - Math.abs(u) / (0.25 + v * 0.75));

        if (body <= 0)
        {
            return 0;
        }

        const n = fbm(noise, x * 96 / W / 14, y * 160 / H / 14 + t, 4);
        const heat = body * (0.35 + v * 0.95) * (n * 1.5 - 0.15) * Math.min(1, (1 - v) * 6);

        return Math.max(0, Math.min(1, heat));
    });

    for (const [ key ] of entries)
    {
        scene.anims.create({
            key: key + '_burn',
            frames: Array.from({ length: frames }, (_, i) => ({ key, frame: 'f' + i })),
            frameRate: 22,
            repeat: -1
        });
    }
}

export function buildFlameSheet(scene, key, hue = 'fire')
{
    buildFlameSheets(scene, [ [ key, hue ] ]);
}

// Quả cầu lửa nổ tung (nở ra rồi tan)
export function buildBlastSheets(scene, entries, frames = 12, S = 160)
{
    const noise = makeNoise(103, 64);

    paintSheets(scene, entries, S, S, frames, (f, x, y) =>
    {
        const k = f / (frames - 1);
        const radius = 0.25 + k * 0.75;
        const dx = (x / S - 0.5) * 2, dy = (y / S - 0.5) * 2;
        const r = Math.hypot(dx, dy);

        if (r > 1.25 * radius + 0.05)
        {
            return 0;
        }

        const ang = Math.atan2(dy, dx);
        const n = fbm(noise, Math.cos(ang) * 3 + 8, Math.sin(ang) * 3 + r * 6 - k * 6, 4);
        const edge = radius * (0.75 + n * 0.5);
        let heat = Math.max(0, 1 - r / edge) * 1.6 * (1 - Math.pow(k, 1.6));

        heat *= Math.min(1, 0.35 + Math.abs(r - radius * 0.55) * 3 + (1 - k));

        return Math.max(0, Math.min(1, heat * (0.6 + n * 0.7)));
    });

    for (const [ key ] of entries)
    {
        scene.anims.create({
            key: key + '_play',
            frames: Array.from({ length: frames }, (_, i) => ({ key, frame: 'f' + i })),
            frameRate: 20,
            repeat: 0
        });
    }
}

export function buildBlastSheet(scene, key, hue = 'fire')
{
    buildBlastSheets(scene, [ [ key, hue ] ]);
}
// ───────────────────────── Vòng phù văn, cột sáng, sét ─────────────────────────

export function buildRuneCircle(scene, key, color)
{
    const S = 320;
    const { tex, ctx } = canvasTex(scene, key, S, S);
    const c = S / 2;

    ctx.shadowColor = rgb(color);
    ctx.shadowBlur = 12;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';

    for (const [ r, w ] of [ [ 150, 4 ], [ 132, 2 ], [ 92, 3 ], [ 80, 1.5 ] ])
    {
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(c, c, r, 0, Math.PI * 2);
        ctx.stroke();
    }

    // ngôi sao tám cánh
    ctx.lineWidth = 2;
    ctx.beginPath();

    for (let i = 0; i <= 8; i++)
    {
        const a = (i * 3 / 8) * Math.PI * 2;
        const x = c + Math.cos(a) * 128, y = c + Math.sin(a) * 128;

        if (i === 0)
        {
            ctx.moveTo(x, y);
        }
        else
        {
            ctx.lineTo(x, y);
        }
    }

    ctx.stroke();

    // ký hiệu cổ (vạch kiểu quẻ) quanh vòng
    ctx.fillStyle = 'rgba(255,255,255,0.95)';

    for (let i = 0; i < 16; i++)
    {
        const a = (i / 16) * Math.PI * 2;

        ctx.save();
        ctx.translate(c + Math.cos(a) * 141, c + Math.sin(a) * 141);
        ctx.rotate(a + Math.PI / 2);

        for (let k = 0; k < 3; k++)
        {
            const broken = ((i >> k) & 1) === 1;

            if (broken)
            {
                ctx.fillRect(-7, -5 + k * 4, 5, 2);
                ctx.fillRect(2, -5 + k * 4, 5, 2);
            }
            else
            {
                ctx.fillRect(-7, -5 + k * 4, 14, 2);
            }
        }

        ctx.restore();
    }

    tex.refresh();
}

export function buildPillar(scene, key)
{
    const W = 64, H = 256;
    const { tex, ctx } = canvasTex(scene, key, W, H);
    const g = ctx.createLinearGradient(0, 0, W, 0);

    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // mờ dần lên trên
    ctx.globalCompositeOperation = 'destination-in';
    const v = ctx.createLinearGradient(0, 0, 0, H);

    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.6, 'rgba(0,0,0,0.8)');
    v.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    tex.refresh();
}

// Sét phân nhánh: tạo sẵn vài biến thể
export function buildLightning(scene, count = 4)
{
    for (let n = 0; n < count; n++)
    {
        const W = 160, H = 420;
        const { tex, ctx } = canvasTex(scene, 'bolt' + n, W, H);
        const rnd = seeded(500 + n * 17);

        const branch = (x, y, angle, len, width, depth) =>
        {
            let px = x, py = y;
            const steps = Math.ceil(len / 14);

            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(px, py);

            for (let i = 0; i < steps; i++)
            {
                angle += (rnd() - 0.5) * 0.9;
                angle = Math.PI / 2 + (angle - Math.PI / 2) * 0.7;
                px += Math.cos(angle) * 14;
                py += Math.sin(angle) * 14;
                ctx.lineTo(px, py);

                if (depth < 2 && rnd() < 0.12)
                {
                    ctx.stroke();
                    branch(px, py, angle + (rnd() < 0.5 ? -0.9 : 0.9), len * 0.35, width * 0.55, depth + 1);
                    ctx.lineWidth = width;
                    ctx.beginPath();
                    ctx.moveTo(px, py);
                }
            }

            ctx.stroke();
        };

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,1)';
        ctx.shadowColor = 'rgba(200,220,255,1)';
        ctx.shadowBlur = 14;
        branch(W / 2, 0, Math.PI / 2, H - 10, 4, 0);
        ctx.shadowBlur = 0;
        tex.refresh();
    }
}

// Vệt kiếm khí hình trăng lưỡi liềm có đuôi mờ
export function buildCrescent(scene, key)
{
    const W = 220, H = 220;
    const { tex, ctx } = canvasTex(scene, key, W, H);
    const c = W / 2;

    for (let i = 0; i < 14; i++)
    {
        const k = i / 13;

        ctx.strokeStyle = `rgba(255,255,255,${0.04 + k * 0.6})`;
        ctx.lineWidth = 2 + k * 10;
        ctx.beginPath();
        ctx.arc(c - 30 + k * 30, c, 90 - k * 6, -Math.PI * (0.25 + k * 0.17), Math.PI * (0.25 + k * 0.17));
        ctx.stroke();
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(c, c, 84, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    tex.refresh();
}

export function buildSoftDots(scene)
{
    for (const [ key, size, stops ] of [
        [ 'glow', 128, [ [ 0, 'rgba(255,255,255,1)' ], [ 0.2, 'rgba(255,255,255,0.75)' ], [ 0.5, 'rgba(255,255,255,0.22)' ], [ 1, 'rgba(255,255,255,0)' ] ] ],
        [ 'ember', 12, [ [ 0, 'rgba(255,255,255,1)' ], [ 0.4, 'rgba(255,255,255,0.8)' ], [ 1, 'rgba(255,255,255,0)' ] ] ],
        [ 'shadowHD', 128, [ [ 0, 'rgba(0,0,0,0.6)' ], [ 0.6, 'rgba(0,0,0,0.3)' ], [ 1, 'rgba(0,0,0,0)' ] ] ]
    ])
    {
        const { tex, ctx } = canvasTex(scene, key, size, size);
        const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);

        stops.forEach(([ p, col ]) => g.addColorStop(p, col));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        tex.refresh();
    }

    // tia sáng nhọn (sparkle 4 cánh)
    const { tex, ctx } = canvasTex(scene, 'sparkle', 64, 64);

    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.quadraticCurveTo(35, 29, 64, 32);
    ctx.quadraticCurveTo(35, 35, 32, 64);
    ctx.quadraticCurveTo(29, 35, 0, 32);
    ctx.quadraticCurveTo(29, 29, 32, 0);
    ctx.fill();
    tex.refresh();
}
