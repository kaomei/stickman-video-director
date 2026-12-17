"""Recorded B8 visual-review gates; never an automated anatomy or aesthetic test."""
import pathlib

VERSION = 2


def scope(plan, shots):
    assets = set()
    cast = {str(cid) for shot in shots for cid in shot.get('characters', [])}
    for shot in shots:
        assets.update(shot.get('keypose_assets', []))
        for layer in shot.get('layers', []):
            assets.add(layer.get('asset'))
            assets.update(state.get('asset') for state in layer.get('states', []))
            assets.update((layer.get('material') or {}).get(k) for k in ('asset', 'mask'))
    assets.discard(None)
    cast.update(str(plan.get('assets', {}).get(a, {}).get('character_id')) for a in assets
                if plan.get('assets', {}).get(a, {}).get('character_id'))
    return sorted(cast), sorted(a for a in assets if plan.get('assets', {}).get(a, {}).get('character_id'))


def template(plan, shots, stage, interval=None):
    portrait = plan['height'] > plan['width']
    criteria = {
        'cast_style': 'Compare all visible identities with the shared B8 cast board: contours, head/body proportions, face/hand simplification, skin and costume continuity.',
        'composition': ('Native 9:16 composition; ' if portrait else 'Authored landscape composition; ') + 'honor the intended full-body/detail framing throughout the path. Full-body shots include crown/head to feet; intentional close-ups keep contact/result readable and caption-safe.',
        'arm_direction': 'Check character-relative left/right, natural wrist/elbow return to the body, grip/thumb direction, sleeve/skin and occlusion across contact and cuts; explain when no arm is visible.',
        'spatial_motion': (
            'Inspect actual encoded motion and stops: common camera/ground registration, feet and shadows, '
            'hand-object support and motivated background movement. Inspect the largest in-shot step and the approach, release and settle at 1x, then frame-step each alert. Check whether the camera reveals new information and the registered target reacts after arrival. Reject unintended patch edges around the feet, '
            'overlays hiding foot contact and supports out of perspective. Record the affected time. A stable hold is valid.'
        ),
        'shot_language': (
            'Record this shot’s time range, what changes for the viewer, and how the framing, cut or camera '
            'makes that change readable. Check that the final beat visibly resolves the setup before settling. '
            'Reject idle reframing, filler walking, cutout seams and stretched limbs.'
        ),
        'causal_readability': (
            'Watch the entire encoded film at normal speed with sound muted. Record the times and visible evidence '
            'for the setup, decisive contact and first visible change at the source in the same shot, and the payoff. '
            'If an effect travels, track its direction or landmark and show the target reacting only after it arrives. '
            'Reject a hidden contact, premature reaction or missing link supplied by narration.'
        ),
    }
    cast, assets = scope(plan, shots)
    rows = [{'check': 'cast_style', 'shot_id': '__cast__', 'character_ids': cast, 'asset_ids': assets}]
    for shot in shots:
        for check in ['composition', 'shot_language'] + (['arm_direction'] if stage != 'proposal' else []) + (['spatial_motion'] if stage in ('sample', 'film') else []):
            row = {'check': check, 'shot_id': str(shot['id'])}
            if check == 'composition' and shot.get('characters') and stage in ('proposal','keyposes'):
                row['compare_cast'] = {cid: {'silhouette_and_proportions': '', 'shoulders_arms_and_hands': ''}
                                       for cid in shot['characters']}
            rows.append(row)
    if stage in ('sample', 'film'):
        from b8_scene import motion_alerts
        index = {str(s['id']): s for s in shots}
        for row in rows:
            if row['check'] == 'spatial_motion':
                flags = motion_alerts(plan, index[row['shot_id']], interval)
                if flags:
                    row['motion_alerts'] = [dict(a, disposition='pending', observation='') for a in flags]
    if stage == 'film':
        rows.append({'check': 'causal_readability', 'shot_id': '__film__'})
    for row in rows:
        row.update(status='pending', reviewer='', notes='', evidence=[], criteria=criteria[row['check']])
    return {'version': VERSION, 'stage': stage, 'width': plan['width'], 'height': plan['height'],
            'scope': 'Recorded human/agent visual inspection only; encoding does not fill these checks or grant user acceptance.', 'items': rows}


