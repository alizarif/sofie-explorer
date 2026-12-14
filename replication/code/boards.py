"""Role forecasts, Chairman synthesis, and robustness across runs."""
from itertools import combinations
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.formula.api as smf
from statsmodels.stats.multitest import multipletests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output"
OUT.mkdir(exist_ok=True)
ROLES = ["CEO", "CFO", "CMO", "COO"]
KEY = ["question", "wave"]
BASE = "gpt-4o-mini"
REPEAT, TITLES = BASE + "-repeat", BASE + "-titles"


def read(suffix=""):
    return pd.read_csv(ROOT / "data" / f"boards{suffix}.csv.gz")


def save(number, rows):
    pd.DataFrame(rows).to_csv(OUT / f"table_{number}.csv", index=False)


def rmse(errors):
    return np.sqrt((errors**2).mean())


def baseline(base, waves):
    firms = base.drop_duplicates("firm")
    save("A2", pd.crosstab(firms.industry, firms["size"], margins=True).reset_index())
    respondents = ROLES + ["Executive", "Chairman", "Generic"]
    pooled = base.melt(id_vars="question", value_vars=respondents, var_name="respondent")
    save(2, pooled.groupby(["question", "respondent"]).value.agg(["mean", "std"]).reset_index())

    comparison, tests, dispersion, ranks = [], [], [], []
    for q, x in base.groupby("question"):
        w = waves.loc[q]
        # Level statistics pool firms. Accuracy and paired tests weight each wave equally.
        for period, first in [("post-cutoff", 2023.4), ("full", 2018.2)]:
            s = x[x.wave >= first]
            a = w.loc[first:]
            errors = a.Chairman - a.sofie_mean
            human = s.wave.map(a.sofie_mean)
            comparison.append(dict(question=q, period=period, n=s.Chairman.count(), waves=len(a),
                                   chairman_mean=s.Chairman.mean(), chairman_sd=s.Chairman.std(),
                                   sofie_mean=human.mean(), sofie_sd=human.std(),
                                   bias=errors.mean(), rmse=rmse(errors),
                                   corr=a.Chairman.corr(a.sofie_mean) if len(a) >= 3 else np.nan))
        tests.append(dict(question=q, corr=w.Chairman.corr(w.sofie_mean), bias=errors.mean(),
                          p_bias=stats.ttest_rel(w.Chairman, w.sofie_mean).pvalue,
                          mae=errors.abs().mean(), rmse=rmse(errors),
                          chair_minus_generic=(w.Chairman - w.Generic).mean(),
                          p_generic=stats.ttest_rel(w.Chairman, w.Generic).pvalue))
        for lo, hi in [(2018.2, 2021.2), (2021.3, 2023.4), (2024.1, 2026.1)]:
            a = w.loc[lo:hi]
            cols = ["role_sd", "CEO_sd", "Chairman_sd", "Generic_sd", "sofie_sd"]
            dispersion.append(dict(question=q, start=lo, end=hi, waves=len(a), **a[cols].mean()))

        groups = [x[r].dropna() for r in ROLES]
        h, p = stats.kruskal(*groups)
        ranks.append((q, "Kruskal-Wallis", "all", h, p))
        for r, s in combinations(ROLES, 2):
            u, p = stats.mannwhitneyu(x[r].dropna(), x[s].dropna(), alternative="two-sided")
            ranks.append((q, "Mann-Whitney", f"{r} vs {s}", u, p))
    save(1, comparison)
    save(4, dispersion)
    save("A27", pd.DataFrame(ranks, columns=["question", "test", "roles", "statistic", "p"]))
    save("A35", tests)


def fit(x, terms):
    return smf.ols("Chairman ~ " + " + ".join(terms), x).fit(
        cov_type="cluster", cov_kwds={"groups": x.wave, "use_correction": True}, use_t=False)


