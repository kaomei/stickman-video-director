"""Negative and positive source cases only. No image service or real approvals."""
import json
import pathlib
import shutil
import unittest
from PIL import Image
import b8_workflow_test as wf
import b8_art_source as art
import b8_workflow as flow
import b8_portable
import b8_scene

ROOT = pathlib.Path(__file__).resolve().parents[1]
GODS = ROOT / 'assets/b8/olympian-pantheon-v1'


class CharacterSourceTest(unittest.TestCase):
    def setUp(self):
        f = wf.WorkflowTest()
        self.addCleanup(f.doCleanups)
        f.setUp()
        self.f, self.base, self.d, self.p = f, f.base, f.d, f.p

    def test_pins_match_installed_references(self):
        for item in flow.read(GODS / 'pantheon-manifest.json')['files']:
            digest = art.sha_file(GODS / item['path'])
            self.assertEqual(digest, item['sha256'])
            if 'character_id' in item:
                self.assertEqual(art.SHEETS[digest], item['character_id'])
            else:
                self.assertIn(digest, art.BOARDS)
        profiles = flow.read(ROOT / 'references/b-style-profiles.json')
        self.assertEqual(art.BOARDS, {a['sha256'] for p in profiles.values() for a in p.get('artwork', [])})

    def test_board_as_background_old_positive_record_cannot_override_missing_source(self):
        report = flow.make_boards(self.p, self.d, 'proposal')['review_manifest']
        self.f.review_fixture(report)
        self.assertTrue(flow.review_report(self.p, self.d, report)['ok'])
        old = (self.base / 'checkpoint.json').read_bytes()
        del self.d['assets']['board']['art_source']
        result = flow.review_report(self.p, self.d, report)
        self.assertFalse(result['ok'])
        self.assertTrue(any('s1/board' in err and 'missing art_source' in err for err in result['errors']))
        for op in (lambda: flow.make_boards(self.p, self.d, 'proposal'),
                   lambda: flow.approve(self.p, self.d, 'proposal', report, 'TEST ONLY')):
            with self.assertRaisesRegex(ValueError, 'missing art_source'):
                op()
        self.assertEqual(old, (self.base / 'checkpoint.json').read_bytes())

    def test_real_review_requires_both_cast_and_shot_specific_observations(self):
        report = flow.make_boards(self.p, self.d, 'proposal')['review_manifest']
        for what in ('no comparison', 'generic pass', 'no side by side'):
            self.f.review_fixture(report)
            data = flow.read(report)
            row = next(r for r in data['quality_review']['items'] if 'compare_cast' in r)
            if what == 'no comparison':
                del row['compare_cast']
            elif what == 'generic pass':
                row['compare_cast']['guardian']['shoulders_arms_and_hands'] = '通过'
            else:
                row['evidence'] = [a for a in row['evidence'] if 'cast-style-board.' not in a['path']]
            flow.write(report, data)
            with self.subTest(what=what):
                self.assertFalse(flow.review_report(self.p, self.d, report)['ok'])

    def test_receipt_change_invalidates_approval(self):
        self.f.approve('proposal')
        self.assertTrue(flow.approval_ok(self.p, self.d, 'proposal', self.d['shots'])[0])
        receipt = self.base / self.d['assets']['board']['art_source']['receipt']['path']
        receipt.write_bytes(receipt.read_bytes() + b'\n')
        self.assertFalse(flow.approval_ok(self.p, self.d, 'proposal', self.d['shots'])[0])

    def test_hidden_state_and_lower_level_entry_points(self):
        self.d['assets']['bad'] = dict(self.d['assets']['guardian'])
        del self.d['assets']['bad']['art_source']
        self.d['shots'][0]['layers'][2]['states'] = [{'time': 0, 'asset': 'bad'}]
        failures = art.errors(self.d, self.base, production=True)
        self.assertEqual(len(failures), 1)
        self.assertIn('s1/bad', failures[0])
        del self.d['shots'][0]['layers'][2]['states']
        del self.d['assets']['messenger']['art_source']
        flow.write(self.p, self.d)
        output = self.base / 'invalid.mp4'
        delivery = self.base.parent / 'delivery'
        with self.assertRaisesRegex(ValueError, 'missing art_source'):
            b8_scene.render(self.p, output)
        with self.assertRaisesRegex(ValueError, 'missing art_source'):
            b8_portable.deliver(self.p, delivery)
        self.assertFalse(output.exists() or delivery.exists())

    def test_board_cannot_be_used_as_finished_pose(self):
        self.d['shots'][0]['layers'][1]['asset'] = 'board'
        self.assertTrue(any('whole_pose' in e for e in art.errors(self.d, self.base, production=True)))
        self.d['assets']['guardian']['proposal_only'] = True
        self.assertTrue(any('guardian: use a whole_pose' in e for e in art.errors(self.d, self.base, production=True)))

    def test_plate_or_wrong_identity_in_receipt_cannot_supply_person(self):
        for key, value in [('character_ids', ['guardian']), ('style', 'B4'), ('asset', 'plate'),
                           ('tool', 'canvas'), ('references', []), ('prompt', 'changed'), ('result_id', '')]:
            trial = flow.read(self.base / 'messenger-test-receipt.json')
            trial[key] = value
            flow.write(self.base / 'changed.json', trial)
            with self.subTest(key=key), self.assertRaises(ValueError):
                art.binding(self.base, self.d, 'messenger', receipt='changed.json')
        with self.assertRaisesRegex(ValueError, 'unsafe'):
            art.binding(self.base, self.d, 'messenger', receipt='../original.json')

    def test_alpha_removal_allowed_but_no_ink_or_new_opaque_pixels(self):
        a, b = self.base / 'source.png', self.base / 'target.png'
        im = Image.new('RGBA', (12, 12), (141, 81, 95, 255))
        im.putpixel((0, 0), (1, 1, 1, 0))
        im.save(a)
        im.putpixel((1, 1), (0, 0, 0, 0))
        im.save(b)
        art.compare_pixels(a, b, None)
        im.putpixel((8, 9), (1, 1, 1, 255))
        im.save(b)
        with self.assertRaisesRegex(ValueError, 'visible pixels'):
            art.compare_pixels(a, b, None)
        with self.assertRaisesRegex(ValueError, 'opaque'):
            art.compare_pixels(b, a, None)

    def test_matching_approved_pose_crop_only(self):
        for name in ['poseidon-states-sheet.jpg', 'zeus-palace-sheet.jpg']:
            shutil.copyfile(GODS / name, self.base / name)
        pos, zeus = 'poseidon-states-sheet.jpg', 'zeus-palace-sheet.jpg'
        self.d['characters'].append({'id': 'poseidon', 'references': [pos]})
        asset = self.d['assets']['P'] = {'path': 'pose.png', 'character_id': 'poseidon'}
        def fixture(rect):
            with Image.open(self.base / pos) as sheet:
                sheet.crop(rect).save(self.base / 'pose.png')
            asset['sha256'] = art.sha_file(self.base / 'pose.png')
        def bind(sheet, rect):
            return art.binding(self.base, self.d, 'P', sheet=sheet, crop=rect)
        half = [0, 0, 887, 887]
        fixture(half)
        self.assertEqual(bind(pos, half)['mode'], 'approved_sheet')
        with self.assertRaisesRegex(ValueError, 'belonging'):
            bind(zeus, half)
        with self.assertRaisesRegex(ValueError, 'visible pixels'):
            bind(pos, [887, 0, 1774, 887])
        whole = [0, 0, 1774, 887]
        fixture(whole)
        with self.assertRaisesRegex(ValueError, 'whole sheet'):
            bind(pos, whole)
        self.d['characters'][-1]['references'] = [zeus]
        with self.assertRaisesRegex(ValueError, 'identity sheet'):
            bind(zeus, half)

