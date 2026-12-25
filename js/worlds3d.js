// The rendered worlds: how each one's layers and things are put together (js/worlds/<id>.js, tools/render/README.md).
// A function gets im(name) (a rendered piece where it was rendered), at (where each piece lies: [x, y, w, h]), and which
// look it is (look, snow, night, dusk); it returns { back, near?, top, air?, wide? }: svg for behind and in front of
// everybody, the colour of the sky's top, what floats in the air (js/life.js), how far the camera may turn (1: to the edges).
import candy from './worlds/candy.js';
import fairy from './worlds/fairy.js';
import skyIslands from './worlds/sky.js';
import candyFactory from './worlds/candyFactory.js';
import castle from './worlds/castle.js';
import castleGarden from './worlds/castleGarden.js';
import dojo from './worlds/dojo.js';
import dojoHall from './worlds/dojoHall.js';
import garden from './worlds/garden.js';
import irish from './worlds/irish.js';
import gardenPond from './worlds/gardenPond.js';
import farm from './worlds/farm.js';
import jungle from './worlds/jungle.js';
import irishCliffs from './worlds/irishCliffs.js';
import night from './worlds/night.js';
import dino from './worlds/dino.js';
import aurora from './worlds/aurora.js';
import spaceMoon from './worlds/spaceMoon.js';
import space from './worlds/space.js';
import winter from './worlds/winter.js';
import reef from './worlds/reef.js';
import winterRink from './worlds/winterRink.js';
import beach from './worlds/beach.js';
import beachPier from './worlds/beachPier.js';
import village from './worlds/village.js';

export const WORLDS3D = { castle, castleGarden, dojo, dojoHall, village, candy, candyFactory, fairy, sky: skyIslands, garden, gardenPond, irish, farm, jungle, irishCliffs, night, dino, aurora, spaceMoon, space, winter, beach, winterRink, reef, beachPier };