def regressions(all_runs, base):
    controls = ["C(wave)", "C(industry)", "C(size)"]
    for number, (q, x) in enumerate(base.groupby("question"), 30):
        x = x.dropna(subset=ROLES + ["Chairman"])
        weights = []
        for k in range(4):
            model = fit(x, ROLES + controls[:k])
            for role in ROLES:
                weights.append(dict(question=q, specification=k+1, role=role,
                                    coefficient=model.params[role], se=model.bse[role],
                                    p=model.pvalues[role], weight_sum=model.params[ROLES].sum(),
                                    r2=model.rsquared, n=int(model.nobs)))
        save(f"A{number}", weights)

    # Basic Metals and large are the reference categories. All regressions include wave FE.
    rows = []
    q1 = all_runs[all_runs.question == "Q1"].dropna(subset=["Chairman"])
    for name, x in q1.groupby("model", sort=False):
        for window, data in [("matched", x[x.wave <= 2021.3]), ("full", x)]:
            for spec in ["size", "industry", "both"] if name == BASE else ["both"]:
                fields = ["size", "industry"] if spec == "both" else [spec]
                model = fit(data, ["C(wave)"] + [f"C({v})" for v in fields])
                for term, b in model.params.items():
                    if term.startswith(("C(industry)", "C(size)")):
                        label = term.split("[T.")[1][:-1]
                        if term.startswith("C(size)"):
                            label = label.capitalize()
                        rows.append(dict(model=name, window=window, spec=spec, effect=label,
                                         coefficient=b, se=model.bse[term], p=model.pvalues[term],
                                         n=int(model.nobs), r2=model.rsquared))
    estimates = pd.DataFrame(rows)
    # Published estimates are reference data. Only the simulated panels are refitted.
    ref = read("_candia")
    published = ref.rename(columns={"candia_coef": "coefficient", "candia_se": "se",
                                    "candia_stars": "stars"}).drop(columns="candia_sign")
    published = published.assign(model="SoFIE (published)", window="matched")
    panel = estimates[estimates.model == BASE].copy()
    panel["stars"] = np.select([panel.p < a for a in (.01, .05, .1)], ["***", "**", "*"], "")
    save("A36", pd.concat([panel, published], ignore_index=True))
    joint = estimates[estimates.spec == "both"]
    save("A40", joint[~joint.model.isin([REPEAT, TITLES]) &
                      joint.effect.isin(["Small", "Financial Intermediation"])])
    # Published Candia et al. (2024) signs include Small, printed as -0.000.
    reference = ref[ref.spec == "both"].drop(columns=["spec", "n", "r2"])
    match = joint.merge(reference, on="effect", validate="many_to_one")
    match["sign"] = np.sign(match.coefficient)
    match["stars"] = np.select([match.p < a for a in (.01, .05, .1)], ["***", "**", "*"], "")
    match["same_sign"] = match.sign == match.candia_sign
    match["same_sign_and_status"] = match.same_sign & ((match.p < .1) == match.candia_stars.notna())
    for col in ["same_sign", "same_sign_and_status"]:
        match[col + "_count"] = match.groupby(["model", "window"])[col].transform("sum")
    save(3, match)


def trial_summaries():
    """Aggregate trials within firm first, then weight firms equally."""
    raw = read("_trials").sort_values(KEY + ["firm", "trial"])
    assert raw.groupby(KEY + ["firm"]).trial.nunique().eq(10).all()
    result = []
    for question, group in raw.groupby("question"):
        # A17 needs every seat for Q1. A37 needs the Chairman on all questions.
        cols = ROLES + ["Chairman", "Generic"] if question == "Q1" else ["Chairman"]
        values = group[cols].to_numpy().reshape(-1, 10, len(cols))
        index = group.groupby(KEY + ["firm"]).size().index
        # The archived median series selects the nearest observed forecast.
        # argmin keeps the first trial in an exact tie at machine precision.
        gap = np.abs(values - np.nanmedian(values, axis=1, keepdims=True))
        nearest = np.nanargmin(gap, axis=1, keepdims=True)
        median = np.take_along_axis(values, nearest, axis=1)[:, 0, :]
        for method, data in [("mean", np.nanmean(values, axis=1).round(4)), ("median", median)]:
            firms = pd.DataFrame(data, index=index, columns=cols)
            result.append(firms.groupby(KEY).mean().reset_index().assign(summary=method))
    return pd.concat(result, ignore_index=True)


