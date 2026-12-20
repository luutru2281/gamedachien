// Dữ liệu game: môn phái, chiêu thức, quái vật, tên nhân vật, câu chat.
// Mọi tên gọi ở đây là sáng tác riêng cho Đả Chiến Giang Hồ.

export const WORLD_SIZE = 3200;
export const TOWN = { x: 1600, y: 1600, r: 330 };

export const SAVE_KEY = 'gamedachien-save-v1';

// Loại chiêu:
//  melee      – đánh một mục tiêu ở gần
//  projectile – bắn ám khí/chưởng lực bay thẳng (count, spread, pierce)
//  aoeSelf    – chưởng lực toả quanh người
//  aoeTarget  – giáng xuống vùng quanh mục tiêu/con trỏ (delay)
//  dash       – lướt tới mục tiêu rồi chém
//  heal       – hồi máu + tăng phòng thủ
export const CLASSES = {
    kiem: {
        id: 'kiem',
        name: 'Kiếm Khách',
        desc: 'Cận chiến nhanh nhẹn, kiếm pháp liên hoàn.',
        robe: 0x3c6fb4, trim: 0xd8e4f2, hair: 0x1c1a18, weapon: 'sword',
        baseHp: 160, hpGrow: 26, baseMp: 60, mpGrow: 6, atk: 14, atkGrow: 3.2, def: 8, defGrow: 1.6,
        speed: 175,
        basic: { name: 'Kiếm Pháp', type: 'melee', range: 70, cd: 650, mult: 1, color: 0xbfe3ff },
        skills: [
            { name: 'Phong Ảnh Trảm', type: 'aoeSelf', mp: 10, cd: 3000, mult: 1.5, radius: 120, color: 0x9fd8ff, icon: 'arc' },
            { name: 'Lưu Tinh Kiếm', type: 'dash', mp: 14, cd: 5000, mult: 2.4, range: 340, color: 0xffffff, icon: 'dash' },
            { name: 'Kiếm Khí Phá', type: 'projectile', mp: 12, cd: 2500, mult: 1.7, range: 480, count: 3, spread: 0.18, speed: 620, pierce: true, color: 0x7fc8ff, icon: 'bolt' },
            { name: 'Hộ Thể Chân Khí', type: 'heal', mp: 25, cd: 15000, heal: 0.3, buffDef: 1.5, buffMs: 8000, color: 0x9dffb8, icon: 'heal' }
        ]
    },
    thuat: {
        id: 'thuat',
        name: 'Thuật Sĩ',
        desc: 'Điều khiển hỏa, lôi từ xa. Máu mỏng, sát thương lớn.',
        robe: 0xa8322d, trim: 0xf3c86b, hair: 0x2a1c14, weapon: 'fan',
        baseHp: 120, hpGrow: 18, baseMp: 110, mpGrow: 11, atk: 16, atkGrow: 3.6, def: 5, defGrow: 1.1,
        speed: 165,
        basic: { name: 'Hỏa Cầu', type: 'projectile', range: 300, cd: 800, mult: 1, count: 1, speed: 520, color: 0xff9a3c },
        skills: [
            { name: 'Hỏa Long Châm', type: 'projectile', mp: 12, cd: 2200, mult: 1.3, range: 440, count: 5, spread: 0.22, speed: 560, color: 0xff6a2a, icon: 'fire' },
            { name: 'Lôi Đình Chú', type: 'aoeTarget', mp: 20, cd: 4500, mult: 2.6, range: 420, radius: 110, delay: 450, color: 0xbfa6ff, icon: 'thunder' },
            { name: 'Băng Tâm Quyết', type: 'aoeSelf', mp: 16, cd: 6000, mult: 1.4, radius: 170, slow: 0.45, slowMs: 3000, color: 0x8fe9ff, icon: 'ice' },
            { name: 'Hồi Xuân Thuật', type: 'heal', mp: 28, cd: 12000, heal: 0.4, color: 0x9dffb8, icon: 'heal' }
        ]
    },
    dao: {
        id: 'dao',
        name: 'Đao Khách',
        desc: 'Trâu bò, đao nặng chém lan. Dễ chơi nhất.',
        robe: 0x5d4a2e, trim: 0xc9a25a, hair: 0x121110, weapon: 'blade',
        baseHp: 210, hpGrow: 34, baseMp: 45, mpGrow: 4, atk: 13, atkGrow: 2.9, def: 11, defGrow: 2.1,
        speed: 160,
        basic: { name: 'Đao Pháp', type: 'melee', range: 75, cd: 750, mult: 1.1, color: 0xffd27f },
        skills: [
            { name: 'Toàn Phong Đao', type: 'aoeSelf', mp: 10, cd: 2800, mult: 1.6, radius: 135, color: 0xffc35a, icon: 'spin' },
            { name: 'Liệt Địa Trảm', type: 'aoeTarget', mp: 14, cd: 4500, mult: 2.2, range: 260, radius: 120, delay: 250, stun: 1200, color: 0xff8b3d, icon: 'slam' },
            { name: 'Mãnh Hổ Xung', type: 'dash', mp: 12, cd: 5500, mult: 2.0, range: 320, color: 0xffe2a8, icon: 'dash' },
            { name: 'Kim Cang Thể', type: 'heal', mp: 20, cd: 16000, heal: 0.25, buffDef: 2, buffMs: 10000, color: 0xffe066, icon: 'shield' }
        ]
    }
};

