// Ported from the Rigwatch app repository/server/engine/parts-data.mjs, version 0.1.0-beta.19.
// Reference data for parts. Performance indices are approximate relative gaming
// performance (GPU: 1440p raster, RTX 4090 = 100; CPU: gaming, Ryzen 7 9800X3D = 100).
// Prices are fallback AUD street prices used only for the "buy the parts yourself"
// estimate when no live price is known. Users can override them in Settings.

export const GPUS = {
  // NVIDIA RTX 50
  'rtx 5090': { brand: 'NVIDIA', name: 'RTX 5090', perf: 128, vram: 32, price: 4300, psu: 1000, year: 2025 },
  'rtx 5080': { brand: 'NVIDIA', name: 'RTX 5080', perf: 84, vram: 16, price: 1800, psu: 850, year: 2025 },
  'rtx 5070 ti': { brand: 'NVIDIA', name: 'RTX 5070 Ti', perf: 73, vram: 16, price: 1300, psu: 750, year: 2025 },
  'rtx 5070': { brand: 'NVIDIA', name: 'RTX 5070', perf: 59, vram: 12, price: 920, psu: 650, year: 2025 },
  'rtx 5060 ti': { brand: 'NVIDIA', name: 'RTX 5060 Ti', perf: 44, vram: 16, price: 720, psu: 550, year: 2025, vramOptions: [8, 16] },
  'rtx 5060': { brand: 'NVIDIA', name: 'RTX 5060', perf: 37, vram: 8, price: 490, psu: 550, year: 2025 },
  'rtx 5050': { brand: 'NVIDIA', name: 'RTX 5050', perf: 28, vram: 8, price: 410, psu: 500, year: 2025 },
  // NVIDIA RTX 40
  'rtx 4090': { brand: 'NVIDIA', name: 'RTX 4090', perf: 100, vram: 24, price: 3200, psu: 850, year: 2022 },
  'rtx 4080 super': { brand: 'NVIDIA', name: 'RTX 4080 Super', perf: 79, vram: 16, price: 1650, psu: 750, year: 2024 },
  'rtx 4080': { brand: 'NVIDIA', name: 'RTX 4080', perf: 77, vram: 16, price: 1600, psu: 750, year: 2022 },
  'rtx 4070 ti super': { brand: 'NVIDIA', name: 'RTX 4070 Ti Super', perf: 68, vram: 16, price: 1250, psu: 700, year: 2024 },
  'rtx 4070 ti': { brand: 'NVIDIA', name: 'RTX 4070 Ti', perf: 63, vram: 12, price: 1150, psu: 700, year: 2023 },
  'rtx 4070 super': { brand: 'NVIDIA', name: 'RTX 4070 Super', perf: 58, vram: 12, price: 950, psu: 650, year: 2024 },
  'rtx 4070': { brand: 'NVIDIA', name: 'RTX 4070', perf: 51, vram: 12, price: 850, psu: 650, year: 2023 },
  'rtx 4060 ti': { brand: 'NVIDIA', name: 'RTX 4060 Ti', perf: 39, vram: 8, price: 600, psu: 550, year: 2023, vramOptions: [8, 16] },
  'rtx 4060': { brand: 'NVIDIA', name: 'RTX 4060', perf: 31, vram: 8, price: 460, psu: 500, year: 2023 },
  // NVIDIA RTX 30 / GTX
  'rtx 3090 ti': { brand: 'NVIDIA', name: 'RTX 3090 Ti', perf: 60, vram: 24, price: 1500, psu: 850, year: 2022 },
  'rtx 3090': { brand: 'NVIDIA', name: 'RTX 3090', perf: 55, vram: 24, price: 1300, psu: 750, year: 2020 },
  'rtx 3080 ti': { brand: 'NVIDIA', name: 'RTX 3080 Ti', perf: 53, vram: 12, price: 1000, psu: 750, year: 2021 },
  'rtx 3080': { brand: 'NVIDIA', name: 'RTX 3080', perf: 48, vram: 10, price: 850, psu: 750, year: 2020, variants: { 12: { perf: 51, price: 900 } } },
  'rtx 3070 ti': { brand: 'NVIDIA', name: 'RTX 3070 Ti', perf: 42, vram: 8, price: 650, psu: 650, year: 2021 },
  'rtx 3070': { brand: 'NVIDIA', name: 'RTX 3070', perf: 39, vram: 8, price: 600, psu: 650, year: 2020 },
  'rtx 3060 ti': { brand: 'NVIDIA', name: 'RTX 3060 Ti', perf: 33, vram: 8, price: 500, psu: 600, year: 2020 },
  'rtx 3060': { brand: 'NVIDIA', name: 'RTX 3060', perf: 25, vram: 12, price: 420, psu: 550, year: 2021, variants: { 8: { perf: 21, price: 340 } } },
  'rtx 3050': { brand: 'NVIDIA', name: 'RTX 3050', perf: 17, vram: 8, price: 330, psu: 450, year: 2022 },
  'gtx 1660 super': { brand: 'NVIDIA', name: 'GTX 1660 Super', perf: 15, vram: 6, price: 300, psu: 450, year: 2019 },
  'gtx 1650': { brand: 'NVIDIA', name: 'GTX 1650', perf: 10, vram: 4, price: 230, psu: 350, year: 2019 },
  // Older NVIDIA (RTX 20, GTX 16 and 10): Rigwatch estimates on the same scale, prices are typical second-hand values
  'rtx 2080 ti': { brand: 'NVIDIA', name: 'RTX 2080 Ti', perf: 36, vram: 11, price: 500, psu: 650, year: 2018 },
  'rtx 2080 super': { brand: 'NVIDIA', name: 'RTX 2080 Super', perf: 31, vram: 8, price: 420, psu: 650, year: 2019 },
  'rtx 2080': { brand: 'NVIDIA', name: 'RTX 2080', perf: 29, vram: 8, price: 380, psu: 650, year: 2018 },
  'rtx 2070 super': { brand: 'NVIDIA', name: 'RTX 2070 Super', perf: 27, vram: 8, price: 350, psu: 650, year: 2019 },
  'rtx 2070': { brand: 'NVIDIA', name: 'RTX 2070', perf: 23, vram: 8, price: 300, psu: 550, year: 2018 },
  'rtx 2060 super': { brand: 'NVIDIA', name: 'RTX 2060 Super', perf: 22, vram: 8, price: 280, psu: 550, year: 2019 },
  'rtx 2060': { brand: 'NVIDIA', name: 'RTX 2060', perf: 19, vram: 6, price: 230, psu: 500, year: 2019, variants: { 12: { perf: 20, price: 250 } } },
  'gtx 1660 ti': { brand: 'NVIDIA', name: 'GTX 1660 Ti', perf: 15, vram: 6, price: 200, psu: 450, year: 2019 },
  'gtx 1660': { brand: 'NVIDIA', name: 'GTX 1660', perf: 13.5, vram: 6, price: 180, psu: 450, year: 2019 },
  'gtx 1650 super': { brand: 'NVIDIA', name: 'GTX 1650 Super', perf: 12.5, vram: 4, price: 170, psu: 350, year: 2019 },
  'gtx 1080 ti': { brand: 'NVIDIA', name: 'GTX 1080 Ti', perf: 26, vram: 11, price: 330, psu: 600, year: 2017 },
  'gtx 1080': { brand: 'NVIDIA', name: 'GTX 1080', perf: 19, vram: 8, price: 230, psu: 500, year: 2016 },
  'gtx 1070 ti': { brand: 'NVIDIA', name: 'GTX 1070 Ti', perf: 17, vram: 8, price: 200, psu: 500, year: 2017 },
  'gtx 1070': { brand: 'NVIDIA', name: 'GTX 1070', perf: 15, vram: 8, price: 170, psu: 450, year: 2016 },
  'gtx 1060': { brand: 'NVIDIA', name: 'GTX 1060', perf: 10, vram: 6, price: 120, psu: 400, year: 2016, variants: { 3: { perf: 9, price: 90 } } },
  'gtx 1050 ti': { brand: 'NVIDIA', name: 'GTX 1050 Ti', perf: 6.5, vram: 4, price: 90, psu: 300, year: 2016 },
  // AMD RX 9000
  'rx 9070 xt': { brand: 'AMD', name: 'RX 9070 XT', perf: 71, vram: 16, price: 1150, psu: 750, year: 2025 },
  'rx 9070 gre': { brand: 'AMD', name: 'RX 9070 GRE', perf: 56, vram: 12, price: 850, psu: 650, year: 2025 },
  'rx 9070': { brand: 'AMD', name: 'RX 9070', perf: 64, vram: 16, price: 980, psu: 650, year: 2025 },
  'rx 9060 xt': { brand: 'AMD', name: 'RX 9060 XT', perf: 42, vram: 16, price: 620, psu: 550, year: 2025, vramOptions: [8, 16] },
  'rx 9060': { brand: 'AMD', name: 'RX 9060', perf: 35, vram: 8, price: 450, psu: 500, year: 2025 },
  'rx 9050': { brand: 'AMD', name: 'RX 9050', perf: 30, vram: 8, price: 380, psu: 500, year: 2026, approximate: true },
  // AMD RX 7000 / 6000
  'rx 7900 xtx': { brand: 'AMD', name: 'RX 7900 XTX', perf: 80, vram: 24, price: 1500, psu: 850, year: 2022 },
  'rx 7900 xt': { brand: 'AMD', name: 'RX 7900 XT', perf: 70, vram: 20, price: 1150, psu: 750, year: 2022 },
  'rx 7900 gre': { brand: 'AMD', name: 'RX 7900 GRE', perf: 60, vram: 16, price: 900, psu: 700, year: 2024 },
  'rx 7800 xt': { brand: 'AMD', name: 'RX 7800 XT', perf: 56, vram: 16, price: 780, psu: 700, year: 2023 },
  'rx 7700 xt': { brand: 'AMD', name: 'RX 7700 XT', perf: 47, vram: 12, price: 650, psu: 650, year: 2023 },
  'rx 7600 xt': { brand: 'AMD', name: 'RX 7600 XT', perf: 32, vram: 16, price: 500, psu: 600, year: 2024 },
  'rx 7600': { brand: 'AMD', name: 'RX 7600', perf: 30, vram: 8, price: 400, psu: 550, year: 2023 },
  'rx 6950 xt': { brand: 'AMD', name: 'RX 6950 XT', perf: 55, vram: 16, price: 900, psu: 850, year: 2022 },
  'rx 6900 xt': { brand: 'AMD', name: 'RX 6900 XT', perf: 51, vram: 16, price: 850, psu: 850, year: 2020 },
  'rx 6800 xt': { brand: 'AMD', name: 'RX 6800 XT', perf: 48, vram: 16, price: 750, psu: 750, year: 2020 },
  'rx 6800': { brand: 'AMD', name: 'RX 6800', perf: 41, vram: 16, price: 650, psu: 650, year: 2020 },
  'rx 6750 xt': { brand: 'AMD', name: 'RX 6750 XT', perf: 37, vram: 12, price: 550, psu: 650, year: 2022 },
  'rx 6700 xt': { brand: 'AMD', name: 'RX 6700 XT', perf: 35, vram: 12, price: 500, psu: 650, year: 2021 },
  'rx 6650 xt': { brand: 'AMD', name: 'RX 6650 XT', perf: 28, vram: 8, price: 400, psu: 550, year: 2022 },
  'rx 6600 xt': { brand: 'AMD', name: 'RX 6600 XT', perf: 27, vram: 8, price: 380, psu: 500, year: 2021 },
  'rx 6600': { brand: 'AMD', name: 'RX 6600', perf: 24, vram: 8, price: 330, psu: 450, year: 2021 },
  'rx 6500 xt': { brand: 'AMD', name: 'RX 6500 XT', perf: 12, vram: 4, price: 220, psu: 400, year: 2022, variants: { 8: { perf: 12.5, price: 230 } } },
  // Older AMD (RX 5000 and 500): Rigwatch estimates on the same scale
  'rx 5700 xt': { brand: 'AMD', name: 'RX 5700 XT', perf: 23, vram: 8, price: 280, psu: 600, year: 2019 },
  'rx 5700': { brand: 'AMD', name: 'RX 5700', perf: 21, vram: 8, price: 250, psu: 550, year: 2019 },
  'rx 5600 xt': { brand: 'AMD', name: 'RX 5600 XT', perf: 19, vram: 6, price: 220, psu: 500, year: 2020 },
  'rx 5500 xt': { brand: 'AMD', name: 'RX 5500 XT', perf: 11.5, vram: 8, price: 150, psu: 400, year: 2019, variants: { 4: { perf: 10.5, price: 120 } } },
  'rx 590': { brand: 'AMD', name: 'RX 590', perf: 11, vram: 8, price: 130, psu: 500, year: 2018 },
  'rx 580': { brand: 'AMD', name: 'RX 580', perf: 10, vram: 8, price: 110, psu: 450, year: 2017, variants: { 4: { perf: 9.5, price: 90 } } },
  'rx 570': { brand: 'AMD', name: 'RX 570', perf: 8.5, vram: 4, price: 90, psu: 400, year: 2017, variants: { 8: { perf: 9, price: 100 } } },
  // Intel Arc
  'arc b580': { brand: 'Intel', name: 'Arc B580', perf: 33, vram: 12, price: 430, psu: 550, year: 2024 },
  'arc b570': { brand: 'Intel', name: 'Arc B570', perf: 28, vram: 10, price: 370, psu: 500, year: 2025 },
  'arc a770': { brand: 'Intel', name: 'Arc A770', perf: 27, vram: 16, price: 420, psu: 650, year: 2022, variants: { 8: { perf: 26, price: 380 } } },
  'arc a750': { brand: 'Intel', name: 'Arc A750', perf: 25, vram: 8, price: 330, psu: 600, year: 2022 },
  'arc a580': { brand: 'Intel', name: 'Arc A580', perf: 21, vram: 8, price: 280, psu: 550, year: 2023 },
  'arc a380': { brand: 'Intel', name: 'Arc A380', perf: 9, vram: 6, price: 200, psu: 400, year: 2022 },
};

