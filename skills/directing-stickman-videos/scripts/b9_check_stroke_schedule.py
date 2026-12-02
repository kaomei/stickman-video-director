#!/usr/bin/env python3
"""Check declared B9 growing-path concurrency; never an aesthetic/video approval.

Input: [{scene, gid, start, end, ...}, ...] or {"strokes": [...]}.
Each entry is ONE growing path. Intervals are half-open [start, end).
Exit 0 = no scheduled overlap, 1 = overlap, 2 = invalid input.
"""
import argparse
import json
import math
from pathlib import Path
import sys


def check_schedule(data):
    strokes = data.get('strokes') if isinstance(data, dict) else data
    if not isinstance(strokes, list) or not strokes:
        raise ValueError('Expected a nonempty strokes list; no absent/empty schedule pass')
    scenes = {}
    for i, row in enumerate(strokes):
        if not isinstance(row, dict):
            raise ValueError('Stroke %d must be an object' % i)
        for key in ('scene', 'gid', 'start', 'end'):
            if key not in row:
                raise ValueError('Stroke %d lacks %s' % (i, key))
        if isinstance(row['scene'], bool) or not isinstance(row['scene'], (str, int)):
            raise ValueError('Stroke %d scene must be a string or integer' % i)
        if not isinstance(row['gid'], str) or not row['gid'].strip():
            raise ValueError('Stroke %d must name its owner in gid' % i)
        a, b = row['start'], row['end']
        if any(isinstance(t, bool) or not isinstance(t, (int, float)) or not math.isfinite(t) for t in (a, b)) or b <= a:
            raise ValueError('Stroke %d needs finite start < end' % i)
        # Row indices remain unique even when an optional supplied id repeats.
        key = (type(row['scene']).__name__, row['scene'])
        scene = scenes.setdefault(key, {'scene': row['scene'], 'events': {}})
        scene['events'].setdefault(a, {'start': [], 'end': []})['start'].append(i)
        scene['events'].setdefault(b, {'start': [], 'end': []})['end'].append(i)
    overlaps = []
    peak = 1
    for scene in scenes.values():
        active = set()
        events = scene['events']
        times = sorted(events)
        for k, t in enumerate(times[:-1]):
            active.difference_update(events[t]['end'])
            active.update(events[t]['start'])
            end = times[k+1]
            peak = max(peak, len(active))
            if len(active) > 1:
                overlaps.append({'scene': scene['scene'], 'interval_seconds': [t, end],
                                 'stroke_indices': sorted(active),
                                 'owners': [strokes[j]['gid'] for j in sorted(active)]})
    return {'status': 'fail' if overlaps else 'pass', 'stroke_count': len(strokes),
            'scene_count': len(scenes), 'peak_simultaneous_writing': peak,
            'overlap_seconds_per_scene_summed': sum(b-a for o in overlaps for a,b in [o['interval_seconds']]),
            'overlap_intervals': overlaps,
            'scope': 'Declared real-path writing intervals only; no rendered-video, drag or perceptual-rhythm approval.'}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('schedule', type=Path)
    ap.add_argument('--report', type=Path)
    args = ap.parse_args()
    try:
        report = check_schedule(json.loads(args.schedule.read_text()))
    except (OSError, ValueError, TypeError) as exc:
        print('Invalid schedule: '+str(exc), file=sys.stderr)
        return 2
    report['input'] = str(args.schedule.resolve())
    if args.report:
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
    compact = {k:v for k,v in report.items() if k != 'overlap_intervals'}
    compact['overlap_interval_count'] = len(report['overlap_intervals'])
    compact['first_overlaps'] = report['overlap_intervals'][:8]
    print(json.dumps(compact, ensure_ascii=False, indent=2))
    return 1 if report['status'] == 'fail' else 0


if __name__ == '__main__':
    sys.exit(main())
