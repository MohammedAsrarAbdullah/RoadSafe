(function () {
    const $ = id => document.getElementById(id);
    const {api, chart, num, esc, COLORS, MONTHS, DAYS} = RS;
    let page = 1, request = 0;
    const chosen = new Map();

    const badges = r => ["rising", "hidden", "unexplained"].filter(f => r[f])
        .map(f => `<span class="rs-badge rs-Medium">${f}</span>`).join("");

    async function load() {
        const mine = ++request;
        $("count").textContent = "Loading...";
        const query = new URLSearchParams({
            type: $("type").value, district: $("district").value, flag: $("flag").value,
            priority: $("priority").value, search: $("search").value.trim(), page
        });
        try {
            const data = await api(`/ranking?${query}`);
            if (mine !== request) return;
            $("count").textContent = `${num(data.total)} locations. Select a row for details.`;
            const rows = Array.isArray(data.rows) ? data.rows : [];
            $("rows").innerHTML = rows.map(r => `<tr class="rs-click" data-id="${r.id}">
                <td><input type="checkbox" aria-label="Compare ${esc(r.label)}" ${chosen.has(r.id) ? "checked" : ""}></td>
                <td>${num(r.rank_overall)}</td><td><button type="button" class="link">${esc(r.label)}</button></td>
                <td><span class="rs-badge rs-${r.priority}">${r.priority}</span></td>
                <td>${num(r.risk_score, 1)}</td><td>${num(r.accidents)}</td><td>${num(r.avg_score, 2)}</td>
                <td>${num(r.fatal)} / ${num(r.serious)}</td><td><div class="flags">${badges(r)}</div></td></tr>`).join("")
                || `<tr><td colspan="9">No locations match these filters.</td></tr>`;
            const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
            $("pageInfo").textContent = `Page ${page} of ${num(pages)}`;
            $("prev").disabled = page <= 1;
            $("next").disabled = page >= pages;
        } catch (error) {
            $("count").textContent = "";
            RS.notice(error.message);
        }
    }

    function panel(data, slot) {
        const l = data.location;
        const start = new URLSearchParams({new: 1, type: l.location_type, key: l.location_key, district: l.district, label: l.label});
        return `<section class="rs-panel">
            <h2>${esc(l.label)}</h2>
            <p><span class="rs-badge rs-${l.priority}">${l.priority}</span> Rank ${num(l.rank_overall)} of ${num(data.rankedLocations)} ${l.location_type}s <span class="flags">${badges(l)}</span></p>
            <table class="rs-table"><tbody>
                <tr><td>Risk score</td><td>${num(l.risk_score, 1)}</td></tr>
                <tr><td>Average score per accident</td><td>${num(l.avg_score, 2)}</td></tr>
                <tr><td>Accidents (fatal / serious / slight)</td><td>${num(l.accidents)} (${num(l.fatal)} / ${num(l.serious)} / ${num(l.slight)})</td></tr>
                <tr><td>Severe: actual against model estimate</td><td>${num(l.actual_severe)} against ${num(l.expected_severe, 1)}</td></tr>
            </tbody></table>
            <h3>Risk score by year</h3><div class="rs-chart rs-short"><canvas id="trend${slot}"></canvas></div>
            <h3>Danger timing</h3><div class="rs-insight">${esc(data.timing.summary)}</div>
            <h3>By hour ${data.timing.metric === "accidents" ? "(district accident counts)" : "(model risk score)"}</h3><div class="rs-chart rs-short"><canvas id="hours${slot}"></canvas></div>
            <h3>By weekday ${data.timing.metric === "accidents" ? "(district accident counts)" : "(model risk score)"}</h3><div class="rs-chart rs-short"><canvas id="days${slot}"></canvas></div>
            <h3>By month ${data.timing.metric === "accidents" ? "(district accident counts)" : "(model risk score)"}</h3><div class="rs-chart rs-short"><canvas id="months${slot}"></canvas></div>
            <div class="rs-actions">
                <a class="rs-btn" href="investigation.html?${start}">Start investigation</a>
            </div>
            <div id="whatif${slot}"></div>
        </section>`;
    }

    function bars(id, labels, values, metricLabel = "Risk score") {
        chart(id, {
            type: "bar", data: {labels, datasets: [{label: metricLabel, data: values, backgroundColor: COLORS.primary}]},
            options: {plugins: {legend: {display: false}}}
        });
    }

    function showDetails(list) {
        $("detail").className = `detail-columns ${list.length > 1 ? "two" : ""}`;
        $("detail").innerHTML = list.map(panel).join("");
        list.forEach(({location: l, timing: t}, i) => {
            bars(`trend${i}`, l.yearly.map(y => y.year), l.yearly.map(y => y.risk));
            const series = (rows, from, count) => Array.from({length: count}, (_, k) => rows.find(r => r.k === k + from)?.risk || 0);
            const timingLabel = t.metric === "accidents" ? "District accident count" : "Model risk score";
            bars(`hours${i}`, [...Array(24).keys()], series(t.hours, 0, 24), timingLabel);
            bars(`days${i}`, DAYS, series(t.days, 1, 7), timingLabel);
            bars(`months${i}`, MONTHS, series(t.months, 1, 12), timingLabel);
        });
        $("detail").scrollIntoView({behavior: "smooth"});
    }

    $("rows").onclick = event => {
        const row = event.target.closest("tr[data-id]");
        if (!row) return;
        const id = Number(row.dataset.id);
        if (event.target.type === "checkbox") {
            if (event.target.checked) chosen.set(id, true); else chosen.delete(id);
            if (chosen.size > 2) {
                const oldest = chosen.keys().next().value;
                chosen.delete(oldest);
                const box = document.querySelector(`tr[data-id="${oldest}"] input`);
                if (box) box.checked = false;
            }
            $("compareBtn").disabled = chosen.size !== 2;
            return;
        }
        RS.run(null, async () => showDetails([await api(`/ranking/${id}`)]));
    };
    $("compareBtn").onclick = () => RS.run($("compareBtn"), async () => {
        const [a, b] = [...chosen.keys()];
        showDetails(await api(`/ranking/compare?a=${a}&b=${b}`));
    });
    $("detail").onclick = event => {
        const button = event.target.closest("[data-whatif]");
        if (!button) return;
        const target = $(`whatif${button.dataset.slot}`);
        target.innerHTML = `<p class="rs-muted">Running the model...</p>`;
        RS.run(button, async () => {
            try {
                target.innerHTML = Recommendations.preview(await api(`/recommendations/location/${button.dataset.whatif}`));
            } catch (error) {target.innerHTML = ""; throw error;}
        });
    };

    function reset() {page = 1; chosen.clear(); $("compareBtn").disabled = true; load();}
    $("filters").onsubmit = e => e.preventDefault();
    ["type", "district", "flag", "priority"].forEach(id => ($(id).onchange = reset));
    let typing;
    $("search").oninput = () => {clearTimeout(typing); typing = setTimeout(reset, 350);};
    $("prev").onclick = () => {page -= 1; load();};
    $("next").onclick = () => {page += 1; load();};

    (async function init() {
        const options = await api("/dashboard/filters");
        const districts = Array.isArray(options.districts) ? options.districts : (options.district || []);
        $("district").innerHTML = RS.options(districts, new URLSearchParams(location.search).get("district"), "All districts");
        await load();
    })().catch(error => RS.notice(error.message));
})();