export const CPUS = {
  // AMD AM5
  'ryzen 9 9950x3d2': { brand: 'AMD', name: 'Ryzen 9 9950X3D2', perf: 103, cores: 16, socket: 'AM5', price: 1350, tdp: 200, approximate: true },
  'ryzen 7 7700x3d': { brand: 'AMD', name: 'Ryzen 7 7700X3D', perf: 87, cores: 8, socket: 'AM5', price: 560, tdp: 120, approximate: true },
  'ryzen 9 9950x3d': { brand: 'AMD', name: 'Ryzen 9 9950X3D', perf: 101, cores: 16, socket: 'AM5', price: 1150, tdp: 170 },
  'ryzen 9 9900x3d': { brand: 'AMD', name: 'Ryzen 9 9900X3D', perf: 97, cores: 12, socket: 'AM5', price: 950, tdp: 120 },
  'ryzen 7 9850x3d': { brand: 'AMD', name: 'Ryzen 7 9850X3D', perf: 102, cores: 8, socket: 'AM5', price: 820, tdp: 120, approximate: true },
  'ryzen 7 9800x3d': { brand: 'AMD', name: 'Ryzen 7 9800X3D', perf: 100, cores: 8, socket: 'AM5', price: 760, tdp: 120 },
  'ryzen 9 7950x3d': { brand: 'AMD', name: 'Ryzen 9 7950X3D', perf: 89, cores: 16, socket: 'AM5', price: 900, tdp: 120 },
  'ryzen 7 7800x3d': { brand: 'AMD', name: 'Ryzen 7 7800X3D', perf: 88, cores: 8, socket: 'AM5', price: 620, tdp: 120 },
  'ryzen 5 7600x3d': { brand: 'AMD', name: 'Ryzen 5 7600X3D', perf: 82, cores: 6, socket: 'AM5', price: 450, tdp: 65 },
  'ryzen 5 7500x3d': { brand: 'AMD', name: 'Ryzen 5 7500X3D', perf: 80, cores: 6, socket: 'AM5', price: 400, tdp: 65, approximate: true },
  'ryzen 9 9950x': { brand: 'AMD', name: 'Ryzen 9 9950X', perf: 81, cores: 16, socket: 'AM5', price: 950, tdp: 170 },
  'ryzen 9 9900x': { brand: 'AMD', name: 'Ryzen 9 9900X', perf: 80, cores: 12, socket: 'AM5', price: 650, tdp: 120 },
  'ryzen 7 9700x': { brand: 'AMD', name: 'Ryzen 7 9700X', perf: 79, cores: 8, socket: 'AM5', price: 480, tdp: 65 },
  'ryzen 5 9600x': { brand: 'AMD', name: 'Ryzen 5 9600X', perf: 76, cores: 6, socket: 'AM5', price: 340, tdp: 65 },
  'ryzen 5 9600': { brand: 'AMD', name: 'Ryzen 5 9600', perf: 74, cores: 6, socket: 'AM5', price: 310, tdp: 65 },
  'ryzen 5 9500f': { brand: 'AMD', name: 'Ryzen 5 9500F', perf: 71, cores: 6, socket: 'AM5', price: 260, tdp: 65, approximate: true },
  'ryzen 9 7950x': { brand: 'AMD', name: 'Ryzen 9 7950X', perf: 79, cores: 16, socket: 'AM5', price: 800, tdp: 170 },
  'ryzen 9 7900x': { brand: 'AMD', name: 'Ryzen 9 7900X', perf: 78, cores: 12, socket: 'AM5', price: 560, tdp: 170 },
  'ryzen 9 7900': { brand: 'AMD', name: 'Ryzen 9 7900', perf: 76, cores: 12, socket: 'AM5', price: 520, tdp: 65 },
  'ryzen 7 7700x': { brand: 'AMD', name: 'Ryzen 7 7700X', perf: 76, cores: 8, socket: 'AM5', price: 400, tdp: 105 },
  'ryzen 7 7700': { brand: 'AMD', name: 'Ryzen 7 7700', perf: 75, cores: 8, socket: 'AM5', price: 360, tdp: 65 },
  'ryzen 5 7600x': { brand: 'AMD', name: 'Ryzen 5 7600X', perf: 72, cores: 6, socket: 'AM5', price: 310, tdp: 105 },
  'ryzen 5 7600': { brand: 'AMD', name: 'Ryzen 5 7600', perf: 71, cores: 6, socket: 'AM5', price: 290, tdp: 65 },
  'ryzen 5 7500f': { brand: 'AMD', name: 'Ryzen 5 7500F', perf: 69, cores: 6, socket: 'AM5', price: 240, tdp: 65 },
  'ryzen 5 7400f': { brand: 'AMD', name: 'Ryzen 5 7400F', perf: 66, cores: 6, socket: 'AM5', price: 210, tdp: 65 },
  'ryzen 7 8700g': { brand: 'AMD', name: 'Ryzen 7 8700G', perf: 61, cores: 8, socket: 'AM5', price: 420, tdp: 65 },
  'ryzen 5 8600g': { brand: 'AMD', name: 'Ryzen 5 8600G', perf: 58, cores: 6, socket: 'AM5', price: 300, tdp: 65 },
  'ryzen 5 8500g': { brand: 'AMD', name: 'Ryzen 5 8500G', perf: 52, cores: 6, socket: 'AM5', price: 230, tdp: 65 },
  'ryzen 5 8400f': { brand: 'AMD', name: 'Ryzen 5 8400F', perf: 55, cores: 6, socket: 'AM5', price: 200, tdp: 65 },
  // AMD AM4
  'ryzen 7 5800x3d': { brand: 'AMD', name: 'Ryzen 7 5800X3D', perf: 69, cores: 8, socket: 'AM4', price: 480, tdp: 105 },
  'ryzen 7 5700x3d': { brand: 'AMD', name: 'Ryzen 7 5700X3D', perf: 65, cores: 8, socket: 'AM4', price: 340, tdp: 105 },
  'ryzen 5 5600x3d': { brand: 'AMD', name: 'Ryzen 5 5600X3D', perf: 64, cores: 6, socket: 'AM4', price: 330, tdp: 105 },
  'ryzen 9 5950x': { brand: 'AMD', name: 'Ryzen 9 5950X', perf: 61, cores: 16, socket: 'AM4', price: 550, tdp: 105 },
  'ryzen 9 5900x': { brand: 'AMD', name: 'Ryzen 9 5900X', perf: 60, cores: 12, socket: 'AM4', price: 400, tdp: 105 },
  'ryzen 7 5800x': { brand: 'AMD', name: 'Ryzen 7 5800X', perf: 59, cores: 8, socket: 'AM4', price: 280, tdp: 105 },
  'ryzen 7 5700x': { brand: 'AMD', name: 'Ryzen 7 5700X', perf: 58, cores: 8, socket: 'AM4', price: 220, tdp: 65 },
  'ryzen 7 5700': { brand: 'AMD', name: 'Ryzen 7 5700', perf: 54, cores: 8, socket: 'AM4', price: 200, tdp: 65 },
  'ryzen 7 5700g': { brand: 'AMD', name: 'Ryzen 7 5700G', perf: 52, cores: 8, socket: 'AM4', price: 230, tdp: 65 },
  'ryzen 5 5600x': { brand: 'AMD', name: 'Ryzen 5 5600X', perf: 56, cores: 6, socket: 'AM4', price: 190, tdp: 65 },
  'ryzen 5 5600': { brand: 'AMD', name: 'Ryzen 5 5600', perf: 55, cores: 6, socket: 'AM4', price: 160, tdp: 65 },
  'ryzen 5 5600g': { brand: 'AMD', name: 'Ryzen 5 5600G', perf: 47, cores: 6, socket: 'AM4', price: 170, tdp: 65 },
  'ryzen 5 5500': { brand: 'AMD', name: 'Ryzen 5 5500', perf: 48, cores: 6, socket: 'AM4', price: 130, tdp: 65 },
  'ryzen 5 4500': { brand: 'AMD', name: 'Ryzen 5 4500', perf: 40, cores: 6, socket: 'AM4', price: 110, tdp: 65 },
  // Intel Core Ultra (LGA1851)
  'core ultra 9 285k': { brand: 'Intel', name: 'Core Ultra 9 285K', perf: 84, cores: 24, socket: 'LGA1851', price: 950, tdp: 125 },
  'core ultra 7 270k plus': { brand: 'Intel', name: 'Core Ultra 7 270K Plus', perf: 83, cores: 24, socket: 'LGA1851', price: 600, tdp: 125, approximate: true },
  'core ultra 7 265k': { brand: 'Intel', name: 'Core Ultra 7 265K', perf: 81, cores: 20, socket: 'LGA1851', price: 520, tdp: 125 },
  'core ultra 7 265': { brand: 'Intel', name: 'Core Ultra 7 265', perf: 77, cores: 20, socket: 'LGA1851', price: 480, tdp: 65 },
  'core ultra 5 250k plus': { brand: 'Intel', name: 'Core Ultra 5 250K Plus', perf: 79, cores: 18, socket: 'LGA1851', price: 420, tdp: 125, approximate: true },
  'core ultra 5 245k': { brand: 'Intel', name: 'Core Ultra 5 245K', perf: 76, cores: 14, socket: 'LGA1851', price: 380, tdp: 125 },
  'core ultra 5 235': { brand: 'Intel', name: 'Core Ultra 5 235', perf: 70, cores: 14, socket: 'LGA1851', price: 340, tdp: 65 },
  'core ultra 5 225': { brand: 'Intel', name: 'Core Ultra 5 225', perf: 67, cores: 10, socket: 'LGA1851', price: 300, tdp: 65 },
  // Intel 12th-14th gen (LGA1700)
  'core i9 14900k': { brand: 'Intel', name: 'Core i9-14900K', perf: 86, cores: 24, socket: 'LGA1700', price: 780, tdp: 125 },
  'core i9 14900f': { brand: 'Intel', name: 'Core i9-14900F', perf: 82, cores: 24, socket: 'LGA1700', price: 650, tdp: 65 },
  'core i7 14700k': { brand: 'Intel', name: 'Core i7-14700K', perf: 84, cores: 20, socket: 'LGA1700', price: 560, tdp: 125 },
  'core i7 14700f': { brand: 'Intel', name: 'Core i7-14700F', perf: 80, cores: 20, socket: 'LGA1700', price: 500, tdp: 65 },
  'core i5 14600k': { brand: 'Intel', name: 'Core i5-14600K', perf: 79, cores: 14, socket: 'LGA1700', price: 380, tdp: 125 },
  'core i5 14500': { brand: 'Intel', name: 'Core i5-14500', perf: 72, cores: 14, socket: 'LGA1700', price: 340, tdp: 65 },
  'core i5 14400': { brand: 'Intel', name: 'Core i5-14400', perf: 68, cores: 10, socket: 'LGA1700', price: 290, tdp: 65 },
  'core i3 14100': { brand: 'Intel', name: 'Core i3-14100', perf: 56, cores: 4, socket: 'LGA1700', price: 190, tdp: 60 },
  'core i9 13900k': { brand: 'Intel', name: 'Core i9-13900K', perf: 84, cores: 24, socket: 'LGA1700', price: 700, tdp: 125 },
  'core i7 13700k': { brand: 'Intel', name: 'Core i7-13700K', perf: 81, cores: 16, socket: 'LGA1700', price: 520, tdp: 125 },
  'core i7 13700f': { brand: 'Intel', name: 'Core i7-13700F', perf: 77, cores: 16, socket: 'LGA1700', price: 470, tdp: 65 },
  'core i5 13600k': { brand: 'Intel', name: 'Core i5-13600K', perf: 77, cores: 14, socket: 'LGA1700', price: 360, tdp: 125 },
  'core i5 13400': { brand: 'Intel', name: 'Core i5-13400', perf: 66, cores: 10, socket: 'LGA1700', price: 270, tdp: 65 },
  'core i3 13100': { brand: 'Intel', name: 'Core i3-13100', perf: 54, cores: 4, socket: 'LGA1700', price: 180, tdp: 60 },
  'core i9 12900k': { brand: 'Intel', name: 'Core i9-12900K', perf: 76, cores: 16, socket: 'LGA1700', price: 550, tdp: 125 },
  'core i7 12700k': { brand: 'Intel', name: 'Core i7-12700K', perf: 73, cores: 12, socket: 'LGA1700', price: 420, tdp: 125 },
  'core i7 12700': { brand: 'Intel', name: 'Core i7-12700', perf: 70, cores: 12, socket: 'LGA1700', price: 380, tdp: 65 },
  'core i5 12600k': { brand: 'Intel', name: 'Core i5-12600K', perf: 69, cores: 10, socket: 'LGA1700', price: 290, tdp: 125 },
  'core i5 12400': { brand: 'Intel', name: 'Core i5-12400', perf: 61, cores: 6, socket: 'LGA1700', price: 180, tdp: 65 },
  'core i3 12100': { brand: 'Intel', name: 'Core i3-12100', perf: 52, cores: 4, socket: 'LGA1700', price: 150, tdp: 60 },
};

