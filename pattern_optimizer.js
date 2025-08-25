// Pattern optimizer for plotter-ready output
export class PatternOptimizer {
  constructor(options = {}) {
    this.maxPaths = options.maxPaths || 500;  // Reduced for A3 plotting
    this.maxPoints = options.maxPoints || 5000;
    this.minSegmentLength = options.minSegmentLength || 0.5; // mm
    this.simplifyTolerance = options.simplifyTolerance || 0.3; // mm
  }

  optimize(pattern) {
    if (!pattern || !pattern.paths) return pattern;
    
    console.log(`Optimizing pattern: ${pattern.paths.length} paths, ${Object.keys(pattern.points || {}).length} points`);
    
    let optimized = {
      points: { ...pattern.points },
      paths: [...pattern.paths],
      metadata: pattern.metadata || {}
    };
    
    // Step 1: Remove duplicate paths
    optimized = this.removeDuplicatePaths(optimized);
    
    // Step 2: Merge connected paths
    optimized = this.mergeConnectedPaths(optimized);
    
    // Step 3: Simplify paths (Douglas-Peucker)
    optimized = this.simplifyPaths(optimized);
    
    // Step 4: Remove short segments
    optimized = this.removeShortSegments(optimized);
    
    // Step 5: Limit to max paths (take most important)
    if (optimized.paths.length > this.maxPaths) {
      optimized = this.selectMostImportantPaths(optimized);
    }
    
    // Step 6: Clean unused points
    optimized = this.cleanUnusedPoints(optimized);
    
    console.log(`Optimized to: ${optimized.paths.length} paths, ${Object.keys(optimized.points).length} points`);
    
    return optimized;
  }

  removeDuplicatePaths(pattern) {
    const seen = new Set();
    const uniquePaths = [];
    
    for (const path of pattern.paths) {
      if (path.length < 2) continue;
      
      // Create a normalized key for the path
      const key = path.slice().sort().join(',');
      const reverseKey = path.slice().reverse().join(',');
      
      if (!seen.has(key) && !seen.has(reverseKey)) {
        seen.add(key);
        uniquePaths.push(path);
      }
    }
    
    return {
      ...pattern,
      paths: uniquePaths
    };
  }

  mergeConnectedPaths(pattern) {
    const merged = [];
    const used = new Set();
    
    for (let i = 0; i < pattern.paths.length; i++) {
      if (used.has(i)) continue;
      
      const path = [...pattern.paths[i]];
      if (path.length < 2) continue;
      
      used.add(i);
      let changed = true;
      
      // Try to merge with other paths
      while (changed) {
        changed = false;
        
        for (let j = 0; j < pattern.paths.length; j++) {
          if (used.has(j)) continue;
          
          const other = pattern.paths[j];
          if (other.length < 2) continue;
          
          // Check if paths connect
          if (path[path.length - 1] === other[0]) {
            // Append other to path
            path.push(...other.slice(1));
            used.add(j);
            changed = true;
          } else if (path[0] === other[other.length - 1]) {
            // Prepend other to path
            path.unshift(...other.slice(0, -1));
            used.add(j);
            changed = true;
          }
        }
      }
      
      merged.push(path);
    }
    
    return {
      ...pattern,
      paths: merged
    };
  }

  simplifyPaths(pattern) {
    const simplified = [];
    
    for (const path of pattern.paths) {
      if (path.length <= 2) {
        simplified.push(path);
        continue;
      }
      
      // Apply Douglas-Peucker algorithm
      const simplifiedPath = this.douglasPeucker(path, pattern.points, this.simplifyTolerance);
      if (simplifiedPath.length >= 2) {
        simplified.push(simplifiedPath);
      }
    }
    
    return {
      ...pattern,
      paths: simplified
    };
  }

