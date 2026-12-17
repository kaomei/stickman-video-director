"""Character source integrity for B8, including the portable runtime.

A local result record is not a provider signature. Bind the saved image pixels,
identity attachments and final bytes before a human looks at the artwork.
"""
import hashlib
import json
from pathlib import Path

from b8_portable import sha_file

# Pinned from the shipping pantheon-manifest.json. Tested against the pack.
SHEETS = {
    "a217957200cc06036825e30e9d29315a3f3948f5ab049cce38f1609719761947": "zeus",
    "757725a80d61df0ba5c46bb16577b55c4a5ff3071563fee2a2858e94ab475920": "zeus",
    "fea3d1be5838e5694a929a943599061d1456905f52a19e659043a2509edf958f": "poseidon",
    "653ff7ea784e5a4012f06b87797786fc6527b59217b15e4d6d7744a0195a4972": "poseidon",
    "567f0a4bed0aac98b02b15e604f8de464628dc7f5ab9f31bedc2a00a288af620": "hades",
    "6ee500ee3e4fad8b4ac0deff02212f4da11cb5b04f6d082eb05ad37939323e4c": "hades",
    "a6cef0b0ce5a24b7a6802c4f4fa16c3152a080f923c00f96499fe08c62c1be3a": "athena",
    "b7239b01f0562d22fe821903ad5cf2c2f99dc02070b7a2b5a79b517ee4b1cfbe": "prometheus"
}
FAMILY = '0cde56fd778bc4fec4063352aeaae7ee8ad98a56d3985cb6659f7fa2d4470183'
# Bundled direction boards may never be filed as generated pixels.
LEGACY_BOARDS = {'12e73ef62653a9375d3405c99b5c6ea22f6b6320586ca21a1f6352e7c36bf2e5'}
BOARDS = {
    '8012ab80f2a7ed27e6b8e0febc7607ff9abd6b447b667022678e4ac0331c7a30',  # assets/b8/midas-replay-v1/backgrounds/court.png
    'b1071cdd85f08ba06dd6137d6ddf4bf7b933d872b0f64387cf2d60b49b77ade8',  # assets/b6/paint/hotel-panorama.png
    'add28a0940ba591573103edf37ab0640346463e336bd424b5cf3d8a136bbb35f',  # assets/b6/paint/paris-panorama.png
    '32c8c880de38f58cf46a9add665f253f0b4dc7aef65df27101695958cd9f6bd1',  # assets/b1/character-acting-reference.png
    '7bb8664e837e44604387f258522fd2251bac5ddf7347ed02297f211dc45ced73',  # assets/b1/approved-2026-10-23-motion-sheet.png
    '6632fb3987b63f53f6eea8588e5c27e8d2531b9fd0b283d01a30e34ab44bda5d',  # assets/b2/approved-style-board.jpg
    '23a4dd6c5d1141bfddacd381525a1d96e82be81b070b2d63acbc58d7a8fe13fa',  # assets/b4/reference-01-motor-room.png
    'ad1cfb7b30d9e1aa44130760781dce91c29febf4e2688a8362b9b5443466ffeb',  # assets/b4/reference-02-rooftop.png
    '364a80b28843e14b55addd3114aed9c113d91a56885d8cd25d46fc964a90fb9e',  # assets/b4/reference-03-driver.png
    '5167ca2b1d904481feb0d6b8590c85c6a5e223dc8e9bca6943d6baf98dbff2d4',  # assets/b4/reference-04-street.png
    '80a33dd11c830525e475ef8d1ffb62c5fd47131b14af01edf59dd1137ff71769',  # assets/b4/reference-05-opposite-rooftop.png
    '8ed070af0f8193a5dbd2697f3c034c103485ba0436934eed36c49467ed24047d',  # assets/b5/reference/0000.png
    '1437e6ac129d6d8dbd38b38b6142a0c2e99552a8913989034a3fc2dbd9b2c7da',  # assets/b6/reference/approved-character-v21b.png
    '5aeadb64bdb0f2c112f6ffb0767c51e4682655ca2a77d39205adc8d4428f06c8',  # assets/b8/olympian-pantheon-v1/olympian-pantheon-board.jpg
    '0cde56fd778bc4fec4063352aeaae7ee8ad98a56d3985cb6659f7fa2d4470183',  # assets/b8/approved-midas-r3-v1/character-style-board.jpg
    '0023dda373e7dbaa72aeee5b3e27d87c81917b85bdebb468f84d276b71ccfed4',  # assets/b8/approved-midas-r3-v1/shot-language-board.jpg
    '1c90f97a773e041cc43d49fbc3c1f61541e20cc0b9d3148c788992cae92e219c',  # assets/b8/approved-midas-r3-v1/contact-sequence-board.jpg
    '0e00cb26c3b070b15d1233fd1d75145c9e4d8406af9ed7a73e5ceaa6eb8e30ca',  # assets/b8/approved-midas-r3-v1/portrait-opening-contact-board.jpg
    'd28bd7e6eec7d09120b4f2294c1c8c92985f5657b3a3436197a0bf59414a85d9',  # assets/b8/approved-midas-r3-v1/portrait-fullbody-board.jpg
    'f54e721711141d980dda20b72b9a67b322ac477369fecda363dabd4bf4829187',  # assets/b8/approved-midas-r3-v1/portrait-arm-direction-board.jpg
}
IMAGE_TOOLS = {'imagegen', 'openai', 'gemini', 'apimart', 'comfyui', 'other_image_model'}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def contained(base, name):
    require(isinstance(name, str) and name.strip(), 'expected a project file path')
    rel = Path(name)
    require(not rel.is_absolute() and '..' not in rel.parts, 'unsafe project path ' + name)
    file = base.resolve()
    for part in rel.parts:
        file = file / part
        require(not file.is_symlink(), 'symlink not allowed in art evidence ' + name)
    require(file.is_file() and file.resolve().is_relative_to(base.resolve()), 'missing source ' + name)
    return file


