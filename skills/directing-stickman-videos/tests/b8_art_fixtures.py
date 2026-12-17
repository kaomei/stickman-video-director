"""Synthetic receipt fixtures exercise plumbing only. No service calls or approvals."""
import hashlib
import json
import pathlib
import shutil

from PIL import Image
import b8_art_source as art

ROOT = pathlib.Path(__file__).resolve().parents[1]


def refs(base, plan):
    family = 'references/b8/character-style-board.jpg'
    if not (base / family).exists():
        (base / family).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / 'assets/b8/approved-midas-r3-v1/character-style-board.jpg', base / family)
        plan['drawing_family'] = {'references': [family]}
    for n, c in enumerate(plan['characters']):
        ref = c['id'] + '-test-id.png'
        Image.new('RGB', (12, 12), (n, 4, 130)).save(base / ref)
        c['references'] = [ref]


def attach(base, plan, aid, *ids):
    prompt = 'synthetic test, no image tool called: ' + aid
    asset = plan['assets'][aid]
    name = aid + '-test-receipt.json'
    record = {'schema': 'b-image-result-v1', 'tool': 'imagegen', 'result_id': 'TEST-' + aid,
              'style': 'B8', 'asset': 'character', 'prompt': prompt, 'character_ids': list(ids),
              'prompt_sha256': hashlib.sha256(prompt.encode()).hexdigest(),
              'reference_sha256': [art.FAMILY] + [art.record(base, p)['sha256'] for c in plan['characters']
                                   if c['id'] in ids for p in c['references']],
              'references': [{'scope': 'project', 'path': f} for f in
                            ['references/b8/character-style-board.jpg'] + [r for c in plan['characters']
                             if c['id'] in ids for r in c['references']]],
              'output': art.record(base, asset['path'])}
    (base / name).write_text(json.dumps(record))
    asset['art_source'] = art.binding(base, plan, aid, receipt=name)
    return name


def populate(base, plan):
    refs(base, plan)
    for aid, item in plan['assets'].items():
        if item.get('character_id'):
            attach(base, plan, aid, item['character_id'])
        elif any(s.get('proposal_composition_asset') == aid for s in plan['shots']):
            attach(base, plan, aid, *(c['id'] for c in plan['characters']))

