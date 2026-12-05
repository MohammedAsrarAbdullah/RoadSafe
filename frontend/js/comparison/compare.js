(function () {
    const $ = id => document.getElementById(id);
    const {api, chart, num, pct, esc, COLORS} = RS;

    function toggle() {
        const years = $("mode").value === "years";
        $("wrapDistrictB").hidden = years;
        $("wrapYearB").hidden = !years;
        $("wrapYearA").hidden = !years;
        $("wrapYearFrom").hidden = years;
        $("wrapYearTo").hidden = years;
        $("labelDistrictA").textContent = years ? "District" : "District A";
        if (years) {
            const list = [...$("yearA").options].map(o => o.value).filter(Boolean);
            if (!$("yearA").value) $("yearA").value = list.at(-2) || list[0] || "";
            if (!$("yearB").value) $("yearB").value = list.at(-1) || "";
        }
    }

    const grouped = (id, labels, a, b, names, horizontal = false) => chart(id, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {label: names[0], data: a, backgroundColor: COLORS.primary},
                {label: names[1], data: b, backgroundColor: COLORS.serious}
            ]
        },
        options: {indexAxis: horizontal ? "y" : "x", plugins: {legend: {position: "bottom"}}}
    });

    function conditionChart(id, key, a, b, names) {
        // Show the most common categories of both sides together
        const share = (side, value) => pct(side.conditions[key].find(r => r.value === value)?.total || 0, side.cards.total);
        const values = [...new Set([a, b].flatMap(s => s.conditions[key].slice(0, 5).map(r => r.value)))];
        grouped(id, values, values.map(v => share(a, v)), values.map(v => share(b, v)), names, true);
    }

    function render({a, b, differences, warnings, summary}) {
        $("warnings").innerHTML = warnings.map(w => `<div class="rs-alert rs-warning">${esc(w)}</div>`).join("");
        $("results").hidden = false;
        $("summary").innerHTML = summary.map(s => `<li>${esc(s)}</li>`).join("");
        const names = [a.label, b.label];
        $("differences").innerHTML = `<thead><tr><th>Measure</th><th>${esc(a.label)}</th><th>${esc(b.label)}</th><th>Change, second against first</th></tr></thead><tbody>` +
            differences.map(d => `<tr><td style="text-transform:capitalize">${d.metric === "total" ? "All accidents" : d.metric}</td>
                <td>${num(d.a)}</td><td>${num(d.b)}</td>
                <td class="${d.percent > 0 ? "diff-up" : d.percent < 0 ? "diff-down" : ""}">${d.percent === null ? "n/a" : `${d.percent > 0 ? "▲ +" : d.percent < 0 ? "▼ " : ""}${d.percent.toFixed(1)}%`}</td></tr>`).join("") + "</tbody>";
        const keys = ["fatal", "serious", "slight"];
        grouped("countChart", ["Fatal", "Serious", "Slight"], keys.map(k => a.cards[k]), keys.map(k => b.cards[k]), names);
        grouped("shareChart", ["Fatal", "Serious", "Slight"], keys.map(k => a.share[k]), keys.map(k => b.share[k]), names);
        chart("hourChart", {
            type: "line",
            data: {
                labels: a.hours.map(h => `${h.hour}:00`),
                datasets: [a, b].map((s, i) => ({
                    label: s.label, borderColor: i ? COLORS.serious : COLORS.primary,
                    data: s.hours.map(h => pct(h.total, s.cards.total))
                }))
            },
            options: {plugins: {legend: {position: "bottom"}}}
        });
        $("peaks").textContent = [a, b].map(s => `${s.label} peak hours: ${s.peakHours.map(h => `${h.hour}:00`).join(", ") || "none"}`).join(" · ");
        conditionChart("weatherChart", "weather", a, b, names);
        conditionChart("lightChart", "light", a, b, names);
        conditionChart("roadChart", "road", a, b, names);
    }

    (async function init() {
        const options = await api("/dashboard/filters");
        const districts = Array.isArray(options.districts) ? options.districts : (options.district || []);
        const years = Array.isArray(options.years) ? options.years : (options.year || []);
        $("districtA").innerHTML = RS.options(districts, districts[0] || "", "Choose district");
        $("districtB").innerHTML = RS.options(districts, districts[1] || districts[0] || "", "Choose district");
        $("yearA").innerHTML = RS.options(years, "", "All years");
        $("yearB").innerHTML = RS.options(years, years.at(-1) || "", "Choose year");
        $("yearFrom").innerHTML = RS.options(years, "", "Earliest year");
        $("yearTo").innerHTML = RS.options(years, years.at(-1) || "", "Latest year");
        $("mode").onchange = toggle;
        toggle();
        $("form").onsubmit = event => {
            event.preventDefault();
            RS.run($("go"), async () => {
                const years = $("mode").value === "years";
                if (years && $("yearA").value === $("yearB").value) throw new Error("Choose two different years.");
                if (!years && $("districtA").value === $("districtB").value) throw new Error("Choose two different districts.");
                const query = new URLSearchParams({
                    districtA: $("districtA").value,
                    districtB: years ? $("districtA").value : $("districtB").value,
                    ...(years ? {yearA: $("yearA").value, yearB: $("yearB").value} :
                        {yearFrom: $("yearFrom").value, yearTo: $("yearTo").value})
                });
                render(await api(`/dashboard/compare?${query}`));
            });
        };
    })().catch(error => RS.notice(error.message));
})();
