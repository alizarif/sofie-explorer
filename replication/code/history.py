"""Retrospective applications and staggered knowledge cutoffs."""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output"
OUT.mkdir(exist_ok=True)
plt.rcParams.update({"font.size": 9, "axes.spines.top": False, "axes.spines.right": False})


def read(name):
    # N/A is an actual response category for sector uncertainty.
    data = pd.read_csv(ROOT / "data" / f"{name}.csv.gz", keep_default_na=False, dtype={"wave_id": str})
    data["date"] = pd.PeriodIndex(data.wave_id.str.replace(".", "Q", regex=False), freq="Q").start_time
    return data


def save(name, frame):
    frame.to_csv(OUT / f"{name}.csv", index=False, float_format="%.10g")


# Table A5. Keep all dates for plotting, but compare only observed survey waves.
answers = read("retrospective")
survey = read("retrospective_survey")
panels = {
    "A1": {"Q2C.1": "Optimal inflation", "Q2D.1": "Probability CPI inflation < 1%",
           "Q3AC.1": "Own-price growth", "Q3AC.2": "Own-unit-cost growth"},
    "A2": {"Q3B.1": "Employment growth", "Q3B.2": "Wage growth",
           "Q3B.3": "R&D spending growth", "Q3D": "Real GDP growth"},
    "A3": {"Q2A.1": "Somewhat confident in the Fed", "Q3D.1": "More uncertain about the sector"}
}
models = {"GPT-4o mini": ("#2171b5", "-o"), "GPT-6.1 Sol": ("#6baed6", "--D")}
rows = []
for (q, model), group in answers.groupby(["question_id", "model_name"]):
    observed = survey[survey.question_id == q]
    categorical = q in panels["A3"]
    if categorical:
        shares = observed.set_index("category").sofie_share.astype(float)
        mode = shares.idxmax()
    for (wave, date), cell in group.groupby(["wave_id", "date"]):
        assert len(cell) == cell.firm_id.nunique() == 300
        ref = observed[observed.wave_id == wave]
        row = dict(question_id=q, model=model, wave_id=wave, date=date)
        if categorical:
            pct = cell.answer.value_counts(normalize=True).reindex(shares.index, fill_value=0) * 100
            assert np.isclose(pct.sum(), 100)
            row.update(category=mode, modal_share=pct[mode])
            if not ref.empty:
                distance = (pct - 100 * shares / shares.sum()).abs().sum() / 2
                row.update(sofie_modal_share=shares[mode], tv_distance=distance)
        else:
            values = np.sort(cell.answer.astype(float))
            if q != "Q2D.1":  # 5% from each tail for continuous items only
                trim = len(values) // 20
                values = values[trim:-trim]
            row.update(mean=values.mean(), sd=values.std(ddof=1))
            if not ref.empty:
                mean, sd = float(ref.sofie_mean.item()), float(ref.sofie_sd.item())
                row.update(sofie_mean=mean, sofie_sd=sd, mae=abs(row["mean"] - mean), sd_ratio=row["sd"] / sd)
        rows.append(row)

series = pd.DataFrame(rows)
matched = series[series.sofie_mean.notna() | series.sofie_modal_share.notna()]
summary = matched.groupby(["question_id", "model"])
table = summary[["sofie_mean", "sofie_sd", "mae", "sd_ratio", "sofie_modal_share",
                 "modal_share", "tv_distance"]].mean()
table.insert(0, "waves", summary.size())
save("table_A5", table.reset_index())

