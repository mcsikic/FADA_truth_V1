# backend/svg_writer.py
from fada_space import A3

def pattern_to_svg_mm(pattern, stroke=0.18):
    W, H = A3["W"], A3["H"]
    pts = pattern["points"]; paths = pattern.get("paths", [])
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}">']
    svg.append('<rect x="0" y="0" width="{0}" height="{1}" fill="white" />'.format(W,H))
    svg.append('<g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round" '
               f'stroke-width="{stroke}">')
    # SVG y-axis is down; our mm space is y-up → flip for screen rendering
    for path in paths:
        if len(path) < 2: continue
        d=[]
        for i, pid in enumerate(path):
            x = float(pts[pid]["x"])
            y = H - float(pts[pid]["y"])
            if i==0: d.append(f'M{x:.3f},{y:.3f}')
            else:    d.append(f'L{x:.3f},{y:.3f}')
        svg.append(f'<path d="{" ".join(d)}" />')
    svg.append('</g>')
    # margin lines (optional, light)
    svg.append('<g stroke="#ccc" stroke-width="0.2"><rect x="10" y="10" width="{0}" height="{1}" fill="none"/></g>'.format(W-20,H-20))
    svg.append('</svg>')
    return "\n".join(svg)