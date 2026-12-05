// Builds one list of report sections, then renders it as a web preview and as a PDF
(function () {
    const $ = id => document.getElementById(id);
    const { api, chart, num, esc, day, notice, severityDatasets, COLORS } = RS;
    const id = Number(new URLSearchParams(location.search).get("id")) || null;
    let report, sections;

    const STATUS = {
        draft: "Draft - not yet submitted", submitted: "Submitted - awaiting approval",
        returned: "Returned to officer for changes", approved: "Approved and locked"
    };

    function build(r) {
        const i = r.investigation;
        const area = i.location_label || i.road_or_junction || i.district;
        const c = r.stats.cards;
        const place = r.location;
        const share = k => `${(c.total ? (100 * c[k]) / c.total : 0).toFixed(1)}%`;
        const list = [
            {
                title: "Report details", table: {
                    head: ["Item", "Detail"], body: [
                        ["Area", area], ["Type", r.target.type], ["District", i.district], ["Officer", i.officer_name],
                        ["Visit date", day(i.visit_date)], ["Figures generated", day(r.generated_at)]]
                }
            },
            {
                title: "Accident summary and trend", text: [`${num(c.total)} accidents are recorded for this area.`, r.insights.trend],
                table: {
                    head: ["Year", "Total", "Fatal", "Serious", "Slight"],
                    body: r.stats.yearly.map(y => [y.year, num(y.total), num(y.fatal), num(y.serious), num(y.slight)])
                }
            },
            {
                title: "Severity and common conditions", text: [r.insights.severity, r.insights.time],
                table: {
                    head: ["Measure", "Value"], body: [
                        ["Fatal", `${num(c.fatal)} (${share("fatal")})`], ["Serious", `${num(c.serious)} (${share("serious")})`],
                        ["Slight", `${num(c.slight)} (${share("slight")})`],
                        ...[["weather", "Common weather"], ["light", "Common light"], ["road", "Common road surface"]].map(([k, name]) =>
                            [name, r.stats.common[k].map(x => `${x.value} (${x.share.toFixed(0)}%)`).join(", ")])]
                }
            },
            { title: "Key graphs", charts: true }
        ];
        const ranking = { title: "Risk ranking", text: [r.insights.danger].filter(Boolean) };
        if (place) {
            ranking.table = {
                head: ["Measure", "Value"], body: [
                    ["Priority", place.priority], [`Rank among ${place.location_type}s`, num(place.rank_overall)],
                    ["Risk score", num(place.risk_score, 1)], ["Average score per accident", num(place.avg_score, 2)],
                    ["Severe: actual / model estimate", `${num(place.actual_severe)} / ${num(place.expected_severe, 1)}`],
                    ["Flags", ["rising", "hidden", "unexplained"].filter(f => place[f]).join(", ") || "None"]]
            };
        } else if (r.topLocations.length) {
            ranking.table = {
                head: ["Highest-risk locations", "Priority", "Score", "Accidents"],
                body: r.topLocations.map(l => [l.label, l.priority, num(l.risk_score, 1), num(l.accidents)])
            };
        } else ranking.text.push("No ranking is available for this location.");
        list.push(ranking);
        list.push({
            title: "AI safety suggestions (reviewed by officer)",
            text: r.suggestions.length
                ? ["Model estimates based on past patterns, not proven effects."]
                : ["No suggestions were generated for this report."],
            table: r.suggestions.length ? {
                head: ["Suggestion", "Score before", "Score after", "Change", "Officer decision", "Officer note"],
                body: r.suggestions.map(s => [s.title, num(s.risk_before, 1), num(s.risk_after, 1),
                `${s.drop_percent > 0 ? "-" : "+"}${Math.abs(s.drop_percent).toFixed(1)}%`, s.decision, s.officer_text || "-"])
            } : null
        });
        list.push({ title: "Officer observations", text: [i.observations || "Not yet recorded."] });
        list.push({ title: "Proposed actions", text: [i.proposed_actions || "Not yet recorded."] });
        list.push({ title: "Site photos", photos: r.photos, text: r.photos.length ? [] : ["No photos attached."] });
        list.push({
            title: "Approval status", table: {
                head: ["Item", "Detail"], body: [
                    ["Status", STATUS[i.status] || i.status], ["Submitted", day(i.submitted_at)],
                    ["Reviewed by", i.reviewer_name || "-"], ["Reviewed on", day(i.reviewed_at)],
                    ["Admin comments", i.admin_comments || "-"]]
            }
        });
        return { title: `Road Safety Investigation Report #${i.id}`, area, list };
    }

    function preview() {
        $("report").innerHTML = `<section class="rs-panel"><h2>${esc(sections.title)}</h2><p>${esc(sections.area)} · ${esc(STATUS[report.investigation.status])}</p></section>` +
            sections.list.map(s => `<section class="rs-panel"><h2>${esc(s.title)}</h2>
                ${(s.text || []).map(t => `<p class="prewrap">${esc(t)}</p>`).join("")}
                ${s.table ? `<div class="rs-table-wrap"><table class="rs-table"><thead><tr>${s.table.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
                    <tbody>${s.table.body.map(row => `<tr>${row.map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
                ${s.charts ? `<div class="rs-grid"><div><h3>Accidents by year</h3><div class="rs-chart"><canvas id="yearChart"></canvas></div></div>
                    <div><h3>Accidents by hour</h3><div class="rs-chart"><canvas id="hourChart"></canvas></div></div></div>` : ""}
                ${s.photos ? `<div class="photos">${s.photos.map(p => `<figure><img data-photo-src="${esc(p.file_path)}" alt="Loading site photo..."><figcaption>${esc(p.caption || "Site photo")}</figcaption></figure>`).join("")}</div>` : ""}
            </section>`).join("");
        const { yearly, hours } = report.stats;
        chart("yearChart", {
            type: "bar", data: { labels: yearly.map(y => y.year), datasets: severityDatasets(yearly) },
            options: { devicePixelRatio: 2, scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: "bottom" } } }
        });
        chart("hourChart", {
            type: "bar", data: { labels: hours.map(h => h.hour), datasets: [{ label: "Accidents", data: hours.map(h => h.total), backgroundColor: COLORS.primary }] },
            options: { devicePixelRatio: 2, plugins: { legend: { position: "bottom" } } }
        });
    }
    async function loadPreviewPhotos() {
        const images = $("report").querySelectorAll("img[data-photo-src]");

        await Promise.all([...images].map(async img => {
            try {
                const response = await window.fetch(img.dataset.photoSrc);

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const blob = await response.blob();
                const objectUrl = URL.createObjectURL(blob);

                img.src = objectUrl;
                img.alt = "Site photo";
            } catch (error) {
                img.alt = "Photo could not be loaded";
                console.error("Failed to load investigation photo:", error);
            }
        }));
    }

    // The built-in PDF fonts cover Latin characters only
    const clean = value => String(value ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
        .replace(/[–—]/g, "-").replace(/→/g, "->").replace(/•/g, "*").replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, "?");

    // Loads a photo and re-encodes it as JPEG so any supported format can be embedded
    const loadImage = src => new Promise(async resolve => {
        let objectUrl;
        try {
            const response = await window.fetch(src);
            if (!response.ok) return resolve(null);
            objectUrl = URL.createObjectURL(await response.blob());
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const g = canvas.getContext("2d");
                g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height);
                g.drawImage(img, 0, 0, canvas.width, canvas.height);
                URL.revokeObjectURL(objectUrl);
                resolve({ data: canvas.toDataURL("image/jpeg", 0.85), ratio: canvas.height / canvas.width });
            };
            img.onerror = () => { URL.revokeObjectURL(objectUrl); resolve(null); };
            img.src = objectUrl;
        } catch { if (objectUrl) URL.revokeObjectURL(objectUrl); resolve(null); }
    });

    async function download() {
        const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
        const margin = 15, width = 180, bottom = 280;
        let y = 20;
        const room = height => { if (y + height > bottom) { doc.addPage(); y = 20; } };
        const write = (text, size = 10, bold = false) => {
            doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size);
            const line = size * 0.48;
            for (const part of doc.splitTextToSize(clean(text), width)) {
                room(line);
                doc.text(part, margin, y);
                y += line;
            }
            y += 2;
        };
        write(sections.title, 17, true);
        write(`${sections.area}  |  ${STATUS[report.investigation.status]}`, 11);
        for (const section of sections.list) {
            room(section.charts ? 90 : section.photos?.length ? 125 : 30);
            y += 3;
            write(section.title, 13, true);
            (section.text || []).forEach(t => write(t));
            if (section.table) {
                doc.autoTable({
                    startY: y, margin: { left: margin, right: margin, top: 20 },
                    head: [section.table.head.map(clean)], body: section.table.body.map(r => r.map(clean)),
                    styles: { fontSize: 8.5, cellPadding: 1.8, overflow: "linebreak" }, headStyles: { fillColor: [37, 99, 235] }
                });
                y = doc.lastAutoTable.finalY + 6;
            }
            if (section.charts) {
                for (const [canvasId, label] of [["yearChart", "Accidents by year"], ["hourChart", "Accidents by hour"]]) {
                    const canvas = $(canvasId);
                    const height = Math.min(85, (width * canvas.height) / canvas.width);
                    const w = (height * canvas.width) / canvas.height;
                    room(height + 8);
                    write(label, 10, true);
                    doc.addImage(canvas.toDataURL("image/png"), "PNG", margin, y, w, height, undefined, "FAST");
                    y += height + 6;
                }
            }
            for (const photo of section.photos || []) {
                const image = await loadImage(photo.file_path);
                if (!image) { write(`Photo could not be loaded: ${photo.caption || photo.file_path}`); continue; }
                let w = 120, h = w * image.ratio;
                if (h > 100) { h = 100; w = h / image.ratio; }
                room(h + 10);
                doc.addImage(image.data, "JPEG", margin, y, w, h);
                y += h + 4;
                write(photo.caption || "Site photo", 9);
            }
        }
        const pages = doc.getNumberOfPages();
        for (let p = 1; p <= pages; p++) {
            doc.setPage(p).setFont("helvetica", "normal").setFontSize(8);
            doc.text(`RoadSafe AI  |  Report #${id}  |  ${report.investigation.status.toUpperCase()}  |  Page ${p} of ${pages}`, margin, 290);
        }
        doc.save(`RoadSafe_Report_${id}.pdf`);
    }

    $("back").href = id ? `investigation.html?id=${id}` : "investigation.html";
    $("download").onclick = () => RS.run($("download"), async () => {
        if (!window.jspdf) throw new Error("The PDF library did not load. Check your internet connection.");
        await download();
    });

    RS.session.then(async () => {
        if (!id) throw new Error("Open a report from an investigation.");
        report = await api(`/reports/${id}`);
        sections = build(report);
        preview();

        await loadPreviewPhotos();

        $("download").disabled = false;
    }).catch(error => notice(error.message));
})();
