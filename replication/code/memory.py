"""Generic forecasts with own history, survey benchmarks, or both."""
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.dates as mdates

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output"
OUT.mkdir(exist_ok=True)
BASE = ["E0", "E1", "E2", "E3"]
LABEL = {"E0": "No history", "E1": "Own forecasts", "E2": "SoFIE means",
         "E3": "SoFIE means + SD", "E3p": "Explicit SD focus", "E4": "Both histories"}
COLOR = dict(E0="#777777", E1="#B2183A", E2="#003A70", E3="#4F94CD", E3p="#16866B", E4="#7A3E9D")


def save(number, rows):
    pd.DataFrame(rows).to_csv(OUT / f"table_{number}.csv", index=False, float_format="%.10g")


def rmse(e):
    return np.sqrt((e**2).mean())


def waves(data, by_model=False):
    keys = (["model"] if by_model else []) + ["question", "experiment", "wave"]
    w = data.groupby(keys, as_index=False).agg(
        mean=("forecast", "mean"), sd=("forecast", "std"),
        sofie_mean=("sofie_mean", "first"), sofie_sd=("sofie_sd", "first"))
    w["gap"] = w["mean"] - w.sofie_mean
    return w


def accuracy(data, w):
    # Pair by firm only for the matched E2 and E3 experiments.
    n = data.groupby(["experiment", "question", "wave"]).size().groupby(level=0).max()
    save("A6", [dict(experiment=e, information=LABEL[e], firms=n[e],
                     history="none" if e == "E0" else "all earlier waves of this question")
                for e in BASE])
    rows = []
    for (q, e), g in data.groupby(["question", "experiment"]):
        errors = g.forecast - g.sofie_mean
        gaps = w.loc[(w.question == q) & (w.experiment == e), "gap"]
        t, p = stats.ttest_1samp(gaps, 0)
        rows.append(dict(question=q, experiment=e, n=errors.count(), waves=len(gaps),
                         mean=g.forecast.mean(), rmse=rmse(errors), mae=errors.abs().mean(),
                         bias=errors.mean(), bias_t=t, bias_p=p, wave_mae=gaps.abs().mean(),
                         **{f"pct_within_{v}": 100*(gaps.abs() <= v).mean()
                            for v in [0.1, 0.25, 0.5, 1.0]}))
    all_rows = pd.DataFrame(rows)
    core = all_rows[all_rows.experiment.isin(BASE)]
    accuracy_cols = ["question", "experiment", "n", "waves", "rmse", "mae", "bias", "bias_t", "bias_p"]
    save("5", core[accuracy_cols].drop(columns="mae"))
    save("A7", core[accuracy_cols])
    match_cols = [c for c in core if c.startswith("pct_within")]
    save("A13", core[["question", "experiment", "waves", "wave_mae", *match_cols]])
    both = all_rows[(all_rows.question == "Q1") & all_rows.experiment.isin(["E1", "E2", "E4"])]
    save("A12", both[["experiment", "mean", "bias", "rmse", "wave_mae", "pct_within_0.5", "pct_within_0.1"]])

    pairs = data[data.experiment.isin(["E2", "E3"])].pivot(
        index=["question", "wave", "firm"], columns="experiment", values="forecast")
    rows = []
    for q, g in pairs.groupby(level="question"):
        a = core[core.question == q].set_index("experiment")[["rmse", "mae", "bias"]]
        t, p = stats.ttest_rel(g.E2, g.E3)
        rows.append(dict(question=q, pairs=len(g), **a.loc["E2"].add_suffix("_E2"),
                         **a.loc["E3"].add_suffix("_E3"), delta_rmse=a.rmse.E2-a.rmse.E3,
                         delta_bias=a.bias.E2-a.bias.E3, paired_t=t, p=p))
    save("A8", rows)


def dm(loss_difference):
    """Diebold–Mariano test with the study's Bartlett lag rule and paired covariances."""
    d = loss_difference.to_numpy()
    lags = int(np.ceil(len(d)**(1/3)))
    var = np.var(d)
    for k in range(1, lags+1):
        var += 2*(1-k/(lags+1))*np.cov(d[k:], d[:-k], ddof=0)[0, 1]
    z = d.mean()/np.sqrt(var/len(d))
    return z, 2*stats.norm.sf(abs(z))