def record(base, name):
    return {'path': name, 'sha256': sha_file(contained(base, name))}


def checked(base, item):
    require(isinstance(item, dict), 'expected saved image or result record')
    file = contained(base, item.get('path'))
    require(sha_file(file) == item.get('sha256'), 'missing or changed source ' + item['path'])
    return file


def image(file):
    from PIL import Image
    with Image.open(file) as im:
        require(im.format in ('PNG', 'JPEG', 'WEBP') and not getattr(im, 'is_animated', False),
                'expected one real PNG, JPEG or WebP image')
        im.load()
        return im.convert('RGBA')


def compare_pixels(raw, final, crop, *, single_pose=False):
    """Allow exact reuse, lossless crop and alpha removal, never redrawing."""
    from PIL import ImageChops
    source = image(raw)
    if crop is not None:
        require(isinstance(crop, list) and len(crop) == 4 and all(type(v) is int for v in crop),
                'crop needs left top right bottom')
        a, b, c, d = crop
        require(0 <= a < c <= source.width and 0 <= b < d <= source.height, 'invalid crop')
        if single_pose:
            require((c-a, d-b) != source.size, 'select one pose, not a re-encoded whole sheet')
        source = source.crop(tuple(crop))
    target = image(final)
    require(source.size == target.size, 'size differs from source or crop; scale at staging time')
    alpha = target.getchannel('A')
    require(alpha.getbbox() and not ImageChops.subtract(alpha, source.getchannel('A')).getbbox(),
            'empty image or added opaque pixels')
    diff = ImageChops.difference(source.convert('RGB'), target.convert('RGB'))
    diff.paste((0, 0, 0), mask=alpha.point(lambda a: 0 if a else 255))
    require(not diff.getbbox(), 'visible pixels differ from the actual image result; no code redraw')


