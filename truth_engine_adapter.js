// frontend/truth_engine_adapter.js
// Adapts your existing JS geometry libraries to a single call: buildTruthPattern()

export async function listAvailableGems() {
  // Try to read from your metadata modules if present
  if (window.SAUDI_GEMS?.list) return window.SAUDI_GEMS.list();       // hypothetical
  if (window.ISLAMIC_GEMS?.keys) return window.ISLAMIC_GEMS.keys();   // hypothetical
  // Fallback demo set
  return ["demo_khatam8", "demo_hex", "demo_star12"];
}

export function buildTruthPattern(key, params = {}) {
  // EXPECTED RETURN: { points:{id:{x,y}}, paths:[[id...],...] } in **mm**
  // 1) Try your real libs (adjust calls to your actual APIs)
  try {
    if (window.ISLAMIC_GEMS_V2?.generate) {
      const pat = window.ISLAMIC_GEMS_V2.generate(key, params); // mm expected
      if (pat?.points && pat?.paths) return pat;
    }
    if (window.SAUDI_AUTHENTIC_GEMS?.generate) {
      const pat = window.SAUDI_AUTHENTIC_GEMS.generate(key, params); // mm expected
      if (pat?.points && pat?.paths) return pat;
    }
  } catch(e){
    console.warn("Real gem lib not available / failed:", e);
  }

  // 2) Fallback: synthetic mm-true demo patterns (still sacred-ish)
  const W=297, H=420, cx=W/2, cy=H/2;
  let points={}, paths=[], id=0;
  function addPoly(pts){
    const path=[];
    pts.forEach(p=>{ points[id]={x:p[0],y:p[1]}; path.push(String(id)); id++; });
    paths.push(path);
  }
  if (key==="demo_hex"){
    const R=100, n=6;
    for (let k=0;k<n;k++){
      const a=(Math.PI*2*k)/n;
      const x=cx+R*Math.cos(a), y=cy+R*Math.sin(a);
      const a2=(Math.PI*2*((k+1)%n))/n;
      const x2=cx+R*Math.cos(a2),y2=cy+R*Math.sin(a2);
      addPoly([[x,y],[x2,y2]]);
    }
  } else if (key==="demo_star12"){
    const n=12; const R1=120,R2=60;
    for (let k=0;k<n;k++){
      const a=(Math.PI*2*k)/n;
      const r=(k%2===0)?R1:R2;
      const x=cx+r*Math.cos(a), y=cy+r*Math.sin(a);
      const a2=(Math.PI*2*((k+1)%n))/n;
      const r2=(((k+1)%2)===0)?R1:R2;
      const x2=cx+r2*Math.cos(a2), y2=cy+r2*Math.sin(a2);
      addPoly([[x,y],[x2,y2]]);
    }
  } else {
    // demo_khatam8 / default: 8-fold star lines
    const n=8, R=110;
    for (let k=0;k<n;k++){
      const a=(Math.PI*2*k)/n;
      const x=cx+R*Math.cos(a), y=cy+R*Math.sin(a);
      const x2=cx-R*Math.cos(a), y2=cy-R*Math.sin(a);
      addPoly([[x,y],[x2,y2]]);
    }
  }
  return { points, paths };
}