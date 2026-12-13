// Rigwatch map of where PCs are sold. Drawn from our own simplified outline of Australia (no map tiles, no
// third-party requests). Suburb dots merge into numbered bubbles as you zoom out and split as you zoom in.

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.round(+n || 0).toLocaleString('en-AU');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Simplified coastline, in order around the mainland: WA north to south, SA, VIC, NSW, QLD, NT. [lon, lat]
const COAST = {
  wa: [[129,-14.9],[128.1,-15.2],[127.4,-14],[126.6,-13.9],[126,-13.9],[125,-14.6],[124.3,-15.5],[123.6,-16.3],[122.9,-16.4],[122.2,-17.3],[122.2,-18],[121.4,-19],[121,-19.5],[119.8,-20],[119,-20],[117.8,-20.6],[117,-20.6],[116.75,-20.62],[116.7,-20.65],[116,-21],[115.5,-21.4],[114.6,-21.8],[114,-22.5],[113.79,-22.83],[113.76,-23.14],[113.6,-24],[113.4,-25.5],[113.53,-25.93],[113.62,-26.06],[113.87,-26.38],[114,-26.5],[114.1,-27.7],[114.24,-28.2],[114.58,-28.79],[114.6,-28.8],[114.97,-29.95],[115,-30],[114.96,-30.08],[115.04,-30.32],[115.06,-30.51],[115.13,-30.67],[115.24,-30.84],[115.32,-31.03],[115.39,-31.06],[115.37,-31.11],[115.43,-31.28],[115.5,-31.3],[115.49,-31.36],[115.75,-32],[115.69,-32.24],[115.69,-32.28],[115.7,-32.3],[115.65,-32.58],[115.63,-32.6],[115.62,-32.63],[115.65,-32.68],[115.62,-32.68],[115.62,-32.68],[115.61,-32.68],[115.62,-32.77],[115.6,-33.3],[115.05,-33.55],[115.03,-33.56],[115,-33.6],[114.99,-33.86],[115.02,-33.93],[114.98,-33.98],[114.99,-33.99],[115.02,-34.02],[115.02,-34.1],[115.05,-34.23],[115.1,-34.3],[115.14,-34.38],[116,-35],[117.9,-35.1],[117.95,-35.1],[117.96,-35.1],[119.5,-34.4],[120.6,-33.9],[121.9,-33.9],[123.5,-33.9],[124.2,-33],[125.5,-32.5],[127,-32.3],[129,-31.7]],
  sa: [[129,-31.7],[131.1,-31.5],[132.5,-32],[133.35,-32.09],[133.49,-32.11],[133.58,-32.11],[133.65,-32.16],[133.67,-32.13],[133.7,-32.1],[133.68,-32.18],[134.08,-32.92],[134.19,-33.04],[134.3,-33.2],[135.2,-34.5],[135.46,-34.63],[135.62,-34.74],[135.78,-34.8],[135.94,-34.83],[135.94,-34.81],[135.9,-34.8],[136.5,-33.9],[136.58,-33.92],[136.81,-33.81],[136.91,-33.7],[136.95,-33.62],[136.95,-33.54],[137.15,-33.43],[137.39,-33.32],[137.45,-33.17],[137.49,-33.1],[137.55,-33.07],[137.52,-33.03],[137.53,-33.04],[137.55,-33.04],[137.55,-33.02],[137.5,-33],[137.57,-33.04],[137.59,-33.04],[137.58,-33],[137.77,-32.7],[137.77,-32.64],[137.8,-32.5],[137.8,-32.55],[137.8,-32.85],[137.79,-32.86],[137.78,-32.91],[137.75,-32.92],[137.7,-32.96],[137.74,-32.97],[137.77,-32.99],[137.88,-33.25],[137.95,-33.32],[138,-33.4],[137.93,-33.38],[137.71,-33.78],[137.66,-33.85],[137.62,-33.89],[137.62,-33.92],[137.6,-34],[137.58,-34.01],[137.58,-34.06],[137.57,-34.06],[137.57,-34.06],[137.56,-34.06],[137.58,-34.07],[137.54,-34.08],[137.55,-34.16],[137.49,-34.32],[137.47,-34.38],[137.49,-34.42],[137.48,-34.5],[137.49,-34.67],[137.48,-34.73],[137.47,-34.75],[137.49,-34.86],[137.5,-34.9],[137.45,-34.88],[137.34,-34.93],[137.26,-34.89],[137.23,-34.89],[137.17,-34.9],[137.16,-34.91],[137.15,-34.91],[136.94,-35.29],[136.92,-35.29],[136.89,-35.25],[136.9,-35.25],[136.97,-35.25],[136.99,-35.25],[137,-35.2],[137.23,-35.19],[137.75,-35.12],[137.8,-35.1],[138.1,-34.2],[138.25,-34.45],[138.27,-34.5],[138.47,-34.75],[138.48,-34.83],[138.47,-34.84],[138.48,-34.84],[138.47,-34.85],[138.48,-34.85],[138.5,-34.85],[138.48,-34.86],[138.48,-34.88],[138.48,-34.89],[138.49,-34.9],[138.48,-34.91],[138.5,-34.91],[138.49,-34.92],[138.49,-34.93],[138.5,-34.93],[138.5,-34.94],[138.52,-34.95],[138.51,-34.97],[138.5,-34.98],[138.51,-34.98],[138.5,-34.99],[138.51,-35],[138.51,-35.01],[138.51,-35.02],[138.51,-35.03],[138.51,-35.04],[138.53,-35.05],[138.5,-35.04],[138.5,-35.06],[138.49,-35.1],[138.48,-35.1],[138.47,-35.11],[138.46,-35.11],[138.47,-35.13],[138.46,-35.13],[138.47,-35.14],[138.46,-35.16],[138.46,-35.2],[138.38,-35.38],[138.38,-35.43],[138.32,-35.41],[138.31,-35.44],[138.31,-35.46],[138.34,-35.46],[138.39,-35.49],[138.38,-35.52],[138.24,-35.5],[138.32,-35.5],[138.32,-35.56],[138.33,-35.61],[138.34,-35.62],[138.4,-35.6],[139,-35.6],[139.6,-36.5],[139.69,-36.95],[139.79,-36.98],[139.74,-37.07],[139.82,-37.1],[139.9,-37.2],[139.87,-37.32],[140.01,-37.49],[140.12,-37.58],[140.27,-37.68],[140.4,-37.92],[140.41,-37.94],[140.46,-37.96],[140.51,-38],[140.58,-38.03],[140.6,-38.03],[140.6,-38],[140.7,-38.06],[140.75,-38.06],[140.8,-38.04],[141,-38.05]],
  vic: [[141,-38.05],[141.4,-38.36],[141.6,-38.4],[142.5,-38.4],[142.69,-38.5],[142.79,-38.55],[142.86,-38.61],[142.9,-38.58],[142.99,-38.63],[143.23,-38.71],[143.24,-38.76],[143.3,-38.74],[143.5,-38.8],[143.52,-38.85],[143.54,-38.85],[143.67,-38.79],[143.67,-38.76],[143.72,-38.73],[143.72,-38.7],[143.72,-38.73],[143.74,-38.73],[143.79,-38.7],[143.79,-38.69],[143.81,-38.71],[143.85,-38.69],[143.87,-38.68],[143.89,-38.64],[143.9,-38.64],[143.91,-38.64],[143.9,-38.61],[143.98,-38.55],[143.99,-38.55],[144,-38.5],[144.02,-38.51],[144.06,-38.47],[144.1,-38.47],[144.12,-38.47],[144.18,-38.41],[144.18,-38.41],[144.18,-38.41],[144.3,-38.35],[144.3,-38.35],[144.3,-38.35],[144.3,-38.35],[144.61,-38.28],[144.66,-38.28],[144.68,-38.25],[144.67,-38.24],[144.63,-38.26],[144.71,-38.19],[144.71,-38.13],[144.72,-38.17],[144.66,-38.21],[144.61,-38.21],[144.63,-38.13],[144.67,-38.12],[144.65,-38.12],[144.63,-38.12],[144.58,-38.16],[144.58,-38.15],[144.5,-38.1],[144.71,-37.97],[144.7,-37.95],[144.9,-37.88],[144.97,-37.87],[144.98,-37.9],[144.99,-37.92],[145,-37.95],[145.01,-37.95],[145.02,-37.95],[145.01,-37.96],[145.03,-37.96],[145.05,-37.95],[145.01,-37.97],[145.04,-37.97],[145.03,-37.98],[145.12,-38.15],[145.07,-38.17],[145.04,-38.22],[144.95,-38.35],[144.66,-38.31],[144.9,-38.48],[145,-38.5],[145.57,-38.66],[145.58,-38.61],[145.59,-38.62],[145.6,-38.6],[145.6,-38.68],[145.99,-38.87],[146.4,-39.1],[147.3,-38.3],[148.3,-37.8],[149.5,-37.8],[149.98,-37.5]],
  nsw: [[149.98,-37.5],[150.1,-36.6],[150.2,-35.83],[150.23,-35.83],[150.23,-35.82],[150.24,-35.79],[150.24,-35.78],[150.22,-35.76],[150.22,-35.75],[150.21,-35.73],[150.2,-35.7],[150.23,-35.71],[150.26,-35.72],[150.31,-35.67],[150.31,-35.65],[150.33,-35.64],[150.34,-35.62],[150.38,-35.58],[150.38,-35.57],[150.4,-35.53],[150.41,-35.45],[150.45,-35.41],[150.45,-35.4],[150.45,-35.38],[150.48,-35.37],[150.48,-35.35],[150.48,-35.34],[150.48,-35.32],[150.5,-35.28],[150.52,-35.27],[150.51,-35.27],[150.5,-35.25],[150.5,-35.27],[150.53,-35.27],[150.54,-35.25],[150.56,-35.22],[150.57,-35.21],[150.59,-35.19],[150.6,-35.17],[150.6,-35.1],[150.67,-35.13],[150.67,-35.11],[150.66,-35.11],[150.64,-35.11],[150.67,-35.12],[150.66,-35.11],[150.66,-35.11],[150.65,-35.1],[150.66,-35.1],[150.7,-35.11],[150.69,-35.08],[150.68,-35.05],[150.66,-35.03],[150.68,-35.03],[150.71,-35.02],[150.73,-35.01],[150.72,-34.95],[150.82,-35.05],[150.83,-35.03],[150.78,-35],[150.79,-34.99],[150.77,-34.94],[150.77,-34.92],[150.74,-34.92],[150.76,-34.92],[150.82,-34.78],[150.84,-34.75],[150.84,-34.74],[150.86,-34.71],[150.9,-34.6],[150.95,-34.4],[151.15,-34.1],[151.27,-33.98],[151.32,-33.8],[151.36,-33.53],[151.37,-33.52],[151.38,-33.52],[151.36,-33.51],[151.35,-33.5],[151.35,-33.5],[151.37,-33.51],[151.4,-33.52],[151.4,-33.51],[151.39,-33.49],[151.43,-33.51],[151.44,-33.5],[151.44,-33.48],[151.41,-33.48],[151.42,-33.47],[151.44,-33.48],[151.44,-33.46],[151.4,-33.45],[151.45,-33.47],[151.44,-33.44],[151.42,-33.44],[151.44,-33.45],[151.43,-33.42],[151.45,-33.43],[151.48,-33.42],[151.45,-33.38],[151.48,-33.39],[151.47,-33.38],[151.49,-33.38],[151.48,-33.36],[151.5,-33.37],[151.51,-33.37],[151.51,-33.36],[151.52,-33.34],[151.53,-33.32],[151.52,-33.26],[151.56,-33.28],[151.58,-33.29],[151.55,-33.27],[151.57,-33.28],[151.57,-33.28],[151.57,-33.28],[151.54,-33.24],[151.57,-33.24],[151.56,-33.23],[151.56,-33.23],[151.56,-33.23],[151.55,-33.22],[151.6,-33.22],[151.6,-33.2],[151.55,-33.19],[151.58,-33.2],[151.6,-33.21],[151.59,-33.2],[151.57,-33.18],[151.58,-33.18],[151.6,-33.17],[151.6,-33.15],[151.64,-33.17],[151.63,-33.16],[151.63,-33.16],[151.62,-33.15],[151.64,-33.16],[151.64,-33.14],[151.6,-33.13],[151.63,-33.13],[151.62,-33.1],[151.6,-33.1],[151.64,-33.13],[151.65,-33.12],[151.65,-33.1],[151.65,-33.09],[151.67,-33.1],[151.66,-33.09],[151.66,-33.09],[151.66,-33.09],[151.66,-33.08],[151.66,-33.07],[151.67,-33.06],[151.72,-33.02],[151.73,-33],[151.78,-32.95],[151.77,-32.93],[151.79,-32.94],[151.8,-32.94],[151.8,-32.9],[152.03,-32.78],[152.01,-32.74],[152.02,-32.74],[152.03,-32.75],[152.04,-32.74],[152.07,-32.78],[152.12,-32.79],[152.09,-32.79],[152.08,-32.79],[152.09,-32.8],[152.11,-32.79],[152.12,-32.77],[152.08,-32.76],[152.06,-32.72],[152.08,-32.72],[152.1,-32.74],[152.15,-32.72],[152.17,-32.73],[152.18,-32.76],[152.12,-32.73],[152.16,-32.72],[152.11,-32.68],[152.16,-32.67],[152.17,-32.73],[152.19,-32.68],[152.45,-32.39],[152.49,-32.38],[152.52,-32.45],[152.54,-32.45],[152.51,-32.39],[152.52,-32.36],[152.54,-32.36],[152.55,-32.35],[152.54,-32.34],[152.54,-32.34],[152.54,-32.34],[152.53,-32.32],[152.53,-32.3],[152.5,-32.3],[152.76,-31.85],[152.74,-31.8],[152.8,-31.67],[152.81,-31.66],[152.83,-31.66],[152.83,-31.65],[152.84,-31.65],[152.83,-31.62],[152.84,-31.6],[152.86,-31.58],[152.85,-31.57],[152.85,-31.57],[152.85,-31.57],[152.91,-31.46],[152.9,-31.4],[152.92,-31.4],[152.93,-31.33],[152.97,-31.19],[153.06,-31.06],[153.04,-30.93],[153.05,-30.9],[153.08,-30.9],[153.16,-30.3],[153.3,-29.82],[153.31,-29.78],[153.34,-29.68],[153.52,-28.95],[153.55,-28.89],[153.57,-28.88],[153.55,-28.86],[153.57,-28.86],[153.6,-28.86],[153.61,-28.83],[153.6,-28.8],[153.61,-28.72],[153.59,-28.71],[153.62,-28.69],[153.6,-28.66],[153.62,-28.65],[153.6,-28.6],[153.58,-28.33],[153.58,-28.3],[153.58,-28.26],[153.58,-28.2],[153.55,-28.17]],
  qld: [[153.55,-28.17],[153.43,-28],[153.43,-28],[153.43,-28],[153.43,-28],[153.44,-27.98],[153.43,-27.83],[153.4,-27.75],[153.41,-27.73],[153.39,-27.66],[153.38,-27.63],[153.38,-27.63],[153.38,-27.63],[153.39,-27.62],[153.37,-27.6],[153.37,-27.62],[153.3,-27.65],[153.31,-27.64],[153.31,-27.64],[153.32,-27.63],[153.37,-27.61],[153.37,-27.59],[153.31,-27.62],[153.3,-27.61],[153.42,-27.5],[153.36,-27.49],[153.37,-27.5],[153.34,-27.56],[153.34,-27.58],[153.3,-27.58],[153.28,-27.55],[153.27,-27.55],[153.28,-27.52],[153.27,-27.5],[153.25,-27.49],[153.25,-27.51],[153.22,-27.51],[153.24,-27.51],[153.26,-27.49],[153.25,-27.49],[153.23,-27.49],[153.2,-27.5],[153.21,-27.49],[153.19,-27.45],[153.19,-27.43],[153.18,-27.39],[153.15,-27.35],[153.12,-27.23],[153.12,-27.21],[153.12,-27.2],[153.11,-27.2],[153.11,-27.2],[153.1,-27.2],[153.14,-27.08],[153.13,-27.08],[153.13,-27.08],[153.12,-27.08],[153.1,-27.07],[153.05,-27.05],[153.1,-27.05],[153.08,-27.04],[153.17,-27.08],[153.21,-27.08],[153.2,-27.06],[153.16,-27.06],[153.15,-27.07],[153.15,-27.06],[153.15,-27.05],[153.16,-27.03],[153.15,-27.03],[153.13,-27.04],[153.17,-27.02],[153.15,-26.8],[153.15,-26.8],[153.15,-26.8],[153.15,-26.8],[153.12,-26.4],[153.11,-26.4],[153.11,-26.4],[153.1,-26.4],[153.21,-25.34],[153.2,-25],[152.4,-24.6],[151.91,-24.21],[151.9,-24.15],[151.33,-23.8],[151.3,-23.8],[150.95,-23.17],[150.8,-23.1],[150.5,-22.5],[149.2,-21.2],[149.21,-21.15],[149.19,-21.15],[149.22,-21.13],[149.23,-21.11],[149.19,-21.13],[149.2,-21.12],[149.19,-21.11],[149.17,-21.11],[149.16,-21.11],[149.18,-21.1],[149.23,-21.08],[149.22,-21.08],[149.19,-21.08],[149.18,-21.08],[149.2,-21.05],[149.16,-21.07],[149.18,-21.06],[149.19,-21.04],[149.17,-21.03],[149.17,-21.05],[149.14,-21.05],[149.16,-21.04],[149.17,-21.02],[149.16,-21],[149.08,-21.02],[149.04,-20.94],[149.03,-20.92],[149,-20.9],[149,-20.89],[148.75,-20.47],[148.73,-20.46],[148.73,-20.45],[148.71,-20.39],[148.66,-20.37],[148.62,-20.4],[148.62,-20.37],[148.59,-20.39],[148.65,-20.36],[148.65,-20.27],[148.67,-20.34],[148.66,-20.3],[148.67,-20.26],[148.75,-20.3],[148.76,-20.27],[148.74,-20.3],[148.73,-20.27],[148.76,-20.27],[148.7,-20.27],[148.67,-20.35],[148.65,-20.34],[148.59,-20.37],[148.64,-20.3],[148.61,-20.33],[148.57,-20.36],[148.56,-20.32],[148.56,-20.31],[148.54,-20.27],[148.5,-20.3],[148.24,-20.01],[148.24,-19.97],[148.19,-20.01],[148.17,-20.01],[147.98,-19.86],[147.79,-19.82],[147.54,-19.68],[147.53,-19.62],[147.46,-19.64],[147.48,-19.58],[147.47,-19.46],[147.46,-19.53],[147.4,-19.6],[147.42,-19.56],[147.42,-19.53],[147.42,-19.52],[147.36,-19.54],[147.35,-19.48],[147.25,-19.44],[147.12,-19.39],[147.05,-19.34],[146.83,-19.25],[146.82,-19.24],[146.8,-19.25],[146.8,-19.25],[146.85,-19.14],[146.87,-19.14],[146.85,-19.12],[146.86,-19.11],[146.88,-19.11],[146.88,-19.14],[146.87,-19.16],[146.85,-19.17],[146.84,-19.19],[146.78,-19.19],[146.8,-19.13],[146.34,-18.61],[146.3,-18.57],[146.34,-18.52],[146.25,-18.34],[146,-18.2],[146.05,-18.12],[145.99,-18.02],[146.06,-17.99],[146.07,-18],[146.07,-18.02],[146.02,-17.99],[146.06,-17.96],[146.1,-17.94],[146.07,-17.94],[145.99,-17.92],[146.1,-17.89],[146.07,-17.91],[146.01,-17.9],[145.97,-17.89],[145.99,-17.87],[146.04,-17.86],[146.1,-17.9],[146.08,-17.87],[146.11,-17.87],[146.11,-17.83],[146.11,-17.82],[146.11,-17.77],[146.09,-17.8],[146.05,-17.81],[146.04,-17.8],[146.02,-17.84],[146,-17.83],[146,-17.82],[146.01,-17.81],[146.04,-17.78],[146.03,-17.78],[146.01,-17.78],[145.98,-17.76],[145.98,-17.75],[146.04,-17.74],[146.02,-17.74],[145.99,-17.74],[146.12,-17.68],[146.09,-17.69],[146.07,-17.72],[146.06,-17.72],[146.04,-17.72],[146.02,-17.71],[146.02,-17.73],[146.01,-17.73],[145.99,-17.73],[145.97,-17.69],[146.05,-17.67],[146.06,-17.68],[146.04,-17.71],[146.02,-17.71],[146.03,-17.69],[146.02,-17.64],[146.04,-17.63],[146.05,-17.66],[146,-17.67],[145.99,-17.67],[145.99,-17.67],[145.94,-17.67],[145.98,-17.64],[145.97,-17.64],[145.97,-17.64],[145.94,-17.64],[145.97,-17.62],[146.03,-17.57],[146.08,-17.58],[146.05,-17.58],[146.13,-17.59],[146.07,-17.61],[146.05,-17.61],[146.04,-17.62],[146.01,-17.6],[146.01,-17.62],[146.03,-17.61],[146.03,-17.57],[145.98,-17.6],[146,-17.57],[145.97,-17.59],[145.92,-17.57],[145.97,-17.56],[146.01,-17.58],[146.02,-17.57],[146.03,-17.56],[146,-17.55],[146.04,-17.57],[146.05,-17.56],[146.01,-17.51],[146.09,-17.51],[146.08,-17.51],[146.06,-17.49],[146.06,-17.51],[146.02,-17.52],[146.02,-17.52],[146.07,-17.53],[146.06,-17.5],[146.03,-17.49],[146.05,-17.53],[146.04,-17.54],[146,-17.51],[146.05,-17.48],[146.04,-17.52],[146.04,-17.52],[146.05,-17.52],[146.03,-17.52],[146.03,-17.52],[146.05,-17.53],[146.05,-17.53],[146.04,-17.5],[145.98,-17.53],[145.99,-17.53],[146.01,-17.5],[145.97,-17.5],[145.98,-17.48],[146.01,-17.47],[145.97,-17.52],[145.96,-17.52],[145.96,-17.52],[145.92,-17.52],[145.93,-17.5],[145.98,-17.48],[146.01,-17.46],[145.95,-17.45],[145.99,-17.44],[146.03,-17.35],[145.99,-17.42],[145.93,-17.4],[145.93,-17.39],[145.93,-17.34],[145.98,-17.27],[145.97,-17.27],[145.93,-17.27],[145.96,-17.22],[145.9,-17.18],[145.86,-17.13],[145.83,-16.94],[145.89,-16.92],[145.88,-16.92],[145.88,-16.92],[145.83,-16.92],[145.8,-16.9],[145.4,-15.5],[145.01,-14.92],[144.5,-14.3],[143.5,-13.7],[143.5,-12.5],[142.54,-10.74],[142.5,-10.7],[142.42,-10.71],[142.38,-10.85],[142.36,-10.84],[142.34,-10.88],[142.3,-10.93],[142,-11.5],[141.6,-12.6],[141.6,-13.8],[141.5,-15],[141.1,-16.6],[140.6,-17.5],[139.9,-17.6],[139.2,-17.3],[138,-16.8]],
  nt: [[138,-16.8],[137,-15.9],[136.1,-15.3],[135.5,-14.7],[135.9,-13.6],[136.79,-12.19],[136.79,-12.17],[136.71,-12.21],[136.64,-12.25],[136.6,-12.2],[136,-12],[135.57,-12.01],[135,-12.2],[134.93,-12.1],[133,-11.4],[132.79,-11.39],[132.27,-11.39],[132,-11.5],[131,-12.2],[130.84,-12.37],[130.82,-12.4],[130.8,-12.45],[130.75,-12.43],[130.73,-12.42],[130.36,-12.74],[130.2,-12.9],[129.8,-13.7],[129.6,-14.4],[129,-14.9]],
};
// Inland borders.
const QLD_NSW = [[141,-29],[148.9,-29],[150.4,-28.65],[151,-28.9],[151.9,-28.8],[152.5,-28.3],[153.55,-28.17]];
const MURRAY = [[141,-34],[142.4,-34.6],[143.3,-35.3],[144.5,-36],[145.5,-35.9],[146.6,-36],[147.6,-36],[148.2,-36.8],[149.98,-37.5]];
const rev = a => [...a].reverse();
const SHAPES = {
  WA: [...COAST.wa],
  NT: [...COAST.nt, [129,-26], [138,-26]],
  SA: [...COAST.sa, [141,-34], [141,-29], [141,-26], [129,-26]],
  VIC: [...COAST.vic, ...rev(MURRAY).slice(1, -1), [141,-34]],
  NSW: [...COAST.nsw, ...rev(QLD_NSW).slice(1), [141,-34], ...MURRAY.slice(1, -1)],
  QLD: [...COAST.qld, [138,-26], [141,-26], ...QLD_NSW.slice(0, -1)],
  TAS: [[144.7,-40.7],[145.29,-40.75],[145.3,-40.76],[145.28,-40.82],[145.37,-40.84],[145.38,-40.85],[145.4,-40.85],[145.41,-40.85],[145.44,-40.86],[145.45,-40.87],[145.48,-40.88],[145.62,-40.93],[145.62,-40.93],[145.62,-40.93],[145.9,-41],[146.6,-41.1],[147.08,-40.99],[147.6,-40.9],[147.76,-40.85],[148.01,-40.84],[148.02,-40.76],[148.17,-40.83],[148.3,-40.9],[148.33,-40.98],[148.3,-41.25],[148.3,-41.25],[148.3,-41.25],[148.32,-41.31],[148.3,-41.33],[148.3,-41.33],[148.3,-41.33],[148.3,-42],[148.31,-42.13],[148.27,-42.12],[148,-42.8],[147.9,-43.2],[147.33,-43.37],[147.3,-43.3],[147.26,-43.39],[147.24,-43.37],[146.9,-43.6],[146,-43.6],[145.4,-42.8],[145.2,-42.2],[144.69,-41.24],[144.7,-41.2],[144.67,-41.17],[144.66,-41.14],[144.66,-41.05],[144.67,-40.93]],
  ACT: [[149.0,-35.15],[149.4,-35.3],[149.2,-35.9],[148.8,-35.75]],
};
// Where each state's name and its "no suburb given" count sit.
const LABELS = { WA: [121.5,-25.5], NT: [133.4,-19.5], SA: [135.4,-29.5], QLD: [144.5,-22.5], NSW: [146.2,-32.2], VIC: [142.7,-36.7], TAS: [146.6,-42.1], ACT: [150.9,-36.9] };
const CITIES = [['Perth',115.86,-31.95],['Darwin',130.84,-12.46],['Adelaide',138.6,-34.93],['Melbourne',144.96,-37.81],['Hobart',147.33,-42.88],['Canberra',149.13,-35.28],['Sydney',151.21,-33.87],['Brisbane',153.03,-27.47],['Cairns',145.77,-16.92],['Townsville',146.82,-19.26],['Alice Springs',133.88,-23.7]];