def signed_rank(d):
    # Reproduce the original Wilcoxon convention. Use exact probabilities for
    # small samples without zeros. With zeros, use the normal approximation
    # even for the short Q2A series, so that its p-value is only approximate.
    if len(d) <= 50 and (d != 0).all():
        return stats.wilcoxon(d, method="exact")
    nonzero = d[d != 0].to_numpy()
    ranks = stats.rankdata(abs(nonzero))
    total = abs(ranks @ np.sign(nonzero))
    return (ranks.sum()-total)/2, 2*stats.norm.sf(total/np.linalg.norm(ranks))


def disagreement(data, w):
    paired = w[w.experiment.isin(["E3", "E3p"])].pivot(
        index=["question", "wave"], columns="experiment", values=["gap", "sd", "sofie_sd"])
    tests, welch, spread = [], [], []
    for q, g in paired.groupby(level="question"):
        a, b = g.gap.E3, g.gap.E3p
        t, p = stats.ttest_rel(a, b)
        sq, ps = dm(a**2-b**2)
        ab, pa = dm(a.abs()-b.abs())
        tests.append(dict(question=q, waves=len(g), rmse_E3=rmse(a), rmse_E3p=rmse(b),
                          bias_E3=a.mean(), bias_E3p=b.mean(), paired_t=t, paired_p=p,
                          dm_squared=sq, p_squared=ps, dm_absolute=ab, p_absolute=pa))
    save("A9", tests)

    # Welch tests are undefined for two waves with no dispersion in either group.
    for q, g in list(paired.groupby(level="question")) + [("All", paired)]:
        x = data if q == "All" else data[data.question == q]
        ps = []
        for _, h in x.groupby(["question", "wave"]):
            s = h.groupby("experiment").forecast
            a, b = s.get_group("E3"), s.get_group("E3p")
            if a.nunique() > 1 or b.nunique() > 1:
                ps.append(stats.ttest_ind_from_stats(a.mean(), a.std(), len(a), b.mean(),
                                                    b.std(), len(b), equal_var=False).pvalue)
        hits = {f"n_{v}": (np.array(ps) < v).sum() for v in [0.10, 0.05, 0.01]}
        welch.append(dict(question=q, waves=len(ps), **hits,
                          **{k.replace("n_", "pct_"): 100*v/len(ps) for k, v in hits.items()}))
        a, b, s = g.sd.E3, g.sd.E3p, g.sofie_sd.E3
        t, p = stats.ttest_rel(b, a)
        u, pu = signed_rank(b-a)
        spread.append(dict(question=q, waves=len(g), sd_E3=a.mean(), sd_E3p=b.mean(),
                           sofie_sd=s.mean(), calibration_E3=(a/s).mean(), calibration_E3p=(b/s).mean(),
                           ratio=(b/a.where(a > 0)).mean(), paired_t=t, paired_p=p, wilcoxon=u, wilcoxon_p=pu))
    save("A10", welch)
    save("A11", spread)


def extension(data):
    pool = waves(data)
    individual = waves(data[data.question == "Q1"], by_model=True)
    full = pd.concat([individual, pool.assign(model="Eight models")])
    save("A14", full.groupby(["model", "question", "experiment"], as_index=False).agg(
        wave_rmse=("gap", rmse), mean_sd=("sd", "mean")))

    # Each model has 50 respondents. Divide each developer's share equally
    # across its models and use the weighted sample variance correction.
    rows = []
    for e, g in data[data.question == "Q1"].groupby("experiment"):
        families = g.model.str.split("/").str[0]
        counts = g.model.groupby(families).transform("nunique")
        schemes = {"Original six": ~g.model.isin(["qwen/qwen3-235b-a22b-2507", "openai/gpt-6.1-sol"]),
                   "Eight models": pd.Series(1, index=g.index), "Equal families": 1/counts}
        for name, weight in schemes.items():
            wt = weight / weight.groupby(g.wave).transform("sum")
            mean = (wt*g.forecast).groupby(g.wave).transform("sum")
            var = (wt*(g.forecast-mean)**2).groupby(g.wave).sum() / (1-(wt**2).groupby(g.wave).sum())
            gap = (mean-g.sofie_mean).groupby(g.wave).first()
            rows.append(dict(experiment=e, weighting=name, wave_rmse=rmse(gap), mean_sd=np.sqrt(var).mean()))
    save("A15", rows)
    return pool


