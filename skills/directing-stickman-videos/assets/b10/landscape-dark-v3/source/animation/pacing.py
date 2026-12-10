"""One continuous timebase; no source skips or edit-rate changes."""
from story import DURATION


def scene_time(t):
    return min(DURATION,max(0.,t))
