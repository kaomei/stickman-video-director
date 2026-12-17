import sys
import unittest
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from b9_sketch_kit import INK, draw_cursor

class Pointer(unittest.TestCase):
    def test_tip_and_stem(self):
        for scale in (1,2):
            board = Image.new("RGB",(100,100),"white")
            draw_cursor(ImageDraw.Draw(board),10,10,ss=scale)
            for x,y in [(10,10),(22,35)]:
                self.assertEqual(board.getpixel((x*scale,y*scale)),INK)
    def test_resize_uses_the_handle_as_its_centre(self):
        for mode,dx,dy in [("stretch_ew",11,0),("stretch_ns",0,11),("stretch_nwse",8,8),("stretch_nesw",8,-8)]:
            board=Image.new("RGB",(100,100),"white")
            draw_cursor(ImageDraw.Draw(board),25,25,mode,ss=2)
            for s in (-2,0,2):
                self.assertEqual(board.getpixel((50+s*dx,50+s*dy)),INK)

    def test_white_core_and_dark_contour_survive_crossing_ink(self):
        for scale in (1, 2, 3):
            for bg in ("white", INK):
                board = Image.new("RGB", (64*scale, 64*scale), bg)
                draw_cursor(ImageDraw.Draw(board), 10, 10, ss=scale)
                self.assertEqual(board.getpixel((17*scale, 23*scale)), (255,255,255))
                self.assertEqual(board.getpixel((10*scale, 25*scale)), INK)
                self.assertEqual(board.getpixel((10*scale, 10*scale)), INK)

    def test_all_eight_handles_are_readable_over_an_object(self):
        from b9_sketch_kit import draw_handles, HANDLE_INK
        for scale in (1, 2):
            board = Image.new("RGB", (152*scale, 152*scale), INK)
            draw_handles(ImageDraw.Draw(board), (16, 16, 120, 120), ss=scale)
            for x in (16, 76, 136):
                for y in (16, 76, 136):
                    if (x, y) == (76, 76):
                        self.assertEqual(board.getpixel((x*scale, y*scale)), INK)
                        continue
                    self.assertEqual(board.getpixel((x*scale, y*scale)), (255,255,255))
                    self.assertEqual(board.getpixel(((x+5)*scale, y*scale)), HANDLE_INK)
