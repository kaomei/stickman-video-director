"""Regression cases for B8 in-shot continuity, including truncated previews."""
import unittest
import b8_scene as scene
import b8_visual_review as quality


class MotionTest(unittest.TestCase):
    def setUp(self):
        self.plan = dict(fps=60, width=1280, height=720, duration=7, assets={'flame': {'kind': 'prop'}})
        self.layer = dict(id='light', asset='flame', x=451, y=409, keyframes=[
            dict(time=.5, y=409), dict(time=31/60, y=236), dict(time=.9, y=236)])
        self.shot = dict(id='raise', start=5, end=6, layers=[self.layer])
        self.interval = [5.25, 6]

    def test_flow_preserves_waypoints_and_holds(self):
        track = dict(x=0, motion_curve='flow', keyframes=[
            dict(time=1, x=10), dict(time=1.5, x=19), dict(time=2, x=19), dict(time=2.5, x=1)])
        at = lambda t: scene._at(track, t)['x']
        self.assertEqual([at(i) for i in [0,1,1.5,1.75,2,2.5]], [0,10,19,19,19,1])
        self.assertGreater(at(1.001)-at(.999), .015)
        h = 1e-7
        self.assertAlmostEqual((at(1+h)-at(1))/h, (at(1)-at(1-h))/h, places=4)
        self.assertTrue(all(0 <= at(t/100) <= 19 for t in range(251)))
        del track['motion_curve']
        self.assertAlmostEqual(at(.25), 1.5625)

    def test_partial_sample_and_hidden_positions(self):
        flag, = scene.motion_alerts(self.plan, self.shot, self.interval)
        self.assertEqual((flag['frames'], flag['distance_px']), ([15,16],173))
        self.assertFalse(scene.motion_alerts(self.plan, self.shot, [5.52,6]))
        self.layer.update(opacity=0)
        self.assertFalse(scene.motion_alerts(self.plan, self.shot))

    def test_continuous_flight_is_not_a_jump(self):
        self.layer['keyframes'] = [dict(time=.25, x=1300)]
        self.assertFalse(scene.motion_alerts(self.plan, self.shot))

    def test_recompute_even_when_flag_removed(self):
        movie = {'path':'motion.mp4','sha256':'hash'}
        report = quality.template(self.plan, [self.shot], 'sample', self.interval)
        for row in report['items']:
            row.update(status='accepted',reviewer='unit',notes='fixture',evidence=[movie])
        check = lambda: quality.errors(report, self.plan, [self.shot], 'sample', [movie], self.interval)
        row = next(r for r in report['items'] if r['check']=='spatial_motion')
        self.assertTrue(check())
        flags = row.pop('motion_alerts')
        self.assertTrue(check())
        row['motion_alerts'] = flags
        flags[0].update(disposition='intentional',observation='Fixture for an instantaneous substitution.')
        self.assertEqual(check(), [])
        flags[0]['frames'] = [0,1]
        self.assertTrue(check())
