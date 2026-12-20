import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { WorldScene } from './scenes/WorldScene.js';
import { UIScene } from './scenes/UIScene.js';

const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: 1024,
    height: 768,
    backgroundColor: '#1a1710',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    input: {
        mouse: { preventDefaultWheel: true }
    },
    disableContextMenu: true,
    scene: [ BootScene, MenuScene, WorldScene, UIScene ]
});

game.events.once(Phaser.Core.Events.READY, () =>
{
    document.getElementById('loading')?.remove();
});

// Cho phép công cụ kiểm thử đọc trạng thái game.
window.__game = game;
