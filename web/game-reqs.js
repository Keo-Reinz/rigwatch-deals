// "Will it run?": official minimum and recommended PC specs for popular games, checked against a listed PC.
// Requirement text is copied (shortened) from each game's official page, linked in `src`, as read on 6 Dec 2026.
// gpu/cpu are Rigwatch speed scores on the same scale as parts-data.mjs (RTX 5060 = 37, Core i5-12400 = 61).
// Older parts that requirements name (GTX 1060, i7-8700K and so on) use Rigwatch estimates on that scale.
// Where a game names several parts (NVIDIA or AMD, Intel or AMD), the score is the lower one: meeting either counts.
// Shared by the build and the browser: no imports.

const STEAM = id => `https://store.steampowered.com/app/${id}/`;
const g = (name, src, min, rec, note = '') => ({ name, src, min, rec, note });
const t = (gpuText, gpu, cpuText, cpu, ram) => ({ gpuText, gpu, cpuText, cpu, ram });

export const GAME_REQS_CHECKED = '2026-12-07';
export const GAME_REQS = Object.freeze([
  g('Marvel Rivals', STEAM(2767030), t('GTX 1060 / RX 580', 10, 'Core i5-6600K / Ryzen 5 1600X', 26, 16), t('RTX 2060 Super / RX 5700 XT', 21, 'Core i5-10400 / Ryzen 5 5600X', 40, 16)),
  g('Apex Legends', STEAM(1172470), t('GTX 950 / Radeon HD 7790', 3, 'Core i3-6300 / FX 4350', 10, 6), t('GTX 970 / Radeon R9 290', 9, 'Ryzen 5 or equivalent', 24, 8)),
  g('Call of Duty: Black Ops 7', STEAM(3606480), t('GTX 970 / 1060 / RX 470', 8, 'Core i5-6600 / Ryzen 5 1400', 17, 8), t('RTX 3060 / RX 6600 XT', 25, 'Core i7-6700K / Ryzen 5 1600X', 26, 12)),
  g('Counter-Strike 2', STEAM(730), t('Any DirectX 11 card with 1 GB', 2, 'Core i5 750 (4 threads)', 8, 8), null, 'Valve only lists a minimum.'),
  g('Cyberpunk 2077', 'https://support.cdprojektred.com/en/cyberpunk/pc/sp-technical/issue/1556/cyberpunk-2077-system-requirements', t('GTX 1060 6GB / RX 580 8GB', 10, 'Core i7-6700 / Ryzen 5 1600', 24, 12), t('RTX 2060 Super / RX 5700 XT', 21, 'Core i7-12700 / Ryzen 7 7800X3D', 70, 16), 'Recommended is 1080p high at 60 fps, without ray tracing.'),
  g('Elden Ring', STEAM(1245620), t('GTX 1060 3GB / RX 580 4GB', 9.5, 'Core i5-8400 / Ryzen 3 3300X', 33, 12), t('GTX 1070 / RX Vega 56', 14, 'Core i7-8700K / Ryzen 5 3600X', 41, 16)),
  g("Baldur's Gate 3", STEAM(1086940), t('GTX 970 / RX 480', 9, 'Core i5-4690 / FX 8350', 14, 8), t('RTX 2060 Super / RX 5700 XT', 21, 'Core i7-8700K / Ryzen 5 3600', 41, 16)),
  g('Battlefield 6', STEAM(2807960), t('RTX 2060 / RX 5600 XT', 18, 'Core i5-8400 / Ryzen 5 2600', 29, 16), t('RTX 3060 Ti / RX 6700 XT', 33, 'Core i7-10700 / Ryzen 7 3700X', 45, 16), 'Needs TPM 2.0 and Secure Boot.'),
  g('Black Myth: Wukong', STEAM(2358720), t('GTX 1060 6GB / RX 580 8GB', 10, 'Core i5-8400 / Ryzen 5 1600', 24, 16), t('RTX 2060 / RX 5700 XT', 18, 'Core i7-9700 / Ryzen 5 5500', 44, 16)),
  g('Delta Force', STEAM(2507950), t('GTX 660 / HD 7870', 4, 'Core i3-4150 / FX-6300', 12, 8), t('GTX 1060 5GB / RX 5500 XT', 10, 'Core i5-6500 / Ryzen 5 1500X', 20, 16)),
  g('Fortnite', 'https://www.epicgames.com/help/fortnite-battle-royale-c-34254770/technical-support-c-38015632/what-are-the-system-requirements-for-fortnite-on-pc-a16548002', t('Intel HD 4000 / Radeon Vega 8', 0.5, 'Core i3-3225', 5, 8), t('RTX 3070 / RX 6700 XT', 35, 'Core i7-8700 / Ryzen 7 3700X', 39, 16), 'Recommended here is Epic’s spec for Epic quality presets. Epic’s basic recommended spec is a GTX 960.'),
  g('Forza Horizon 5', STEAM(1551360), t('GTX 970 / RX 470', 8, 'Core i5-4460 / Ryzen 3 1200', 14, 8), t('GTX 1070 / RX 590', 11, 'Core i5-8400 / Ryzen 5 1500X', 20, 16)),
  g('Ghost of Tsushima', STEAM(2215430), t('GTX 960 / RX 5500 XT', 6, 'Core i3-7100 / Ryzen 3 1200', 14, 8), t('RTX 2060 / RX 5600 XT', 18, 'Core i5-8600 / Ryzen 5 3600', 36, 16)),
  g('Grand Theft Auto V Enhanced', STEAM(3240220), t('GTX 1630 / RX 6400', 5, 'Core i7-4770 / FX-9590', 15, 8), t('RTX 3060 / RX 6600 XT', 25, 'Core i5-9600K / Ryzen 5 3600', 38, 16)),
  g('Helldivers 2', STEAM(553850), t('GTX 1050 Ti / RX 470', 6, 'Core i7-4790K / Ryzen 5 1500X', 20, 8), t('RTX 2060 / RX 6600 XT', 18, 'Core i7-9700K / Ryzen 7 3700X', 45, 16)),
  g('Hogwarts Legacy', STEAM(990080), t('GTX 960 4GB / RX 470 4GB', 6, 'Core i5-6600 / Ryzen 5 1400', 17, 16), t('GTX 1080 Ti / RX 5700 XT', 23, 'Core i7-8700 / Ryzen 5 3600', 39, 16)),
  g('League of Legends', 'https://support.riotgames.com/en-us/league-of-legends/performance/minimum-and-recommended-system-requirements-league-of-legends', t('GeForce 400 series / HD 6570', 1, 'Core i3-530 / FX-4100', 6, 2), t('GeForce 560 / HD 6950', 1.5, 'Core i5-8250 / Ryzen 3 1200', 14, 4)),
  g('Minecraft', 'https://www.minecraft.net/en-us/store/minecraft-java-bedrock-edition-pc', t('GTX 950 / RX 460 (2 GB)', 3, 'Core i3-10100 / Ryzen 3 3100', 26, 8), t('RTX 2060 / RX 5600 XT (6 GB)', 18, 'Core i5-12400 / Ryzen 5 5600', 55, 16), 'Java Edition specs: 1080p at 30 fps on Fast, or 60 fps on Fancy. Bedrock Edition needs far less.'),
  g('Monster Hunter Wilds', STEAM(2246340), t('GTX 1660 / RX 5500 XT', 11.5, 'Core i5-10400 / i3-12100 / Ryzen 5 3600', 40, 16), t('RTX 2060 Super / RX 6600', 21, 'Core i5-10400 / i3-12100 / Ryzen 5 3600', 40, 16), 'Capcom lists the same processor for both. Recommended is 1080p medium at 60 fps with frame generation on, and an SSD is required.'),
  g('Overwatch 2', STEAM(2357570), t('GTX 600 series / HD 7000 series', 3, 'Core i3 / Phenom X3 8650', 10, 6), t('GTX 1060 / GTX 1650 / R9 380', 6.5, 'Core i7 / Ryzen 5', 24, 8)),
  g('Palworld', STEAM(1623730), t('GTX 1660', 13.5, 'Core i5-9400F', 35, 16), t('RTX 3060 Ti / RX 6700 XT', 33, 'Core i5-12400 / Ryzen 5 5600X', 56, 32)),
  g('Path of Exile 2', STEAM(2694490), t('GTX 960 3GB / RX 470', 6, 'Core i7-7700 / Ryzen 5 2500X', 26, 8), t('RTX 2060 / RX 5600 XT', 18, 'Core i5-10500 / Ryzen 7 3700X', 42, 16)),
  g('PUBG: Battlegrounds', STEAM(578080), t('GTX 960 2GB / R7 370', 4, 'Core i5-4430 / FX-6300', 12, 8), t('GTX 1060 3GB / RX 580', 9.5, 'Core i5-6600K / Ryzen 5 1600', 24, 16)),
  g('Rainbow Six Siege X', STEAM(359550), t('GTX 1650 / RX 5500 XT', 10, 'Core i3-8100 / Ryzen 3 3100', 26, 8), t('RTX 2060 / RX 6600', 18, 'Core i5-10400 / Ryzen 5 3600', 40, 8)),
  g('Red Dead Redemption 2', STEAM(1174180), t('GTX 770 / R9 280', 6, 'Core i5-2500K / FX-6300', 12, 8), t('GTX 1060 6GB / RX 480', 9.5, 'Core i7-4770K / Ryzen 5 1500X', 20, 12)),
  g('Roblox', 'https://en.help.roblox.com/hc/en-us/articles/203312800', t('Any DirectX 10 card', 1, 'Any processor from 2005 on, 1.6 GHz', 3, 1), null, 'Roblox only lists a minimum. Every PC we list runs it.'),
  g('Rust', STEAM(252490), t('GTX 1060 / RX 470', 8, 'Core i5-6600 / Ryzen 5 1400', 17, 12), t('RTX 3060 / RX 6600 XT', 25, 'Core i7-6700K / Ryzen 7 3700X', 31, 16)),
  g('THE FINALS', STEAM(2073850), t('GTX 1050 Ti / RX 580', 6, 'Core i5-6600K / Ryzen 5 1600', 24, 12), t('RTX 2070 / RX 5700 XT', 22, 'Core i5-9600K / Ryzen 5 3600', 38, 16)),
  g('Valorant', 'https://support.riotgames.com/en-us/valorant/support-tools/minimum-recommended-pc-specs', t('Intel HD 4000 / Radeon R5 220', 0.5, 'Core i3-540 / Athlon 200GE', 4, 4), t('GTX 1050 Ti / Radeon R7 370', 4, 'Core i5-9400F / Ryzen 5 2600X', 29, 4), 'Minimum is Riot’s 30 fps spec. Recommended here is Riot’s high-end spec for 144 fps. Windows 11 needs TPM 2.0 and Secure Boot.'),
]);

