/* TypeDrive City v1.0 — shared settings and data */

export const VERSION = 'v1.0';

/* world geometry */
export const ROAD_HALF = 9;
export const SPACING = 160;
export const INT_HALF = 12;
export const BLOCK_LEN = SPACING - INT_HALF * 2;
export const LANES = [-6.4, -2.4, 2.4, 6.4];
export const SIDE_LIMIT = 6.8;
export const POOL = 6;

/* modes */
export const RACE_DIST = 1500;
export const EASY_STEP = 800;
export const NORMAL_STEP = 450;
export const EASY_SIGNS_AT = 5300;
export const NORMAL_SIGNS_AT = 3200;

/* driving model — smooth target based, no impulses */
export const DRIVE = {
  ACCEL: 15,
  BOOST_ACCEL: 24,
  BRAKE: 26,
  WORD_BOOST: 3.6,
  BRAKE_CUT: 7.5,
  TARGET_DECAY: 1.6,
  CRUISE_FLOOR: 8,
  LANE_STEP: 3.2,
  LANE_EASE: 3.0,
  NUDGE: 1.2
};
export const MAX_SPEED_NORMAL = 36;
export const MAX_SPEED_RACE = 44;

export const LIGHT_CYCLE = 20;

/* day-night */
export const DAY_CYCLE = 180;
export const HEADLIGHT_ON_AT = 0.3;
export const SKY_KEYS = [
  { t:0.00, sky:0xf2a97e, fog:0xf0b893, sun:0xffc48a, sunI:1.6, hemiSky:0xffd9b8, hemiGnd:0x3b3630, hemiI:0.9, night:0.35, fogNear:80, fogFar:300, sunY:26 },
  { t:0.16, sky:0x9fc1e8, fog:0x9fc1e8, sun:0xfff2d8, sunI:2.6, hemiSky:0xcfe4ff, hemiGnd:0x30343c, hemiI:1.2, night:0.00, fogNear:90, fogFar:330, sunY:78 },
  { t:0.50, sky:0x9fc1e8, fog:0x9fc1e8, sun:0xfff2d8, sunI:2.6, hemiSky:0xcfe4ff, hemiGnd:0x30343c, hemiI:1.2, night:0.00, fogNear:90, fogFar:330, sunY:78 },
  { t:0.63, sky:0xe08658, fog:0xd98a67, sun:0xffa65c, sunI:1.7, hemiSky:0xffc49a, hemiGnd:0x33302e, hemiI:0.9, night:0.40, fogNear:75, fogFar:280, sunY:22 },
  { t:0.72, sky:0x0a1026, fog:0x0c1430, sun:0x5570b0, sunI:0.25, hemiSky:0x2a3a66, hemiGnd:0x0a0d14, hemiI:0.38, night:1.00, fogNear:45, fogFar:190, sunY:40 },
  { t:0.92, sky:0x0a1026, fog:0x0c1430, sun:0x5570b0, sunI:0.25, hemiSky:0x2a3a66, hemiGnd:0x0a0d14, hemiI:0.38, night:1.00, fogNear:45, fogFar:190, sunY:40 },
  { t:1.00, sky:0xf2a97e, fog:0xf0b893, sun:0xffc48a, sunI:1.6, hemiSky:0xffd9b8, hemiGnd:0x3b3630, hemiI:0.9, night:0.35, fogNear:80, fogFar:300, sunY:26 }
];

/* billboards */
export const SIGNS_POOL = 8;
export const SIGN_SPACING = 50;
export const SIGN_W = 640;
export const SIGN_H = 320;
export const SIGN_COLORS = {
  accel:{ bg:'#07200f', ink:'#4ade80', hex:0x4ade80 },
  brake:{ bg:'#220707', ink:'#ff6b6b', hex:0xff6b6b },
  left: { bg:'#07182a', ink:'#38bdf8', hex:0x38bdf8 },
  right:{ bg:'#241804', ink:'#fbbf24', hex:0xfbbf24 }
};
export const SHOPS = [
  { text:'CAFE',     ink:'#ff5d8f', bg:'#1a0714' },
  { text:'MART',     ink:'#4ade80', bg:'#06160e' },
  { text:'PHARMACY', ink:'#38bdf8', bg:'#04121c' },
  { text:'DINER',    ink:'#fbbf24', bg:'#1a1304' },
  { text:'BOOKS',    ink:'#c084fc', bg:'#120620' },
  { text:'GARAGE',   ink:'#f87171', bg:'#1c0707' },
  { text:'NOODLES',  ink:'#fb923c', bg:'#1b0d03' },
  { text:'HOTEL',    ink:'#67e8f9', bg:'#04161a' }
];

