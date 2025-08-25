// svg_renderer.js
// Unified SVG rendering for all tessellation patterns

/**
 * Convert pattern to SVG
 */
export function patternToSVG(pattern, options = {}) {
  const {
    width = 1200,
    height = 1200,
    backgroundColor = '#000000',
    strokeColor = '#ffffff',
    fillColor = 'none',
    strokeWidth = 0.02,
    padding = 0.1
  } = options;

  const { points, paths, metadata } = pattern;

  if (!points || Object.keys(points).length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="${width}" height="${height}" fill="${backgroundColor}"/>
      <text x="50%" y="50%" text-anchor="middle" fill="white" font-family="monospace">No pattern data</text>
    </svg>`;
  }

  // Calculate bounds
  const bounds = calculateBounds(points);
  const paddingAmount = Math.max((bounds.maxX - bounds.minX), (bounds.maxY - bounds.minY)) * padding;
  const viewWidth = bounds.maxX - bounds.minX + 2 * paddingAmount;
  const viewHeight = bounds.maxY - bounds.minY + 2 * paddingAmount;
  const viewBox = `${bounds.minX - paddingAmount} ${bounds.minY - paddingAmount} ${viewWidth} ${viewHeight}`;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">`;
  svg += `<rect x="${bounds.minX - paddingAmount}" y="${bounds.minY - paddingAmount}" width="${viewWidth}" height="${viewHeight}" fill="${backgroundColor}"/>`;
  
  // Metadata comment
  if (metadata) {
    svg += `<!-- Pattern Type: ${metadata.type || 'unknown'} -->`;
  }
  
  // Draw paths
  svg += `<g stroke="${strokeColor}" stroke-width="${strokeWidth}" fill="${fillColor}" stroke-linejoin="round" stroke-linecap="round">`;

  for (const path of paths) {
    if (path.length < 2) continue;
    
    svg += '<path d="';
    for (let i = 0; i < path.length; i++) {
      const point = points[path[i]];
      if (!point) continue;
      
      const x = parseCoord(point.x);
      const y = parseCoord(point.y);
      
      if (i === 0) {
        svg += `M ${x.toFixed(6)} ${y.toFixed(6)}`;
      } else {
        svg += ` L ${x.toFixed(6)} ${y.toFixed(6)}`;
      }
    }
    
    // Close path if it's a closed polygon
    if (path[0] === path[path.length - 1]) {
      svg += ' Z';
    }
    
    svg += '"/>';
  }

  svg += '</g>';
  svg += '</svg>';
  return svg;
}

/**
 * Calculate pattern bounds
 */
function calculateBounds(points) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  
  for (const point of Object.values(points)) {
    const x = parseCoord(point.x);
    const y = parseCoord(point.y);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  
  return { minX, maxX, minY, maxY };
}

/**
 * Parse coordinate value (handles SurdSum objects, GoldenSurd objects, and legacy strings)
 */
function parseCoord(value) {
  // Check for undefined or null
  if (value === undefined || value === null) {
    console.warn('parseCoord received undefined/null value');
    return 0;
  }
  
  // 1) If it's a SurdSum (exact), evaluate numerically at the very last moment
  if (value && typeof value === 'object' && value.terms instanceof Map) {
    // value.terms : Map<radicand BigInt, Rational>
    let acc = 0;
    for (const [rad, coeff] of value.terms.entries()) {
      const c = Number(coeff.num) / Number(coeff.den);
      if (rad === 1n) {
        acc += c;
      } else {
        acc += c * Math.sqrt(Number(rad));
      }
    }
    return acc;
  }
  
  // 2) If it's a GoldenSurd (for Girih), evaluate using its toFloat method
  if (value && typeof value === 'object' && typeof value.toFloat === 'function' && value.a !== undefined && value.b !== undefined) {
    return value.toFloat();
  }

  // 3) Numbers pass through
  if (typeof value === 'number') return value;

  // 4) Fallback: legacy string support (kept for compatibility with older code)
  if (typeof value === 'string') {
    // Very small whitelist remains; complex cases are handled by the SurdSum path above.
    const exactValues = {
      '0': 0,
      '1': 1,
      '-1': -1,
      '1/2': 0.5,
      '-1/2': -0.5,
      '√2': Math.sqrt(2),
      '√3': Math.sqrt(3),
      '√5': Math.sqrt(5),
      '√6': Math.sqrt(6),
      '1/2*√2': Math.sqrt(2)/2,
      '1/2*√3': Math.sqrt(3)/2,
      '1/2*√6': Math.sqrt(6)/2,
      '-1/2*√2': -Math.sqrt(2)/2,
      '-1/2*√3': -Math.sqrt(3)/2
    };
    if (Object.prototype.hasOwnProperty.call(exactValues, value)) return exactValues[value];

    // Lightweight expression fallback
    if (value.includes('+') || value.includes('-')) {
      const parts = value.split(/([+-])/);
      let sum = 0, sign = 1;
      for (const part of parts) {
        if (part === '+') { sign = 1; continue; }
        if (part === '-') { sign = -1; continue; }
        const t = part.trim();
        if (!t) continue;
        sum += sign * parseCoord(t);
      }
      return sum;
    }
    if (value.includes('*')) {
      return value.split('*').map(s => s.trim()).reduce((p, q) => p * parseCoord(q), 1);
    }
    if (value.includes('/') && !value.includes('√')) {
      const [num, den] = value.split('/');
      return parseFloat(num) / parseFloat(den);
    }
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : 0;
  }

  // 5) Default
  return 0;
}

/**
 * Save pattern as SVG file
 */
export async function savePatternAsSVG(pattern, filename, options = {}) {
  const svg = patternToSVG(pattern, options);
  
  if (typeof window !== 'undefined' && window.document) {
    // Browser environment
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } else {
    // Node.js environment
    const fs = await import('fs');
    fs.writeFileSync(filename, svg, 'utf8');
    console.log(`SVG saved to ${filename}`);
  }
}

/**
 * Create animated SVG
 */
export function createAnimatedSVG(pattern, options = {}) {
  const {
    animationDuration = '10s',
    animationType = 'rotate', // 'rotate', 'scale', 'fade'
    ...svgOptions
  } = options;
  
  let svg = patternToSVG(pattern, svgOptions);
  
  // Add animation
  const animationCSS = `
    <style>
      @keyframes ${animationType} {
        ${animationType === 'rotate' ? 'from { transform: rotate(0deg); } to { transform: rotate(360deg); }' : ''}
        ${animationType === 'scale' ? 'from { transform: scale(0.8); } to { transform: scale(1.2); }' : ''}
        ${animationType === 'fade' ? 'from { opacity: 0.3; } to { opacity: 1; }' : ''}
      }
      svg g {
        animation: ${animationType} ${animationDuration} linear infinite;
        transform-origin: center;
      }
    </style>
  `;
  
  // Insert animation after opening svg tag
  svg = svg.replace('<svg', animationCSS + '<svg');
  
  return svg;
}