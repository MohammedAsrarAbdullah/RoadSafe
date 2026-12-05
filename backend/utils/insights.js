// Rule-based sentences shown under each chart and in reports
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const num = value => Number(value || 0).toLocaleString("en-GB");
const pct = (part, whole) => (whole ? (100 * part) / whole : 0);
const hourLabel = h => `${String(h).padStart(2, "0")}:00–${String((h + 1) % 24).padStart(2, "0")}:00`;
const maxBy = (list, fn) => list.reduce((best, item) => (!best || fn(item) > fn(best) ? item : best), null);
const minBy = (list, fn) => maxBy(list, item => -fn(item));

function yearly(rows) {
    if (rows.length < 2) return "At least two years are needed to describe a trend.";
    // Slope of a straight line through the yearly totals
    const n = rows.length;
    const meanX = rows.reduce((s, r) => s + r.year, 0) / n;
    const meanY = rows.reduce((s, r) => s + r.total, 0) / n;
    const slope = rows.reduce((s, r) => s + (r.year - meanX) * (r.total - meanY), 0) /
        rows.reduce((s, r) => s + (r.year - meanX) ** 2, 0);
    const first = rows[0];
    const last = rows[n - 1];
    const change = pct(last.total - first.total, first.total);
    const direction = Math.abs(slope) < 0.01 * meanY ? "broadly flat" : slope > 0 ? "rising" : "falling";
    return `The trend is ${direction}: ${num(last.total)} accidents in ${last.year} compared with ` +
        `${num(first.total)} in ${first.year} (${change >= 0 ? "+" : ""}${change.toFixed(1)}%).`;
}

function monthly(rows) {
    if (!rows.length) return "No monthly data for this selection.";
    const high = maxBy(rows, r => r.total);
    const low = minBy(rows, r => r.total);
    return `${MONTHS[high.month - 1]} has the most accidents (${num(high.total)}) and ` +
        `${MONTHS[low.month - 1]} the fewest (${num(low.total)}).`;
}

function districts(rows, overall, selected) {
    if (!rows.length) return "No district data for this selection.";
    const share = pct(rows.reduce((s, r) => s + r.total, 0), overall);
    let text = `${rows[0].district} has the most accidents (${num(rows[0].total)}). ` +
        `The top ${rows.length} districts hold ${share.toFixed(1)}% of all accidents.`;
    if (selected) {
        text += ` ${selected.district} ranks ${selected.rank} of ${selected.of}.`;
    }
    return text;
}

function severity(cards) {
    if (!cards.total) return "No accidents in this selection.";
    const severe = pct(cards.fatal + cards.serious, cards.total);
    return `${severe.toFixed(1)}% of accidents were severe: ${pct(cards.fatal, cards.total).toFixed(1)}% fatal ` +
        `and ${pct(cards.serious, cards.total).toFixed(1)}% serious.`;
}

function heatmap(cells) {
    if (!cells.length) return "No time information for this selection.";
    const peak = maxBy(cells, c => c.total);
    const hours = {};
    const days = {};
    cells.forEach(c => {
        hours[c.hour] = (hours[c.hour] || 0) + c.total;
        days[c.weekday] = (days[c.weekday] || 0) + c.total;
    });
    const peakHour = Number(maxBy(Object.keys(hours), h => hours[h]));
    const peakDay = Number(maxBy(Object.keys(days), d => days[d]));
    return `The peak hour is ${hourLabel(peakHour)} and the busiest day is ${DAYS[peakDay - 1]}. ` +
        `The single busiest slot is ${DAYS[peak.weekday - 1]} ${hourLabel(peak.hour)} (${num(peak.total)} accidents).`;
}

// Compares severe shares, ignoring groups too small to be meaningful
function conditions(rows, label) {
    const total = rows.reduce((s, r) => s + r.total, 0);
    const usable = rows.filter(r => r.total >= Math.max(30, total * 0.005) && r.value !== "Not recorded");
    if (usable.length < 2) return `Too few records to compare ${label} conditions fairly.`;
    const share = r => pct(r.fatal + r.serious, r.total);
    const high = maxBy(usable, share);
    const low = minBy(usable, share);
    return `“${high.value}” has the highest severe share (${share(high).toFixed(1)}%), compared with ` +
        `${share(low).toFixed(1)}% for “${low.value}”. This shows association, not cause.`;
}

module.exports = {MONTHS, DAYS, pct, num, hourLabel, yearly, monthly, districts, severity, heatmap, conditions};