/* colours */
export const BUILD_COLORS = [0x8d99ae, 0xb08968, 0x6d6875, 0x9a8c98, 0x72757e, 0xa4ac86, 0xc0b7a4, 0x5c6b7a];
export const CAR_COLORS = [0x2a9d8f, 0xe9c46a, 0x457b9d, 0xf4a261, 0xcfd6de, 0x7b6ff0, 0xe76f51];
export const RACER_COLORS = [0x1d4ed8, 0x15803d, 0x7e22ce];
export const PLAYER_COLOR = 0xd62828;
export const LEAF_COLORS = [0x3f7d35, 0x4a8c3a, 0x356b2d, 0x5b9942];

/* quality presets */
export const QUALITY = {
  high:   { pr: 2,   shadow: 2048, shadows: true,  aniso: 8 },
  medium: { pr: 1.4, shadow: 1024, shadows: true,  aniso: 4 },
  low:    { pr: 1,   shadow: 512,  shadows: false, aniso: 1 }
};

/* typing */
export const ACTIONS = ['accel', 'brake', 'left', 'right'];
export const LABEL = { accel:'ACCELERATE', brake:'BRAKE', left:'LEFT', right:'RIGHT' };
export const ALPHA = 'abcdefghijklmnopqrstuvwxyz';

export const TIERS = [
  { name:'SINGLE LETTERS', kind:'letter', words:[] },
  { name:'SHORT WORDS', kind:'word', words:['cat','bus','dog','jam','key','log','map','net','oak','pin','run','sun','tap','van','wax','yes','zip','fog','gum','hat','ice','joy','mud','owl'] },
  { name:'MEDIUM WORDS', kind:'word', words:['bridge','cactus','driver','engine','flight','garden','hammer','island','jacket','kettle','ladder','magnet','number','orange','pencil','rocket','silver','tunnel','velvet','window','yellow','zigzag','puzzle','marble'] },
  { name:'LONG WORDS', kind:'word', words:['airport','backpack','calendar','daylight','elephant','football','gateway','hospital','internet','junction','keyboard','lantern','mountain','notebook','platform','quantity','railway','sandwich','triangle','umbrella','village','warehouse','yearbook','octopus'] },
  { name:'TRICKY SPELLING', kind:'word', words:['rhythm','bureau','conscience','maintenance','occurrence','separate','necessary','privilege','embarrass','liaison','mischievous','questionnaire','acknowledge','broccoli','definitely','fluorescent','guarantee','harassment','indictment','jewellery','knowledge','vacuum','threshold','unforeseen'] },
  { name:'RARE WORDS', kind:'word', words:['ubiquitous','quixotic','zephyr','labyrinth','ephemeral','mellifluous','nefarious','obfuscate','quagmire','resplendent','serendipity','taciturn','umbrage','winsome','xenial','yearning','zealotry','juxtapose','kaleidoscope','perfunctory','garrulous','insouciant','diaphanous','effervescent'] }
];

export const RACE_LABELS = [
  'Race 1 — words practice',
  'Race 2 — harder words',
  'Race 3 — traffic on the road',
  'Race 4 — words on billboards',
  'Race 5 — traffic + billboards'
];
export const OBJ_NAMES = ['CHECKPOINT', 'DELIVERY STOP', 'PARKING BAY'];

/* achievements */
export const ACHIEVEMENTS = [
  { id:'first', name:'First Drive',       desc:'Finish any run.' },
  { id:'d1000', name:'Commuter',          desc:'Reach 1,000 m in one run.' },
  { id:'d5000', name:'Long Hauler',       desc:'Reach 5,000 m in one run.' },
  { id:'combo', name:'In The Zone',       desc:'Reach combo x15.' },
  { id:'wpm40', name:'Fast Fingers',      desc:'Finish a run at 40 WPM or more.' },
  { id:'acc95', name:'Precision Driver',  desc:'Finish at 95% accuracy with 20+ words.' },
  { id:'clean', name:'Model Citizen',     desc:'Finish a 1,000 m+ Normal run with no violations.' },
  { id:'neon',  name:'Neon Reader',       desc:'Type a word straight off a billboard.' },
  { id:'win1',  name:'Podium',            desc:'Win a race.' },
  { id:'champ', name:'City Champion',     desc:'Win all 5 races.' }
];

export const LS = {
  get(k, d){ try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
  set(k, v){ try { localStorage.setItem(k, String(v)); } catch (e) {} },
  num(k, d){ const v = Number(LS.get(k, d)); return isFinite(v) ? v : d; }
};