// Demo data for the community and studio tables. All images are generated SVGs, no external assets.
export const SEED_VERSION = 'v1';

const HOUR = 3600e3;
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString();

/** A simple vase silhouette as a data URL, tinted per piece. */
export function potImage(body, glaze) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${glaze}"/><stop offset="1" stop-color="${body}"/></linearGradient></defs>
    <rect width="400" height="400" fill="#efe7da"/>
    <ellipse cx="200" cy="350" rx="120" ry="14" fill="rgba(0,0,0,.12)"/>
    <path d="M150 90h100l8 30c40 20 62 70 52 130-6 40-30 78-110 78s-104-38-110-78c-10-60 12-110 52-130z" fill="url(#g)"/>
    <ellipse cx="200" cy="90" rx="50" ry="9" fill="${body}"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const POTTERS = [
  ['u-mira', 'Mira Okafor', 'Wheel thrower in Lisbon. Obsessed with celadon.', 'Clay Corner Studio'],
  ['u-jun', 'Jun Park', 'Handbuilt pots and tiny dishes.', 'Fire & Earth'],
  ['u-ada', 'Ada Lindqvist', 'Soda firing weekends.', 'Clay Corner Studio'],
  ['u-theo', 'Theo Marchand', 'Test tiles, spreadsheets, repeat.', 'Riverbank Ceramics'],
  ['u-sana', 'Sana Rahimi', 'Porcelain and shino.', ''],
  ['u-leo', 'Leo Brandt', '', 'Fire & Earth'],
];

const STUDIOS = [
  ['s-1', 'Clay Corner Studio', 'cornerclay', '12 Mill Lane', 'Portland', 'OR', 'US', 45.52, -122.68],
  ['s-2', 'Fire & Earth', 'fireearth', '88 Kiln Road', 'Asheville', 'NC', 'US', 35.6, -82.55],
  ['s-3', 'Riverbank Ceramics', 'riverbank', '3 Quay Street', 'Bristol', '', 'GB', 51.45, -2.59],
  ['s-4', 'Atelier Terre', 'atelierterre', '21 Rue des Potiers', 'Lyon', '', 'FR', 45.76, 4.84],
  ['s-5', 'Mud & Flame', 'mudflame', '5 Harbour Way', 'Wellington', '', 'NZ', -41.29, 174.78],
  ['s-6', 'Sunday Kiln Club', 'sundaykiln', '70 Bay Street', 'Toronto', 'ON', 'CA', 43.65, -79.38],
];

const POSTS = [
  { by: 'u-mira', name: 'Celadon bowl', form: 'Bowl', clay: 'Porcelain', cone: 'Cone 10', method: 'Wheel Thrown', firing: 'Reduction', color: 'Green', glazes: ['Celadon', 'Clear'], h: 2, body: '#d9e3d2', glaze: '#9bbf9b', caption: 'Third firing of this glaze and it finally broke over the rim the way I wanted.' },
  { by: 'u-jun', name: 'Pinch pot trio', form: 'Dish', clay: 'Stoneware', cone: 'Cone 6', method: 'Pinched', firing: 'Oxidation', color: 'Tan', glazes: ['Satin Matte White'], h: 9, body: '#d1b58c', glaze: '#f1e6cf', caption: 'Small dishes for rings and keys.' },
  { by: 'u-ada', name: 'Soda vase', form: 'Vase', clay: 'Stoneware', cone: 'Cone 10', method: 'Wheel Thrown', firing: 'Soda', color: 'Orange', glazes: ['Shino', 'Iron Wash'], h: 20, body: '#c98b5a', glaze: '#e8b27a', caption: 'Orange peel texture from the soda, exactly what I hoped for.' },
  { by: 'u-theo', name: 'Test tile grid 14', form: 'Test tile', clay: 'Stoneware', cone: 'Cone 6', method: 'Slab Built', firing: 'Oxidation', color: 'Blue', glazes: ['Floating Blue', 'Rutile Blue'], h: 31, body: '#cdd6e6', glaze: '#4a6fa5', caption: 'Layering order matters more than thickness here.' },
  { by: 'u-sana', name: 'Porcelain tumbler', form: 'Tumbler', clay: 'Porcelain', cone: 'Cone 6', method: 'Wheel Thrown', firing: 'Oxidation', color: 'White', glazes: ['Clear'], h: 50, body: '#f4f0ea', glaze: '#dfeaf0', caption: '' },
  { by: 'u-mira', name: 'Teapot', form: 'Teapot', clay: 'Stoneware', cone: 'Cone 6', method: 'Wheel Thrown', firing: 'Oxidation', color: 'Brown', glazes: ['Tenmoku'], h: 70, body: '#6b4a34', glaze: '#2f1d14', caption: 'Spout trimmed twice before it poured clean.' },
];

