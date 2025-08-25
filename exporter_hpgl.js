// exporter_hpgl.js
// Minimal HPGL exporter (PU/PD). Units: plotter units (we map mm -> PU).
// You can adjust scale to mm if you prefer, but HPGL is unitless; your device software maps.

import { SurdSum } from './m0_exact.js';

function toFloat(ss){
  // Handle GoldenSurd
  if (ss && ss.constructor && ss.constructor.name === 'GoldenSurd') {
    return ss.toFloat();
  }
  // Handle SurdSum
  if (ss && typeof ss === 'object' && ss.terms instanceof Map) {
    let acc = 0;
    for (const [rad, coeff] of ss.terms.entries()) {
      const c = Number(coeff.num)/Number(coeff.den);
      acc += (rad===1n) ? c : c*Math.sqrt(Number(rad));
    }
    return acc;
  }
  if (typeof ss === 'number') return ss;
  return Number(ss) || 0;
}

/**
 * patternToHPGL
 * @param {object} pattern - {points, paths}
 * @param {object} opts - { scale=1000, offsetX=0, offsetY=0, penUpZ?, penDownZ? }
 * scale: multiplies user-space coords to plotter units (e.g., 1000 ≈ mm*1000 if input in "A=1" units)
 */
export function patternToHPGL(pattern, opts = {}) {
  const { points, paths } = pattern;
  const {
    scale = 1000,
    offsetX = 0,
    offsetY = 0
  } = opts;

  const P = (id)=>points[id];

  const lines = [];
  lines.push('IN;');             // initialize
  lines.push('SP1;');            // select pen 1

  for (const path of paths) {
    if (path.length < 2) continue;
    const first = P(path[0]); if (!first) continue;
    const x0 = Math.round(offsetX + scale*toFloat(first.x));
    const y0 = Math.round(offsetY + scale*toFloat(first.y));
    lines.push(`PU${x0},${y0};`);   // pen up to start
    lines.push('PD;');              // pen down
    for (let i=1; i<path.length; i++){
      const p = P(path[i]); if (!p) continue;
      const xi = Math.round(offsetX + scale*toFloat(p.x));
      const yi = Math.round(offsetY + scale*toFloat(p.y));
      lines.push(`PA${xi},${yi};`);
    }
    lines.push('PU;');              // lift after each path
  }

  lines.push('SP0;');            // deselect pen
  return lines.join('\n') + '\n';
}

export async function saveHPGL(pattern, filename, opts = {}) {
  const hpgl = patternToHPGL(pattern, opts);
  if (typeof window !== 'undefined' && window.document) {
    const blob = new Blob([hpgl], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  } else {
    const fs = await import('fs');
    fs.writeFileSync(filename, hpgl, 'utf8');
    console.log(`HPGL saved to ${filename}`);
  }
}