#!/bin/bash
# Generates the owl cast + Sheru #2 assets (realistic 3D). Run from sheru-challan/. Stops early on quota.
G=../../.claude/skills/desi-stickman-shorts/scripts/gen-image.mjs
set -a; . ../../.env; set +a
ST="High-quality realistic 3D animated render, soft studio lighting, detailed feathers. The background must be ONE completely flat, uniform, pure bright green colour (#00FF00) everywhere, no gradient, no floor, no shadow. No text, no badges with writing."
O=../_cast/owl
g(){ [ -s "$2" ] && return 0; node $G --prompt "$1" ${3:+--ref $3} --out $2 --w 768 --h 768 --seed 4242 | grep -q QUOTA && exit 2; [ -s "$2" ]; }
g "FULL BODY of a strict OWL traffic police officer in realistic 3D animated style: a realistic owl head with brown and cream feathers, big serious yellow eyes, small round glasses, a white peaked police cap, a dark blue uniform with a bright yellow reflective vest, black boots, holding a ticket book, standing straight, front view. $ST" $O/full.jpg
g "TIGHT close-up portrait of exactly the same character as in image 1 (owl traffic officer: owl head, round glasses, white peaked cap, dark blue uniform, yellow reflective vest): head and upper chest fill the frame, front view, looking at the camera, stern, beak CLOSED. $ST" $O/master.jpg $O/full.jpg
S="Exactly the same image as image 1, the same owl face, glasses, cap, uniform, position, size, lighting and framing; ONLY the beak changes:"
g "$S beak slightly open mid-word. $ST" $O/m_half.jpg $O/master.jpg
g "$S beak wide open speaking firmly. $ST" $O/m_open.jpg $O/master.jpg
g "$S beak open in a small round shape. $ST" $O/m_oo.jpg $O/master.jpg
g "$S and the big eyes are closed in a slow blink, beak closed. $ST" $O/blink.jpg $O/master.jpg
out=$(node $G --batch assets.json); echo "$out"; echo "$out" | grep -q QUOTA && exit 2
echo ALL_DONE
