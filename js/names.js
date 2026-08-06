/* Medieval-flavoured name generation, deterministic per world seed. */
'use strict';

const Names = (function () {

  const REALM_A = ['Ael', 'Bel', 'Cal', 'Dor', 'Eri', 'Fen', 'Gal', 'Har', 'Ith', 'Kar',
    'Lor', 'Mor', 'Nor', 'Or', 'Pel', 'Quel', 'Ros', 'Sar', 'Tal', 'Um', 'Val', 'Wes', 'Yr'];
  const REALM_B = ['an', 'en', 'ar', 'or', 'ath', 'eth', 'and', 'un', 'is', 'em', 'av', 'il'];
  const REALM_C = ['dor', 'gard', 'mark', 'wick', 'thas', 'mere', 'fell', 'heim', 'ria',
    'moor', 'shire', 'vale', 'reach', 'land', 'tir', 'wen'];

  const TOWN_A = ['Ald', 'Ash', 'Bar', 'Brack', 'Cold', 'Dun', 'Elm', 'Fair', 'Glen', 'Grey',
    'Hazel', 'High', 'Holly', 'Kings', 'Lang', 'Mill', 'North', 'Oak', 'Old', 'Raven',
    'Salt', 'Stan', 'Stone', 'Thorn', 'Well', 'West', 'Whit', 'Winter', 'Wolf', 'Wood'];
  const TOWN_B = ['bourne', 'bridge', 'brook', 'bury', 'by', 'combe', 'cott', 'dale', 'den',
    'field', 'ford', 'gate', 'ham', 'haven', 'hollow', 'hurst', 'leigh', 'mere', 'minster',
    'moor', 'more', 'stead', 'thorpe', 'ton', 'wick', 'worth'];

  const SEA_KIND = ['Sea', 'Sea', 'Deep', 'Gulf', 'Expanse', 'Reach'];
  const SEA_NAME = ['Whales', 'Storms', 'Glass', 'Mists', 'Serpents', 'Pearls', 'Widows',
    'Herrings', 'Drowned Bells', 'Broken Oars', 'the Moon', 'Silence', 'Salt', 'Old Kings',
    'Lost Sails', 'Grey Gulls', 'Amber', 'Leviathans'];

  const MTN_A = ['Grey', 'Iron', 'Cloud', 'Storm', 'Winter', 'Broken', 'Sleeping', 'Old',
    'Raven', 'Thunder', 'Bleak', 'Hollow', 'Frost', 'Red', 'Silent', 'Giant’s'];
  const MTN_B = ['Peaks', 'Fangs', 'Crags', 'Spires', 'Teeth', 'Heights', 'Wall', 'Horns',
    'Watch', 'Crown', 'Ridges', 'Barrows'];

  const FOR_A = ['Elder', 'Whisper', 'Black', 'Green', 'Tangle', 'Moss', 'Deer', 'Owl',
    'Bramble', 'Autumn', 'Silver', 'Wolf', 'Hart', 'Nightingale', 'Fern', 'Yew'];
  const FOR_B = ['wood', 'wold', ' Forest', ' Weald', ' Thicket', 'shade', ' Glades', 'holt'];

  const RIVER_A = ['Silver', 'Swift', 'Reed', 'Otter', 'Cold', 'Winding', 'Mother', 'Salmon',
    'Dark', 'Bright', 'Merry', 'Stony'];
  const RIVER_B = ['run', 'water', 'flow', 'beck', 'bourne', 'rush', 'stream'];

  const RUIN = ['Fallen Keep', 'Sunken Abbey', 'Old Watchtower', 'Broken Hall', 'Elder Ruin',
    'Forgotten Fort', 'Shattered Gate', 'Hollow Keep'];
  const SHRINE = ['Wayside Shrine', 'Hermit’s Cell', 'Saint’s Rest', 'Pilgrim Stone',
    'Quiet Chapel', 'Anchorite’s Shrine'];
  const CIRCLE = ['Standing Stones', 'the Old Ring', 'Giants’ Dance', 'Moon Circle',
    'the Nine Sisters', 'Barrow Stones'];
  const TOWER = ['Beacon Tower', 'the Far Watch', 'Warden’s Tower', 'the Grey Watch',
    'Sea Watch'];

  const REALM_TITLE = ['The Realm of', 'The Kingdom of', 'The Marches of', 'The Old Lands of',
    'The Dominion of', 'The Free Lands of'];

  function realm(rng) {
    let n = rng.pick(REALM_A);
    if (rng.chance(0.6)) n += rng.pick(REALM_B);
    n += rng.pick(REALM_C);
    return n;
  }

  function isle(rng) {
    const style = rng.next();
    if (style < 0.5) return 'Isle of ' + realm(rng);
    return realm(rng) + ' Isle';
  }

  function town(rng) { return rng.pick(TOWN_A) + rng.pick(TOWN_B); }

  function sea(rng) {
    const kind = rng.pick(SEA_KIND);
    if (kind === 'Gulf') return 'Gulf of ' + rng.pick(SEA_NAME);
    return 'The ' + kind + ' of ' + rng.pick(SEA_NAME);
  }

  function bay(rng) {
    return rng.pick(['Bay of ', 'The Bight of ', 'Cove of ']) + rng.pick(SEA_NAME);
  }

  function mountains(rng) { return 'The ' + rng.pick(MTN_A) + ' ' + rng.pick(MTN_B); }

  function forest(rng) { return rng.pick(FOR_A) + rng.pick(FOR_B); }

  function river(rng) { return 'The ' + rng.pick(RIVER_A) + rng.pick(RIVER_B); }

  function poi(rng, kind) {
    const table = { ruin: RUIN, shrine: SHRINE, circle: CIRCLE, tower: TOWER }[kind];
    return rng.pick(table);
  }

  function mapTitle(rng, realmName) {
    return rng.pick(REALM_TITLE) + ' ' + realmName;
  }

  return { realm, isle, town, sea, bay, mountains, forest, river, poi, mapTitle };
})();