/** Price keys distinguish GPU memory variants while keeping existing spec keys. */
export function gpuPriceKey(key, vram) {
  const gpu = GPUS[key];
  if (!gpu) return null;
  if (gpu.vramOptions) return gpu.vramOptions.includes(vram) ? `${key}/${vram}gb` : null;
  if (gpu.variants?.[vram]) return `${key}/${vram}gb`;
  return vram == null || vram === gpu.vram ? key : null;
}

export function typicalGpuPrice(key, vram) {
  const gpu = GPUS[key];
  if (gpu?.variants?.[vram]) return gpu.variants[vram].price;
  return gpu ? gpu.price + (gpu.vramOptions?.includes(vram) && vram < gpu.vram ? -110 : 0) : null;
}

export function cpuPriceKey(cpu) {
  const reference = CPUS[cpu?.key];
  // The spec parser can use a similar CPU's performance index as an approximation.
  return reference && cpu.name?.toLowerCase() === reference.name.toLowerCase() ? cpu.key : null;
}

export const LIVE_PRICE_AGE = 3 * 86400000;

/** Ordered GPU tiers for the filter UI. */
export const GPU_TIERS = [
  { id: 'entry', label: 'Entry', min: 0, max: 26, hint: '1080p esports' },
  { id: 'mainstream', label: '1080p high', min: 26, max: 40, hint: 'RTX 5060, RX 9060 XT 8GB, Arc B580' },
  { id: 'performance', label: '1440p', min: 40, max: 60, hint: 'RTX 5060 Ti 16GB to RTX 5070' },
  { id: 'enthusiast', label: '1440p high / 4K', min: 60, max: 80, hint: 'RX 9070 XT, RTX 5070 Ti' },
  { id: 'flagship', label: '4K max', min: 80, max: 999, hint: 'RTX 5080, RTX 5090' },
];

