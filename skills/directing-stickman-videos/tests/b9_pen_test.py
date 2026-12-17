import copy
from pathlib import Path
import sys
import unittest
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from b9_sketch_kit import INK, CANVAS_BG, SerialPen, draw_stroke


class PenTest(unittest.TestCase):
    def test_widths_and_old_explicit_width(self):
        rows = []
        pen = SerialPen(rows, 0, 0)
        points = [(4, 6), (34, 5)]
        pen.add_path('body', points, .25)
        pen.add_path('detail', points, .25, role='detail')
        pen.add_path('explicit', points, .25, .02, INK, 1.8, 0)
        pen.add_label('value', 'a', 4, 5)
        self.assertEqual([i['width'] for i in rows[:4]], [4.85, 2.9, 1.8, 2.25])
        self.assertTrue(all(l['end'] <= r['start'] for l, r in zip(rows, rows[1:])))
        with self.assertRaises(ValueError):
            pen.add_path('bad', points, .25, width=-2)

    def test_arc_length_tip_and_round_ends(self):
        board = Image.new('RGB', (200, 100), CANVAS_BG)
        draw = ImageDraw.Draw(board)
        path = dict(pts=[(1, 1), (2, 1), (11, 1)], width=4, start=1, end=3, color=list(INK))
        # The halfway distance lies on the longer second segment.
        self.assertIsNone(draw_stroke(draw, path, .99))
        tip = draw_stroke(draw, path, 2, (12, 12), 2, 2)
        self.assertEqual(tip, (24, 14))
        self.assertEqual(board.getpixel((52, 28)), INK)
        self.assertEqual(board.getpixel((58, 28)), CANVAS_BG)

    def test_copy_keeps_original_points_and_ink(self):
        rows = []
        SerialPen(rows, 1, 0).add_path('mark', [(10, 9), (35, 22), (49, 10)], .4)
        original = copy.deepcopy(rows[0])
        board = Image.new('RGB', (240, 60), CANVAS_BG)
        for offset in [0, 60]:
            self.assertIsNone(draw_stroke(ImageDraw.Draw(board), rows[0], 1, (offset, 0)))
        self.assertEqual(rows[0], original)
        self.assertEqual(board.crop((0, 0, 120, 60)).tobytes(), board.crop((120, 0, 240, 60)).tobytes())