export const MONSTERS = {
    soi: { name: 'Sói Hoang', tex: 'm_wolf', minLv: 1, maxLv: 4, hp: 55, atk: 7, def: 2, exp: 14, gold: [ 1, 4 ], speed: 120, range: 45, aggro: 0, scale: 1 },
    heo: { name: 'Heo Rừng', tex: 'm_boar', minLv: 3, maxLv: 7, hp: 115, atk: 12, def: 4, exp: 26, gold: [ 2, 6 ], speed: 105, range: 48, aggro: 0, scale: 1 },
    tac: { name: 'Sơn Tặc', tex: 'm_bandit', minLv: 6, maxLv: 11, hp: 210, atk: 20, def: 7, exp: 48, gold: [ 5, 14 ], speed: 125, range: 55, aggro: 170, scale: 1 },
    ho: { name: 'Mãnh Hổ', tex: 'm_tiger', minLv: 10, maxLv: 16, hp: 400, atk: 32, def: 11, exp: 90, gold: [ 9, 24 ], speed: 140, range: 55, aggro: 190, scale: 1.15 },
    boss: { name: 'Hắc Hổ Vương', tex: 'm_tiger_boss', minLv: 18, maxLv: 18, hp: 5200, atk: 58, def: 18, exp: 1500, gold: [ 180, 320 ], speed: 135, range: 80, aggro: 260, scale: 1.9, boss: true, respawn: 60000 }
};

// Khu vực luyện công: tâm, bán kính, loại quái, số lượng.
export const ZONES = [
    { name: 'Rừng Trúc Đông', x: 2380, y: 1520, r: 320, type: 'soi', count: 16 },
    { name: 'Đồi Cỏ Bắc', x: 1550, y: 820, r: 340, type: 'heo', count: 13 },
    { name: 'Hẻm Núi Tây', x: 820, y: 1700, r: 350, type: 'tac', count: 13 },
    { name: 'Thung Lũng Nam', x: 1700, y: 2480, r: 380, type: 'ho', count: 12 },
    { name: 'Hang Hắc Hổ', x: 2650, y: 2700, r: 180, type: 'boss', count: 1 }
];

export const NAME_PARTS = {
    first: [ 'Tiểu', 'Lãng', 'Vô', 'Thiên', 'Huyết', 'Phong', 'Bạch', 'Hắc', 'Cô', 'Tuyết', 'Mộng', 'Lôi', 'Thanh', 'Nguyệt', 'Túy', 'Hàn', 'Kim', 'Ngạo', 'Dạ', 'Vân' ],
    second: [ 'Long', 'Kiếm', 'Ảnh', 'Phong', 'Vũ', 'Tâm', 'Hồ', 'Sơn', 'Lang', 'Khách', 'Tuyết', 'Nhân', 'Đao', 'Hiệp', 'Tinh', 'Thần', 'Vương', 'Hạc', 'Mai', 'Nguyệt' ],
    suffix: [ '', '', '', '', '99', 'VN', 'x', '2k', 'Pro', '7', '', 'TQ', 'HP', '88' ]
};

export const TITLES = [ 'Tân Thủ', 'Hiệp Khách', 'Lãng Tử', 'Anh Hùng Trẻ', 'Cao Thủ', 'Đại Hiệp' ];

export const GUILDS = [ 'Thiên Hạ Hội', 'Phong Vân Các', 'Huyết Kiếm Minh', 'Túy Tiên Lâu', '' , '' ];

export const CHAT_LINES = [
    'Ai đi đánh Hắc Hổ Vương không? Còn thiếu 2 người!',
    'Thuật Sĩ cấp 12 tìm tổ đội luyện công nhé',
    'Bán bình máu giá rẻ ở quảng trường đây',
    'Hẻm Núi Tây đông quá, sơn tặc không kịp mọc',
    'Bang Phong Vân Các tuyển thành viên, ib mình',
    'hôm nay rớt toàn đồ rác :((',
    'Có ai thấy hổ vương chưa?',
    'Đao Khách đi Thung Lũng Nam giết hổ không?',
    'Cảm ơn huynh đài đã cứu mạng 🙏',
    'Ai chỉ mình chỗ luyện cấp 5 với',
    'Thuật Sĩ đánh xa sướng ghê',
    'Đội mình đủ người rồi nha',
    'Ủa sao hổ đánh đau thế',
    'GG! hạ được boss rồi anh em ơi',
    'Kiếm Khách full combo 1-2-3 là bay màu hết',
    'Treo máy auto qua đêm có ổn không mọi người?',
    'Cần 1 Thuật Sĩ buff máu',
    'Server hôm nay đông vui quá'
];

export const CHAT_CHANNELS = [
    { name: 'Thế giới', color: '#f7d774' },
    { name: 'Lân cận', color: '#ffffff' },
    { name: 'Tổ đội', color: '#8fe9ff' },
    { name: 'Bang hội', color: '#9dff9d' }
];

export const SHOP = {
    hp: { name: 'Kim Sang Dược', price: 8, heal: 0.35 },
    mp: { name: 'Thanh Tâm Tán', price: 8, heal: 0.4 }
};

export function expToNext(level)
{
    return Math.floor(40 * Math.pow(level, 1.55) + 20);
}

export function randomName(rng = Math.random)
{
    const pick = arr => arr[Math.floor(rng() * arr.length)];

    return pick(NAME_PARTS.first) + pick(NAME_PARTS.second) + pick(NAME_PARTS.suffix);
}
