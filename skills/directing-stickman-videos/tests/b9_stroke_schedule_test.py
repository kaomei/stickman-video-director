#!/usr/bin/env python3
"""Installed B9 writing gate regressions; no rendered-video approval implied."""
import importlib.util
from pathlib import Path
import unittest
spec=importlib.util.spec_from_file_location('b9_schedule',Path(__file__).resolve().parents[1]/'scripts/b9_check_stroke_schedule.py')
b9=importlib.util.module_from_spec(spec);spec.loader.exec_module(b9)
def row(start=0,end=1,scene=1,gid='a'):
    return dict(start=start,end=end,scene=scene,gid=gid)
class StrokeSchedule(unittest.TestCase):
    def test_sequential_touching_endpoints_pass(self):
        self.assertEqual(b9.check_schedule([row(),row(1,2,gid='b')])['status'],'pass')
    def test_parallel_real_paths_fail_even_with_same_owner(self):
        self.assertEqual(b9.check_schedule([row(),row(.5,2)])['status'],'fail')
    def test_per_scene_time_is_independent(self):
        self.assertEqual(b9.check_schedule([row(),row(scene=2)])['status'],'pass')
    def test_empty_or_missing_schedule_cannot_pass(self):
        for value in [[],{}, {'strokes':[]}]:
            with self.assertRaises(ValueError):b9.check_schedule(value)
    def test_invalid_timing_is_rejected(self):
        for value in [row(1,1),row(True,2),row(float('nan'),2),row(2,1)]:
            with self.assertRaises(ValueError):b9.check_schedule([value])
    def test_missing_owner_is_rejected(self):
        with self.assertRaises(ValueError):b9.check_schedule([row(gid='')])
if __name__=='__main__':unittest.main()