def check_asset(base, plan, aid, cast):
    asset = plan['assets'][aid]
    source = asset.get('art_source')
    require(isinstance(source, dict), 'missing art_source; use bind-art with a saved image result or approved sheet crop')
    require(source.get('asset_sha256') == asset.get('sha256'), 'art_source is stale for this asset')
    final = checked(base, asset)
    people = {c['id']: c for c in plan.get('characters', [])}
    require(cast and set(cast) <= set(people), 'missing or unknown character identity')
    refs = {}
    for cid in cast:
        refs[cid] = set()
        for f in people[cid].get('references', []):
            ref = contained(base, f)
            digest = sha_file(ref)
            if digest not in SHEETS:
                require(digest not in BOARDS | LEGACY_BOARDS, 'identity must be a separate drawing, not a style board')
                image(ref)
            refs[cid].add(digest)
        require(refs[cid] and FAMILY not in refs[cid], 'attach a separate identity sheet for ' + cid)
        if cid in SHEETS.values():
            require(any(SHEETS.get(h) == cid for h in refs[cid]), 'missing approved Olympian identity sheet for ' + cid)
        require(all(SHEETS.get(h, cid) == cid for h in refs[cid]), 'wrong approved character sheet for ' + cid)
    if source.get('mode') == 'approved_sheet':
        original = checked(base, source.get('sheet'))
        digest = source['sheet']['sha256']
        require(len(cast) == 1 and SHEETS.get(digest) in cast and digest in refs[cast[0]],
                'expected an exact approved sheet belonging to this character')
        require(source.get('crop') is not None and asset['sha256'] != digest,
                'select a single whole figure, never the entire sheet')
    else:
        require(source.get('mode') == 'image_model', 'code, prompts and unsupported sources cannot supply B8 people')
        receipt = json.loads(checked(base, source.get('receipt')).read_text(encoding='utf-8'))
        require(isinstance(receipt, dict) and receipt.get('schema') == 'b-image-result-v1'
                and receipt.get('style') == 'B8' and receipt.get('asset') == 'character',
                'expected B8 character result, not a plan, plate or prompt')
        require(receipt.get('tool') in IMAGE_TOOLS and isinstance(receipt.get('result_id'), str)
                and receipt['result_id'].strip(), 'missing image tool and result identifier')
        prompt = receipt.get('prompt')
        require(isinstance(prompt, str) and prompt.strip()
                and hashlib.sha256(prompt.encode()).hexdigest() == receipt.get('prompt_sha256'), 'prompt changed')
        require(isinstance(receipt.get('character_ids'), list) and sorted(receipt['character_ids']) == sorted(cast), 'wrong cast in image result')
        hashes = receipt.get('reference_sha256')
        attachments = receipt.get('references')
        require(isinstance(hashes, list) and isinstance(attachments, list)
                and len(hashes) == len(attachments), 'incomplete attachment record')
        for item, digest in zip(attachments, hashes):
            if item.get('scope') == 'project':
                checked(base, {'path': item.get('path'), 'sha256': digest})
            else:
                # The portable runtime does not require the original installation.
                # Match installed references against the actual local copies below.
                require(item.get('scope') == 'skill' and digest in {FAMILY} | set(SHEETS)
                        and str(item.get('path', '')).startswith('assets/b8/'),
                        'unrecognized installed character reference')
        attached = set(hashes)
        family = {sha_file(contained(base, f)) for f in plan['drawing_family']['references']}
        require(FAMILY in attached & family, 'missing approved shared character drawing')
        for cid, hashes in refs.items():
            if cid in SHEETS.values():
                require(any(SHEETS.get(h) == cid for h in hashes & attached), 'attach the approved sheet for ' + cid)
            require(hashes & attached, 'missing or changed attached identity for ' + cid)
        require(all(SHEETS.get(h) in cast for h in attached if h in SHEETS), 'unrelated cast reference')
        require(attached <= family.union(*refs.values()), 'unbound attachment; add actual references to the project')
        original = checked(base, receipt.get('output'))
        require(receipt['output']['sha256'] not in attached | set(SHEETS) | BOARDS | LEGACY_BOARDS,
                'a reference sheet cannot stand in for an image result')
    compare_pixels(original, final, source.get('crop'), single_pose=source['mode'] == 'approved_sheet')