  douglasPeucker(path, points, tolerance) {
    if (path.length <= 2) return path;
    
    // Find the point with maximum distance
    let maxDist = 0;
    let maxIndex = 0;
    
    const start = points[path[0]];
    const end = points[path[path.length - 1]];
    
    for (let i = 1; i < path.length - 1; i++) {
      const point = points[path[i]];
      const dist = this.perpendicularDistance(point, start, end);
      
      if (dist > maxDist) {
        maxDist = dist;
        maxIndex = i;
      }
    }
    
    // If max distance is greater than tolerance, recursively simplify
    if (maxDist > tolerance) {
      const left = this.douglasPeucker(path.slice(0, maxIndex + 1), points, tolerance);
      const right = this.douglasPeucker(path.slice(maxIndex), points, tolerance);
      
      return [...left.slice(0, -1), ...right];
    } else {
      return [path[0], path[path.length - 1]];
    }
  }

  perpendicularDistance(point, lineStart, lineEnd) {
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;
    
    if (dx === 0 && dy === 0) {
      return Math.sqrt((point.x - lineStart.x) ** 2 + (point.y - lineStart.y) ** 2);
    }
    
    const t = ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / (dx * dx + dy * dy);
    const tClamped = Math.max(0, Math.min(1, t));
    
    const projection = {
      x: lineStart.x + tClamped * dx,
      y: lineStart.y + tClamped * dy
    };
    
    return Math.sqrt((point.x - projection.x) ** 2 + (point.y - projection.y) ** 2);
  }

  removeShortSegments(pattern) {
    const filtered = [];
    
    for (const path of pattern.paths) {
      if (path.length < 2) continue;
      
      const newPath = [path[0]];
      
      for (let i = 1; i < path.length; i++) {
        const p1 = pattern.points[path[i - 1]];
        const p2 = pattern.points[path[i]];
        
        const dist = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
        
        if (dist >= this.minSegmentLength || i === path.length - 1) {
          newPath.push(path[i]);
        }
      }
      
      if (newPath.length >= 2) {
        filtered.push(newPath);
      }
    }
    
    return {
      ...pattern,
      paths: filtered
    };
  }

  selectMostImportantPaths(pattern) {
    // Score paths by length and centrality
    const scored = pattern.paths.map(path => {
      let length = 0;
      let centerX = 0, centerY = 0;
      
      for (let i = 0; i < path.length - 1; i++) {
        const p1 = pattern.points[path[i]];
        const p2 = pattern.points[path[i + 1]];
        
        length += Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
        centerX += p1.x;
        centerY += p1.y;
      }
      
      if (path.length > 0) {
        centerX /= path.length;
        centerY /= path.length;
      }
      
      // Score based on length and distance from center (prefer longer, central paths)
      const centerDist = Math.sqrt((centerX - 148.5) ** 2 + (centerY - 210) ** 2); // A3 center
      const score = length / (1 + centerDist / 100);
      
      return { path, score };
    });
    
    // Sort by score and take top paths
    scored.sort((a, b) => b.score - a.score);
    const selected = scored.slice(0, this.maxPaths).map(s => s.path);
    
    return {
      ...pattern,
      paths: selected
    };
  }

  cleanUnusedPoints(pattern) {
    const usedPoints = new Set();
    
    for (const path of pattern.paths) {
      for (const pointId of path) {
        usedPoints.add(pointId);
      }
    }
    
    const cleanedPoints = {};
    for (const pointId of usedPoints) {
      if (pattern.points[pointId]) {
        cleanedPoints[pointId] = pattern.points[pointId];
      }
    }
    
    return {
      ...pattern,
      points: cleanedPoints
    };
  }

  // Storage optimization - convert to more compact format
  optimizeForStorage(pattern) {
    // Round coordinates to reduce precision
    const optimized = {
      points: {},
      paths: pattern.paths,
      metadata: pattern.metadata
    };
    
    for (const [id, point] of Object.entries(pattern.points)) {
      optimized.points[id] = {
        x: Math.round(point.x * 100) / 100,
        y: Math.round(point.y * 100) / 100
      };
    }
    
    return optimized;
  }
}

// Export singleton instance with default settings
export const patternOptimizer = new PatternOptimizer({
  maxPaths: 500,
  maxPoints: 5000,
  minSegmentLength: 0.5,
  simplifyTolerance: 0.3
});