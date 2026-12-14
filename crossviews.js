// The payload contains only aggregate statistics. All comparisons use matching samples.
function crossView(page, state = {}) {
  const data = window.DATA.cross
  const fields = []
  const colors = ['#225bd5', '#d4732a', '#0c877d']
  const choice = (key, label, options) => {
    fields.push([key, label, options])
    const selected = options.find(([value]) => value === state[key]) || options[0]
    state[key] = selected[0]
    return selected[0]
  }
  const samples = rows => [...new Set(rows.map(r => r[0]))].map(s => [s, s])
  const traces = (rows, specs) => specs.map(([name, column], i) => ({
    name, color: colors[i], values: rows.map(r => r[column])
  }))
  const count = x => x.toLocaleString('en-US')
  const pp = (x, signed = false) => (signed && x > 0 ? '+' : '') + x.toFixed(3) + ' pp'
  const pct = x => x.toFixed(2) + '%'
  const fmtP = x => x != null && x < 0.001 ? '<0.001' : x

  if (page === 'treatment') {
    const sample = choice('sample', 'Sample', samples(data.treatments))
    const horizon = choice('horizon', 'Forecast horizon', [['1yr', 'One year'], ['5yr', 'Five years']])
    const settings = [
      ['levels', 'Prior and posterior', 'Mean forecast before and after the survey prompt', '%', [['Prior', 4], ['Posterior', 5]]],
      ['ate', 'Effect vs. control', 'Treatment effect on revisions', 'pp', [['Effect vs. control', 10]]],
      ['change', 'Mean revision', 'Mean forecast revision', 'pp', [['Posterior minus prior', 6]]],
      ['sd', 'Forecast dispersion', 'Cross-firm dispersion before and after the prompt', 'pp', [['Prior SD', 7], ['Posterior SD', 8]]],
      ['change_sd', 'Revision dispersion', 'Cross-firm dispersion of revisions', 'pp', [['Revision SD', 9]]]
    ]
    const outcome = choice('outcome', 'Measure', settings.map(([key, name]) => [key, name]))
    const [, , title, unit, specs] = settings.find(s => s[0] === outcome)
    const arms = {
      control: 'Control', past_inflation: 'Past inflation', next_year_low: 'Next year, low',
      next_year_high: 'Next year, high', longer_run_low: 'Long run, low', longer_run_high: 'Long run, high'
    }
    const rows = data.treatments.filter(r => r[0] === sample && r[1] === horizon)
    const shown = outcome === 'ate' ? rows.filter(r => r[2] !== 'control') : rows
    const labels = shown.map(r => arms[r[2]])
    const series = traces(shown, specs)
    const column = specs[specs.length - 1][1]
    const ranked = [...shown].sort((a, b) => a[column] - b[column])
    const formatted = row => unit === '%' ? pct(row[column]) : pp(row[column], [6, 10].includes(column))
    const measure = {levels: 'posterior', ate: 'effect', change: 'revision', sd: 'posterior SD', change_sd: 'revision SD'}[outcome]
    const high = ranked[ranked.length - 1]
    const metrics = [
      ['Firms', count(rows.reduce((n, r) => n + r[3], 0)), 'Across six arms'],
      ['Control revision', pp(rows[0][6], true), 'Posterior minus prior'],
      ['Lowest ' + measure, formatted(ranked[0]), arms[ranked[0][2]]],
      ['Highest ' + measure, formatted(high), arms[high[2]]]
    ]
    const table = {
      headers: ['Arm', 'N', 'Prior (%)', 'Posterior (%)', 'Revision (pp)', 'Prior SD', 'Posterior SD', 'Revision SD', 'Effect (pp)', 'Welch p'],
      rows: rows.map(r => [arms[r[2]], ...r.slice(3, 11), fmtP(r[11])])
    }
    const note = 'The treatment effect is the mean revision in each arm minus the control group’s mean revision. Two-sided Welch tests use firms in the selected sample, without adjustment for multiple comparisons.'
    return {fields, metrics, title, unit, labels, series, table, note, paper: '7'}
  }

  if (page === 'profiles') {
    const options = samples(data.profiles)
    options.splice(1, 0, ['regions', 'Compare national and regional samples'])
    const sample = choice('sample', 'Sample', options)
    const settings = [
      ['sd', 'Cross-firm SD', 'Disagreement across firms', 'pp', 4],
      ['mean', 'Mean forecast', 'One-year CPI forecasts', '%', 3],
      ['relative', 'SD relative to Generic', 'Cross-firm SD relative to Generic', '×', 5],
      ['share', 'Share answering 3%', 'Forecasts equal to 3%', '%', 6]
    ]
    const outcome = choice('outcome', 'Measure', settings.map(([key, name]) => [key, name]))
    const [, , title, unit, column] = settings.find(s => s[0] === outcome)
    const regions = ['United States', 'Six states', 'Three states']
    const compare = sample === 'regions'
    const names = compare ? regions : [sample]
    const groups = names.map(name => data.profiles.filter(r => r[0] === name))
    const role = r => r[1] === 'Executive' ? 'Executive mean' : r[1]
    const labels = groups[0].map(role)
    const series = groups.map((group, i) => ({
      name: names[i], color: colors[i], values: group.map(r => r[column])
    }))
    const generic = groups[0][0]
    const metrics = compare ? [
      ['U.S. profiles', count(generic[2]), 'National sample'],
      ...groups.map(g => [g[0][0], pp(g[0][7]), 'Mean within-firm SD'])
    ] : [
      ['Firms', count(generic[2]), 'Synthetic profiles'],
      ['Generic mean', pct(generic[3]), 'One-year CPI forecast'],
      ['Generic SD', pp(generic[4]), 'Across firms'],
      ['Within-firm SD', pp(generic[7]), 'Across four roles']
    ]
    const table = {
      headers: ['Sample', 'Respondent', 'N', 'Mean (%)', 'SD (pp)', 'SD / Generic', 'Share at 3% (%)', 'Within-firm SD (pp)'],
      rows: groups.flat().map(r => [r[0], role(r), ...r.slice(2)])
    }
    const regional = compare || regions.slice(1).includes(sample)
    const note = 'The executive mean averages four forecasts within each firm. ' + (regional
      ? 'The three states are Alabama, Florida and Georgia, with Louisiana, Mississippi and Tennessee added for the six-state sample.'
      : 'Within-firm SD averages the spread across those four forecasts, while each respondent’s SD measures variation across firms.')
    return {fields, metrics, title, unit, labels, series, table, note, paper: regional ? 'A42' : '8'}
  }

  const study = choice('study', 'Comparison', [
    ['roles', 'Adding executive roles'], ['inputs', 'Changing models or information'], ['filings', 'Matched company excerpts']
  ])
  const outcome = choice('outcome', 'Measure', [['sd', 'Within-firm SD'], ['difference', 'Change in SD']])
  const filings = study === 'filings'
  const inputs = study === 'inputs'
  const rows = filings ? data.filings : inputs ? data.pilots.slice(7) : data.pilots.slice(0, 7)
  const [before, after] = inputs ? ['Original', 'Revised'] : ['No roles', 'Roles']
  const labels = rows.map(r => r[0])
  const difference = outcome === 'difference'
  const series = traces(rows, difference ? [[after + ' minus ' + before.toLowerCase(), 4]] : [[before, 2], [after, 3]])
  const title = difference ? 'Change in within-firm disagreement' : 'Within-firm disagreement'
  const tested = rows.filter(r => r[5] != null)
  const metrics = [
    ['Comparisons', count(rows.length), filings ? '30 firms, four trials' : 'Boards per arm in table'],
    ['Higher SD', count(rows.filter(r => r[4] > 0).length), 'After the change'],
    ['Lower SD', count(rows.filter(r => r[4] < 0).length), 'After the change'],
    ['Holm p < 0.05', count(tested.filter(r => r[5] < .05).length) + ' of ' + tested.length, 'Reported tests']
  ]
  const table = {
    headers: ['Comparison', filings ? 'Companies' : 'Boards per arm', before + ' SD', after + ' SD', 'Change (pp)', 'Holm p'],
    rows: rows.map(r => [...r.slice(0, 5), fmtP(r[5])])
  }
  const note = filings
    ? 'Each titled respondent and its untitled counterpart receive the same information. Paired tests average four trials per company and adjust for nine comparisons.'
    : 'Disagreement is the mean SD of four one-year forecasts within a board. Holm adjustments apply within each study, and missing p-values indicate unreported tests.'
  return {fields, metrics, title, unit: 'pp', labels, series, table, note, paper: filings ? 'A29' : 'A28'}
}