export const PSU_BRANDS = ['Corsair', 'Seasonic', 'MSI', 'Cooler Master', 'be quiet!', 'be quiet', 'Thermaltake', 'Antec', 'Gigabyte', 'Aorus', 'ASUS', 'ROG', 'TUF', 'Lian Li', 'FSP', 'Super Flower', 'SuperFlower', 'NZXT', 'DeepCool', 'Silverstone', 'SilverStone', 'Montech', 'XPG', 'ADATA', 'Fractal', 'Phanteks', 'EVGA', 'Cougar', 'Thermalright', 'Galax', 'Gamdias', 'Lian-Li', 'ASRock', 'Endorfy', 'Arctic', 'Raidmax', 'Aerocool', 'Segotep', '1st Player', 'Darkflash', 'Sharkoon', 'Chieftec', 'Enermax', 'Zalman', 'HYTE', 'Kolink'];
export const PSU_BUDGET_BRANDS = ['Raidmax', 'Aerocool', 'Segotep', '1st Player', 'Darkflash', 'Gamdias', 'Kolink', 'Zalman'];

export const CHIPSETS = {
  A320: { socket: 'AM4', tier: 0 }, A520: { socket: 'AM4', tier: 0 }, B350: { socket: 'AM4', tier: 1 }, B450: { socket: 'AM4', tier: 1 }, B550: { socket: 'AM4', tier: 2 }, X370: { socket: 'AM4', tier: 2 }, X470: { socket: 'AM4', tier: 2 }, X570: { socket: 'AM4', tier: 3 },
  A620: { socket: 'AM5', tier: 0 }, B650: { socket: 'AM5', tier: 2 }, B650E: { socket: 'AM5', tier: 2 }, B840: { socket: 'AM5', tier: 1 }, B850: { socket: 'AM5', tier: 2 }, X670: { socket: 'AM5', tier: 3 }, X670E: { socket: 'AM5', tier: 3 }, X870: { socket: 'AM5', tier: 3 }, X870E: { socket: 'AM5', tier: 3 },
  H610: { socket: 'LGA1700', tier: 0 }, B660: { socket: 'LGA1700', tier: 1 }, H670: { socket: 'LGA1700', tier: 1 }, B760: { socket: 'LGA1700', tier: 1 }, H770: { socket: 'LGA1700', tier: 2 }, Z690: { socket: 'LGA1700', tier: 3 }, Z790: { socket: 'LGA1700', tier: 3 },
  H810: { socket: 'LGA1851', tier: 0 }, B860: { socket: 'LGA1851', tier: 1 }, Z890: { socket: 'LGA1851', tier: 3 },
};

