# Simulating Firms’ Inflation Expectations with a Multi-Agent AI Framework

Replication data and code for the December 2026 manuscript (V2). The analysis runs offline from saved responses and published survey statistics. No API key or model calls are required.

## Run

Use Python 3.11 in a fresh environment. From the root of `sofie-explorer`, run

```sh
cd replication
python -m pip install -r requirements.txt
python run.py
```

The analysis writes 47 numbered CSV tables and 22 PDF figures to `output/`. For a single section, run its script directly, e.g. `python code/boards.py`. The output follows the paper’s numbering with simplified layouts.

## Guide

| Script in `code/` | Inputs in `data/` | Tables | Figures |
|---|---|---|---|
| `boards.py` | `boards*` — forecasts, public benchmarks, ten trials and published estimates | 1–4, A2, A27, A30–A41 | 1–2, A15–A17 |
| `memory.py` | `memory*` and the original Generic forecasts and SoFIE benchmarks in `boards*` | 5, A6–A15 | 3–4, A5–A11 |
| `narratives.py` | `narratives*` — scores, topics, terms and fitted text statistics | 6, A16–A25 | A12–A13 |
| `surveys.py` | `treatments` and `profiles` — 3,000 randomized firms and 63,956 synthetic profiles | 7–8, A42 | A18–A19 |
| `history.py` | `retrospective*` and `cutoffs*` — responses and benchmarks | A5, A26 | A1–A3, A14 |
| `roles.py` | `role_pilots` and `role_filings` — four forecasts per board | A28–A29 | |

`instrument.csv` contains the question wording and role descriptions for Tables A1, A3 and A4. Figure A4 illustrates the memory design and uses no data.

## Reading the data

Each `.csv.gz` is a compressed CSV that pandas reads directly. A wave such as `2021.3` denotes 2021Q3. Forecasts are in percent, differences and SDs in percentage points. Blank forecasts are missing. In the ten-trial file, only the Chairman is needed for rotating questions. A firm ID identifies a simulated respondent within its design.

- The survey benchmarks are published aggregates from the Cleveland Fed’s SoFIE. Other series use the New York Fed’s SCE, Philadelphia Fed’s SPF and BLS CPI-U. Table A36 uses published coefficients from Candia et al. (2024) for the survey panel.
- The trial summaries in Table A37 and Figure A17 follow the archived calculation. For each firm, the mean is rounded to four decimals and the median series uses the submitted forecast closest to the median. Firms then receive equal weight.
- The text analysis starts from saved annotations and fitted statistics. Raw explanations and the text-model fitting steps are omitted. Table A16 retains the recorded scores. Twelve observations have complexity 6 and one CFO observation has confidence 5, above the printed maxima of 5 and 0.90.
- Table 7 compares revisions with the control group. The messages give past inflation of 3.5%, next-year forecasts of 2.7% or 4.9%, or longer-run forecasts of 1.8% or 3.4%. Table 8 uses July 2026 profiles based on the 2022 Census Statistics of U.S. Businesses.
- In Table A28, pilots 4 and 5 use A for Generic, B for titles, C for specialization without titles and D for full roles. Pilot 6 uses confirmation draws. In the role files, CEO through COO denote seat positions even for untitled respondents.
