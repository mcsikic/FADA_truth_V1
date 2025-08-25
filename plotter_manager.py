# backend/plotter_manager_truth.py
import threading, time, json
from queue import Queue, Empty
from typing import List, Dict
# from pyaxidraw import axidraw  # commented out - install separately if you have AxiDraw
from serial.tools import list_ports
from fada_space import fada_to_plotter_mm, A3, assert_in_bounds

class PlotterWorker(threading.Thread):
    def __init__(self, port:str):
        super().__init__(daemon=True)
        self.port = port
        # self.ad = axidraw.AxiDraw()  # commented out - install pyaxidraw if you have plotters
        self.ad = None
        self.jobs = Queue()
        self._stop = threading.Event()
        self._pause = threading.Event()
        self._connected = False
        self.status = "idle"
        self.progress = 0

    def connect(self):
        if self.ad is None:
            print(f"Simulating plotter connection on {self.port} (pyaxidraw not installed)")
            self._connected = True
            return True
        self.ad.interactive()
        self.ad.options.port = self.port
        self.ad.options.units = 1  # 1 = centimeters? NB: pyaxidraw uses 'units' differently; use mm via moveto in cm *or* scale
        # Safer: set pen up/down heights & speeds
        self.ad.options.pen_pos_up = 60
        self.ad.options.pen_pos_down = 30
        ok = self.ad.connect()
        self._connected = bool(ok)
        return self._connected

    def enqueue(self, pattern_mm:Dict):
        self.jobs.put(pattern_mm)

    def run(self):
        try:
            if not self._connected:
                if not self.connect():
                    self.status = "error: connect"
                    return
            self.status = "ready"
            while not self._stop.is_set():
                try:
                    pattern = self.jobs.get(timeout=0.2)
                except Empty:
                    time.sleep(0.05)
                    continue
                self._plot_pattern(pattern)
                self.jobs.task_done()
            self.status = "stopped"
        finally:
            try: 
                if self._connected and self.ad: 
                    self.ad.penup(); self.ad.moveto(0,0); self.ad.disconnect()
            except Exception:
                pass

    def _plot_pattern(self, pattern_mm):
        self.status = "plotting"
        self.progress = 0
        pts = {pid:(float(p["x"]), float(p["y"])) for pid,p in pattern_mm["points"].items()}
        assert_in_bounds(list(pts.values()), margin=10.0)
        paths = pattern_mm.get("paths", [])
        total_segs = sum(max(0, len(p)-1) for p in paths) or 1
        seg_count = 0

        if self.ad is None:
            # Simulate plotting
            print(f"Simulating plot on {self.port}")
            for i in range(10):
                if self._stop.is_set(): break
                time.sleep(0.2)
                self.progress = (i+1)*10
            self.progress = 100
            self.status = "idle"
            return

        # NOTE: pyaxidraw units: moveto/lineto take distances in inches by default in some modes.
        # We'll convert mm→inches here.
        MM_TO_IN = 1.0/25.4

        for path in paths:
            if self._stop.is_set(): break
            if len(path)<2: continue
            # move pen up to first point (plotter origin is top-right, but we converted by fada_to_plotter_mm at call)
            x0_mm, y0_mm = pts[path[0]]
            x0d, y0d = fada_to_plotter_mm(x0_mm, y0_mm)
            self.ad.penup()
            self.ad.moveto(x0d*MM_TO_IN, y0d*MM_TO_IN)
            self.ad.pendown()

            for pid in path[1:]:
                if self._stop.is_set(): break
                while self._pause.is_set():
                    time.sleep(0.05)
                x_mm, y_mm = pts[pid]
                xd, yd = fada_to_plotter_mm(x_mm, y_mm)
                self.ad.lineto(xd*MM_TO_IN, yd*MM_TO_IN)
                seg_count += 1
                self.progress = int(100*seg_count/total_segs)

            self.ad.penup()
        self.progress = 100
        self.status = "idle"

    def pause(self, on:bool):
        if on: self._pause.set()
        else:  self._pause.clear()

    def stop(self):
        self._stop.set()

class BatchPlotterManager:
    def __init__(self):
        self.workers: List[PlotterWorker] = []

    def detect_ports(self)->List[str]:
        ports = [p.device for p in list_ports.comports()]
        # Filter to AxiDraw-like USB serial names if needed
        return ports

    def connect(self, ports:List[str])->int:
        self.shutdown()
        self.workers=[]
        for p in ports[:4]:
            w = PlotterWorker(p)
            w.start()
            # give the thread time to connect in run()
            time.sleep(0.2)
            if not w._connected:
                # try explicit connect
                w.connect()
                w.start()
            self.workers.append(w)
        return len(self.workers)

    def enqueue_all(self, pattern_mm):
        for w in self.workers:
            w.enqueue(pattern_mm)

    def status(self):
        return [{"port":w.port, "status":w.status, "progress":w.progress} for w in self.workers]

    def pause_all(self, on:bool):
        for w in self.workers: w.pause(on)

    def stop_all(self):
        for w in self.workers: w.stop()

    def shutdown(self):
        for w in self.workers:
            try: w.stop()
            except: pass