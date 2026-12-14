"""Reproduce narrative statistics from annotations and stored text-model outputs."""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import t
from statsmodels.stats.multitest import multipletests

root = Path(__file__).resolve().parents[1]
out = root / "output"
out.mkdir(exist_ok=True)
data = pd.read_csv(root / "data/narratives.csv.gz")
terms = pd.read_csv(root / "data/narratives_terms.csv.gz")
fits = pd.read_csv(root / "data/narratives_fits.csv.gz")
original = data[data.run == "original"]
scores = ["sentiment", "uncertainty", "confidence", "causal_complexity"]
# Order of the original full topic names, used to break ties in Figure A12.
topics = ["Pandemic/demand", "CPI dynamics", "Consensus/sentiment", "Fed/interest rates",
          "Moderation/outlook", "Supply/input costs"]


def table(number, frame):
    frame.to_csv(out / f"table_{number}.csv", float_format="%.10g")


def matrix(measure):
    return fits[fits.measure == measure].pivot(index="group", columns="item", values="value")


# Table 6 and Tables A16–A22. Historical scores are unchanged, including one
# missing complexity score, complexity values of 0 and 6, and a confidence of 5.
panel = original.groupby("role").agg({"sentiment": ["mean", "std"], "uncertainty": ["mean", "std"],
                                     "confidence": "mean", "causal_complexity": "mean"})
panel.columns = ["_".join(c) for c in panel.columns]
table(6, matrix("role_cosine").rename_axis("role").add_prefix("cosine_").join(panel))
by_metric = original.melt(id_vars="role", value_vars=scores, var_name="metric")
table("A16", by_metric.groupby(["role", "metric"], sort=False).value.agg(
    ["count", "mean", "std", "min", "median", "max"]).sort_index(level="role", sort_remaining=False))
tfidf = terms[terms.method == "tfidf"].set_index(["role", "rank"])[["term", "score"]]
table("A17", tfidf.assign(unique_to_role=~tfidf.term.duplicated(keep=False)))
shares = pd.crosstab([data.run, data.role], data.topic, normalize="index")[topics] * 100
mix = shares.loc["original"].copy()
mix.loc["All roles"] = 100 * original.topic.value_counts(normalize=True)
table("A18", mix)
# The paper highlights selected phrases, not the top three by rank.
phrases = terms[terms.method == "keybert"].set_index(["role", "rank"])
chosen = {"CEO": [1, 3, 6], "CFO": [2, 4, 7], "CMO": [3, 5, 9], "COO": [4, 12, 13]}
table("A19", phrases.loc[[(r, i) for r in chosen for i in chosen[r]], ["term", "score"]])
table("A20", original.groupby(["question", "role"]).sentiment.mean().unstack())
table("A21", original.groupby("industry")[scores[:3]].mean())
table("A22", matrix("question_cosine").rename_axis("question"))

# A23–A24. Compare titles only and full repeat within the same firm, wave,
# question and role. Holm adjusts over the full family, including unprinted rows.
fresh = data[data.run != "original"].set_index(["role", "wave", "firm", "question", "run"])
features = pd.concat([fresh[scores], 100 * pd.get_dummies(fresh.topic, dtype=float)], axis=1)
repeat, titles = [features.xs(run, level="run").sort_index() for run in ["repeat", "titles"]]
assert repeat.index.is_unique and repeat.index.equals(titles.index)
changes = (titles - repeat).groupby(["role", "wave"]).mean()


def contrasts(columns):
    rows = []
    for role, waves in changes.groupby(level="role"):
        for feature in columns:
            y = waves[feature].to_numpy()
            n = len(y)
            z = y - y.mean()
            # Newey–West with three lags and finite-sample correction.
            meat = z @ z + sum(2 * (1 - k / 4) * (z[k:] @ z[:-k]) for k in (1, 2, 3))
            se = np.sqrt(meat / (n * (n - 1)))
            p = 2 * t.sf(abs(y.mean() / se), n - 1)
            rows.append([role, feature, repeat.loc[role, feature].mean(),
                         titles.loc[role, feature].mean(), y.mean(), se, p])
    result = pd.DataFrame(rows, columns=["role", "feature", "repeat", "titles", "difference", "se", "p"])
    result["p_holm"] = multipletests(result.p, method="holm")[1]
    return result.set_index(["role", "feature"])


table("A23", contrasts(topics))
table("A24", contrasts(scores))
# JS distances use the full repeat as reference. VADER entries are means.
table("A25", pd.concat([matrix(m).add_prefix(m + "_") for m in ["LDA", "NMF", "LSA", "VADER"]],
                        axis=1).rename_axis("role"))

# Figure A12. Each firm-question contributes one vote to its wave.
counts = original.groupby(["wave", "firm", "question", "topic"]).size().unstack()[topics]
winner = counts.idxmax(axis=1)
path = pd.crosstab(winner.index.get_level_values("wave"), winner).rename_axis("wave")
path.to_csv(out / "figure_A12.csv")
order = [topics[i] for i in [1, 5, 3, 0, 2, 4]]
colors = ["#09346a", "#62a8d7", "#226fb2", "#124f86", "#308fc1", "#494949"]
plt.rcParams.update({"font.family": "serif", "font.size": 10})
fig, axes = plt.subplots(2, 3, figsize=(10, 5.8), sharex=True, sharey=True, layout="constrained")
x = np.arange(len(path))
for ax, name, color in zip(axes.flat, order, colors):
    ax.axvspan(path.index.get_loc(2021.3) - .5, path.index.get_loc(2023.4) + .5, color=".93")
    ax.plot(x, path, color=".81", lw=.9)
    ax.plot(x, path[name], color=color, lw=2.3)
    ax.set(title=name, ylim=(-10, 600), yticks=[0, 200, 400, 600])
    ax.set_xticks([path.index.get_loc(v) for v in [2020.1, 2022.1, 2024.1]], ["2020", "2022", "2024"])
for ax in axes[:, 0]:
    ax.set_ylabel("Cells")
fig.savefig(out / "figure_A12.pdf")
plt.close(fig)

# Figure A13. One topic per explanation, within each run and role.
shares.to_csv(out / "figure_A13.csv", float_format="%.8g")
fig, axes = plt.subplots(3, 1, figsize=(8, 8), sharex=True)
for ax, (run, title) in zip(axes, [("original", "Original"), ("repeat", "Full repeat"),
                                   ("titles", "Titles only")]):
    block = shares.loc[run]
    start = np.zeros(len(block))
    for name, color in zip(order, colors):
        values = block[name].to_numpy()
        bars = ax.barh(block.index, values, left=start, color=color, label=name)
        ink = "black" if name in ["Supply/input costs", "Consensus/sentiment"] else "white"
        ax.bar_label(bars, [f"{v:.1f}" if v >= 15 else "" for v in values],
                     label_type="center", color=ink, fontsize=9)
        start += values
    ax.set_title(title, loc="left")
    ax.invert_yaxis()
    ax.set_xlim(0, 100)
    ax.spines[["top", "right"]].set_visible(False)
axes[-1].set_xlabel("Share of explanations (%)")
axes[0].legend(ncol=3, loc="lower center", bbox_to_anchor=(.5, 1.14), frameon=False, fontsize=9)
fig.tight_layout()
fig.savefig(out / "figure_A13.pdf")
plt.close(fig)
