# backend/fada_space.py
A3 = {"W": 297.0, "H": 420.0}

def assert_in_bounds(points_mm, margin=10.0):
    W, H = A3["W"], A3["H"]
    xs, ys = zip(*points_mm) if points_mm else ([0],[0])
    xmin, xmax = min(xs), max(xs)
    ymin, ymax = min(ys), max(ys)
    if xmin < margin or ymin < margin or xmax > (W - margin) or ymax > (H - margin):
        raise ValueError(f"Out of bounds: [{xmin:.2f},{ymin:.2f}]–[{xmax:.2f},{ymax:.2f}] with margin {margin}mm")

def fada_to_plotter_mm(x_mm, y_mm):
    # FADĀ internal: origin bottom-left; Plotter: origin top-right; x+, y+ both inverted
    W, H = A3["W"], A3["H"]
    return (W - x_mm, H - y_mm)

def normalize_pattern_mm(pattern, margin=10.0):
    """
    Enforce A3 mm pattern structure.
    pattern = {"points": {"id":{"x":mm,"y":mm}}, "paths": [[ids...],...]}
    """
    pts = []
    for p in pattern.get("points", {}).values():
        pts.append((float(p["x"]), float(p["y"])))
    assert_in_bounds(pts, margin=margin)
    return pattern

def unit_bbox_fit_to_a3(points_xy, margin=10.0):
    """
    Fit arbitrary unit coords to A3 portrait mm. Use once on import if SVG isn't already mm-true.
    Returns (scale, offx, offy, mapped_points_mm).
    """
    if not points_xy:
        return 1.0, 0, 0, []
    
    W, H = A3["W"], A3["H"]
    xs, ys = zip(*points_xy)
    minx, maxx = min(xs), max(xs)
    miny, maxy = min(ys), max(ys)
    bw, bh = (maxx - minx), (maxy - miny)
    if bw == 0 or bh == 0:
        # Degenerate bbox - return centered point
        cx, cy = W/2, H/2
        return 1.0, cx, cy, [(cx, cy) for _ in points_xy]
    usableW, usableH = W - 2*margin, H - 2*margin
    s = min(usableW / bw, usableH / bh)
    mapped = [(margin + (x - minx)*s, margin + (y - miny)*s) for x, y in points_xy]
    assert_in_bounds(mapped, margin=margin)
    return s, margin - minx*s, margin - miny*s, mapped