from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from b6_production import probe_indices, framing_review


class FramingTest(unittest.TestCase):
    def test_cut_sides_event_neighbors_and_ends(self):
        shots = [{'start': 0}, {'start': 1.01}, {'start': 2.1}]
        self.assertEqual(probe_indices(shots, '0,1.50,1.50,2.995', 90),
                         [0, 1, 30, 31, 44, 45, 46, 62, 63, 88, 89])
        for value in [None, '', 'nan', '3', '-.01', '1,']:
            with self.assertRaises(ValueError):
                probe_indices(shots, value, 90)

    def test_wrist_on_its_own_even_when_upper_arm_fully_out_of_frame(self):
        arm = dict(wrist_in_frame=True, root_in_frame=False, limb_id='actor:arm:left')
        result = SimpleNamespace(qa=dict(arms=[arm]))
        self.assertEqual(framing_review(result), [['wrist_without_shoulder', 'actor:arm:left']])
        arm['root_in_frame'] = True
        self.assertEqual(framing_review(result), [])

    def test_caption_in_front_of_head_hand_foot_or_prop(self):
        mask = np.zeros((40, 60), dtype=np.uint8)
        mask[20, 36] = 255
        actor = dict(actor_id='actor', head_screen_bounds=(32, 12, 45, 25))
        parts = ['actor:arm:left:hand', 'actor:leg:left:foot', 'prop:box']
        result = SimpleNamespace(qa=dict(actors=[actor], arms=[]),
                                 part_masks={name: mask for name in parts})
        self.assertEqual(framing_review(result, (0, 0, 30, 20)), [])
        self.assertEqual(framing_review(result, (20, 18, 52, 23)),
                         [['caption_near_head', 'actor']] + [['caption_near_action', name] for name in parts])

