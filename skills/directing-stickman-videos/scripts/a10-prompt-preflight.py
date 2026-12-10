#!/usr/bin/env python3
"""Check that an A10 production prompt includes the approved character text."""

import argparse
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt", type=Path, help="Final prompt text to submit")
    args = parser.parse_args()

    character_path = Path(__file__).resolve().parents[1] / "references" / "a10-character.txt"
    try:
        character = character_path.read_text(encoding="utf-8").strip()
        prompt = args.prompt.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeError) as error:
        parser.exit(1, f"A10 prompt preflight failed: {error}\n")

    if not character or prompt.count(character) != 1:
        parser.exit(
            1,
            f"A10 prompt preflight failed: copy the character sentence from "
            f"{character_path} verbatim, exactly once.\n",
        )
    print("A10 prompt preflight passed.")


if __name__ == "__main__":
    main()
