import Phaser from 'phaser';
import { buildAllTextures, buildAnimations } from '../textures.js';

export class BootScene extends Phaser.Scene
{
    constructor ()
    {
        super('Boot');
    }

    create ()
    {
        buildAllTextures(this);
        buildAnimations(this);
        this.scene.start('Menu');
    }
}