def errors(review, plan, shots, stage, artifacts, interval=None):
    """Artifacts are verified by the caller. Evidence must bind to those exact bytes."""
    if not isinstance(review, dict) or review.get('version') != VERSION:
        return ['Missing/current-version quality_review required; export and inspect this stage']
    if (review.get('stage'), review.get('width'), review.get('height')) != (stage, plan['width'], plan['height']):
        return ['quality_review stage or authored dimensions mismatch']
    rows = review.get('items')
    if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
        return ['quality_review.items must contain review records']
    allowed = {(a.get('path'), a.get('sha256')) for a in artifacts if isinstance(a, dict)}
    required = template(plan, shots, stage, interval)['items']
    result = []
    for expected in required:
        key = (expected['check'], expected['shot_id'])
        found = [r for r in rows if (r.get('check'), r.get('shot_id')) == key]
        label = '/'.join(key)
        if len(found) != 1:
            result.append(label + ': missing/duplicate quality review'); continue
        row = found[0]
        for flag in expected.get('motion_alerts', []):
            candidates = row.get('motion_alerts')
            matches = [a for a in candidates if isinstance(a, dict) and
                       all(a.get(k) == flag[k] for k in ('layer','frames','at','distance_px'))] if isinstance(candidates, list) else []
            if (len(matches) != 1 or matches[0].get('disposition') != 'intentional'
                    or not isinstance(matches[0].get('observation'), str) or not matches[0]['observation'].strip()):
                result.append(f"{label}: inspect {flag['layer']} frames {flag['frames']} "
                              f"at {flag['at']}s ({flag['distance_px']}px). Repair unmotivated jumps "
                              "or document the intentional motion in the encoded pair.")
        if 'compare_cast' in expected:
            compared = row.get('compare_cast')
            for cid, fields in expected['compare_cast'].items():
                observations = compared.get(cid) if isinstance(compared, dict) else None
                if not isinstance(observations, dict) or any(not isinstance(observations.get(k), str)
                        or observations[k].strip().lower() in ('', 'ok', 'pass', 'accepted', 'n/a', '通过') for k in fields):
                    result.append(label + ': compare actual silhouette, shoulders and arms with the identity sheet for ' + cid)
            pictures = {pathlib.Path(str(e.get('path'))).name for e in (row.get('evidence') or []) if isinstance(e,dict)}
            board = 'director-board.jpg' if stage == 'proposal' else 'keypose-board.jpg'
            if not {board, 'cast-style-board.jpg'} <= pictures:
                result.append(label + ': include the current cast-style-board and ' + board)
        if key[0] == 'cast_style':
            for field in ('character_ids', 'asset_ids'):
                if not isinstance(row.get(field), list) or not set(expected[field]).issubset(set(row[field])):
                    result.append(label + ': missing cast/pose coverage: ' + field)
        if row.get('status') == 'not_applicable' and not (key[0] == 'arm_direction' or (key[0] == 'cast_style' and not expected['character_ids'])):
            result.append(label + ': this check must be inspected, not marked N/A')
        if row.get('status') not in ('accepted', 'not_applicable'):
            result.append(label + ': pending or failed visual review')
        for field in ('reviewer', 'notes'):
            if not isinstance(row.get(field), str) or not row[field].strip():
                result.append(label + ': actual ' + field + ' required')
        evidence = row.get('evidence')
        if not isinstance(evidence, list) or not evidence:
            result.append(label + ': bound visual evidence required'); continue
        valid = []
        for item in evidence:
            if not isinstance(item, dict) or (item.get('path'), item.get('sha256')) not in allowed:
                result.append(label + ': evidence absent from current report artifacts'); continue
            if pathlib.Path(item['path']).suffix.lower() not in ('.png', '.jpg', '.jpeg', '.webp', '.mp4', '.mov'):
                result.append(label + ': evidence must show actual pictures'); continue
            valid.append(item)
        if stage in ('sample', 'film') and key[0] != 'cast_style' and not any(pathlib.Path(e['path']).suffix.lower() in ('.mp4', '.mov') for e in valid):
            result.append(label + ': actual encoded video evidence required')
    return result


def known_failures(report):
    """Do not hide explicit failures behind otherwise complete checklist records."""
    failures = {'failed', 'fail', 'rejected', 'blocked'}
    result = []
    for field in ('visual_review', 'actual_listening', 'user_acceptance', 'approval'):
        value = report.get(field)
        if isinstance(value, dict): value = value.get('status')
        if isinstance(value, str) and value.lower() in failures:
            result.append(field + ': explicitly failed/rejected')
    technical = report.get('technical')
    if isinstance(technical, dict):
        if technical.get('ok') is False or str(technical.get('status', '')).lower() in failures or str(technical.get('visual_acceptance', '')).lower() in failures:
            result.append('technical: explicit failed result')
    return result
