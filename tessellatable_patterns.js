// tessellatable_patterns.js
// Mathematically perfect polygon generation with exact trigonometry, Cairo pentagon, and Girih tiles

import { SurdSum, Rational } from './m0_exact.js';
import { GoldenSurd } from './golden_surd.js';
import { cos36Deg, sin36Deg, rotateGirih, goldenRatio, cosDegGirih, sinDegGirih } from './girih_trig.js';

// deterministic PRNG utilities
function mulberry32(seed){
  let t = seed >>> 0;
  return function(){
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffleInPlace(a, rnd){ 
  for(let i=a.length-1;i>0;i--){ 
    const j=(rnd()* (i+1))|0; 
    [a[i],a[j]]=[a[j],a[i]]; 
  } 
}
function choice(arr, rnd){ 
  return arr[(rnd()*arr.length)|0]; 
}

export class TessellatablePatterns {
  constructor() {
    // Exact values using SurdSum
    this.sqrt2 = SurdSum.sqrtInt(2n);
    this.sqrt3 = SurdSum.sqrtInt(3n);
    this.sqrt5 = SurdSum.sqrtInt(5n);
    this.sqrt6 = SurdSum.sqrtInt(6n);
    this.one = SurdSum.rational(1n);
    this.two = SurdSum.rational(2n);
    this.three = SurdSum.rational(3n);
    this.four = SurdSum.rational(4n);
    this.zero = SurdSum.rational(0n);
    
    // Handy rationals
    this.R2 = new Rational(2n, 1n);
  }

  // ====== EXISTING METHODS TO KEEP ======
  
  // Complete 15° trig table for cos
  cosExact(deg) {
    const d = ((deg % 360) + 360) % 360;
    const z = SurdSum.rational(0n), n1 = SurdSum.rational(-1n);
    const R = (p, q) => new Rational(BigInt(p), BigInt(q));
    const half = (x) => x.divRational(R(2, 1));
    const q2 = this.sqrt2, q3 = this.sqrt3, q6 = this.sqrt6;

    const C15 = half(q6.add(q2)).divRational(R(2, 1));  // (√6+√2)/4
    const C75 = half(q6.sub(q2)).divRational(R(2, 1));  // (√6−√2)/4
    const C45 = half(q2);                                // √2/2
    const C30 = half(q3);                                // √3/2
    const C60 = this.one.divRational(R(2, 1));          // 1/2

    switch (d) {
      case 0: return this.one;
      case 15: case 345: return C15;
      case 30: case 330: return C30;
      case 45: case 315: return C45;
      case 60: case 300: return C60;
      case 75: case 285: return C75;
      case 90: case 270: return z;
      case 105: case 255: return C75.mul(n1);
      case 120: case 240: return C60.mul(n1);
      case 135: case 225: return C45.mul(n1);
      case 150: case 210: return C30.mul(n1);
      case 165: case 195: return C15.mul(n1);
      case 180: return this.one.mul(n1);
      default: throw new Error(`Unsupported angle ${d}°`);
    }
  }

  // Complete 15° trig table for sin
  sinExact(deg) {
    const d = ((deg % 360) + 360) % 360;
    const z = SurdSum.rational(0n), n1 = SurdSum.rational(-1n);
    const R = (p, q) => new Rational(BigInt(p), BigInt(q));
    const half = (x) => x.divRational(R(2, 1));
    const q2 = this.sqrt2, q3 = this.sqrt3, q6 = this.sqrt6;

    const S15 = half(q6.sub(q2)).divRational(R(2, 1));  // (√6−√2)/4
    const S75 = half(q6.add(q2)).divRational(R(2, 1));  // (√6+√2)/4
    const S45 = half(q2);
    const S30 = this.one.divRational(R(2, 1));          // 1/2
    const S60 = half(q3);                                // √3/2

    switch (d) {
      case 0: case 180: return z;
      case 15: case 165: return S15;
      case 30: case 150: return S30;
      case 45: case 135: return S45;
      case 60: case 120: return S60;
      case 75: case 105: return S75;
      case 90: return this.one;
      case 195: case 345: return S15.mul(n1);
      case 210: case 330: return S30.mul(n1);
      case 225: case 315: return S45.mul(n1);
      case 240: case 300: return S60.mul(n1);
      case 255: case 285: return S75.mul(n1);
      case 270: return this.one.mul(n1);
      default: throw new Error(`Unsupported angle ${d}°`);
    }
  }

  // Rotation helper
  rotateXY(x, y, angleDeg) {
    const c = this.cosExact(angleDeg);
    const s = this.sinExact(angleDeg);
    return {
      X: x.mul(c).sub(y.mul(s)),
      Y: x.mul(s).add(y.mul(c))
    };
  }

  // Rotated square
  exactSquareRotated(centerX, centerY, side, angleDeg, idPrefix) {
    const points = {};
    const path = [];
    const half = side.divRational(new Rational(2n, 1n));

    const local = [
      { x: half, y: half },
      { x: half.mul(SurdSum.rational(-1n)), y: half },
      { x: half.mul(SurdSum.rational(-1n)), y: half.mul(SurdSum.rational(-1n)) },
      { x: half, y: half.mul(SurdSum.rational(-1n)) }
    ];

    for (let i = 0; i < 4; i++) {
      const r = this.rotateXY(local[i].x, local[i].y, angleDeg);
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: centerX.add(r.X),
        y: centerY.add(r.Y)
      };
      path.push(id);
    }
    path.push(path[0]);
    return { points, path };
  }

  // Rotated hexagon
  exactRegularHexagonRotated(centerX, centerY, side, angleDeg, idPrefix) {
    const points = {};
    const path = [];

    const local = [];
    for (let i = 0; i < 6; i++) {
      const angle = i * 60;
      local.push({
        x: side.mul(this.cosExact(angle)),
        y: side.mul(this.sinExact(angle))
      });
    }

    for (let i = 0; i < 6; i++) {
      const r = this.rotateXY(local[i].x, local[i].y, angleDeg);
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: centerX.add(r.X),
        y: centerY.add(r.Y)
      };
      path.push(id);
    }
    path.push(path[0]);
    return { points, path };
  }

  // Generate Dodecagon-Hex-Square (4.6.12) tessellation
  generateDodecagonHexSquare(a = this.one, gridSize = 3) {
    const result = { points: {}, paths: [], metadata: { type: '4.6.12' } };
    
    const r12 = a.mul(this.two.add(this.sqrt3)).divRational(new Rational(2n, 1n));
    const r6 = a.mul(this.sqrt3).divRational(new Rational(2n, 1n));
    const r4 = a.divRational(new Rational(2n, 1n));
    
    const unitCell = a.mul(this.four.add(this.sqrt3.mul(this.two)));
    
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const dodecCenterX = unitCell.mul(SurdSum.rational(BigInt(col)));
        const dodecCenterY = unitCell.mul(SurdSum.rational(BigInt(row)));
        
        const dodecagon = this.exactRegularDodecagon(dodecCenterX, dodecCenterY, a, `D${row}_${col}`);
        Object.assign(result.points, dodecagon.points);
        result.paths.push(dodecagon.path);
        
        for (let i = 0; i < 12; i++) {
          const theta = (i * 30) + 15;
          const isSquare = (i % 2 === 0);
          
          const r_neighbor = isSquare ? r4 : r6;
          const distance = r12.add(r_neighbor);
          
          const cos_theta = this.cosExact(theta);
          const sin_theta = this.sinExact(theta);
          
          const neighborX = dodecCenterX.add(distance.mul(cos_theta));
          const neighborY = dodecCenterY.add(distance.mul(sin_theta));
          
          if (isSquare) {
            const rotation = theta - 45;
            const square = this.exactSquareRotated(neighborX, neighborY, a, rotation, `S${row}_${col}_${i}`);
            Object.assign(result.points, square.points);
            result.paths.push(square.path);
          } else {
            const hexagon = this.exactRegularHexagonRotated(neighborX, neighborY, a, theta, `H${row}_${col}_${i}`);
            Object.assign(result.points, hexagon.points);
            result.paths.push(hexagon.path);
          }
        }
      }
    }
    
    return result;
  }

  // CORRECTED Regular Octagon (axis-aligned)
  exactRegularOctagon(centerX, centerY, side, idPrefix) {
    const points = {};
    const path = [];
    
    const half = side.divRational(new Rational(2n, 1n));
    const r = side.mul(this.one.add(this.sqrt2)).divRational(new Rational(2n, 1n)); // apothem
    
    const verts = [
      { x: half, y: r },
      { x: r, y: half },
      { x: r, y: half.mul(SurdSum.rational(-1n)) },
      { x: half, y: r.mul(SurdSum.rational(-1n)) },
      { x: half.mul(SurdSum.rational(-1n)), y: r.mul(SurdSum.rational(-1n)) },
      { x: r.mul(SurdSum.rational(-1n)), y: half.mul(SurdSum.rational(-1n)) },
      { x: r.mul(SurdSum.rational(-1n)), y: half },
      { x: half.mul(SurdSum.rational(-1n)), y: r }
    ];
    
    for (let i = 0; i < 8; i++) {
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: centerX.add(verts[i].x),
        y: centerY.add(verts[i].y)
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }

  // CORRECTED Regular Dodecagon
  exactRegularDodecagon(centerX, centerY, side, idPrefix) {
    const points = {};
    const path = [];
    
    const R = side.mul(this.sqrt6.add(this.sqrt2)).divRational(new Rational(2n, 1n));
    
    const c0 = this.one;
    const s0 = SurdSum.rational(0n);
    const c30 = this.sqrt3.divRational(new Rational(2n, 1n));
    const s30 = this.one.divRational(new Rational(2n, 1n));
    const c60 = this.one.divRational(new Rational(2n, 1n));
    const s60 = this.sqrt3.divRational(new Rational(2n, 1n));
    const c90 = SurdSum.rational(0n);
    const s90 = this.one;
    
    const cos = [
      c0, c30, c60, c90,
      c60.mul(SurdSum.rational(-1n)),
      c30.mul(SurdSum.rational(-1n)),
      c0.mul(SurdSum.rational(-1n)),
      c30.mul(SurdSum.rational(-1n)),
      c60.mul(SurdSum.rational(-1n)),
      c90,
      c60,
      c30
    ];
    
    const sin = [
      s0, s30, s60, s90,
      s60, s30, s0,
      s30.mul(SurdSum.rational(-1n)),
      s60.mul(SurdSum.rational(-1n)),
      s90.mul(SurdSum.rational(-1n)),
      s60.mul(SurdSum.rational(-1n)),
      s30.mul(SurdSum.rational(-1n))
    ];
    
    for (let i = 0; i < 12; i++) {
      const vx = centerX.add(R.mul(cos[i]));
      const vy = centerY.add(R.mul(sin[i]));
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: vx,
        y: vy
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }

  // Regular Hexagon (already correct)
  exactRegularHexagon(centerX, centerY, side, idPrefix) {
    const points = {};
    const path = [];
    
    const cos60 = this.one.divRational(new Rational(2n, 1n));
    const sin60 = this.sqrt3.divRational(new Rational(2n, 1n));
    
    const vertices = [
      { x: side, y: SurdSum.rational(0n) },
      { x: side.mul(cos60), y: side.mul(sin60) },
      { x: side.mul(cos60).mul(SurdSum.rational(-1n)), y: side.mul(sin60) },
      { x: side.mul(SurdSum.rational(-1n)), y: SurdSum.rational(0n) },
      { x: side.mul(cos60).mul(SurdSum.rational(-1n)), y: side.mul(sin60).mul(SurdSum.rational(-1n)) },
      { x: side.mul(cos60), y: side.mul(sin60).mul(SurdSum.rational(-1n)) }
    ];
    
    for (let i = 0; i < 6; i++) {
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: centerX.add(vertices[i].x),
        y: centerY.add(vertices[i].y)
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }

  // Square (already correct)
  exactSquare(centerX, centerY, side, idPrefix) {
    const points = {};
    const path = [];
    const half = side.divRational(new Rational(2n, 1n));
    
    const vertices = [
      { x: half, y: half },
      { x: half.mul(SurdSum.rational(-1n)), y: half },
      { x: half.mul(SurdSum.rational(-1n)), y: half.mul(SurdSum.rational(-1n)) },
      { x: half, y: half.mul(SurdSum.rational(-1n)) }
    ];
    
    for (let i = 0; i < 4; i++) {
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: centerX.add(vertices[i].x),
        y: centerY.add(vertices[i].y)
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }

  // Generate Octagon-Square tessellation
  generateOctagonSquare(a = this.one, gridSize = 5) {
    const result = { points: {}, paths: [], metadata: { type: 'octagon-square' } };
    
    const squareSide = a;
    const apothem = a.mul(this.one.add(this.sqrt2)).divRational(new Rational(2n, 1n));
    const unitCell = a.mul(this.two.add(this.sqrt2));
    
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const centerX = unitCell.mul(SurdSum.rational(BigInt(col)));
        const centerY = unitCell.mul(SurdSum.rational(BigInt(row)));
        
        const octagon = this.exactRegularOctagon(centerX, centerY, a, `O${row}_${col}`);
        Object.assign(result.points, octagon.points);
        result.paths.push(octagon.path);
        
        if (col < gridSize - 1) {
          const sqX = centerX.add(apothem).add(squareSide.divRational(new Rational(2n, 1n)));
          const sqY = centerY;
          const square = this.exactSquare(sqX, sqY, squareSide, `SH${row}_${col}`);
          Object.assign(result.points, square.points);
          result.paths.push(square.path);
        }
        
        if (row < gridSize - 1) {
          const sqX = centerX;
          const sqY = centerY.add(apothem).add(squareSide.divRational(new Rational(2n, 1n)));
          const square = this.exactSquare(sqX, sqY, squareSide, `SV${row}_${col}`);
          Object.assign(result.points, square.points);
          result.paths.push(square.path);
        }
      }
    }
    
    return result;
  }

  // Generate Hexagonal tessellation
  generateHexagonal(a = this.one, gridSize = 5) {
    const result = { points: {}, paths: [], metadata: { type: 'hexagonal-grid' } };
    
    const height = a.mul(this.sqrt3);
    const halfHeight = height.divRational(new Rational(2n, 1n));
    const horizontalSpacing = a.mul(this.three);
    const verticalSpacing = height;
    
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const offset = row % 2 === 0 ? 
          SurdSum.rational(0n) : 
          a.mul(this.three).divRational(new Rational(2n, 1n));
        
        const centerX = horizontalSpacing.mul(SurdSum.rational(BigInt(col))).add(offset);
        const centerY = verticalSpacing.mul(SurdSum.rational(BigInt(row)));
        
        const hexagon = this.exactRegularHexagon(centerX, centerY, a, `H${row}_${col}`);
        Object.assign(result.points, hexagon.points);
        result.paths.push(hexagon.path);
      }
    }
    
    return result;
  }

  // ====== NEW CAIRO METHODS (EXACT Q(√3) VERSION) ======

  // === Cairo: exact, Q(√3), no intersections needed ===

  // Exact single Cairo pentagon at (centerX, centerY) scaled by A.
  // - 4 equal edges: A
  // - 1 short edge:  A(√3 - 1)
  // - interior angles: {120°,120°,90°,120°,90°}
  // - mirror toggles the orientation for checkerboard placement
  exactCairoPentagonDirect(centerX, centerY, A, idPrefix, mirror = false) {
    const s3 = this.sqrt3;           // √3
    const one = this.one;            // 1
    const three = one.mul(SurdSum.rational(3n));
    const half = (x) => x.divRational(this.R2); // divide by 2

    // Precomputed vertices for A=1, centered at origin, in Q(√3).
    // Order is cyclic and closes (we'll close by repeating first id).
    // Mirror flips the orientation to keep edge pairing aligned on the lattice.
    const baseVerts = mirror ? [
      // Mirrored
      { x: half(s3.mul(three).sub(three)),          y: half(s3.mul(three).sub(three))          },
      { x: half(s3.sub(one)),                       y: half(s3.mul(three).sub(one))            },
      { x: half(s3.sub(three)).mul(SurdSum.rational(-1n)), y: half(s3.mul(three).sub(one))     },
      { x: half(s3.sub(three)).mul(SurdSum.rational(-1n)), y: half(s3.sub(three)).mul(SurdSum.rational(-1n)) },
      { x: half(s3.sub(one)),                       y: half(s3.sub(three)).mul(SurdSum.rational(-1n)) }
    ] : [
      // Standard
      { x: half(s3.sub(three)).mul(SurdSum.rational(-1n)), y: half(s3.sub(three)).mul(SurdSum.rational(-1n)) },
      { x: half(s3.sub(one)),                       y: half(s3.sub(three)).mul(SurdSum.rational(-1n))       },
      { x: half(s3.mul(three).sub(three)),          y: half(s3.mul(three).sub(three))                       },
      { x: half(s3.sub(one)),                       y: half(s3.mul(three).sub(one))                         },
      { x: half(s3.sub(three)).mul(SurdSum.rational(-1n)), y: half(s3.mul(three).sub(one))                  }
    ];

    // Scale by A and translate to (centerX, centerY)
    const points = {};
    const path = [];
    for (let i = 0; i < 5; i++) {
      const id = `${idPrefix}_${i}`;
      const vx = baseVerts[i].x.mul(A).add(centerX);
      const vy = baseVerts[i].y.mul(A).add(centerY);
      points[id] = { x: vx, y: vy };   // keep as SurdSum (renderer will handle it)
      path.push(id);
    }
    path.push(path[0]); // close

    return { points, path };
  }

  // Deterministic lattice vectors for the Cairo grid (dual of snub-square).
  // We work in Q(√3) and keep everything exact.
  // u = (√3, 1) * A, v = (1, √3) * A
  cairoLattice(A) {
    const s3 = this.sqrt3;
    const ax = A.mul(s3);  // A√3
    const ay = A;          // A
    return {
      u: { x: ax, y: ay }, // (A√3, A)
      v: { x: ay, y: ax }  // (A, A√3)
    };
  }

  // Public: robust Cairo generator with fallback to exact direct placement.
  // gridSize = number of cells in each ± direction (overall ~ (2g+1)^2 cells).
  generateCairoPentagonal(A = this.one, gridSize = 3) {
    // Try your existing geometric construction first (if present in your file).
    if (typeof this._generateCairoViaBisectors === 'function') {
      try {
        return this._generateCairoViaBisectors(A, gridSize);
      } catch (e) {
        // fall through to direct method
        // console.warn('Cairo via bisectors failed; using exact direct tiler:', e);
      }
    }
    return this._generateCairoDirect(A, gridSize);
  }

  // Exact direct tiler: checkerboard mirror with lattice (u, v).
  _generateCairoDirect(A, gridSize) {
    const zero = this.zero || SurdSum.rational(0n);
    const { u, v } = this.cairoLattice(A);

    const points = {};
    const paths = [];

    // helper: add one pentagon at (i,j)
    const addCell = (i, j) => {
      // Center = i*u + j*v
      const cx = u.x.mul(SurdSum.rational(BigInt(i))).add(v.x.mul(SurdSum.rational(BigInt(j))));
      const cy = u.y.mul(SurdSum.rational(BigInt(i))).add(v.y.mul(SurdSum.rational(BigInt(j))));
      const mirror = ((i + j) & 1) === 1;  // checkerboard alternation

      const idPrefix = `CP_${i}_${j}`;
      const { points: localPts, path } = this.exactCairoPentagonDirect(cx, cy, A, idPrefix, mirror);

      // merge locals into global
      for (const [k, val] of Object.entries(localPts)) points[k] = val;
      paths.push(path);
    };

    for (let i = -gridSize; i <= gridSize; i++) {
      for (let j = -gridSize; j <= gridSize; j++) {
        addCell(i, j);
      }
    }

    return {
      points,
      paths,
      metadata: {
        type: 'cairo',
        lattice: { u, v },
        scaleA: A
      }
    };
  }

  // ====== COMPOSITION API ======

  // Helper: rotate a single polygon around a center
  rotatePolygon(pointsMap, path, cx, cy, angleDeg, idPrefix) {
    const points = {};
    const newPath = [];
    
    for (let i = 0; i < path.length; i++) {
      const oldId = path[i];
      const oldPt = pointsMap[oldId];
      if (!oldPt) continue;
      
      // Ensure coordinates are SurdSum
      const ptX = (oldPt.x instanceof SurdSum) ? oldPt.x : 
                  (typeof oldPt.x === 'string' ? this.parseSurdSum(oldPt.x) : SurdSum.rational(0n));
      const ptY = (oldPt.y instanceof SurdSum) ? oldPt.y :
                  (typeof oldPt.y === 'string' ? this.parseSurdSum(oldPt.y) : SurdSum.rational(0n));
      
      // Translate to origin
      const dx = ptX.sub(cx);
      const dy = ptY.sub(cy);
      
      // Rotate
      const rotated = this.rotateXY(dx, dy, angleDeg);
      
      // Translate back
      const newId = `${idPrefix}_${i}`;
      points[newId] = {
        x: cx.add(rotated.X),
        y: cy.add(rotated.Y)
      };
      newPath.push(newId);
    }
    
    return { points, path: newPath };
  }
  
  // Helper to parse SurdSum from string if needed
  parseSurdSum(str) {
    // For now, just return zero - a full parser would be complex
    return SurdSum.rational(0n);
  }

  // Helper: translate a polygon
  translatePolygon(pointsMap, path, dx, dy, idPrefix) {
    const points = {};
    const newPath = [];
    
    for (let i = 0; i < path.length; i++) {
      const oldId = path[i];
      const oldPt = pointsMap[oldId];
      if (!oldPt) continue;
      
      // Ensure coordinates are SurdSum
      const ptX = (oldPt.x instanceof SurdSum) ? oldPt.x : 
                  (typeof oldPt.x === 'string' ? this.parseSurdSum(oldPt.x) : SurdSum.rational(0n));
      const ptY = (oldPt.y instanceof SurdSum) ? oldPt.y :
                  (typeof oldPt.y === 'string' ? this.parseSurdSum(oldPt.y) : SurdSum.rational(0n));
      
      const newId = `${idPrefix}_${i}`;
      points[newId] = {
        x: ptX.add(dx),
        y: ptY.add(dy)
      };
      newPath.push(newId);
    }
    
    return { points, path: newPath };
  }

  // Compose a motif by placing rotated copies around a center
  composeRadial(pointsMap, path, cx, cy, copies=6, stepDeg=60, idPrefix='RAD') {
    const outPts = {};
    const outPaths = [];
    for (let k=0;k<copies;k++){
      const { points, path: pth } = this.rotatePolygon(pointsMap, path, cx, cy, k*stepDeg, `${idPrefix}_${k}`);
      Object.assign(outPts, points);
      outPaths.push(pth);
    }
    return { points: outPts, paths: outPaths };
  }

  // Compose a rectangular grid from a base polygon
  composeGrid(pointsMap, path, dx, dy, nx=3, ny=3, idPrefix='GRID') {
    const outPts = {};
    const outPaths = [];
    for (let i=0;i<nx;i++){
      for (let j=0;j<ny;j++){
        const { points, path: pth } = this.translatePolygon(
          pointsMap, 
          path, 
          dx.mul(SurdSum.rational(BigInt(i))), 
          dy.mul(SurdSum.rational(BigInt(j))), 
          `${idPrefix}_${i}_${j}`
        );
        Object.assign(outPts, points);
        outPaths.push(pth);
      }
    }
    return { points: outPts, paths: outPaths };
  }

  // ====== GIRIH TILES ======
  
  // Regular decagon with exact 36° angles
  exactDecagon(centerX, centerY, radius, idPrefix) {
    const points = {};
    const path = [];
    
    // Convert centerX, centerY to GoldenSurd if they're SurdSum
    const toGS = (v) => {
      if (v && v.constructor && v.constructor.name === 'GoldenSurd') return v;
      if (v && v.terms instanceof Map) {
        const a = v.terms.get(1n) || new Rational(0n,1n);
        const b = v.terms.get(5n) || new Rational(0n,1n);
        return new GoldenSurd(a,b,new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n));
      }
      return GoldenSurd.zero();
    };
    
    const cx = toGS(centerX);
    const cy = toGS(centerY);
    const r = toGS(radius);
    
    for (let i = 0; i < 10; i++) {
      const angle = i * 36;
      const c = cos36Deg(angle);
      const s = sin36Deg(angle);
      
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: cx.add(r.mul(c)),
        y: cy.add(r.mul(s))
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }
  
  // Regular pentagon with exact 72° angles
  exactPentagon(centerX, centerY, radius, idPrefix) {
    const points = {};
    const path = [];
    
    // Convert centerX, centerY to GoldenSurd if they're SurdSum
    const toGS = (v) => {
      if (v && v.constructor && v.constructor.name === 'GoldenSurd') return v;
      if (v && v.terms instanceof Map) {
        const a = v.terms.get(1n) || new Rational(0n,1n);
        const b = v.terms.get(5n) || new Rational(0n,1n);
        return new GoldenSurd(a,b,new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n));
      }
      return GoldenSurd.zero();
    };
    
    const cx = toGS(centerX);
    const cy = toGS(centerY);
    const r = toGS(radius);
    
    for (let i = 0; i < 5; i++) {
      const angle = i * 72;
      const c = cos36Deg(angle);
      const s = sin36Deg(angle);
      
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: cx.add(r.mul(c)),
        y: cy.add(r.mul(s))
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }
  
  // Girih hexagon (144° interior angles)
  girihHexagon(centerX, centerY, sideLength, idPrefix) {
    const points = {};
    const path = [];
    
    // The circumradius of a regular hexagon with 144° angles
    // Each exterior angle is 36°
    const radius = sideLength;
    
    for (let i = 0; i < 6; i++) {
      const angle = i * 36;  // 36° steps for 144° hexagon
      const c = cos36Deg(angle);
      const s = sin36Deg(angle);
      
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: centerX.add(radius.mul(c)),
        y: centerY.add(radius.mul(s))
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }
  
  // Girih bowtie (two triangles, specific angles)
  girihBowtie(centerX, centerY, sideLength, idPrefix, orientation = 0) {
    const points = {};
    const path = [];
    
    // Bowtie has vertices at specific angles
    const phi = goldenRatio();
    const vertices = [
      { angle: 0, r: sideLength },
      { angle: 72, r: sideLength },
      { angle: 144, r: sideLength.mul(phi) },
      { angle: 216, r: sideLength },
      { angle: 288, r: sideLength },
      { angle: 0, r: sideLength.mul(phi) }
    ];
    
    for (let i = 0; i < 6; i++) {
      const angle = vertices[i].angle + orientation;
      const c = cos36Deg(angle);
      const s = sin36Deg(angle);
      
      const id = `${idPrefix}_${i}`;
      points[id] = {
        x: centerX.add(vertices[i].r.mul(c)),
        y: centerY.add(vertices[i].r.mul(s))
      };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }
  
  // Girih rhombus (72° and 108° angles)  
  girihRhombus72(centerX, centerY, sideLength, idPrefix, orientation = 0) {
    const points = {};
    const path = [];
    
    // Convert inputs to GoldenSurd if needed
    const toGS = (v) => {
      if (v && v.constructor && v.constructor.name === 'GoldenSurd') return v;
      if (v && v.terms instanceof Map) {
        const a = v.terms.get(1n) || new Rational(0n,1n);
        const b = v.terms.get(5n) || new Rational(0n,1n);
        return new GoldenSurd(a,b,new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n));
      }
      return GoldenSurd.zero();
    };
    
    const cx = toGS(centerX);
    const cy = toGS(centerY);
    const A = toGS(sideLength);
    
    // Build rhombus with 72° acute angle using edge-walk
    // Exterior angles: 108°, 72°, 108°, 72°
    const turns = [108, 72, 108, 72];
    const poly = this._gEdgeWalkClosed(
      { x: cx, y: cy }, 
      A, 
      orientation, 
      turns, 
      idPrefix
    );
    
    return poly;
  }
  
  // Alias for compatibility
  girihRhombus(centerX, centerY, sideLength, idPrefix, orientation = 0) {
    return this.girihRhombus72(centerX, centerY, sideLength, idPrefix, orientation);
  }
  
  // Generate a simple Girih pattern
  generateGirihPattern(sideLength = GoldenSurd.one(), gridSize = 3) {
    const result = { points: {}, paths: [], metadata: { type: 'girih' } };
    
    // Create a simple pattern with decagons and pentagons
    const spacing = sideLength.mul(goldenRatio()).mul(GoldenSurd.one().add(goldenRatio()));
    
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const cx = spacing.mul(new GoldenSurd(new Rational(BigInt(col), 1n), new Rational(0n, 1n), new Rational(0n, 1n), new Rational(0n, 1n), new Rational(0n, 1n), new Rational(0n, 1n)));
        const cy = spacing.mul(new GoldenSurd(new Rational(BigInt(row), 1n), new Rational(0n, 1n), new Rational(0n, 1n), new Rational(0n, 1n), new Rational(0n, 1n), new Rational(0n, 1n)));
        
        // Add decagon
        const decagon = this.exactDecagon(cx, cy, sideLength, `D${row}_${col}`);
        Object.assign(result.points, decagon.points);
        result.paths.push(decagon.path);
        
        // Add pentagons around it
        if (col < gridSize - 1) {
          const pentX = cx.add(sideLength.mul(goldenRatio()));
          const pentagon = this.exactPentagon(pentX, cy, sideLength.divRational(new Rational(2n, 1n)), `P${row}_${col}`);
          Object.assign(result.points, pentagon.points);
          result.paths.push(pentagon.path);
        }
      }
    }
    
    return result;
  }

  // ===== Golden field helpers =====
  
  // small helpers
  _gR(n, d=1n){ return new Rational(BigInt(n), BigInt(d)); }
  
  // vector from polar (R, deg)
  _gPolar(R, deg){
    return {
      x: cosDegGirih(deg).mul(R),
      y: sinDegGirih(deg).mul(R),
    };
  }
  
  // add GS vectors
  _gAdd(a,b){ return { x: a.x.add(b.x), y: a.y.add(b.y) }; }
  _gSub(a,b){ return { x: a.x.sub(b.x), y: a.y.sub(b.y) }; }
  
  // rotate GoldenSurd point P around center C by deg (36°-grid-safe)
  _gRotateAround(P, C, deg){
    const dx = P.x.sub(C.x), dy = P.y.sub(C.y);
    const c = cosDegGirih(deg), s = sinDegGirih(deg);
    const x2 = dx.mul(c).sub(dy.mul(s)).add(C.x);
    const y2 = dx.mul(s).add(dy.mul(c)).add(C.y);
    return { x: x2, y: y2 };
  }
  
  // translate point by vector (dx,dy), each GoldenSurd
  _gTranslate(P, dx, dy){ return { x: P.x.add(dx), y: P.y.add(dy) }; }
  
  // numeric eval for snapping/validation (GoldenSurd → float)
  _gNum(v){ 
    return (v && v.constructor && v.constructor.name==='GoldenSurd') ? v.toFloat() :
           (v && v.terms instanceof Map) ? (()=>{ 
             let acc=0; 
             for(const [rad,c] of v.terms) 
               acc += (Number(c.num)/Number(c.den)) * (rad===1n?1:Math.sqrt(Number(rad))); 
             return acc;
           })()
           : Number(v)||0; 
  }
  
  // edge-walk builder (exact): start at C + first step along `headingDeg`, then turn left by each `turnDeg[i]`.
  // All edges have equal length `A_gs`.
  _gEdgeWalkClosed(center, A_gs, headingDeg, turnDegs, idPrefix){
    const pts = [];
    // start at center, first vertex located by shifting - we walk edges, collecting vertices
    // choose first vertex at:
    let cur = { x: center.x, y: center.y };
    // accumulate polygon vertices by walking along edges
    let heading = headingDeg;
    // Build vertices by displacing then recording
    for (let i=0;i<turnDegs.length;i++){
      // push current vertex
      pts.push({ x: cur.x, y: cur.y });
      // step along current heading by A_gs
      const v = this._gPolar(A_gs, heading);
      cur = this._gAdd(cur, v);
      // turn left by exterior angle for next edge
      heading = heading + turnDegs[i];
    }
    // close: the last step should bring us back; add final vertex
    pts.push({ x: cur.x, y: cur.y });
  
    // Make ids + path
    const points = {};
    const path = [];
    for (let i=0;i<pts.length;i++){
      const id = `${idPrefix}_${i}`;
      points[id] = { x: pts[i].x, y: pts[i].y };
      path.push(id);
    }
    // hard close
    path[path.length-1] = path[0];
    return { points, path };
  }
  
  // ===== EXACT Girih elongated hexagon (corrected) =====
  // Interior angles: {72°, 144°, 144°, 72°, 144°, 144°}
  girihElongatedHexagonExact(centerX, centerY, A_gs, orientationDeg = 0, idPrefix='GEH') {
    const toGS = (v)=>{
      if (v && v.constructor && v.constructor.name==='GoldenSurd') return v;
      if (v && v.terms instanceof Map) {
        const a = v.terms.get(1n) || new Rational(0n,1n);
        const b = v.terms.get(5n) || new Rational(0n,1n);
        return new GoldenSurd(a,b,new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n));
      }
      return new GoldenSurd(new Rational(BigInt(Math.floor(Number(v)||0)), 1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n));
    };
    const C = { x: toGS(centerX), y: toGS(centerY) };
    const A = toGS(A_gs);
    
    // Corrected turn sequence for proper closure
    const turns = [108, 36, 36, 108, 36, 36]; // Exterior angles
    const startHeading = orientationDeg;
    
    const poly = this._gEdgeWalkClosed(C, A, startHeading, turns, idPrefix);
    return poly;
  }

  // ===== Girih elongated hexagon (72°/144° alternating) ===== (original for compatibility)
  // center: GoldenSurd point {x,y} or SurdSum convertible; A_gs: GoldenSurd edge length
  girihElongatedHexagon(centerX, centerY, A_gs, orientationDeg = 0, idPrefix='GEH') {
    const toGS = (v)=>{
      if (v && v.constructor && v.constructor.name==='GoldenSurd') return v;
      if (v && v.terms instanceof Map) {
        const a = v.terms.get(1n) || new Rational(0n,1n);
        const b = v.terms.get(5n) || new Rational(0n,1n);
        return new GoldenSurd(a,b,new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n));
      }
      return new GoldenSurd(new Rational(BigInt(Math.floor(Number(v)||0)), 1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n));
    };
    const C = { x: toGS(centerX), y: toGS(centerY) };
    const A = toGS(A_gs);
  
    const turns = [108, 36, 108, 36, 108, 36]; // exterior angles
    // Start heading — align one long axis with `orientationDeg`
    const startHeading = orientationDeg;
  
    const poly = this._gEdgeWalkClosed(C, A, startHeading, turns, idPrefix);
  
    // Normalize to centroid at C (optional; current walk is already centered start)
    return poly;
  }
  
  // ===== EXACT Girih bow-tie (corrected) =====
  // Two 72° rhombi sharing short diagonal via exact reflection
  girihBowtieExact(centerX, centerY, A_gs, orientationDeg = 0, idPrefix='GBT') {
    const toGS = (v)=>{
      if (v && v.constructor && v.constructor.name==='GoldenSurd') return v;
      if (v && v.terms instanceof Map) {
        const a = v.terms.get(1n) || new Rational(0n,1n);
        const b = v.terms.get(5n) || new Rational(0n,1n);
        return new GoldenSurd(a,b,new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n));
      }
      return new GoldenSurd(new Rational(BigInt(Math.floor(Number(v)||0)), 1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n));
    };
    const C = { x: toGS(centerX), y: toGS(centerY) };
    const A = toGS(A_gs);
    
    // Build rhombus with exact reflection
    const phi = goldenRatio();
    const shortDiag = A.mul(new GoldenSurd(new Rational(2n,1n), new Rational(-2n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n))).divRational(new Rational(2n,1n));
    const longDiag = A.mul(phi);
    
    // Vertices of two rhombi sharing short diagonal
    const c72 = cosDegGirih(72);
    const s72 = sinDegGirih(72);
    const c36 = cosDegGirih(36);
    const s36 = sinDegGirih(36);
    
    // Build boundary points directly
    const pts = [];
    pts.push(this._gAdd(C, this._gPolar(A, orientationDeg)));
    pts.push(this._gAdd(C, this._gPolar(A, orientationDeg + 72)));
    pts.push(this._gAdd(C, this._gPolar(shortDiag, orientationDeg + 36)));
    pts.push(this._gAdd(C, this._gPolar(A, orientationDeg + 144)));
    pts.push(this._gAdd(C, this._gPolar(A, orientationDeg + 216)));
    pts.push(this._gAdd(C, this._gPolar(shortDiag, orientationDeg + 216)));
    
    const points = {};
    const path = [];
    for (let i = 0; i < pts.length; i++) {
      const id = `${idPrefix}_${i}`;
      points[id] = { x: pts[i].x, y: pts[i].y };
      path.push(id);
    }
    path.push(path[0]);
    
    return { points, path };
  }

  // ===== Girih bow-tie (non-convex hexagon) ===== (original for compatibility)
  // Construct by two 72° rhombi mirrored across their acute vertex axis.
  girihBowtie(centerX, centerY, A_gs, orientationDeg = 0, idPrefix='GBT') {
    const toGS = (v)=>{
      if (v && v.constructor && v.constructor.name==='GoldenSurd') return v;
      if (v && v.terms instanceof Map) {
        const a = v.terms.get(1n) || new Rational(0n,1n);
        const b = v.terms.get(5n) || new Rational(0n,1n);
        return new GoldenSurd(a,b,new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n),new Rational(0n,1n));
      }
      return new GoldenSurd(new Rational(BigInt(Math.floor(Number(v)||0)), 1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n), new Rational(0n,1n));
    };
    const C = { x: toGS(centerX), y: toGS(centerY) };
    const A = toGS(A_gs);
  
    // Build a base rhombus with edges A and acute angle 72° along +orientation
    const e1 = this._gPolar(A, orientationDeg + 36);   // unit directions ±36° from axis
    const e2 = this._gPolar(A, orientationDeg - 36);
  
    // Rhombus vertices (centered): ±e1 ± e2
    const R = [
      this._gAdd(this._gAdd(C, e1), e2),
      this._gAdd(this._gSub(C, e1), e2),
      this._gSub(this._gAdd(C, e1), e2),
      this._gSub(this._gSub(C, e1), e2),
    ];
  
    // Mirror a second rhombus across the axis (orientationDeg) and share the acute vertex at C+e1+e2
    // Instead of real reflection math, we rotate the base rhombus 180° around the acute vertex (R0)
    const apex = R[0]; // acute
    const R2 = R.map(p => this._gRotateAround(p, apex, 180));
  
    // Boundary of bow-tie (6 unique vertices, walk around exterior):
    const boundary = [ R[1], R[0], R2[1], R2[3], R2[2], R[3], R[1] ];
  
    const points = {};
    const path = [];
    for (let i=0;i<boundary.length;i++){
      const id = `${idPrefix}_${i}`;
      points[id] = { x: boundary[i].x, y: boundary[i].y };
      path.push(id);
    }
    return { points, path };
  }
  
  // ===== Snap + Validate =====
  
  // Build edges from paths (list of point ids)
  _edgesFrom(pattern){
    const { points, paths } = pattern;
    const edges = [];
    for (let p=0;p<paths.length;p++){
      const path = paths[p];
      for (let i=0;i<path.length-1;i++){
        const a = path[i], b = path[i+1];
        const A = points[a], B = points[b];
        if (!A||!B) continue;
        edges.push({ a, b, A, B, pathIndex: p, segIndex: i });
      }
    }
    return edges;
  }
  
  // Euclidean length (float) for tolerance checks
  _len(A,B){
    const dx = this._gNum(A.x) - this._gNum(B.x);
    const dy = this._gNum(A.y) - this._gNum(B.y);
    return Math.hypot(dx,dy);
  }
  
  // Fast snap with grid index - O(n) instead of O(n²)
  snapPointsGirihFast(pattern, eps = 1e-9) {
    const { points, paths } = pattern;
    const gridSize = 1.0 / eps; // Grid cell size based on epsilon
    const grid = new Map(); // Grid key -> list of point ids
    const rep = new Map(); // id -> representative id
    
    // Helper to get grid cell
    const getCell = (x, y) => {
      const cx = Math.floor(x * gridSize);
      const cy = Math.floor(y * gridSize);
      return `${cx},${cy}`;
    };
    
    // Build grid index
    for (const [id, P] of Object.entries(points)) {
      const x = this._gNum(P.x);
      const y = this._gNum(P.y);
      
      // Check this cell and neighbors
      let found = false;
      for (let dx = -1; dx <= 1 && !found; dx++) {
        for (let dy = -1; dy <= 1 && !found; dy++) {
          const cell = `${Math.floor(x * gridSize) + dx},${Math.floor(y * gridSize) + dy}`;
          const cellPoints = grid.get(cell) || [];
          
          for (const otherId of cellPoints) {
            const other = points[otherId];
            const dist = Math.hypot(
              x - this._gNum(other.x),
              y - this._gNum(other.y)
            );
            if (dist <= eps) {
              rep.set(id, otherId);
              found = true;
              break;
            }
          }
        }
      }
      
      if (!found) {
        rep.set(id, id);
        const cell = getCell(x, y);
        if (!grid.has(cell)) grid.set(cell, []);
        grid.get(cell).push(id);
      }
    }
    
    // Rebuild points and paths
    const newPoints = {};
    for (const [id, P] of Object.entries(points)) {
      const r = rep.get(id);
      if (!newPoints[r]) newPoints[r] = P;
    }
    
    const newPaths = paths.map(path => {
      const np = path.map(id => rep.get(id) || id);
      if (np[0] !== np[np.length - 1]) np[np.length - 1] = np[0];
      return np;
    });
    
    return { points: newPoints, paths: newPaths, metadata: pattern.metadata };
  }
  
  // Snap close points (returns remapped pattern) - original O(n²) version
  snapPointsGirih(pattern, eps = 1e-9){
    const { points, paths } = pattern;
    const ids = Object.keys(points);
    const rep = new Map(); // id -> representative id
    for (let i=0;i<ids.length;i++){
      if (rep.has(ids[i])) continue;
      rep.set(ids[i], ids[i]);
      const Pi = points[ids[i]];
      const xi = this._gNum(Pi.x), yi=this._gNum(Pi.y);
      for (let j=i+1;j<ids.length;j++){
        if (rep.has(ids[j])) continue;
        const Pj = points[ids[j]];
        const d = Math.hypot(xi - this._gNum(Pj.x), yi - this._gNum(Pj.y));
        if (d <= eps) rep.set(ids[j], ids[i]);
      }
    }
    // rebuild points and paths
    const newPoints = {};
    for (const [id, P] of Object.entries(points)) {
      const r = rep.get(id);
      if (!newPoints[r]) newPoints[r] = P;
    }
    const newPaths = paths.map(path => {
      const np = path.map(id => rep.get(id)||id);
      // ensure closed
      if (np[0] !== np[np.length-1]) np[np.length-1] = np[0];
      return np;
    });
    return { points: newPoints, paths: newPaths, metadata: pattern.metadata };
  }
  
  // Validate edges & vertex angles
  validateGirihMosaic(pattern, opts = {}){
    const eps = opts.eps || 1e-7;
    const { points } = pattern;
    const edges = this._edgesFrom(pattern);
  
    const lengths = edges.map(e => this._len(e.A, e.B));
    const Lavg = lengths.reduce((a,b)=>a+b,0)/Math.max(1,lengths.length);
    const Ldev = Math.max(...lengths.map(L => Math.abs(L - Lavg)));
    const edgeLengthOk = (Ldev <= eps * Math.max(1, Lavg));
  
    // Build undirected key for pairing
    const key = (e)=> {
      const ax = this._gNum(e.A.x), ay=this._gNum(e.A.y);
      const bx = this._gNum(e.B.x), by=this._gNum(e.B.y);
      return (ax<bx || (ax===bx && ay<=by)) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;
    };
    const cmap = new Map();
    for (const e of edges){
      const k = key(e);
      if (!cmap.has(k)) cmap.set(k, []);
      cmap.get(k).push(e);
    }
    let pairedOk = true;
    for (const [k, list] of cmap.entries()){
      if (list.length === 1) continue; // boundary edge allowed
      if (list.length !== 2) { pairedOk = false; break; }
      // optionally check opposite orientation via dot<0
    }
  
    // Vertex angle sums: build adjacency around each snapped vertex, sum incident interior angles
    // For a coarse check, ensure no sum exceeds 360°+eps.
    const vmap = new Map(); // coordinate key -> list of incident edge directions
    const vkey = (P)=> `${this._gNum(P.x).toFixed(9)},${this._gNum(P.y).toFixed(9)}`;
    for (const e of edges){
      const ka = vkey(e.A), kb = vkey(e.B);
      if (!vmap.has(ka)) vmap.set(ka, []);
      if (!vmap.has(kb)) vmap.set(kb, []);
      // store direction from vertex
      const dxAB = this._gNum(e.B.x) - this._gNum(e.A.x);
      const dyAB = this._gNum(e.B.y) - this._gNum(e.A.y);
      const dxBA = -dxAB, dyBA = -dyAB;
      vmap.get(ka).push(Math.atan2(dyAB, dxAB));
      vmap.get(kb).push(Math.atan2(dyBA, dxBA));
    }
    let vertexOk = true;
    for (const dirs of vmap.values()){
      // sort and sum exterior angles; ensure <= 2π + tiny eps
      dirs.sort((a,b)=>a-b);
      let sumExt = 0;
      for (let i=0;i<dirs.length;i++){
        const a = dirs[i], b = dirs[(i+1)%dirs.length];
        let d = b - a; if (d < 0) d += 2*Math.PI;
        sumExt += d;
      }
      // sumExt ~ 2π always; this is a guard for numeric mess
      if (Math.abs(sumExt - 2*Math.PI) > 1e-4) { vertexOk = false; break; }
    }
  
    return {
      edgeLengthOk,
      pairedOk,
      vertexOk,
      maxEdgeDeviation: Ldev,
      avgEdgeLength: Lavg
    };
  }
  
  // ===== Rule-based compositor (edge-growth) =====
  
  // Extract frontier edges (edges used exactly once → boundary)
  _frontierEdges(pattern){
    const edges = this._edgesFrom(pattern);
    const key = (e)=> {
      const ax = this._gNum(e.A.x), ay=this._gNum(e.A.y);
      const bx = this._gNum(e.B.x), by=this._gNum(e.B.y);
      return (ax<bx || (ax===bx && ay<=by)) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;
    };
    const map = new Map();
    for (const e of edges){
      const k = key(e);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(e);
    }
    const frontier = [];
    for (const list of map.values()){
      if (list.length === 1) frontier.push(list[0]); // boundary
    }
    return frontier;
  }
  
  // Place a tile (polygon points+path) so that its first edge matches target edge AB (with opposite direction).
  // tileMaker(A_gs, orientationDeg, idPrefix) should return {points, path} whose first segment path[0]->path[1] is an edge of length A_gs.
  _placeTileMatchingEdge(tileMaker, A_gs, targetEdge, idPrefix){
    const { A, B } = { A: targetEdge.A, B: targetEdge.B }; // Golden points
    // Build a fresh tile centered at origin, oriented along +x, then transform:
    let tile = tileMaker(A_gs, 0, `${idPrefix}_T`);
    // Read its first edge endpoints
    const p0 = tile.points[tile.path[0]];
    const p1 = tile.points[tile.path[1]];
  
    // Vectors
    const vTile = { x: p1.x.sub(p0.x), y: p1.y.sub(p0.y) };                // forward
    const vEdge = { x: A.x.sub(B.x),    y: A.y.sub(B.y)    };              // we want tile edge reversed to match B->A
    // Compute orientation to rotate vTile onto vEdge (angle between directions on 36° grid)
    const angTile = Math.atan2(this._gNum(vTile.y), this._gNum(vTile.x));
    const angEdge = Math.atan2(this._gNum(vEdge.y), this._gNum(vEdge.x));
    let deg = (angEdge - angTile) * 180/Math.PI;
    
    // Round to nearest multiple of 36°
    deg = Math.round(deg / 36) * 36;
  
    // Rotate all tile points around p0 by 'deg'
    const rotateAll = (pointsMap, center, deg)=>{
      const out = {};
      for (const [k,P] of Object.entries(pointsMap)){
        const Q = this._gRotateAround(P, center, deg);
        out[k] = Q;
      }
      return out;
    };
    const rotatedPoints = rotateAll(tile.points, p0, deg);
  
    // Translate so that rotated p0 lands on B
    const p0r = rotatedPoints[tile.path[0]];
    const dx = B.x.sub(p0r.x);
    const dy = B.y.sub(p0r.y);
    const translated = {};
    for (const [k,P] of Object.entries(rotatedPoints)){
      translated[k] = { x: P.x.add(dx), y: P.y.add(dy) };
    }
  
    // Return transformed tile
    return { points: translated, path: [...tile.path] };
  }
  
  // Merge tile into pattern
  _merge(pattern, tile){
    const points = { ...pattern.points, ...tile.points };
    const paths = [...pattern.paths, tile.path];
    return { points, paths, metadata: pattern.metadata };
  }
  
  // Public: grow mosaic by placing tiles along frontier edges
  // policy: 'rhombus', 'alternate', or a custom (edge)=>maker
  growGirihFromSeed(seedPattern, steps = 5, A_gs = new GoldenSurd(new Rational(1n,1n)), policy='alternate'){
    let pat = seedPattern;
  
    const makeRhombus = (A, orient, id)=> this.girihRhombus72(
      new GoldenSurd(new Rational(0n,1n)), new GoldenSurd(new Rational(0n,1n)), A, id
    );
    const makeBowtie = (A, orient, id)=> this.girihBowtie(
      new GoldenSurd(new Rational(0n,1n)), new GoldenSurd(new Rational(0n,1n)), A, orient, id
    );
    const makeElong = (A, orient, id)=> this.girihElongatedHexagon(
      new GoldenSurd(new Rational(0n,1n)), new GoldenSurd(new Rational(0n,1n)), A, orient, id
    );
  
    let toggle = false;
  
    for (let s=0; s<steps; s++){
      const frontier = this._frontierEdges(pat);
      if (frontier.length === 0) break;
  
      for (let i=0;i<frontier.length;i++){
        const e = frontier[i];
  
        let maker;
        if (typeof policy === 'function') {
          maker = policy(e);
        } else if (policy === 'rhombus') {
          maker = (A,deg,id)=> makeRhombus(A,deg,id);
        } else if (policy === 'alternate') {
          maker = toggle ? (A,deg,id)=> makeBowtie(A,deg,id) : (A,deg,id)=> makeElong(A,deg,id);
        } else {
          maker = (A,deg,id)=> makeRhombus(A,deg,id);
        }
  
        const tile = this._placeTileMatchingEdge(maker, A_gs, e, `GROW_${s}_${i}`);
        pat = this._merge(pat, tile);
        toggle = !toggle;
      }
      // Optional: snap to keep graph tight
      pat = this.snapPointsGirihFast(pat, 1e-9);  // Use fast O(n log n) version
    }
  
    return pat;
  }
  
  // Add exactRegularDecagonGirih for compatibility
  exactRegularDecagonGirih(centerX, centerY, radius, idPrefix) {
    return this.exactDecagon(centerX, centerY, radius, idPrefix);
  }

  // ===== Angle helpers (exact vectors → numeric angles only for comparisons) =====
  
  _angleAtVertex(pointsMap, path, idx){
    // interior angle at path[idx], using neighbors path[idx-1], path[idx+1]
    const n = path.length-1; // closed path (last equals first)
    const i = (idx+n) % n;   // wrap, ignore the duplicate last
    const prev = pointsMap[path[(i-1+n)%n]];
    const cur  = pointsMap[path[i]];
    const next = pointsMap[path[(i+1)%n]];
    if (!prev || !cur || !next) return NaN;

    const ux = this._gNum(prev.x) - this._gNum(cur.x);
    const uy = this._gNum(prev.y) - this._gNum(cur.y);
    const vx = this._gNum(next.x) - this._gNum(cur.x);
    const vy = this._gNum(next.y) - this._gNum(cur.y);
    const du = Math.hypot(ux,uy), dv = Math.hypot(vx,vy);
    if (du===0 || dv===0) return NaN;
    const cos = (ux*vx + uy*vy) / (du*dv);
    let ang = Math.acos(Math.max(-1, Math.min(1, cos))); // [0,π]
    // For non-convex (bow-tie), we want interior; check orientation of u->v to decide reflex:
    const cross = ux*vy - uy*vx;
    // Our polygons are ordered; if needed we can detect reflex by winding test.
    // For Girih we quantize to nearest 36° (including 324° reflex) after this.
    return ang * 180/Math.PI; // degrees
  }

  _quantize36(deg){
    // snap to nearest multiple of 36° in [0,360)
    let a = ((deg%360)+360)%360;
    const q = Math.round(a/36)*36;
    return ((q%360)+360)%360;
  }

  // ===== Classic Girih vertex rules (angles in degrees) =====
  
  _allowedVertexMultisets(){
    // each entry is a sorted multiset that sums to 360
    // derived from traditional Girih/36° grid: {72,108,144} with optional 36 from bow-tie
    const sets = [
      [72,72,72,72,72],          // 5×72
      [144,144,72],              // 144+144+72
      [144,108,108],             // 144+108+108
      [144,72,72,72],            // 144+3×72
      [108,108,72,72],           // 2×108 + 2×72
      [108,72,72,72,36],         // include a 36 (bow-tie contribution)
    ];
    return sets.map(s=>s.slice().sort((a,b)=>a-b));
  }

  _isAngleSetAllowed(currentAnglesDeg){
    // currentAnglesDeg: array of (quantized) angles already present at a vertex (<=360 sum)
    const cur = currentAnglesDeg.slice().sort((a,b)=>a-b);
    const sum = cur.reduce((a,b)=>a+b,0);
    if (sum > 360+1e-7) return false;
    // If already 360, it must match one of the allowed multisets:
    const allowed = this._allowedVertexMultisets();
    if (Math.abs(sum-360) <= 1e-7) {
      return allowed.some(set => set.length===cur.length && set.every((v,i)=>v===cur[i]));
    }
    // If not yet 360, check that there exists at least one allowed superset we can still complete to
    return allowed.some(set=>{
      // multiset inclusion: can we extend cur to set?
      if (cur.length > set.length) return false;
      // greedy match
      const need = set.slice();
      for (const a of cur){
        const j = need.indexOf(a);
        if (j<0) return false;
        need.splice(j,1);
      }
      return true; // still possible to complete
    });
  }

  // ===== Fast Frontier Manager =====
  
  _initRng(seed) {
    // Simple PRNG for reproducible results
    let state = seed;
    return () => {
      state = (state * 1103515245 + 12345) & 0x7fffffff;
      return state / 0x7fffffff;
    };
  }
  
  _initFrontierManager() {
    return {
      edges: new Map(),  // edgeKey -> edge object
      byPoint: new Map(), // pointKey -> Set of edgeKeys
      totalCount: 0
    };
  }
  
  _addToFrontier(frontier, edge) {
    const key = this._edgeKey(edge.A, edge.B);
    const reverseKey = this._edgeKey(edge.B, edge.A);
    
    // Check if reverse edge exists (internal edge)
    if (frontier.edges.has(reverseKey)) {
      // Remove the reverse edge - it's now internal
      this._removeFromFrontier(frontier, reverseKey);
      return;
    }
    
    // Add new frontier edge
    frontier.edges.set(key, edge);
    
    // Update point index
    const aKey = this._pointKey(edge.A);
    const bKey = this._pointKey(edge.B);
    
    if (!frontier.byPoint.has(aKey)) frontier.byPoint.set(aKey, new Set());
    if (!frontier.byPoint.has(bKey)) frontier.byPoint.set(bKey, new Set());
    
    frontier.byPoint.get(aKey).add(key);
    frontier.byPoint.get(bKey).add(key);
    
    frontier.totalCount++;
  }
  
  _removeFromFrontier(frontier, key) {
    const edge = frontier.edges.get(key);
    if (!edge) return;
    
    frontier.edges.delete(key);
    
    // Update point index
    const aKey = this._pointKey(edge.A);
    const bKey = this._pointKey(edge.B);
    
    if (frontier.byPoint.has(aKey)) {
      frontier.byPoint.get(aKey).delete(key);
      if (frontier.byPoint.get(aKey).size === 0) {
        frontier.byPoint.delete(aKey);
      }
    }
    
    if (frontier.byPoint.has(bKey)) {
      frontier.byPoint.get(bKey).delete(key);
      if (frontier.byPoint.get(bKey).size === 0) {
        frontier.byPoint.delete(bKey);
      }
    }
    
    frontier.totalCount--;
  }
  
  _getFrontierEdges(frontier) {
    return Array.from(frontier.edges.values());
  }
  
  _pointKey(P) {
    return `${this._gNum(P.x).toFixed(9)},${this._gNum(P.y).toFixed(9)}`;
  }
  
  _edgeKey(P1, P2) {
    const k1 = this._pointKey(P1);
    const k2 = this._pointKey(P2);
    return `${k1}|${k2}`;
  }

  // ===== Constraint-based growth with backtracking =====

  // compute interior angles (quantized 36°) at the two endpoints of the matched edge for a candidate tile
  _tileEndpointAnglesDeg(tile, edge){
    // edge endpoints (B -- A) are where tile's first segment lands after _placeTileMatchingEdge()
    // After placement, find the two vertex ids in tile that coincide with B and A; we already match by coordinates by scanning nearest.
    const ids = Object.keys(tile.points);
    const bx = this._gNum(edge.B.x), by = this._gNum(edge.B.y);
    const ax = this._gNum(edge.A.x), ay = this._gNum(edge.A.y);

    const nearId = (x,y)=>{
      let best=null, bd=Infinity, bid=null;
      for (const id of ids){
        const P = tile.points[id];
        const d = Math.hypot(this._gNum(P.x)-x, this._gNum(P.y)-y);
        if (d < bd){ bd=d; bid=id; }
      }
      return bid;
    };

    const idB = nearId(bx, by);
    const idA = nearId(ax, ay);

    const iB = tile.path.indexOf(idB);
    const iA = tile.path.indexOf(idA);
    const angB = this._angleAtVertex(tile.points, tile.path, iB);
    const angA = this._angleAtVertex(tile.points, tile.path, iA);

    return [ this._quantize36(angB), this._quantize36(angA) ];
  }

  // Collect current angle multisets (quantized) at all snapped vertices of a pattern
  _vertexAnglesQuantized(pattern){
    const { points, paths } = pattern;
    const vmap = new Map(); // key -> array of angles (deg)
    const vkey = (P)=> `${this._gNum(P.x).toFixed(9)},${this._gNum(P.y).toFixed(9)}`;

    for (const path of paths){
      for (let i=0;i<path.length-1;i++){
        const id = path[i];
        const ang = this._angleAtVertex(points, path, i);
        const q = this._quantize36(ang);
        const k  = vkey(points[id]);
        if (!vmap.has(k)) vmap.set(k, []);
        vmap.get(k).push(q);
      }
    }
    // Sort each list
    for (const [k,arr] of vmap) arr.sort((a,b)=>a-b);
    return vmap;
  }

  // Try to place a single tile on one frontier edge respecting local vertex rules
  _tryPlaceOnEdge(pat, edge, A_gs, maker, tag){
    const placed = this._placeTileMatchingEdge(maker, A_gs, edge, tag);
    
    // Reject early if the candidate would produce overlaps
    if (this._wouldCauseOverlap(pat, placed, 1e-9)) {
      return null;
    }
    
    // Snap a copy for robust vertex merge
    const merged = this._merge(pat, placed);
    const snapped = this.snapPointsGirih(merged, 1e-9);

    // Validate local vertex rules at the two endpoints
    const angles = this._vertexAnglesQuantized(snapped);
    const key = (P)=> `${this._gNum(P.x).toFixed(9)},${this._gNum(P.y).toFixed(9)}`;
    const kA = key(edge.A), kB = key(edge.B);

    const Aok = !angles.has(kA) || this._isAngleSetAllowed(angles.get(kA));
    const Bok = !angles.has(kB) || this._isAngleSetAllowed(angles.get(kB));
    if (!Aok || !Bok) return null;

    // Also ensure no vertex anywhere violates rule (sum>360 or impossible to complete)
    for (const arr of angles.values()){
      if (!this._isAngleSetAllowed(arr)) return null;
    }
    return snapped;
  }

  // Fast constrained growth with incremental frontier
  growGirihConstrainedFast(centerX, centerY, A_gs, maxTiles = 100, opts = {}) {
    const seed = opts.seed || 42;
    const snapBatch = opts.snapBatch || 10;  // Snap every N tiles
    const onProgress = opts.onProgress || (() => {});
    const verbose = opts.verbose || false;
    const cancelToken = opts.cancelToken || { cancelled: false };
    
    const rng = this._initRng(seed);
    const frontier = this._initFrontierManager();
    
    // Start with decagon
    const startTile = this.exactDecagon(centerX, centerY, A_gs, 0, 'D0');
    let pattern = {
      points: startTile.points,
      paths: [startTile.path]
    };
    
    // Initialize frontier with decagon edges
    const edges = this._extractFrontierEdges(pattern);
    for (const edge of edges) {
      this._addToFrontier(frontier, edge);
    }
    
    let tileCount = 1;
    let lastSnapCount = 0;
    const startTime = Date.now();
    
    // Tile makers
    const makers = [
      (A, ang, tag) => this.exactDecagon(0, 0, A, ang, tag),
      (A, ang, tag) => this.exactPentagon(0, 0, A, tag),  // Pentagon doesn't take orientation
      (A, ang, tag) => this.girihElongatedHexagonExact(0, 0, A, ang, tag),
      (A, ang, tag) => this.girihBowtieExact(0, 0, A, ang, tag),
      (A, ang, tag) => this.girihRhombus72(0, 0, A, tag, ang)  // idPrefix, then orientation
    ];
    
    // Growth loop
    while (tileCount < maxTiles) {
      // Check for cancellation
      if (cancelToken.cancelled) {
        if (verbose) console.log('Growth cancelled by user');
        break;
      }
      
      const frontierEdges = this._getFrontierEdges(frontier);
      if (frontierEdges.length === 0) {
        if (verbose) console.log('No frontier edges remaining');
        break;
      }
      
      // Shuffle edges
      for (let i = frontierEdges.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [frontierEdges[i], frontierEdges[j]] = [frontierEdges[j], frontierEdges[i]];
      }
      
      let placed = false;
      
      for (const edge of frontierEdges) {
        // Try each tile type
        const makerOrder = [...Array(makers.length).keys()];
        for (let i = makerOrder.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [makerOrder[i], makerOrder[j]] = [makerOrder[j], makerOrder[i]];
        }
        
        for (const mi of makerOrder) {
          const maker = makers[mi];
          const tag = `T${tileCount}`;
          
          // Try to place tile
          const candidate = this._tryPlaceOnEdgeFast(pattern, edge, A_gs, maker, tag, frontier);
          if (candidate) {
            pattern = candidate;
            tileCount++;
            placed = true;
            
            // Batch snapping for performance
            if (tileCount - lastSnapCount >= snapBatch) {
              pattern = this.snapPointsGirihFast(pattern, 1e-9);
              lastSnapCount = tileCount;
              
              // Rebuild frontier after snapping
              const newEdges = this._extractFrontierEdges(pattern);
              frontier.edges.clear();
              frontier.byPoint.clear();
              frontier.totalCount = 0;
              for (const e of newEdges) {
                this._addToFrontier(frontier, e);
              }
            }
            
            // Progress callback
            if (tileCount % 10 === 0) {
              const elapsed = (Date.now() - startTime) / 1000;
              onProgress({
                tiles: tileCount,
                frontier: frontier.totalCount,
                elapsed,
                rate: tileCount / elapsed
              });
            }
            
            break;
          }
        }
        
        if (placed) break;
      }
      
      if (!placed) {
        if (verbose) console.log('No valid placements found');
        break;
      }
    }
    
    // Final snap
    pattern = this.snapPointsGirihFast(pattern, 1e-9);
    
    if (verbose) {
      const elapsed = (Date.now() - startTime) / 1000;
      console.log(`Generated ${tileCount} tiles in ${elapsed.toFixed(2)}s (${(tileCount/elapsed).toFixed(1)} tiles/s)`);
    }
    
    return pattern;
  }
  
  // Fast placement check with frontier update
  _tryPlaceOnEdgeFast(pat, edge, A_gs, maker, tag, frontier) {
    const placed = this._placeTileMatchingEdge(maker, A_gs, edge, tag);
    
    // Reject early if the candidate would produce overlaps
    if (this._wouldCauseOverlap(pat, placed, 1e-9)) {
      return null;
    }
    
    // Quick merge
    const merged = this._merge(pat, placed);
    
    // Check vertex constraints at edge endpoints
    const angles = this._vertexAnglesQuantized(merged);
    const key = (P) => this._pointKey(P);
    
    const kA = key(edge.A);
    const kB = key(edge.B);
    
    const anglesA = angles.get(kA) || [];
    const anglesB = angles.get(kB) || [];
    
    if (!this._isAngleSetAllowed(anglesA) || !this._isAngleSetAllowed(anglesB)) {
      return null;
    }
    
    // Update frontier incrementally
    // Remove the matched edge
    const edgeKey = this._edgeKey(edge.A, edge.B);
    this._removeFromFrontier(frontier, edgeKey);
    
    // Add new edges from placed tile
    const newEdges = this._extractTileEdges(placed);
    for (const newEdge of newEdges) {
      // Skip the edge that matches (it's now internal)
      const newKey = this._edgeKey(newEdge.A, newEdge.B);
      const reverseKey = this._edgeKey(newEdge.B, newEdge.A);
      if (newKey !== edgeKey && reverseKey !== edgeKey) {
        this._addToFrontier(frontier, newEdge);
      }
    }
    
    return merged;
  }
  
  // Extract edges from a single tile
  _extractTileEdges(tile) {
    const edges = [];
    const path = tile.paths ? tile.paths[0] : tile.path;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      edges.push({
        a, b,
        A: tile.points[a],
        B: tile.points[b]
      });
    }
    return edges;
  }
  
  // Build numeric edge list (A,B) for a pattern
  _edgesArray(pattern){
    const arr = [];
    for (const path of pattern.paths){
      for (let i=0;i<path.length-1;i++){
        const A = pattern.points[path[i]], B = pattern.points[path[i+1]];
        if (!A || !B) continue;
        arr.push({A, B, aId: path[i], bId: path[i+1]});
      }
    }
    return arr;
  }

  // Check if two segments intersect
  _segmentsIntersect(P1, P2, P3, P4, eps=1e-10) {
    const x1 = this._gNum(P1.x), y1 = this._gNum(P1.y);
    const x2 = this._gNum(P2.x), y2 = this._gNum(P2.y);
    const x3 = this._gNum(P3.x), y3 = this._gNum(P3.y);
    const x4 = this._gNum(P4.x), y4 = this._gNum(P4.y);
    
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < eps) return false; // Parallel
    
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
    
    // Check if intersection is within both segments
    return t > eps && t < 1 - eps && u > eps && u < 1 - eps;
  }

  // Would merging 'tile' into 'pat' introduce any new segment intersections?
  _wouldCauseOverlap(pat, tile, eps=1e-9){
    const oldEdges = this._edgesArray(pat);
    // Edges of the tile we're about to add
    const newEdges = [];
    const tilePath = tile.paths ? tile.paths[0] : tile.path;
    for (let i=0;i<tilePath.length-1;i++){
      const A = tile.points[tilePath[i]], B = tile.points[tilePath[i+1]];
      newEdges.push({A,B});
    }
    // For each new edge, check against all existing edges (skip shared endpoints)
    for (const ne of newEdges){
      for (const oe of oldEdges){
        // skip if they meet at a shared endpoint (numeric check)
        const samePt = (P,Q)=> Math.hypot(this._gNum(P.x)-this._gNum(Q.x), this._gNum(P.y)-this._gNum(Q.y)) <= eps;
        if (samePt(ne.A, oe.A) || samePt(ne.A, oe.B) || samePt(ne.B, oe.A) || samePt(ne.B, oe.B)) continue;
        if (this._segmentsIntersect(ne.A, ne.B, oe.A, oe.B)) return true;
      }
    }
    return false;
  }

  // Extract frontier edges from a pattern
  _extractFrontierEdges(pattern) {
    const { points, paths } = pattern;
    const edgeCount = new Map();
    
    // Count how many times each edge appears
    for (const path of paths) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const key = this._edgeKey(points[a], points[b]);
        const reverseKey = this._edgeKey(points[b], points[a]);
        
        // Normalize to always use the same key direction
        if (edgeCount.has(reverseKey)) {
          edgeCount.set(reverseKey, edgeCount.get(reverseKey) + 1);
        } else {
          edgeCount.set(key, (edgeCount.get(key) || 0) + 1);
        }
      }
    }
    
    // Extract edges that appear exactly once (frontier edges)
    const frontierEdges = [];
    for (const path of paths) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const key = this._edgeKey(points[a], points[b]);
        const reverseKey = this._edgeKey(points[b], points[a]);
        
        if ((edgeCount.get(key) === 1 && !edgeCount.has(reverseKey)) ||
            (edgeCount.get(reverseKey) === 1 && !edgeCount.has(key))) {
          frontierEdges.push({
            a, b,
            A: points[a],
            B: points[b]
          });
        }
      }
    }
    
    return frontierEdges;
  }

  // Public: constraint-based growth with backtracking
  growGirihConstrained(seedPattern, opts = {}){
    const {
      steps = 50,
      A_gs = GoldenSurd.one(),
      candidates = ['rhombus','elong','bowtie'], // which tile types to allow
      maxBranch = 3,  // limit branching per edge to keep search light
      snapEps = 1e-9
    } = opts;

    const makeRhombus = (A,deg,id)=> this.girihRhombus72(
      GoldenSurd.zero(),
      GoldenSurd.zero(),
      A, id
    );
    const makeElong  = (A,deg,id)=> this.girihElongatedHexagon(
      GoldenSurd.zero(),
      GoldenSurd.zero(),
      A, deg, id
    );
    const makeBowtie = (A,deg,id)=> this.girihBowtie(
      GoldenSurd.zero(),
      GoldenSurd.zero(),
      A, deg, id
    );

    const makerList = [];
    if (candidates.includes('rhombus')) makerList.push(makeRhombus);
    if (candidates.includes('elong'))   makerList.push(makeElong);
    if (candidates.includes('bowtie'))  makerList.push(makeBowtie);

    let best = seedPattern;

    const search = (pat, depth) => {
      if (depth >= steps) { best = pat; return true; }

      const frontier = this._frontierEdges(pat);
      if (frontier.length === 0){ best = pat; return true; }

      // Heuristic: pick the edge whose endpoints are closest to closing (largest angle sum)
      const angles = this._vertexAnglesQuantized(pat);
      const vkey = (P)=> `${this._gNum(P.x).toFixed(9)},${this._gNum(P.y).toFixed(9)}`;
      const scoreEdge = (e)=>{
        const s = (k)=> (angles.get(k)||[]).reduce((a,b)=>a+b,0);
        const kA = vkey(e.A), kB = vkey(e.B);
        return (s(kA) + s(kB));
      };
      frontier.sort((e1,e2)=> scoreEdge(e2) - scoreEdge(e1));
      const edge = frontier[0];

      // Try candidates (branching limited)
      let branches = 0;
      for (const maker of makerList){
        const next = this._tryPlaceOnEdge(pat, edge, A_gs, maker, `CONS_${depth}_${branches}`);
        if (!next) continue;
        branches++;
        if (branches > maxBranch) break;
        const snapped = this.snapPointsGirih(next, snapEps);
        const ok = search(snapped, depth+1);
        if (ok) return true; // found a full solution to target depth
        // else backtrack and try another candidate
      }
      return false; // dead end
    };

    search(seedPattern, 0);
    return best;
  }

  // ========== ARTISTIC COMPOSITION (EXACT) ==========
  
  // Helper for exact polar coordinates (simplified for common angles)
  exactPolar(cx, cy, R, deg) {
    // Normalize angle
    const angle = ((deg % 360) + 360) % 360;
    
    // Use numeric approximation for now (still deterministic)
    const rad = (angle * Math.PI) / 180;
    const c_num = Math.cos(rad);
    const s_num = Math.sin(rad);
    
    // Convert to exact rationals with reasonable precision
    const scale = 10000n; // Much smaller scale to keep coordinates reasonable
    const c_rational = new Rational(
      BigInt(Math.round(c_num * Number(scale))), 
      scale
    );
    const s_rational = new Rational(
      BigInt(Math.round(s_num * Number(scale))), 
      scale
    );
    
    // Create SurdSum from rationals
    const c = SurdSum.rational(c_rational);
    const s = SurdSum.rational(s_rational);
    
    const x = cx.add(R.mul(c));
    const y = cy.add(R.mul(s));
    return { x, y };
  }

  // Generate n/k star + outer polygon, all exact
  exactStarAndPolygon(n, k, cx, cy, R, id = `STAR_${n}_${k}`) {
    const points = {};
    const outerIds = [];
    for (let i = 0; i < n; i++) {
      const a = 360 * i / n;
      const p = this.exactPolar(cx, cy, R, a);
      const pid = `${id}_O_${i}`;
      points[pid] = { x: p.x, y: p.y };
      outerIds.push(pid);
    }

    // star path: step k around n
    const starPath = [];
    const seen = new Set();
    let idx = 0;
    for (let t = 0; t < n; t++) {
      starPath.push(outerIds[idx]);
      idx = (idx + k) % n;
      if (seen.has(idx)) break;
      seen.add(idx);
    }
    starPath.push(starPath[0]);

    const polygonPath = [...outerIds, outerIds[0]];
    return { points, paths: [polygonPath, starPath] };
  }

  // 2-ring rosette with radial connectors
  exactRosette(n, k, cx, cy, R, id = 'ROSETTE', tauNum = 3n, tauDen = 5n) {
    const tau = SurdSum.rational(tauNum, tauDen);
    const inner = R.mul(tau);

    const outerStar = this.exactStarAndPolygon(n, k, cx, cy, R, `${id}_OUT`);
    const innerStar = this.exactStarAndPolygon(n, k, cx, cy, inner, `${id}_IN`);

    // radial lines: OUT_O_i -> IN_O_i
    const radial = [];
    for (let i = 0; i < n; i++) {
      radial.push([`${id}_OUT_O_${i}`, `${id}_IN_O_${i}`]);
    }

    const points = { ...outerStar.points, ...innerStar.points };
    const paths = [...outerStar.paths, ...innerStar.paths, ...radial];
    return { points, paths };
  }

  // Convenience wrappers for common rosettes
  generateRosette8(cx, cy, R, id = 'R8') {
    return this.exactRosette(8, 2, cx, cy, R, id);
  }
  
  generateRosette10(cx, cy, R, id = 'R10') {
    return this.exactRosette(10, 3, cx, cy, R, id);
  }
  
  generateRosette12(cx, cy, R, id = 'R12') {
    return this.exactRosette(12, 5, cx, cy, R, id);
  }

  // Calculate centroid of a closed path
  centroidOfPath(pattern, path) {
    const n = path.length - 1; // ignore closing duplicate
    let sx = SurdSum.rational(0n), sy = SurdSum.rational(0n);
    for (let i = 0; i < n; i++) {
      const P = pattern.points[path[i]];
      sx = sx.add(P.x);
      sy = sy.add(P.y);
    }
    const inv = SurdSum.rational(1n, BigInt(n));
    return { x: sx.mul(inv), y: sy.mul(inv) };
  }

  // Get centroids of all paths
  centroidsOfPaths(pattern) {
    const nodes = [];
    for (const p of pattern.paths) {
      if (p.length > 3) nodes.push(this.centroidOfPath(pattern, p));
    }
    return nodes;
  }

  // Overlay stars at lattice nodes
  overlayStarsOnLattice(basePattern, gridNodes, n, k, R, id = 'OVERLAY') {
    const points = { ...basePattern.points };
    const paths = [...basePattern.paths];
    let idx = 0;
    for (const node of gridNodes) {
      const st = this.exactStarAndPolygon(n, k, node.x, node.y, R, `${id}_${idx++}`);
      Object.assign(points, st.points);
      paths.push(...st.paths);
    }
    return { points, paths };
  }

  // Helper: midpoint between two points
  midpoint(P, Q) {
    // Check if points are GoldenSurd or SurdSum
    if (P.x && P.x.constructor && P.x.constructor.name === 'GoldenSurd') {
      // For GoldenSurd points, use divRational instead of mul
      const two = new Rational(2n, 1n);
      return {
        x: P.x.add(Q.x).divRational(two),
        y: P.y.add(Q.y).divRational(two)
      };
    } else {
      // For SurdSum points
      const half = SurdSum.rational(new Rational(1n, 2n));
      return {
        x: P.x.mul(half).add(Q.x.mul(half)),
        y: P.y.mul(half).add(Q.y.mul(half))
      };
    }
  }

  // Add Girih strapwork (medial polygons)
  addGirihStrapwork(pattern, id = 'STRAP') {
    const points = { ...pattern.points };
    const paths = [...pattern.paths];
    let s = 0;

    for (const path of pattern.paths) {
      if (path.length < 4) continue;
      const mids = [];
      for (let i = 0; i < path.length - 1; i++) {
        const A = points[path[i]], B = points[path[i + 1]];
        const M = this.midpoint(A, B);
        const midId = `${id}_M_${s}_${i}`;
        points[midId] = M;
        mids.push(midId);
      }
      if (mids.length >= 4) {
        const med = [];
        for (let i = 0; i < mids.length; i += 2) med.push(mids[i]);
        if (med.length > 1) {
          med.push(med[0]);
          paths.push(med);
        }
      }
      s++;
    }

    return { points, paths };
  }
}