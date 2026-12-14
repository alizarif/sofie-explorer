"""Role disagreement, Tables A28 and A29. The unit is a four-seat board."""
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import ttest_rel
from statsmodels.stats.multitest import multipletests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output"
OUT.mkdir(exist_ok=True)
ROLES = ["CEO", "CFO", "CMO", "COO"]


def load(name):
    x = pd.read_csv(ROOT / "data" / f"role_{name}.csv.gz")
    x["sd"] = x[ROLES].std(axis=1, skipna=False)
    assert x.sd.notna().all()
    return x


def holm(p):
    return multipletests(p, method="holm")[1]


def permutation_tests(study, pairs):
    """Shuffle whole boards within each model rotation, preserving group sizes."""
    holdout = study == "pilot6"
    draws = 4999 if holdout else 9999
    rng = np.random.default_rng({"pilot4": 2026110604, "pilot5": 2026110605,
                                 "pilot6": 20262110}[study])
    groups = {(a, r): g.sd.to_numpy() for (a, r), g in
              pilots[pilots.study == study].groupby(["arm", "rotation"])}
    counts = [len(groups[pairs[0][0], r]) for r in range(4)]

    def bootstrap_draws(repeats):
        # Keep the original random stream for the permutation tests. The
        # study also bootstrapped each arm, including a fifth holdout arm.
        for _ in range(repeats):
            for n in counts:
                rng.integers(n, size=(draws, n))

    bootstrap_draws(5 if holdout else 4)
    p = []
    for treatment, control in pairs:
        if holdout:
            bootstrap_draws(2)
        null, observed = np.zeros(draws), 0
        for rotation, n in enumerate(counts):
            a, b = groups[treatment, rotation], groups[control, rotation]
            assert len(a) == len(b) == n
            weight = n / sum(counts)
            observed += weight * (a.mean() - b.mean())
            shuffled = np.r_[a, b][rng.random((draws, 2*n)).argsort(axis=1)]
            null += weight * (shuffled[:, :n].mean(axis=1) - shuffled[:, n:].mean(axis=1))
        p.append((1 + (np.abs(null) >= abs(observed) - 1e-12).sum()) / (1 + draws))
        if not holdout:
            bootstrap_draws(4)
    return holm(p)


pilots = load("pilots")
summary = pilots.groupby(["study", "arm"]).sd.agg(["size", "mean"])
tests = {}
for study in ["pilot4", "pilot5", "pilot6"]:
    pairs = [("D", "A"), ("D", "C"), ("B", "A")]
    if study == "pilot6":
        pairs = [(f"mixed_{x}_role", f"mixed_{x}_generic") for x in ["scenarios", "causal"]]
    for (t, c), p in zip(pairs, permutation_tests(study, pairs)):
        tests[study, t, c] = p

for study, a, b, c in [("public_rag", "no_rag", "shared_rag", "role_rag"),
                       ("public_skills", "baseline", "common_skill", "role_skill")]:
    x = pilots[pilots.study == study].pivot(index="board_id", columns="arm", values="sd")
    pairs = [(b, a), (c, a), (c, b)]
    adjusted = holm([ttest_rel(x[t], x[k]).pvalue for t, k in pairs])
    for (t, k), p in zip(pairs, adjusted):
        tests[study, t, k] = p

comparisons = [
    ("A", "pilot3", "mixed_generic", "mixed_roles"),
    ("A", "pilot1", "generic_common", "roles_focus"),
    ("A", "pilot1", "generic_private", "roles_private"),
    ("A", "pilot4", "A", "D"),
    ("A", "pilot5", "A", "D"),
    ("A", "pilot6", "mixed_scenarios_generic", "mixed_scenarios_role"),
    ("A", "pilot6", "mixed_causal_generic", "mixed_causal_role"),
    ("B", "pilot3", "sol_generic", "mixed_generic"),
    ("B", "public_rag", "shared_rag", "role_rag"),
    ("B", "public_skills", "baseline", "role_skill"),
]
rows = []
for panel, study, c, t in comparisons:
    n, control = summary.loc[study, c]
    m, treatment = summary.loc[study, t]
    assert n == m
    rows.append([panel, study, c, t, int(n), control, treatment, treatment-control, tests.get((study, t, c))])
columns = ["panel", "study", "control", "treatment", "boards", "control_sd", "treatment_sd", "difference", "holm_p"]
pd.DataFrame(rows, columns=columns).to_csv(OUT / "table_A28.csv", index=False)
rotated = pilots[(pilots.study == "pilot3") & pilots.arm.str.match("mixed_(roles|rotate)")]
rotated.groupby("rotation")[ROLES + ["sd"]].mean().to_csv(OUT / "role_rotation.csv")

# Average over trials before pairing executives and untitled respondents by company.
firms = load("filings").groupby(["ticker", "arm", "prompt_type"]).sd.mean().unstack(["prompt_type", "arm"])
arms = ["no_rag", "shared", "legacy_anchors", "strict_static", "strict_query",
        "strict_hierarchical", "strict_mmr", "strict_structured", "rotated_query"]
a, b = firms.neutral[arms], firms.role[arms]
result = pd.DataFrame({"no_roles": a.mean(), "roles": b.mean(), "difference": (b-a).mean()})
result["holm_p"] = holm(ttest_rel(b, a).pvalue)
other = [arm for arm in arms if arm != "shared"]
result.loc[other, "holm_p_vs_shared_roles"] = holm([ttest_rel(b[k], b.shared).pvalue for k in other])
result.to_csv(OUT / "table_A29.csv")
