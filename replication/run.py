"""Reproduce the empirical tables and figures from the saved data."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent
for analysis in ["boards", "memory", "narratives", "surveys", "history", "roles"]:
    print(f"Running {analysis}…", flush=True)
    subprocess.run([sys.executable, root / "code" / f"{analysis}.py"], check=True)

out = root / "output"
tables = [*range(1, 9), *(f"A{i}" for i in range(1, 43) if i not in (1, 3, 4))]
figures = [*range(1, 5), *(f"A{i}" for i in range(1, 20) if i != 4)]
for file in [f"table_{i}.csv" for i in tables] + [f"figure_{i}.pdf" for i in figures]:
    if not (out / file).stat().st_size:
        raise ValueError(f"Empty result: {file}")
print(f"Saved {len(tables)} tables and {len(figures)} figures in {out}")
