// First year of the records this site loads (Max, 2026-12-08: 10 years, 2016 on, for every source that allows it).
// EPA ECHO enforcement listings come from ECHO's facility reports, which cover about five years; see ECHO_YEARS.
export const BASELINE_YEAR = Number(Bun.env.BASELINE_YEAR || 2016);
export const BASELINE_DATE = `${BASELINE_YEAR}-01-01`;
export const ECHO_YEARS = 5;
