"""Sample *one* source of pose truth for capture, foley and an on-screen replay."""
from math import isfinite

def capture(times, pose_at, fps):
    if not isfinite(fps) or fps <= 0:
        raise ValueError("Invalid frame rate")
    shots = []
    for t in times:
        if not isfinite(t) or t < 0:
            raise ValueError("Invalid exposure time")
        frame = round(t * fps)
        if shots and frame <= shots[-1]["frame"]:
            raise ValueError("Exposure frames must be distinct and ordered")
        shots.append({"frame": frame, "t": frame/fps, "pose": pose_at(frame/fps)})
    if not shots:
        raise ValueError("Empty exposure track")
    return shots

def verify(shots, printed_poses, sound_times, fps):
    if [a["pose"] for a in shots] != list(printed_poses):
        raise ValueError("Printed reaction differs from the shutter pose")
    if len(shots) != len(sound_times) or any(not isfinite(t) or abs(t - a["t"]) > 1/fps + 1e-8 for a,t in zip(shots, sound_times)):
        raise ValueError("Sound drift at exposure")

