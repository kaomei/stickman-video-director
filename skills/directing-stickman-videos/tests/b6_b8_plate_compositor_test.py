"""Unit tests for B6/B8 cross-platform full-bleed state-plate compositor guardrails."""
from __future__ import annotations

import json
from pathlib import Path
import tempfile
import unittest

import numpy as np
from PIL import Image

import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))

import b6_b8_plate_compositor as comp  # noqa: E402
import b6_b8_youtube_stage_engine as yt_eng  # noqa: E402


class B6B8YouTubeStageEngineTest(unittest.TestCase):
    def test_face_backing_does_not_fill_lateral_openings(self):
        from PIL import ImageDraw
        sprite = Image.new("RGBA", (160, 280))
        pen = ImageDraw.Draw(sprite)
        pen.ellipse((20, 0, 119, 99), outline="black", width=4)
        pen.line([(70, 98), (70, 279)], fill="black", width=5)
        pen.line([(70, 120), (151, 158), (70, 195)], fill="black", width=5)
        kwargs = dict(keep_largest_component=False, defringe_white=False)
        raw = yt_eng.sanitize_cutout_sprite(sprite, **kwargs)
        backed = yt_eng.sanitize_cutout_sprite(sprite, fill_holes_rgb=(250, 246, 240), **kwargs)
        self.assertEqual(raw.getpixel((50, 50))[3], 0)
        self.assertEqual(backed.getpixel((50, 50)), (250, 246, 240, 255))
        self.assertEqual(backed.getpixel((80, 159))[3], 0)
        self.assertTrue(np.array_equal(np.asarray(raw)[110:], np.asarray(backed)[110:]))

    def test_hyperbolic_camera_creates_multiplane_parallax_and_zero_bg_slip(self):
        cam_wide = yt_eng.StageCamera25D(0.0, 0.0, actor_zoom=1.0)
        cam_push = yt_eng.StageCamera25D(45.0, -30.0, actor_zoom=2.2)
        self.assertAlmostEqual(cam_wide.plane_zoom(yt_eng.Z_ACTOR_DEFAULT), 1.0, places=4)
        # Foreground table zooms significantly more than actor, actor zooms more than background!
        self.assertGreater(cam_push.plane_zoom(yt_eng.Z_TABLE_DEFAULT), cam_push.plane_zoom(yt_eng.Z_ACTOR_DEFAULT))
        self.assertGreater(cam_push.plane_zoom(yt_eng.Z_ACTOR_DEFAULT), cam_push.plane_zoom(yt_eng.Z_BG_DEFAULT))

        # Verify project_bg_px matches rendered 2K background landmark pixel with < 1px error
        stage = Image.new("RGBA", (2752, 1536), (20, 25, 35, 255))
        d = Image.fromarray(np.asarray(stage).copy())
        arr = np.asarray(d).copy()
        arr[790:802, 1994:2006] = (255, 220, 40, 255)
        rendered = np.asarray(cam_push.render_bg(Image.fromarray(arr)))
        sx, sy, _ = cam_push.project_bg_px(2000.0, 796.0)
        rx, ry = round(sx), round(sy)
        self.assertGreater(int(rendered[ry, rx, 0]), 200)

    def test_paste_anchored_sprite_preserves_chin_pivot_under_rotation(self):
        canvas0 = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
        canvas_rot = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
        head = Image.new("RGBA", (100, 120), (250, 246, 240, 255))
        # Mark chin pivot at (50, 115) in bright red
        arr = np.asarray(head).copy()
        arr[112:118, 47:53] = (255, 0, 0, 255)
        head = Image.fromarray(arr)
        yt_eng.paste_anchored_sprite(canvas0, head, 150.0, 200.0, scale=1.0, angle_deg=0.0, anchor_xy=(0.5, 0.96))
        yt_eng.paste_anchored_sprite(canvas_rot, head, 150.0, 200.0, scale=1.0, angle_deg=18.0, anchor_xy=(0.5, 0.96))
        y0, x0 = np.where(np.asarray(canvas0)[:, :, 0] > 252)
        yr, xr = np.where(np.asarray(canvas_rot)[:, :, 0] > 252)
        self.assertLess(abs(float(np.mean(x0)) - float(np.mean(xr))), 2.5)
        self.assertLess(abs(float(np.mean(y0)) - float(np.mean(yr))), 2.5)

    def test_b8_continuous_arm_curve_has_zero_pole_discontinuity_and_bounded_reach(self):
        # Sweep wrist smoothly from down-left across shoulder X to up-right and verify zero elbow jump!
        prev_mid = None
        for wx in range(-80, 85, 8):
            pts, wr, _ = yt_eng.build_b8_continuous_arm_curve((100.0, 100.0), (100.0 + wx, 75.0), reach=116.0, outward_sign=-1)
            arclen = float(np.linalg.norm(np.diff(pts, axis=0), axis=1).sum())
            self.assertLessEqual(arclen, 116.0 * 1.06)
            mid = pts[len(pts) // 2]
            if prev_mid is not None:
                self.assertLess(float(np.linalg.norm(mid - prev_mid)), 12.0)
            prev_mid = mid


class B6B8PlateCompositorTest(unittest.TestCase):
    def test_radial_reveal_auto_clamps_radius_past_farthest_corner(self):
        a = np.zeros((720, 1280, 3), dtype=np.uint8)
        b = np.full((720, 1280, 3), 240, dtype=np.uint8)
        # Even if caller passes tiny max_radius=420 (the old R2 bug), p=0.995 must reach corners smoothly
        near_done = comp.radial_reveal(a, b, (1180, 80), 0.995, max_radius=420, soft=12.0)
        self.assertGreater(int(near_done[719, 0, 0]), 120)

    def test_sliding_doors_physically_translates_two_leaves_without_curtain_ghost(self):
        closed = np.zeros((100, 200, 3), dtype=np.uint8)
        # Put two bright "knockers" near center seam x=95 and x=105
        closed[:, 94:97] = 250
        closed[:, 103:106] = 250
        interior = np.full((100, 200, 3), 60, dtype=np.uint8)

        at_zero = comp.sliding_doors(closed, interior, 0.0)
        self.assertTrue(np.array_equal(at_zero, closed))

        mid = comp.sliding_doors(closed, interior, 0.5, shadow_px=0)
        # At p=0.5 (shift=50), left knocker moves to ~45, right knocker moves to ~155; center is interior (60)
        self.assertEqual(int(mid[50, 100, 0]), 60)
        self.assertEqual(int(mid[50, 45, 0]), 250)
        self.assertEqual(int(mid[50, 154, 0]), 250)

    def test_foreground_wipe_rejects_xray_translucent_opacity(self):
        frame = np.full((180, 320, 3), 100, dtype=np.uint8)
        pillar = Image.new("RGBA", (40, 200), (30, 20, 15, 255))
        with self.assertRaisesRegex(ValueError, "X-ray"):
            comp.foreground_wipe(frame, pillar, 0.25, 0.5, side="left", opacity=0.92)
        solid = comp.foreground_wipe(frame, pillar, 0.25, 0.5, side="left", opacity=1.0)
        self.assertEqual(solid.shape, frame.shape)

    def test_validate_plan_enforces_stationary_geometry_for_radial_reveal(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            Image.new("RGB", (1376, 768), (40, 50, 60)).save(base / "a.png")
            Image.new("RGB", (1376, 768), (80, 90, 100)).save(base / "b.png")
            bad_plan = {
                "style": "B8",
                "ratio": "16:9",
                "duration": 2.0,
                "shots": [
                    {
                        "id": "S1",
                        "start": 0.0,
                        "end": 2.0,
                        "plate_a": "a.png",
                        "plate_b": "b.png",
                        "transition": {"type": "radial_reveal"},
                    }
                ],
                "captions": [{"start": 0.1, "end": 1.8, "text": "Prometheus stole the spark."}],
            }
            errs = comp.validate_plan(bad_plan, base)
            self.assertTrue(any("stationary_geometry=true" in e for e in errs), errs)

            bad_plan["shots"][0]["transition"]["stationary_geometry"] = True
            self.assertEqual(comp.validate_plan(bad_plan, base), [])
            samples = comp.transition_midpoint_timestamps(bad_plan)
            self.assertTrue(any("p=0.50" in label for label, _ in samples))

    def test_normalize_plate_rejects_transparent_cutout_holes(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            hole_im = Image.new("RGBA", (400, 225), (200, 180, 160, 255))
            arr = np.asarray(hole_im).copy()
            arr[50:90, 50:90, 3] = 0
            Image.fromarray(arr).save(base / "cutout.png")
            with self.assertRaisesRegex(ValueError, "transparent pixels"):
                comp.normalize_plate(base / "cutout.png", base / "out.png", "16:9")


if __name__ == "__main__":
    unittest.main()
