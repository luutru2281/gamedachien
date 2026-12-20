import { SAVE_KEY } from './data.js';

// Lưu tiến trình trong trình duyệt (localStorage). Lỗi lưu không được làm hỏng game.
export function loadSave()
{
    try
    {
        const raw = localStorage.getItem(SAVE_KEY);

        if (!raw)
        {
            return null;
        }

        const data = JSON.parse(raw);

        if (!data || typeof data.name !== 'string' || typeof data.cls !== 'string')
        {
            return null;
        }

        return {
            name: data.name.slice(0, 16),
            cls: data.cls,
            level: Math.max(1, Math.min(99, data.level | 0)),
            exp: Math.max(0, data.exp | 0),
            gold: Math.max(0, data.gold | 0),
            hpPot: Math.max(0, data.hpPot | 0),
            mpPot: Math.max(0, data.mpPot | 0)
        };
    }
    catch
    {
        return null;
    }
}

export function writeSave(data)
{
    try
    {
        localStorage.setItem(SAVE_KEY, JSON.stringify(data));

        return true;
    }
    catch
    {
        return false;
    }
}

export function clearSave()
{
    try
    {
        localStorage.removeItem(SAVE_KEY);
    }
    catch
    {
        // bỏ qua
    }
}