def binding(base, plan, aid, receipt=None, sheet=None, crop=None):
    """Return a checked binding without writing anything or approving its visuals."""
    require(bool(receipt) != bool(sheet), 'choose exactly one --receipt or --sheet')
    asset = plan['assets'][aid]
    source = {'mode': 'image_model' if receipt else 'approved_sheet', 'asset_sha256': asset['sha256'],
              'receipt' if receipt else 'sheet': record(base, receipt or sheet)}
    if crop is not None:
        source['crop'] = crop
    candidate = dict(plan, assets={**plan['assets'], aid: dict(asset, art_source=source)})
    scopes = [shot['characters'] for shot in plan['shots'] if shot.get('proposal_composition_asset') == aid]
    if asset.get('character_id') and (not scopes or asset.get('kind') == 'cel'):
        scopes.append([asset['character_id']])
    require(scopes, 'link asset to a visible proposal cast or set its character_id first')
    for cast in scopes:
        check_asset(base, candidate, aid, cast)
    return source


def errors(plan, base, shots=None, *, production=False, require_board=False, boards_only=False):
    """Infer coverage from cast AND usage, including state swaps and disguised plates."""
    problems, cache = [], {}
    assets = plan.get('assets', {})

    def inspect(sid, aid, ids):
        try:
            key = (aid, tuple(sorted(ids)))
            if key not in cache:
                check_asset(base, plan, aid, ids)
                cache[key] = True
        except (KeyError, ValueError, TypeError, OSError, AttributeError) as e:
            problems.append(f'{sid}/{aid}: B8 character source: {e}')

    for shot in plan.get('shots', []) if shots is None else shots:
        sid = shot.get('id')
        cast = shot.get('characters')
        if not isinstance(cast, list) or any(not isinstance(c, str) or not c for c in cast):
            problems.append(f'{sid}: list visible characters explicitly, [] for an empty scene')
            continue
        if len(cast) != len(set(cast)):
            problems.append(f'{sid}: repeated character identity in this shot')
        board = shot.get('proposal_composition_asset')
        if board is not None and not isinstance(board, str):
            problems.append(f'{sid}: proposal composition must identify an asset')
            continue
        if not board and require_board:
            problems.append(f'{sid}: proposal composition drawing required before approval')
        if board:
            drawing = assets.get(board) or {}
            cid = drawing.get('character_id')
            if cid and cid not in cast:
                problems.append(f'{sid}/{board}: undeclared proposal character {cid}')
            if cast or cid or drawing.get('kind') == 'cel' or drawing.get('art_source'):
                inspect(sid, board, cast)
        # A proposal may precede accurate poses. Never show an unverified cast
        # cel as a key pose, even if it was tagged as background or prop.
        if boards_only:
            continue
        used = set()
        for layer in shot.get('layers', []):
            used.add(layer.get('asset'))
            used.update(s.get('asset') for s in layer.get('states', []))
            used.update((layer.get('material') or {}).get(k) for k in ('asset', 'mask'))
        keys = shot.get('keypose_assets', [])
        keys = {x for x in keys if isinstance(x, str)} if isinstance(keys, list) else set()
        visible = set()
        for aid in sorted(v for v in used | keys if isinstance(v, str)):
            if not production and aid == board and aid not in used:
                continue
            item = assets.get(aid) or {}
            cid = item.get('character_id')
            if not (cid or item.get('kind') == 'cel' or item.get('art_source')
                    or (cast and aid in keys)):
                continue
            if cid not in cast or item.get('kind') != 'cel' or item.get('whole_pose') is not True or item.get('proposal_only'):
                problems.append(f'{sid}/{aid}: use a whole_pose cel of the declared cast, never a board, prop or background')
                continue
            if aid in used:
                visible.add(cid)
            inspect(sid, aid, [cid])
        if production and set(cast) - visible:
            problems.append(f'{sid}: missing whole-pose layers for {sorted(set(cast) - visible)}')
    return problems

