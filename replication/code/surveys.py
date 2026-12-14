"""Information treatments (Table 7) and the large cross-section (8, A42, A18–19)."""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats
from statsmodels.stats.multitest import multipletests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output"
OUT.mkdir(exist_ok=True)
ROLES = ["CEO", "CFO", "CMO", "COO"]
SERIES = ["Generic", *ROLES, "Role mean"]


def treatments():
    x = pd.read_csv(ROOT / "data/treatments.csv.gz")
    assert len(x) == x.firm_id.nunique() == 3000
    rows = []
    for h in ["1yr", "5yr"]:
        x["prior"] = x["pre_forecast_" + h]
        x["posterior"] = x["post_forecast_" + h]
        x["revision"] = x.posterior - x.prior
        control = x.loc[x.treatment_arm == "control", "revision"]
        for arm in x.treatment_arm.value_counts().index:
            g = x[x.treatment_arm == arm]
            row = dict(horizon=h, arm=arm, n=len(g), prior=g.prior.mean(), prior_sd=g.prior.std(),
                       posterior=g.posterior.mean(), posterior_sd=g.posterior.std(), revision=g.revision.mean())
            if arm != "control":
                row["ate"] = g.revision.mean() - control.mean()
                row["p"] = stats.ttest_ind(g.revision, control, equal_var=False).pvalue
            if h == "1yr":
                row["revision_gap"] = (g.revision - (g.post_forecast_5yr - g.pre_forecast_5yr)).mean()
            rows.append(row)
    pd.DataFrame(rows).to_csv(OUT / "table_7.csv", index=False)


def inference(x):
    # All five answers move together when resampling state-industry-size cells.
    key = x.state.str[:2] + "|" + x.naics + "|" + x["size"].str[:2]
    groups = x.groupby(key)
    counts = groups.size()
    sums = groups[SERIES].sum()
    squares = x[SERIES].pow(2).groupby(key).sum()
    g = len(counts)
    rng = np.random.default_rng(20261115)
    boot = []
    for _ in range(20):
        w = rng.multinomial(g, np.full(g, 1/g), size=100)
        n = np.einsum("ij,j->i", w, counts)[:, None]
        total = np.einsum("ij,jk->ik", w, sums)
        total_sq = np.einsum("ij,jk->ik", w, squares)
        sd = np.sqrt((total_sq - total**2 / n) / (n - 1))
        boot.append(sd[:, 1:] - sd[:, :1])
    ci = np.quantile(np.vstack(boot), [.025, .975], axis=0).T
    result = pd.DataFrame(ci, index=SERIES[1:], columns=["sd_gap_low", "sd_gap_high"])
    for role in ROLES:
        diff = x[role] - x.Generic
        residual = diff.groupby(key).sum() - counts * diff.mean()
        se = np.sqrt(g/(g-1) * (residual**2).sum()) / len(x)
        result.loc[role, "mean_gap"] = diff.mean()
        result.loc[role, "cluster_se"] = se
        result.loc[role, "p"] = 2 * stats.t.sf(abs(diff.mean() / se), g-1)
    result.loc[ROLES, "holm_p"] = multipletests(result.loc[ROLES, "p"], method="holm")[1]
    result.to_csv(OUT / "profile_inference.csv", index_label="respondent")


def profiles():
    x = pd.read_csv(ROOT / "data/profiles.csv.gz", dtype={"naics": str})
    assert len(x) == x.firm_id.nunique() == 63956
    x["Role mean"] = x[ROLES].mean(axis=1)
    x["role_sd"] = x[ROLES].std(axis=1)
    states = ["Alabama", "Florida", "Georgia", "Louisiana", "Mississippi", "Tennessee"]
    samples = {"United States": x, "Six states": x[x.state.str[3:].isin(states)],
               "Three states": x[x.state.str[3:].isin(states[:3])]}
    assert [len(g) for g in samples.values()] == [63956, 10041, 7801]
    summaries = {}
    for region, g in samples.items():
        tab = g[SERIES].agg(["mean", "std"]).T
        tab["sd_relative_to_generic"] = tab["std"] / g.Generic.std()
        tab.loc["Within-profile role SD", "mean"] = g.role_sd.mean()
        tab["n"] = len(g)
        summaries[region] = tab
    summaries["United States"].to_csv(OUT / "table_8.csv", index_label="respondent")
    panel = pd.concat(summaries, names=["region", "respondent"])
    panel[["n", "mean", "std"]].to_csv(OUT / "table_A42.csv")
    inference(x)

    colors = ["#4c5969", "#2475ab", "#b45122", "#228277", "#7d489d", "#965b76"]
    plt.rcParams.update({"font.family": "serif", "axes.spines.top": False, "axes.spines.right": False})
    fig, (a, b) = plt.subplots(1, 2, figsize=(10, 3.7), layout="constrained")
    grid = np.round(np.arange(2.5, 3.51, .1), 1)
    for role, col in zip(SERIES[:-1], colors):
        share = x[role].value_counts(normalize=True).reindex(grid, fill_value=0)
        a.plot(grid, share*100, "o-", color=col, label=role, ms=3)
    a.set(title="A. Across profiles", xlabel="One-year CPI forecast (%)", ylabel="Responses (%)")
    a.legend(frameon=False, fontsize=8)
    b.hist(x.role_sd, bins=np.linspace(0, .5, 26), weights=np.full(len(x), 100/len(x)),
           color=colors[1], edgecolor="white", linewidth=.5)
    b.set(title="B. Within profiles", xlabel="SD across four roles (pp)", ylabel="Profiles (%)")
    fig.savefig(OUT / "figure_A18.pdf")
    plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(9, 4))
    for ax, col, title, unit in zip(axes, ["mean", "std"], ["A. Mean forecast", "B. Cross-profile SD"],
                                     ["Percent", "Percentage points"]):
        for role, color in zip(SERIES, colors):
            ax.plot(list(samples), [s.loc[role, col] for s in summaries.values()], "o-",
                    color=color, label=role, ms=4)
        ax.set(title=title, ylabel=unit)
        ax.grid(axis="y", alpha=.2)
    fig.legend(*axes[0].get_legend_handles_labels(), loc="lower center", ncol=6, frameon=False)
    fig.tight_layout(rect=(0, .09, 1, 1))
    fig.savefig(OUT / "figure_A19.pdf")
    plt.close(fig)


if __name__ == "__main__":
    treatments()
    profiles()
