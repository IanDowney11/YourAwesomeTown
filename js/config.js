export const CONFIG = {
  MAP_HALF: 100,
  GRID: 2,

  PLAYER: { SPEED: 7, RUN_SPEED: 13 },

  CAMERA: { DIST: 12, MIN_PITCH: 0.15, MAX_PITCH: 1.1, LAG: 0.1 },

  ECONOMY: { START_TOKENS: 0 },

  MAX_BUILDINGS: 200,
  MAX_FURNITURE: 50,

  ZONES: {
    park:    { label: 'Park Area',          cost: 30,  color: 0x90ee90, x: -80, z:  20, w: 60, h: 60 },
    school:  { label: 'School Area',        cost: 50,  color: 0xffd700, x:  20, z: -80, w: 60, h: 60 },
    mall:    { label: 'Mall & Supermarket', cost: 75,  color: 0xff69b4, x: -80, z: -80, w: 60, h: 60 },
    carshop: { label: 'Car Shop Area',      cost: 40,  color: 0x87ceeb, x:  20, z:  20, w: 50, h: 50 },
    petshop: { label: 'Pet Shop Area',      cost: 40,  color: 0xdda0dd, x:  70, z:  20, w: 30, h: 30 },
    beach:   { label: 'Beach Area',         cost: 100, color: 0xf4d03f, x: -100, z: 60, w: 200, h: 40 },
  },

  CARS: [
    { id: 'sedan',  name: 'Cozy Sedan',    price: 50,  color: 0xff6b6b, bw: 1.8, bh: 0.8, bl: 3.8 },
    { id: 'suv',    name: 'Town SUV',      price: 80,  color: 0x74b9ff, bw: 2.0, bh: 1.0, bl: 4.2 },
    { id: 'truck',  name: 'Pickup Truck',  price: 120, color: 0x55efc4, bw: 2.1, bh: 0.9, bl: 5.0 },
    { id: 'sports', name: 'Speedy Sports', price: 200, color: 0xfdcb6e, bw: 1.7, bh: 0.6, bl: 3.5 },
  ],

  BUILDINGS: [
    { id: 'house_sm', name: 'Small House',   cat: 'buildings',   w: 6,   h: 5,   d: 6,   color: 0xffeaa7, roof: 0xe17055 },
    { id: 'house_md', name: 'Medium House',  cat: 'buildings',   w: 8,   h: 6,   d: 8,   color: 0xdfe6e9, roof: 0x6c5ce7 },
    { id: 'house_lg', name: 'Large House',   cat: 'buildings',   w: 10,  h: 7,   d: 10,  color: 0xfab1a0, roof: 0x00b894 },
    { id: 'road_str', name: 'Straight Road', cat: 'roads',       w: 4,   h: 0.1, d: 8,   color: 0x636e72, roof: null },
    { id: 'road_crn', name: 'Corner Road',   cat: 'roads',       w: 4,   h: 0.1, d: 4,   color: 0x636e72, roof: null },
    { id: 'tree',     name: 'Tree',          cat: 'decorations', w: 2,   h: 6,   d: 2,   color: 0x00b894, roof: null, isTree: true },
    { id: 'lamp',     name: 'Street Lamp',   cat: 'decorations', w: 0.4, h: 5,   d: 0.4, color: 0xfdcb6e, roof: null },
    { id: 'bench',    name: 'Bench',         cat: 'decorations', w: 2,   h: 0.8, d: 0.8, color: 0xa29bfe, roof: null },
    { id: 'fence',    name: 'Fence',         cat: 'decorations', w: 4,   h: 1.2, d: 0.2, color: 0xffffff, roof: null },
    { id: 'fountain', name: 'Fountain',      cat: 'decorations', w: 3,   h: 1.5, d: 3,   color: 0x74b9ff, roof: null },
    { id: 'sign',     name: 'Sign',          cat: 'decorations', w: 1,   h: 2,   d: 0.2, color: 0xfdcb6e, roof: null },
  ],

  FURNITURE: [
    { id: 'bed',        name: 'Bed',         w: 2,   h: 0.8, d: 3,   color: 0x6c5ce7 },
    { id: 'sofa',       name: 'Sofa',        w: 3,   h: 1,   d: 1.2, color: 0xe17055 },
    { id: 'table',      name: 'Table',       w: 2,   h: 0.8, d: 1.2, color: 0xd4a76a },
    { id: 'chair',      name: 'Chair',       w: 1,   h: 1,   d: 1,   color: 0x74b9ff },
    { id: 'shelf',      name: 'Bookshelf',   w: 1.5, h: 2.5, d: 0.5, color: 0xa29bfe },
    { id: 'plant',      name: 'Plant',       w: 0.8, h: 1.5, d: 0.8, color: 0x00b894 },
    { id: 'tv',         name: 'TV',          w: 2,   h: 1.2, d: 0.2, color: 0x2d3436 },
    { id: 'wardrobe',   name: 'Wardrobe',    w: 2,   h: 2.5, d: 0.8, color: 0x636e72 },
    { id: 'desk',       name: 'Desk',        w: 2,   h: 0.8, d: 1,   color: 0xdfe6e9 },
    { id: 'floor_lamp', name: 'Floor Lamp',  w: 0.5, h: 2,   d: 0.5, color: 0xfdcb6e },
    { id: 'rug',        name: 'Rug',         w: 3,   h: 0.05,d: 2,   color: 0xfd79a8 },
    { id: 'piano',      name: 'Piano',       w: 1.5, h: 1.5, d: 2,   color: 0x2d3436 },
  ],

  NPCS: [
    { id: 'mayor',    name: 'Mayor Bob',  color: 0x2980b9, x: 6,   z: -12, zone: null,      dialog: "Welcome to Your Awesome Town! Complete my daily tasks to earn tokens!" },
    { id: 'teacher',  name: 'Ms. Kelly', color: 0xe74c3c, x: 50,  z: -50, zone: 'school',  dialog: "Welcome to the school! Education is the key to a great town!" },
    { id: 'shopkeep', name: 'Sam',       color: 0x27ae60, x: -50, z: -50, zone: 'mall',    dialog: "Welcome to the mall! We have everything you need!" },
    { id: 'mechanic', name: 'Mia',       color: 0xf39c12, x: 35,  z: 45,  zone: 'carshop', dialog: "Need a car? Check out our amazing collection!" },
    { id: 'petowner', name: 'Lily',      color: 0x8e44ad, x: 75,  z: 35,  zone: 'petshop', dialog: "Hello! Our pets are adorable and friendly!" },
  ],

  TASK_TEMPLATES: [
    { id: 'talk_mayor',  label: 'Talk to Mayor Bob',            tokens: 10, type: 'talk',     npcId: 'mayor' },
    { id: 'place_bench', label: 'Place a bench in your town',   tokens: 10, type: 'place',    targetId: 'bench',    count: 1 },
    { id: 'place_tree',  label: 'Plant 2 trees',                tokens: 15, type: 'place',    targetId: 'tree',     count: 2 },
    { id: 'place_house', label: 'Build a new house',            tokens: 25, type: 'place',    targetId: 'house_sm', count: 1 },
    { id: 'place_road',  label: 'Lay down a road segment',      tokens: 10, type: 'place',    targetId: 'road_str', count: 1 },
    { id: 'place_any3',  label: 'Place any 3 objects',          tokens: 20, type: 'placeAny', count: 3 },
    { id: 'drive_car',   label: 'Drive a car for 10 seconds',   tokens: 20, type: 'drive',    duration: 10 },
    { id: 'place_lamp',  label: 'Place a street lamp',          tokens: 10, type: 'place',    targetId: 'lamp',     count: 1 },
    { id: 'place_fence', label: 'Add a fence to your town',     tokens: 10, type: 'place',    targetId: 'fence',    count: 1 },
    { id: 'place_fountain', label: 'Build a fountain',          tokens: 15, type: 'place',    targetId: 'fountain', count: 1 },
  ],

  HOUSE: {
    ROOM_W: 14,
    ROOM_H: 5,
    ROOM_D: 14,
    WALL_COLOR: 0xfff5e6,
    FLOOR_COLOR: 0xd4a76a,
    DOOR_COLOR: 0xa0522d,
  },
};