def robustness(all_runs, waves, trials):
    paired = []
    for (q, summary), x in trials.groupby(["question", "summary"]):
        a = waves.loc[q].Chairman
        b = x.set_index("wave").Chairman.reindex(a.index)
        t, p = stats.ttest_rel(a, b)
        paired.append(dict(question=q, summary=summary, t=t, p=p, mae=(a-b).abs().mean(),
                           corr=a.corr(b) if b.std() > 1e-12 else np.nan))
    save("A37", paired)

    # Within each firm-wave, pair the two fresh runs. HAC inference uses wave means.
    fresh = all_runs[all_runs.model.isin([REPEAT, TITLES])]
    sd = fresh.pivot(index=KEY + ["firm"], columns="model", values="role_sd")
    assert sd.notna().all().all()
    sd["difference"] = sd[TITLES] - sd[REPEAT]
    repeats = []
    for q, x in sd.groupby(level="question"):
        s = x.groupby(level="wave").mean()
        lag = 3 if q == "Q1" else 1
        model = smf.ols("difference ~ 1", s).fit(
            cov_type="HAC", cov_kwds={"maxlags": lag, "use_correction": True}, use_t=True)
        repeats.append(dict(question=q, original=waves.loc[q].role_sd.mean(), repeat=s[REPEAT].mean(),
                            titles=s[TITLES].mean(), difference=s.difference.mean(),
                            se=model.bse.iloc[0], p=model.pvalues.iloc[0]))
    tests = pd.DataFrame(repeats)
    tests["holm_p"] = multipletests(tests.p, method="holm")[1]
    save("A38", tests)

    six = all_runs[~all_runs.model.isin([REPEAT, TITLES])]
    means = six[six.question.isin(["Q1", "Q2D"])].groupby(["model", "question"])[ROLES].mean()
    means["COO_minus_CFO"] = means.COO - means.CFO
    means["CMO_minus_CEO"] = means.CMO - means.CEO
    save("A39", means.reset_index())
    scores = []
    for (model, q), x in six.groupby(["model", "question"], sort=False):
        by_wave = x.groupby("wave")
        errors = by_wave.Chairman.mean() - waves.loc[q].sofie_mean
        scores.append(dict(model=model, question=q, rmse=rmse(errors),
                           role_sd=by_wave.role_sd.mean().mean()))
    save("A41", scores)


