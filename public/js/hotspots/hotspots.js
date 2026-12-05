(function () {
    const $ = id => document.getElementById(id);
    const {api, chart, num, esc, COLORS} = RS;
    const SHADES = ["#fee5d9", "#fcae91", "#fb6a4a", "#de2d26", "#99000d"];
    const NO_DATA = "#e2e8f0";
    const map = L.map("districtMap").setView([54.5, -3], 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors | Boundaries: ONS (OGL)", maxZoom: 18
    }).addTo(map);

    let layer, rows = [], byBoundary = new Map(), breaks = [], selected = null, request = 0;

    const metric = () => $("metric").value;
    const format = value => (metric() === "severeShare" ? `${value.toFixed(1)}%` : num(value));
    const colour = value => SHADES[breaks.filter(b => value > b).length];

    function style(feature) {
        const row = byBoundary.get(feature.properties.name);
        const active = row && row.district === selected;
        return {
            fillColor: row ? colour(row[metric()]) : NO_DATA, fillOpacity: 0.82,
            color: active ? "#1d4ed8" : "#64748b", weight: active ? 3 : 0.5
        };
    }

    // Five classes holding roughly equal numbers of districts
    function paint() {
        const values = rows.map(r => r[metric()]).sort((a, b) => a - b);
        breaks = [...new Set([1, 2, 3, 4].map(i => values[Math.floor((i * (values.length - 1)) / 5)]))];
        const edges = [values[0], ...breaks, values[values.length - 1]];
        $("legend").innerHTML = values.length ? edges.slice(0, -1).map((from, i) =>
            `<span><i style="background:${SHADES[i]}"></i>${format(from)} to ${format(edges[i + 1])}</span>`).join("") +
            `<span><i style="background:${NO_DATA}"></i>No data</span>` : "No data for this selection.";
        layer?.setStyle(style);
    }

    async function load() {
        const mine = ++request;
        $("loading").textContent = "Loading...";
        RS.clearNotice();
        try {
            const query = new URLSearchParams({mode: $("mode").value});
            if ($("year").value) query.set("year", $("year").value);
            const result = await api(`/dashboard/map?${query}`);
            if (mine !== request) return;
            rows = Array.isArray(result.data) ? result.data : [];
            byBoundary = new Map(rows.filter(r => r && r.boundary).map(r => [r.boundary, r]));
            if (!layer) {
                const geo = await api("/dashboard/boundaries");
                layer = L.geoJSON(geo, {
                    style,
                    onEachFeature: (feature, shape) => {
                        shape.bindTooltip(() => {
                            const row = byBoundary.get(feature.properties.name);
                            return `<strong>${esc(feature.properties.name)}</strong><br>${row ? format(row[metric()]) : "No data"}`;
                        }, {sticky: true});
                        shape.on("click", () => {
                            const row = byBoundary.get(feature.properties.name);
                            if (row) show(row.district);
                        });
                    }
                }).addTo(map);
            }
            $("modeNote").textContent = result.mode === "predicted"
                ? "Predicted figures add up the model's calibrated probabilities for each district's recorded accidents. They are not a forecast of future accidents."
                : "";
            const unmatched = Array.isArray(result.unmatched) ? result.unmatched : [];
            $("unmatched").hidden = !unmatched.length;
            $("unmatched").innerHTML = `<summary>${unmatched.length} district name(s) in the data have no matching boundary</summary>
                <p>${unmatched.map(esc).join(", ")}. Choose them from "Find district".</p>`;
            paint();
            if (selected) show(selected);
        } catch (error) {
            RS.notice(error.message);
        } finally {
            if (mine === request) $("loading").textContent = "";
        }
    }

    async function show(district) {
        selected = district;
        $("district").value = district;
        layer?.setStyle(style);
        const row = rows.find(r => r.district === district);
        $("details").innerHTML = `<h2>${esc(district)}</h2><p class="rs-muted">Loading...</p>`;
        try {
            const detail = await api(`/dashboard/district/${encodeURIComponent(district)}`);
            if (selected !== district) return;
            const predicted = $("mode").value === "predicted";
            const value = v => num(v, predicted ? 1 : 0);
            $("details").innerHTML = `
                <h2>${esc(district)}</h2>
                <p class="rs-muted">${predicted ? "Predicted" : "Actual"} figures, ${esc($("year").value || "all years")}</p>
                ${row ? `<table class="rs-table"><tbody>
                    <tr><td>Total accidents</td><td>${num(row.total)}</td></tr>
                    <tr><td>Fatal</td><td>${value(row.fatal)}</td></tr>
                    <tr><td>Serious</td><td>${value(row.serious)}</td></tr>
                    <tr><td>Slight</td><td>${value(row.slight)}</td></tr>
                    <tr><td>Severe share</td><td>${row.severeShare.toFixed(1)}%</td></tr>
                </tbody></table>` : "<p>No accidents in the selected year.</p>"}
                <h3>Trend by year</h3>
                <div class="rs-chart"><canvas id="trendChart"></canvas></div>
                <div class="rs-insight">${esc(detail.insight)}</div>
                <div class="rs-actions">
                    <a class="rs-btn" href="investigation.html?${new URLSearchParams({new: 1, type: "district", key: district})}">Start investigation</a>
                    <a class="rs-btn rs-secondary" href="ranking.html?${new URLSearchParams({district})}">See risky roads</a>
                </div>`;
            const datasets = [
                {label: "All accidents", data: detail.yearly.map(r => r.total), borderColor: COLORS.primary, yAxisID: "y"},
                {label: "Severe (actual)", data: detail.yearly.map(r => r.fatal + r.serious), borderColor: COLORS.serious, yAxisID: "y"}
            ];
            if (predicted) {
                datasets.push({
                    label: "Severe (predicted)", borderColor: COLORS.second, borderDash: [5, 4],
                    data: detail.yearly.map(r => {
                        const p = detail.predicted.find(x => x.year === r.year);
                        return p ? p.exp_fatal + p.exp_serious : null;
                    })
                });
            }
            chart("trendChart", {
                type: "line", data: {labels: detail.yearly.map(r => r.year), datasets},
                options: {plugins: {legend: {position: "bottom"}}, scales: {y: {beginAtZero: true}}}
            });
        } catch (error) {
            $("details").innerHTML = `<h2>${esc(district)}</h2><p>${esc(error.message)}</p>`;
        }
    }

    (async function init() {
        const options = await api("/dashboard/filters");
        const districts = Array.isArray(options.districts) ? options.districts : (options.district || []);
        const years = Array.isArray(options.years) ? options.years : (options.year || []);
        $("year").innerHTML = RS.options(years, "", "All years");
        $("district").innerHTML = RS.options(districts, "", "Choose");
        $("district").onchange = () => {
            const name = $("district").value;
            if (!name) return;
            show(name);
            const row = rows.find(r => r.district === name);
            layer?.eachLayer(s => {if (row && s.feature.properties.name === row.boundary) map.fitBounds(s.getBounds(), {maxZoom: 10});});
        };
        $("metric").onchange = paint;
        $("mode").onchange = $("year").onchange = load;
        await load();
    })().catch(error => RS.notice(error.message));
})();
