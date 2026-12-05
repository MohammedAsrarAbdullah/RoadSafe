// Safety suggestions: preview (ranking page) and officer review (investigation page)
window.Recommendations = (function () {
    const {esc, num} = RS;
    const CAVEAT = "These suggestions highlight historical associations in the selected accident records. They do not estimate the causal effect of an intervention.";

    const profileTable = profile => `<div class="rs-insight">${num(profile.total_records)} accident records reviewed · location-wide severe-accident share: ${num(profile.baseline_severe_share, 1)}%</div>`;

    const effect = s => `Severe-accident share ${num(s.risk_before, 1)}% vs location baseline ${num(s.risk_after, 1)}% (difference ${num(s.risk_drop, 1)} percentage points)`;

    function preview(result) {
        return `${profileTable(result.profile)}
            <h3>Historical risk signals, ranked by excess severe-accident share</h3>
            ${result.calibrated === false ? `<div class="rs-alert rs-warning"></div>` : ""}
            ${result.suggestions.length ? `<table class="rs-table"><tbody>${result.suggestions.map((s, i) =>
            `<tr><td>${i + 1}. ${esc(s.title)}<br><span class="rs-muted">${num(s.affected_records)} of ${num(s.total_records)} records affected</span></td><td>${effect(s)}</td></tr>`).join("")}</tbody></table>`
                : "<p>None of the tested changes applies to records at this location.</p>"}
            ${result.not_applicable?.length ? `<p class="rs-muted">Not applicable here: ${result.not_applicable.map(esc).join(", ")}.</p>` : ""}
            <p class="rs-muted">${CAVEAT}</p>`;
    }

    function reviewList(suggestions, editable) {
        if (!suggestions.length) return `<p class="rs-muted">No suggestions generated yet.</p>`;
        return suggestions.map(s => `<div class="suggestion" data-id="${s.id}">
            <div><strong>${esc(s.title)}</strong> <span class="rs-badge rs-${s.decision}">${s.decision}</span></div>
            <p>${effect(s)} · ${num(s.affected_records)} of ${num(s.total_records)} records affected</p>
            ${editable ? `<textarea class="rs-input" rows="2" maxlength="2000" aria-label="Officer wording" placeholder="Optional: your wording or reason (required to edit)">${esc(s.officer_text || "")}</textarea>
                <div class="rs-actions">
                    <button class="rs-btn rs-secondary" data-decision="accepted">Accept</button>
                    <button class="rs-btn rs-secondary" data-decision="edited">Save edit</button>
                    <button class="rs-btn rs-danger" data-decision="rejected">Reject</button>
                </div>`
                : s.officer_text ? `<p><em>Officer: ${esc(s.officer_text)}</em></p>` : ""}
        </div>`).join("") + `<p class="rs-muted">${CAVEAT}</p>`;
    }

    return {preview, reviewList, profileTable, effect, CAVEAT};
})();
