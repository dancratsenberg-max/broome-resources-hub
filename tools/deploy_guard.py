"""Refuse any production deploy that would wipe part of a live Hub.

A Pages deploy REPLACES the whole site with exactly the folder uploaded.
So before a production deploy we check the folder is a whole site:
  - index.html is there
  - functions/ is there (sign-in, Ask, translate, navigator live in it;
    deploying without it switches them off)
  - at least MIN_FILES files (a partial tree can't sneak through)
Usage: python tools/deploy_guard.py sites/tioga
"""
import pathlib, sys

MIN_FILES = 500

def main(folder: str) -> int:
    root = pathlib.Path(folder)
    problems = []
    if not root.is_dir():
        problems.append(f"{root} does not exist")
    else:
        if not (root / "index.html").is_file():
            problems.append("index.html missing")
        if not (root / "functions").is_dir():
            problems.append("functions/ missing: this deploy would switch off sign-in, Ask and translate")
        n = sum(1 for p in root.rglob("*") if p.is_file())
        if n < MIN_FILES:
            problems.append(f"only {n} files (need at least {MIN_FILES}): looks like a partial tree")
    if problems:
        for p in problems:
            print(f"::error::DEPLOY BLOCKED for {root}: {p}")
        return 1
    print(f"Guard passed for {root}")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