const K = 20, W = 790, H = 690;
const px = lon => (lon - 112.1) * 0.9 * K;
const py = lat => (-10 - lat) * K;
const path = pts => 'M' + pts.map(([lo, la]) => `${px(lo).toFixed(1)},${py(la).toFixed(1)}`).join('L') + 'Z';
const MAX_ZOOM = 48;

// Options: onOpen(slug) opens a PC; onPick(title, deals) replaces the built-in list (the full map page has its own);
// onView(deals) hears which PCs are in view after every move.
// fill(): the map fills its box (any shape) instead of a fixed frame; it returns the space panels cover on each side,
// { l, r, t, b } in pixels, so Australia fits and centres in the open part.
export function initMap(stage, getDeals, { onOpen, onPick, onView, fill } = {}) {
  let all = [], deals = [], filter = () => true, view = { s: 1, x: 0, y: 0 }, active = null, hot = null, built = false, anim = 0, viewTimer = 0;
  // SW×SH: the drawing's size on screen. B places the W×H frame inside it. R: the open area, in frame units.
  let SW = W, SH = H, B = { s: 1, x: 0, y: 0 }, R = { x0: 0, y0: 0, x1: W, y1: H };
  const MAX = fill ? 140 : MAX_ZOOM;
  stage.innerHTML = `<svg class="m-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of Australia showing where PCs are for sale">
    <defs>
      <pattern id="mHalf" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" class="m-land"/><circle cx="3" cy="3" r=".9" class="m-half"/></pattern>
      <radialGradient id="mGlow"><stop offset="0" class="m-glow-in"/><stop offset="1" class="m-glow-out"/></radialGradient>
    </defs>
    <g class="m-world">
      <g class="m-grat">${Array.from({ length: 19 }, (_, i) => 85 + i * 5).map(lo => `<line x1="${px(lo)}" y1="${py(15)}" x2="${px(lo)}" y2="${py(-70)}"/>`).join('')}${Array.from({ length: 17 }, (_, i) => 15 - i * 5).map(la => `<line x1="${px(80)}" y1="${py(la)}" x2="${px(180)}" y2="${py(la)}"/>`).join('')}</g>
      <g class="m-coast"><path d="${path([...COAST.wa, ...COAST.sa.slice(1), ...COAST.vic.slice(1), ...COAST.nsw.slice(1), ...COAST.qld.slice(1), ...COAST.nt.slice(1)])}"/><path d="${path(SHAPES.TAS)}"/></g>
      <g class="m-states">${Object.entries(SHAPES).map(([st, pts]) => `<path d="${path(pts)}" data-st="${st}" vector-effect="non-scaling-stroke"/>`).join('')}</g>
    </g>
    <g class="m-over"></g>
  </svg>
  <div class="m-ctl"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="reset" aria-label="Show all of Australia">⤢</button></div>
  <div class="m-hint">Scroll or pinch to zoom · drag to move · tap a bubble</div>
  <aside class="m-list" hidden aria-live="polite"></aside>`;
  const svg = stage.querySelector('svg'), world = svg.querySelector('.m-world'), over = svg.querySelector('.m-over');
  const half = svg.querySelector('#mHalf'), list = stage.querySelector('.m-list');

  // Screen units per SVG unit (the SVG scales to its box).
  const unit = () => svg.getBoundingClientRect().width / SW || 1;
  const small = () => svg.getBoundingClientRect().width < 480; // phones: smaller marks, tighter merging
  const toScreen = (x, y) => [B.x + B.s * (x * view.s + view.x), B.y + B.s * (y * view.s + view.y)];
  const between = (v, a, b) => clamp(v, Math.min(a, b), Math.max(a, b));
  const fix = () => {
    const padX = fill ? (R.x1 - R.x0) * 0.4 : 80, padY = fill ? (R.y1 - R.y0) * 0.4 : 80;
    view.s = clamp(view.s, fill ? 0.7 : 1, MAX);
    view.x = between(view.x, R.x1 - W * view.s - padX, R.x0 + padX);
    view.y = between(view.y, R.y1 - H * view.s - padY, R.y0 + padY);
  };
  const mid = () => [(R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2];
  function measure() {
    if (!fill) return;
    const box = stage.getBoundingClientRect();
    SW = Math.max(1, box.width); SH = Math.max(1, box.height);
    const p = { l: 0, r: 0, t: 0, b: 0, ...fill() };
    const ow = Math.max(80, SW - p.l - p.r), oh = Math.max(80, SH - p.t - p.b);
    B.s = Math.min(ow / W, oh / H) * 0.94;
    B.x = p.l + (ow - W * B.s) / 2; B.y = p.t + (oh - H * B.s) / 2;
    R = { x0: (p.l - B.x) / B.s, x1: (p.l + ow - B.x) / B.s, y0: (p.t - B.y) / B.s, y1: (p.t + oh - B.y) / B.s };
    svg.setAttribute('viewBox', `0 0 ${SW} ${SH}`);
    svg.setAttribute('preserveAspectRatio', 'none');
  }

  function points() {
    const bySuburb = new Map(), byState = new Map();
    for (const d of deals) {
      if (d.ll) {
        const key = d.ll.join(',');
        if (!bySuburb.has(key)) bySuburb.set(key, { key, x: px(d.ll[1]), y: py(d.ll[0]), name: d.loc || '', deals: [] });
        bySuburb.get(key).deals.push(d);
      } else if (d.st) {
        if (!byState.has(d.st)) byState.set(d.st, []);
        byState.get(d.st).push(d);
      }
    }
    return { suburbs: [...bySuburb.values()], byState };
  }
  let P = { suburbs: [], byState: new Map() };

  function clusters() {
    // Merge suburbs closer than ~30 screen pixels at this zoom, biggest first.
    const r = (small() ? 24 : 30) / unit();
    const out = [];
    for (const p of [...P.suburbs].sort((a, b) => b.deals.length - a.deals.length)) {
      const [sx, sy] = toScreen(p.x, p.y);
      const hit = out.find(c => Math.hypot(c.sx - sx, c.sy - sy) < r);
      if (hit) {
        const n = hit.n + p.deals.length;
        hit.x = (hit.x * hit.n + p.x * p.deals.length) / n; hit.y = (hit.y * hit.n + p.y * p.deals.length) / n;
        hit.n = n; hit.members.push(p);
      } else out.push({ sx, sy, x: p.x, y: p.y, n: p.deals.length, members: [p] });
    }
    return out;
  }

  // While the map moves, only the marks' positions change (no rebuilding, no re-merging), which keeps zooming steady.
  // The full redraw, with merging and labels, runs once the move ends.
  let pos = [], patScale = 0;
  function frame() {
    world.setAttribute('transform', `translate(${B.x + B.s * view.x} ${B.y + B.s * view.y}) scale(${B.s * view.s})`);
    const ps = 2 ** Math.round(Math.log2(1 / (B.s * view.s))); // halftone dots change size in steps, not every frame
    if (ps !== patScale) { patScale = ps; half.setAttribute('patternTransform', `scale(${ps})`); }
  }
  function draw(quiet = false, moving = false) {
    frame();
    const k = (small() ? 0.74 : 1) / unit(); // keep marks a steady size on screen
    if (moving && pos.length && over.children.length === pos.length) {
      for (let i = 0; i < pos.length; i++) { const [x, y] = toScreen(pos[i][0], pos[i][1]); over.children[i].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})`); }
      return;
    }
    svg.style.touchAction = fill || view.s > 1.05 ? 'none' : 'pan-y';
    let html = ''; pos = [];
    const phase = `animation-delay:-${Math.round(performance.now() % 2600)}ms`; // the pulse carries on instead of restarting
    for (const [name, lo, la] of CITIES) {
      const [x, y] = toScreen(px(lo), py(la)); pos.push([px(lo), py(la)]);
      html += `<g class="m-city" transform="translate(${x} ${y}) scale(${k})"><circle r="2.5"/><text ${lo > 150 ? 'x="-6" text-anchor="end"' : 'x="6"'} y="3.5">${esc(name)}</text></g>`;
    }
    for (const [st, [lo, la]] of Object.entries(LABELS)) {
      const [x, y] = toScreen(px(lo), py(la)); pos.push([px(lo), py(la)]);
      const loose = P.byState.get(st)?.length || 0;
      html += `<g class="m-region" transform="translate(${x} ${y}) scale(${k})"><text class="m-st-name" text-anchor="middle">${st}</text>${loose ? `<g class="m-loose" data-loose="${st}" tabindex="0" role="button" aria-label="${loose} PCs in ${st} with no suburb given">${small() ? `<rect x="-17" y="7" width="34" height="17" rx="8.5"/><text y="19.5" text-anchor="middle">+${loose}</text>` : `<rect x="-38" y="7" width="76" height="17" rx="8.5"/><text y="19.5" text-anchor="middle">+${loose} no suburb</text>`}</g>` : ''}</g>`;
    }
    const groups = clusters();
    for (const [i, c] of groups.entries()) {
      const [x, y] = toScreen(c.x, c.y); pos.push([c.x, c.y]);
      const single = c.members.length === 1;
      const r = single && c.n === 1 ? 5 : clamp(8 + Math.sqrt(c.n) * 2.6, 9, 26);
      const label = single && view.s >= 6 ? `<text class="m-name" x="${r + 5}" y="4">${esc(c.members[0].name.replace(/,\s*[A-Z]{2,3}$/, ''))}</text>` : '';
      const on = (active && c.members.includes(active)) || (hot && c.members.some(m => m.key === hot)) ? ' on' : '';
      html += `<g class="m-dot${single ? ' one' : ''}${on}" data-c="${i}" transform="translate(${x} ${y}) scale(${k})" tabindex="0" role="button" aria-label="${c.n} PCs ${single ? 'in ' + esc(c.members[0].name) : 'in ' + c.members.length + ' suburbs'}"><circle class="m-halo" r="${r + 6}"${single ? ` style="${phase}"` : ''}/><circle r="${r}"/>${c.n > 1 ? `<text y="4" text-anchor="middle">${c.n}</text>` : ''}${label}</g>`;
    }
    over.innerHTML = html;
    over._clusters = groups;
    if (onView && !quiet) { clearTimeout(viewTimer); viewTimer = setTimeout(() => onView(inView()), 120); }
  }

  let goal = null; // where the running animation is heading, so quick wheel steps add up
  function animateTo(target, ms = 420) {
    cancelAnimationFrame(anim); goal = target;
    const from = { ...view }, t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), e = 1 - (1 - t) ** 3;
      view = { s: from.s + (target.s - from.s) * e, x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e };
      draw(false, t < 1);
      if (t < 1) anim = requestAnimationFrame(step); else goal = null;
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { view = target; goal = null; draw(); } else anim = requestAnimationFrame(step);
  }
  const zoomAt = (factor, cx = mid()[0], cy = mid()[1], smooth = true) => {
    const from = smooth && goal ? goal : view;
    const s = clamp(from.s * factor, fill ? 0.7 : 1, MAX), f = s / from.s;
    const next = { s, x: cx - (cx - from.x) * f, y: cy - (cy - from.y) * f };
    const keep = view; view = next; fix(); const target = view; view = keep;
    smooth ? animateTo(target) : (view = target, draw(false, true));
  };
  const fitTo = members => {
    const xs = members.map(m => m.x), ys = members.map(m => m.y);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    const s = clamp(Math.min((R.x1 - R.x0) / (w * 1.8 + 1), (R.y1 - R.y0) / (h * 1.8 + 1)), view.s * 1.6, MAX);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const keep = view; view = { s, x: mid()[0] - cx * s, y: mid()[1] - cy * s }; fix(); const target = view; view = keep;
    animateTo(target);
  };

  // PCs whose suburb is on screen; at the whole-country view, PCs with only a state count too.
  function inView() {
    const out = [];
    for (const p of P.suburbs) { const [x, y] = toScreen(p.x, p.y); if (x >= B.x + B.s * R.x0 && y >= B.y + B.s * R.y0 && x <= B.x + B.s * R.x1 && y <= B.y + B.s * R.y1) out.push(...p.deals); }
    if (view.s <= 1.05) for (const list of P.byState.values()) out.push(...list);
    return out;
  }

  function showList(title, items) {
    if (onPick) { onPick(title, items); return; }
    const scoreOf = d => +(d.rs?.[0] ?? (d.sec === 'laptop' ? d.sc : 0)) || 0, unscored = d => (d.sec && d.sec !== 'used' && d.sec !== 'laptop' ? 1 : 0);
    const rows = [...items].sort((a, b) => unscored(a) - unscored(b) || scoreOf(b) - scoreOf(a) || a.p - b.p);
    const tag = d => d.sec === 'laptop' ? `${d.laptopUsed ? 'Used laptop' : 'Laptop'}${d.sc ? ' · score ' + d.sc : ''}` : d.sec === 'used' ? 'Used' : d.sec === 'nogpu' ? 'No graphics card' : d.sec === 'vague' ? 'Vague specs' : d.rs ? `Score ${d.rs[0]}` : '';
    list.innerHTML = `<header><b>${esc(title)}</b><span>${rows.length} PC${rows.length === 1 ? '' : 's'}</span><button type="button" data-close aria-label="Close list">×</button></header>
      <ol>${rows.map(d => `<li><button type="button" data-slug="${esc(d.slug)}"><b class="mono">${money(d.p) + (d.ship == null ? ' plus delivery' : '')}</b><span class="m-t">${esc(d.t)}</span><small>${esc(d.g || '')}${tag(d) ? ' · ' + esc(tag(d)) : ''}</small></button></li>`).join('')}</ol>`;
    list.hidden = false;
  }
  const closeList = () => { list.hidden = true; active = null; draw(); };

  function pick(g) {
    const c = over._clusters?.[+g.dataset.c];
    if (!c) return;
    const many = c.members.length > 1;
    if (many && view.s < MAX * 0.95) { fitTo(c.members); return; }
    active = c.members[0];
    showList(many ? `${c.members.length} suburbs` : c.members[0].name, c.members.flatMap(m => m.deals));
    draw();
  }

  // Pointer: drag to pan, two fingers to pinch, wheel to zoom.
  const ptrs = new Map(); let moved = false, pinch = null, start = [0, 0];
  const local = e => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * SW - B.x) / B.s, ((e.clientY - r.top) / r.height * SH - B.y) / B.s]; };
  svg.addEventListener('pointerdown', e => {
    if (!fill && e.pointerType === 'touch' && view.s <= 1.05 && !ptrs.size) { moved = false; ptrs.set(e.pointerId, local(e)); return; }
    cancelAnimationFrame(anim); goal = null;
    ptrs.set(e.pointerId, local(e)); moved = false; start = local(e); svg.setPointerCapture?.(e.pointerId);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: view.s }; }
  });
  svg.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId), now = local(e);
    ptrs.set(e.pointerId, now);
    if (ptrs.size === 2 && pinch) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt((pinch.s * d / pinch.d) / view.s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, false); moved = true; return;
    }
    if (!fill && e.pointerType === 'touch' && view.s <= 1.05) return; // let the page scroll
    const dx = now[0] - prev[0], dy = now[1] - prev[1];
    if (Math.hypot(now[0] - start[0], now[1] - start[1]) > 5) moved = true;
    view.x += dx; view.y += dy; fix(); draw(false, true);
  });
  const up = e => { const had = ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (had && moved && !ptrs.size) draw(); };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = local(e); zoomAt(e.deltaY < 0 ? 1.35 : 1 / 1.35, cx, cy); }, { passive: false });
  svg.addEventListener('dblclick', e => { const [cx, cy] = local(e); zoomAt(2, cx, cy); });
  svg.addEventListener('click', e => {
    if (moved) { moved = false; return; }
    const hit = document.elementFromPoint(e.clientX, e.clientY) || e.target; // pointer capture retargets clicks to the svg
    const loose = hit.closest('[data-loose]');
    if (loose) { const st = loose.dataset.loose; active = null; showList(`${st} · no suburb given`, P.byState.get(st) || []); return; }
    const g = hit.closest('.m-dot'); if (g) pick(g);
  });
  svg.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const g = e.target.closest('.m-dot'), loose = e.target.closest('[data-loose]');
    if (g || loose) { e.preventDefault(); g ? pick(g) : loose.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  svg.addEventListener('pointerover', e => { const st = e.target.closest('[data-st]'); svg.querySelectorAll('.m-states .hot').forEach(p => p.classList.remove('hot')); st?.classList.add('hot'); });
  stage.querySelector('.m-ctl').addEventListener('click', e => {
    const z = e.target.closest('[data-z]')?.dataset.z;
    if (z === 'in') zoomAt(1.8); else if (z === 'out') zoomAt(1 / 1.8); else if (z === 'reset') { closeList(); animateTo({ s: 1, x: 0, y: 0 }); }
  });
  list.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return closeList();
    const slug = e.target.closest('[data-slug]')?.dataset.slug;
    if (slug) onOpen ? onOpen(slug) : (location.href = `/deal/${slug}/`);
  });
  addEventListener('resize', () => { measure(); fix(); if (built) draw(); });
  measure();

  const flyTo = (lat, lon, s = 14) => {
    const keep = view; view = { s, x: mid()[0] - px(lon) * s, y: mid()[1] - py(lat) * s }; fix(); const target = view; view = keep;
    animateTo(target, 650);
  };

  return {
    async show() {
      if (!built) { all = await getDeals(); deals = all.filter(filter); P = points(); built = true; }
      draw();
      return { pcs: deals.length, placed: P.suburbs.reduce((n, p) => n + p.deals.length, 0), suburbs: P.suburbs.length };
    },
    setFilter(fn) { filter = fn || (() => true); deals = all.filter(filter); P = points(); active = null; draw(); return deals.length; },
    flyTo,
    refit() { measure(); fix(); draw(true); },
    highlight(ll) { hot = ll ? ll.join(',') : null; draw(true); },
    get deals() { return all; },
  };
}
export { SHAPES, COAST };