/** Fallback prices (AUD) for the rest of a build, used by the DIY estimate. */
export const OTHER_PART_PRICES = {
  ramPerGB: { DDR4: 5.5, DDR5: 9 },
  ssdPerTB: 120,
  hddPerTB: 45,
  motherboard: { 0: 120, 1: 160, 2: 230, 3: 400 },
  psuPerWatt: { budget: 0.12, bronze: 0.14, gold: 0.18, platinum: 0.26 },
  case: 110,
  cooler: { stock: 0, air: 50, aio: 140 },
  windows: 180,
  assembly: 0,
};

// Reuse the catalogue's raster index so every recognised discrete GPU has a band.
export const GAME_GPU_INDEX = Object.fromEntries(Object.entries(GPUS).map(([key, gpu]) => [key, gpu.perf]));

// CPU-limited FPS as a share of a fast reference CPU's ceiling, by gaming tier.
export const GAME_CPU_TIERS = [[90, 1], [78, 0.86], [65, 0.73], [53, 0.60], [0, 0.48]];

// Approximate native High estimates on an RTX 5060, plus a fast CPU's ceiling.
export const GAME_PRESETS = [
  { name: 'Fortnite', fps: [135, 100], cpuCeiling: 255, competitive: true },
  { name: 'Valorant', fps: [350, 295], cpuCeiling: 550, competitive: true },
  { name: 'Cyberpunk 2077', fps: [95, 70], cpuCeiling: 185, vramSensitive: true },
  { name: 'Counter-Strike 2', fps: [215, 160], cpuCeiling: 405, competitive: true },
  { name: 'Marvel Rivals', fps: [85, 60], cpuCeiling: 175, vramSensitive: true },
  { name: 'Call of Duty: Black Ops 6', fps: [90, 70], cpuCeiling: 200, vramSensitive: true },
];

