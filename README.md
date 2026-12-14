# SoFIE Explorer

[Open the dashboard](https://alizarif.github.io/sofie-explorer/) · [Replication data and code](replication/)

Puzzello, Daniela, and Ali Zarifhonarvar. 2026. “Simulating Firms’ Inflation Expectations with a Multi-Agent AI Framework.” *Working paper.*

- In **Forecast explorer**, switch between **Compare respondents** and **Compare models**. Both views use the same question, firm sample and period. Open **Series** to choose which lines to plot.
- Explore executive narratives, memory, retrospective questions and model cutoffs.
- In **Paper tables**, filter and sort the eight main tables and 42 appendix tables, or plot a numeric column for the visible rows.

## Reading the results

The first selected simulated series determines the summary cards. Forecast errors compare wave means over matching quarters. The cross-firm standard deviation measures dispersion across simulated firms for one respondent. The SoFIE benchmark remains national when a subgroup is selected.

Six-model pools combine each respondent’s forecasts within a firm before averaging over firms. The two ten-trial series cover the national sample only. For rotating questions they cover only the Chairman. Table A16 retains the recorded outliers in the narrative scores.

The site uses aggregate statistics from the paper’s replication package. It runs locally by opening `index.html` in a browser and uses no external libraries or model calls.

## Replication

The [replication folder](replication/) contains the data, Python scripts and [instructions](replication/README.md) to reproduce the paper’s empirical results offline. The dashboard runs independently of the Python analysis.