export function seedTables() {
  const profiles = POTTERS.map(([id, name, bio, studio], i) => ({
    app_user_id: id, display_name: name, studio_name: studio, bio, profile_photo_url: null, created_at: ago(2000 - i * 100),
    notif_likes: true, notif_comments: true, notif_studio_posts: true, notif_followers: true, notif_replies: true,
  }));

  const community_posts = POSTS.map((p, i) => ({
    id: `post-${i + 1}`, app_user_id: p.by, caption: p.caption, project_name: p.name, form: p.form, clay_body: p.clay,
    forming_method: p.method, cone_temp: p.cone, studio_name: POTTERS.find((x) => x[0] === p.by)[3], firing_type: p.firing,
    photo_urls: [potImage(p.body, p.glaze)], post_type: 'project', visibility: 'global', final_color: p.color,
    glaze_info: p.glazes.map((name, n) => ({ sequence: n + 1, name, brand: '', location: 'Outside', method: 'Dip', coats: 1, dipTimeSeconds: 3, notes: '', result: '' })),
    created_at: ago(p.h),
  }));
  community_posts.push({
    id: 'post-text-1', app_user_id: 'u-leo', caption: 'Does anyone else wax the foot before bisque or only before glaze?', project_name: '', form: '', clay_body: '',
    forming_method: '', cone_temp: '', studio_name: 'Fire & Earth', firing_type: '', photo_urls: [], glaze_info: [], post_type: 'text',
    visibility: 'global', final_color: '', created_at: ago(5),
  });

  const community_comments = [
    { id: 'c-1', post_id: 'post-1', app_user_id: 'u-jun', body: 'That break on the rim is lovely.', parent_comment_id: null, created_at: ago(1) },
    { id: 'c-2', post_id: 'post-1', app_user_id: 'u-mira', body: 'Thank you! Two thin coats did it.', parent_comment_id: 'c-1', created_at: ago(0.5) },
    { id: 'c-3', post_id: 'post-text-1', app_user_id: 'u-ada', body: 'Before glaze only, saves me a step.', parent_comment_id: null, created_at: ago(3) },
  ];

  const studios = STUDIOS.map(([id, name, code, address, city, state, country, latitude, longitude]) => ({ id, name, code, address, city, state, country, latitude, longitude }));
  const shelves = STUDIOS.flatMap(([id]) => ['A', 'B', 'C'].map((s) => ({ id: `${id}-shelf-${s}`, studio_id: id, name: `Shelf ${s}`, label: `Shelf ${s}` })));

  const studio_glazes = studios.flatMap((s) => [
    { studio_id: s.id, id: `${s.id}-g1`, name: 'Satin White', brand: 'Studio mix', code: 'SW1', firing_range: 'Cone 5-6', cone_temp: 'Cone 6', is_food_safe: true, tags: ['white', 'satin'], notes: '' },
    { studio_id: s.id, id: `${s.id}-g2`, name: 'Celadon', brand: 'Studio mix', code: 'CL2', firing_range: 'Cone 6-10', cone_temp: 'Cone 6', is_food_safe: true, tags: ['green'], notes: 'Apply thin.' },
  ]);
  const studio_clays = studios.flatMap((s) => [
    { studio_id: s.id, id: `${s.id}-c1`, name: 'B-Mix', brand: 'Standard', clay_type: 'Stoneware', firing_range: 'Cone 5-10', cone_temp: 'Cone 6', color_wet: 'Light gray', color_fired: 'Off white', shrinkage: '12%', is_food_safe: true, notes: '' },
  ]);

  return {
    community_profiles: profiles, community_posts, community_comments,
    community_likes: [{ id: 'l-1', post_id: 'post-1', app_user_id: 'u-jun', created_at: ago(1.5) }, { id: 'l-2', post_id: 'post-1', app_user_id: 'u-ada', created_at: ago(1) }],
    community_saves: [], community_follows: [],
    studios, shelves, studio_members: [], studio_suggestions: [], piece_check_ins: [], studio_glazes, studio_clays,
  };
}