def plot(w, numbers, panels, columns=1):
    rows = len(panels)//columns
    fig, axes = plt.subplots(rows, columns, figsize=(5.4*columns+1, 2.8*rows+0.6), squeeze=False)
    legend = {}
    for ax, (q, series, measure, title) in zip(axes.flat, panels):
        show_band = measure == "band"
        key = "mean" if show_band else measure
        if key == "gap":
            ax.axhspan(-0.5, 0.5, color="#e5eef5")
            ax.axhline(0, color="black", lw=1, ls="--")
        else:
            ax.axvspan(pd.Timestamp("2021-07-01"), pd.Timestamp("2024-01-01"), color=".94")
        for e in ["SoFIE"] + series:
            reference = e == "SoFIE"
            if reference and key == "gap":
                continue
            g = w[(w.question == q) & (w.experiment == (series[0] if reference else e))]
            dates = pd.PeriodIndex(g.wave.astype(str).str.replace(".", "Q", regex=False), freq="Q").to_timestamp()
            prefix = "sofie_" if reference else ""
            y, sd = g[prefix + key].to_numpy(), g[prefix + "sd"].to_numpy()
            color = "black" if reference else COLOR[e]
            if show_band:
                ax.fill_between(dates, y-sd, y+sd, color=color, alpha=0.1)
            label = e if reference else f"{e} {LABEL[e]}"
            legend[label], = ax.plot(dates, y, "--" if reference else "-", color=color, lw=1.6)
        ax.set_title(title, fontsize=11)
        ax.set_ylabel("Percent" if key == "mean" else "Percentage points", fontsize=9)
        ax.xaxis.set_major_locator(mdates.YearLocator(2))
        ax.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
        ax.grid(axis="y", alpha=0.2)
        ax.spines[["top", "right"]].set_visible(False)
    fig.legend(legend.values(), legend.keys(), loc="lower center", ncol=3, frameon=False, fontsize=8)
    fig.tight_layout(rect=(0, 0.55/fig.get_figheight(), 1, 1))
    for num in numbers:
        fig.savefig(OUT / f"figure_{num}.pdf", metadata={"CreationDate": None})
    plt.close(fig)


def figures(w, pool):
    for num, series in [("3", BASE+["E4"]), ("A5", BASE), ("A8", ["E3", "E3p"])]:
        key, title = ("gap", "Deviation from SoFIE") if num == "A8" else ("mean", "One-year CPI forecast")
        plot(w, [num], [("Q1", series, key, title), ("Q1", series, "sd", "Cross-firm disagreement")])
    titles = ["Perceived Fed target", "Perceived past CPI", "Five-year CPI forecast", "Probability CPI exceeds 5%"]
    plot(w, ["4", "A6"], [("Q2"+letter, BASE, "band", t) for letter, t in zip("ABCD", titles)], 2)
    for num, series in [("A7", BASE[1:]), ("A9", ["E1", "E3", "E3p"])]:
        plot(w, [num], [("Q1", series, "sd", "Disagreement on one-year CPI")])
    plot(w, ["A10"], [("Q1", ["E1", "E2", "E4"], "band", "One-year CPI forecast")])
    plot(pool, ["A11"], [("Q1", [e], "band", LABEL[e]) for e in ["E0", "E1", "E2", "E4"]], 2)


if __name__ == "__main__":
    # E0 in the original experiment is the Generic column of the baseline run.
    data = ROOT / "data"
    survey = pd.read_csv(data / "boards_benchmarks.csv.gz",
                         usecols=["wave", "question", "sofie_mean", "sofie_sd"]).dropna(subset=["wave"])
    base = pd.read_csv(data / "boards.csv.gz", usecols=["model", "wave", "question", "firm", "Generic"])
    e0 = base[base.model == "gpt-4o-mini"].drop(columns="model").rename(columns={"Generic": "forecast"})
    original = pd.concat([e0.assign(experiment="E0"), pd.read_csv(data / "memory.csv.gz")], ignore_index=True)
    original = original.merge(survey, on=["question", "wave"], validate="many_to_one")
    w = waves(original)
    accuracy(original, w)
    disagreement(original, w)
    models = pd.read_csv(data / "memory_models.csv.gz")
    pool = extension(models.merge(survey, on=["question", "wave"], validate="many_to_one"))
    figures(w, pool)