def figures(waves, trials, cpi):
    def dates(w):
        return pd.to_datetime(w.date)

    def finish(fig, number):
        for ax in fig.axes:
            ax.grid(axis="y", alpha=.2)
            ax.legend(frameon=False, fontsize=8, ncol=2)
            ax.spines[["top", "right"]].set_visible(False)
        fig.tight_layout()
        fig.savefig(OUT / f"figure_{number}.pdf")
        plt.close(fig)

    def bands(ax, w):
        for m, sd, label, c in [("sofie_mean", "sofie_sd", "SoFIE", "0.3"),
                                ("Chairman", "Chairman_sd", "Chairman", "#165689")]:
            ax.plot(dates(w), w[m], label=label, color=c)
            ax.fill_between(dates(w), w[m]-w[sd], w[m]+w[sd], color=c, alpha=.13)
        ax.set_ylabel("Percent")

    q1 = waves.loc["Q1"]
    fig, axes = plt.subplots(2, 1, figsize=(9, 7))
    for ax, w, title in zip(axes, [q1.loc[2023.4:], q1], ["After the cutoff", "Full sample"]):
        bands(ax, w)
        ax.plot(dates(w), w.Executive, "--", label="Executive mean", color="#ba4c29")
        ax.plot(dates(w), w.sce_median_1y, "--", label="SCE", color="#197451")
        ax.plot(dates(w), w.spf_1y_mean_path, "-.", label="SPF", color="#b38114")
        realized = cpi[cpi.date >= w.date.iloc[0]]
        ax.plot(dates(realized), realized.cpi_forward_12m, ":", label="Realized CPI", color="0.2")
        if title == "Full sample":
            ax.axvline(pd.Timestamp("2023-10-01"), ls="--", color="0.5", lw=1)
        ax.set_title(f"One-year CPI forecast · {title}", loc="left")
    finish(fig, 1)

    fig, axes = plt.subplots(2, 2, figsize=(11, 6))
    for ax, (q, title) in zip(axes.flat, [("Q2A", "Perceived Fed target"), ("Q2B", "Past CPI"),
                                         ("Q2C", "Five-year CPI"), ("Q2D", "Probability CPI > 5%")]):
        w = waves.loc[q]
        bands(ax, w)
        ax.plot(dates(w), w.Executive, "--", label="Executive mean", color="#ba4c29")
        if q == "Q2B":
            ax.plot(dates(w), w.cpi_yoy, ":", label="Realized CPI", color="#197451")
        ax.axvline(pd.Timestamp("2023-10-01"), ls="--", color="0.5", lw=1)
        ax.set_title(f"{q} · {title}", loc="left")
    finish(fig, 2)

    for number, title in [("A15", "Cross-firm variance (pp²)"), ("A16", "Gap from CEO (pp)")]:
        fig, ax = plt.subplots(figsize=(8, 3.5))
        for role in ROLES if number == "A15" else ROLES[1:]:
            y = q1[role + "_sd"]**2 if number == "A15" else q1[role + "_gap"]
            color = dict(CEO="#2475ab", CFO="#b45122", CMO="#228277", COO="#7d489d")
            ax.plot(dates(q1), y, label=role, color=color[role])
        ax.set_title(f"One-year CPI forecast · {title}", loc="left")
        finish(fig, number)

    fig, axes = plt.subplots(2, 3, figsize=(12, 6))
    for ax, name in zip(axes.flat, ROLES + ["Chairman", "Generic"]):
        ax.plot(dates(q1), q1[name], label="Original")
        for summary, w in trials[trials.question == "Q1"].groupby("summary"):
            w = w.set_index("wave")
            ax.plot(dates(q1), w[name].reindex(q1.index), "--", label=summary.capitalize())
        ax.xaxis.set_major_locator(mdates.YearLocator(2))
        ax.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
        ax.set_title(name)
        ax.set_ylabel("One-year CPI (%)")
    finish(fig, "A17")


def main():
    runs = read().astype({"industry": "category", "size": "category"})
    assert not runs.duplicated(["model", "firm"] + KEY).any()
    runs["role_sd"] = runs[ROLES].std(axis=1, skipna=False)
    base = runs[runs.model == BASE].copy()
    # The original workbook rounds each firm's mean of available forecasts to two decimals.
    base["Executive"] = base[ROLES].mean(axis=1).map(lambda value: round(float(value), 2))
    for role in ROLES[1:]:
        base[role + "_gap"] = base[role] - base.CEO
    groups = base.groupby(KEY)
    cols = ROLES + ["Generic", "Chairman"]
    fields = cols + ["Executive", "role_sd"] + [r + "_gap" for r in ROLES[1:]]
    waves = groups[fields].mean().join(groups[cols].std().add_suffix("_sd"))
    # Two additional CPI observations fall between survey waves.
    public = read("_benchmarks")
    waves = waves.join(public.dropna(subset=["wave"]).set_index(KEY), validate="one_to_one")
    assert waves.sofie_mean.notna().all()
    trials = trial_summaries()
    baseline(base, waves)
    regressions(runs, base)
    robustness(runs, waves, trials)
    figures(waves, trials, public.dropna(subset=["cpi_forward_12m"]))


if __name__ == "__main__":
    main()