// Compare a PC to one game's tier. Missing PC values (processor or memory not stated) are skipped, not failed.
function meets(pc, tier) {
  if (!tier) return null;
  const checks = [];
  if (pc.gpu != null) checks.push(['Graphics', pc.gpu >= tier.gpu * 0.95]);
  if (pc.cpu != null) checks.push(['Processor', pc.cpu >= tier.cpu * 0.95]);
  if (pc.ram) checks.push(['Memory', pc.ram >= tier.ram]);
  return { ok: checks.length > 0 && checks.every(c => c[1]), short: checks.filter(c => !c[1]).map(c => c[0]) };
}

// pc: { gpu: speed score, cpu: speed score or null, ram: GB or 0 }
// Returns { level: 'above' | 'rec' | 'min' | 'below' | 'unknown', label, short: [parts below], unknown: [parts not stated] }
export function gameCheck(pc, game) {
  const unknown = [pc.gpu == null && 'graphics card', pc.cpu == null && 'processor', !pc.ram && 'memory'].filter(Boolean);
  if (pc.gpu == null) return { level: 'unknown', label: 'Graphics card not known', short: [], unknown };
  const rec = meets(pc, game.rec || game.min), min = meets(pc, game.min);
  if (rec.ok && pc.gpu >= (game.rec || game.min).gpu * 1.8) return { level: 'above', label: 'Well above recommended', short: [], unknown };
  if (rec.ok) return { level: 'rec', label: game.rec ? 'Meets recommended' : 'Meets requirements', short: [], unknown };
  if (min.ok) return { level: 'min', label: 'Meets minimum', short: rec.short, unknown };
  return { level: 'below', label: 'Below minimum', short: min.short, unknown };
}

// Deals store 0 when a speed score is unknown.
export const pcFromDeal = d => ({ gpu: d.gp || null, cpu: d.cp || null, ram: d.ramGb || 0 });