# Figures A1–A3. On categorical panels plot the share choosing SoFIE's modal answer.
for number, questions in panels.items():
    categorical = number == "A3"
    block = series[series.question_id.isin(questions)].dropna(axis=1, how="all")
    save(f"figure_{number}", block)
    y = "modal_share" if categorical else "mean"
    fig, axes = plt.subplots(len(questions) // 2, 2, figsize=(9, 1.55 * len(questions)))
    for ax, (q, title) in zip(axes.flat, questions.items()):
        panel = block[block.question_id == q]
        obs = panel.dropna(subset=["sofie_" + y]).drop_duplicates("wave_id")
        first = obs.date.min()
        ax.axvspan(panel.date.min(), first, color=".95")
        for model, (color, style) in models.items():
            group = panel[panel.model == model]
            x = group.date
            if not categorical:
                lower, upper = group["mean"] - group.sd, group["mean"] + group.sd
                if q == "Q2D.1":
                    lower, upper = lower.clip(lower=0), upper.clip(upper=100)
                ax.fill_between(x, lower, upper, color=color, alpha=.16)
            ax.plot(x, group[y], style, color=color, ms=4, mfc="white", label=model)
            ax.plot(x[x >= first], group.loc[x >= first, y], style[-1], color=color, ms=4)
        yerr = None if categorical else obs.sofie_sd
        if q == "Q2D.1":
            yerr = [np.minimum(yerr, obs.sofie_mean), np.minimum(yerr, 100 - obs.sofie_mean)]
        ax.errorbar(obs.date, obs["sofie_" + y], yerr=yerr,
                    fmt="ko", capsize=3, ms=4, ecolor=".45", label="SoFIE")
        ax.set(title=title, ylabel="Percent")
        if categorical:
            ax.set_ylim(-5, 105)
    fig.legend(*axes.flat[0].get_legend_handles_labels(), loc="lower center", ncol=3, frameon=False)
    fig.tight_layout(rect=(0, .35 / len(questions), 1, 1))
    fig.savefig(OUT / f"figure_{number}.pdf")
    plt.close(fig)

# Table A26. Pool firm-wave errors. The survey date is the end of the fielding month.
flash = "Gemini 2.5 Flash"
lite = flash + " Lite"
cutoffs = {"GPT-5.1": "2024-09-30", "GPT-5.4": "2025-08-31", "Claude Sonnet 4.5": "2025-07-31",
           flash: "2025-01-31", lite: "2025-01-31"}
ref = read("cutoffs_reference")
ref["cpi_forward_12m"] = pd.to_numeric(ref.cpi_forward_12m, errors="coerce")
forecasts = read("cutoffs").merge(ref, on=["wave_id", "date"], validate="many_to_one")
forecasts["cutoff"] = pd.to_datetime(forecasts.model_name.map(cutoffs))
forecasts["after"] = forecasts.date + pd.offsets.MonthEnd(0) > forecasts.cutoff
rows = []
for model, group in forecasts.groupby("model_name"):
    samples = {"All": group, "In sample": group[~group.after], "Out of sample": group[group.after]}
    for sample, part in samples.items():
        if part.empty or (model == lite and sample == "All"):
            continue
        error = part.forecast - part.sofie_mean
        rows.append(dict(model=model, sample=sample, n=len(part), waves=part.date.nunique(),
                         mean=part.forecast.mean(), sd=part.forecast.std(), rmse=np.sqrt((error**2).mean()),
                         mae=error.abs().mean(), bias=error.mean()))
save("table_A26", pd.DataFrame(rows))

# Figure A14. Flash Lite is a separate three-wave extension.
means = forecasts.groupby(["model_name", "cutoff", "after", "wave_id"], as_index=False).forecast.mean()
save("figure_A14", means.merge(ref, on="wave_id"))
fig, axes = plt.subplots(2, 2, figsize=(9, 6), sharex=True, sharey=True)
for ax, model in zip(axes.flat, cutoffs):
    cutoff = pd.Timestamp(cutoffs[model])
    ax.axvspan(cutoff, ref.date.max(), color=".94")
    ax.plot(ref.date, ref.sofie_mean, "k.-", label="SoFIE")
    ax.plot(ref.date, ref.generic_mean, "--", color=".45", label="GPT-4o mini Generic")
    ax.plot(ref.date, ref.cpi_forward_12m, color="#dd7823", label="Realized inflation")
    for name in ([model, lite] if model == flash else [model]):
        values = means[means.model_name == name].merge(ref, on="wave_id")
        if name == lite:
            ax.plot(values.date, values.forecast, "D--", color="#6baed6", ms=4, label="Flash Lite")
        else:
            ax.plot(values.date, values.forecast, color="#2171b5", label="Model")
            post = values[values.after]
            ax.plot(post.date, post.forecast, "o", ms=4, mfc="white", color="#2171b5", label="After cutoff")
    ax.set_title(f"{model}  ({cutoff:%b %Y} cutoff)")
for ax in axes[:, 0]:
    ax.set_ylabel("12-month inflation (%)")
fig.legend(*axes.flat[-1].get_legend_handles_labels(), loc="lower center", ncol=3, frameon=False)
fig.tight_layout(rect=(0, .085, 1, 1))
fig.savefig(OUT / "figure_A14.pdf")
plt.close(fig)
