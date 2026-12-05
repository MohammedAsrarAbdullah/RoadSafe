(function () {
    const $ = id => document.getElementById(id);
    const {api, chart, num, esc, day, run, notice, severityDatasets, COLORS} = RS;
    const params = new URLSearchParams(location.search);
    const id = Number(params.get("id")) || null;
    let user, current, editable = false;

    /* ---------- List and create ---------- */
    async function showList(users) {
        $("listView").hidden = false;
        const admin = user.role === "admin";
        $("listTitle").textContent = admin ? "All investigations" : "My investigations";
        if (admin) {
            $("assignWrap").hidden = false;
            $("officer").innerHTML = RS.options(users.filter(u => u.role === "officer")
                .map(u => [u.id, `${u.name} (${u.assigned_district || "no district"})`]), "", "Choose an officer");
        }
        const preset = params.get("new")
            ? {type: params.get("type"), key: params.get("key"), district: params.get("district"), label: params.get("label")}
            : {district: user.assigned_district};
        if (params.get("new")) notice("Check the selection below, then create the draft.", "success");
        const target = await RS.targetPicker($("picker"), preset);
        $("createForm").onsubmit = event => {
            event.preventDefault();
            run($("createBtn"), async () => {
                const created = await api("/investigations", {method: "POST", body: {...target(), officer_id: $("officer").value}});
                location.href = `investigation.html?id=${created.id}`;
            });
        };
        const rows = await api("/investigations");
        $("list").innerHTML = rows.map(r => `<tr>
            <td><a href="investigation.html?id=${r.id}">#${r.id}</a></td>
            <td><a href="investigation.html?id=${r.id}">${esc(r.location_label || r.road_or_junction || r.district)}</a></td>
            <td>${esc(r.district)}</td><td>${esc(r.officer_name)}${r.assigned_by ? " (assigned)" : ""}</td>
            <td><span class="rs-badge rs-${r.status}">${r.status}</span></td><td>${day(r.updated_at)}</td>
            <td>${r.officer_id === user.id && ["draft", "returned"].includes(r.status) ? `<button class="rs-btn rs-danger" data-delete-investigation="${r.id}">Delete</button>` : "—"}</td></tr>`).join("")
            || `<tr><td colspan="7">No investigations yet.</td></tr>`;
        $("list").onclick = event => {
            const button = event.target.closest("[data-delete-investigation]");
            if (button) deleteInvestigation(Number(button.dataset.deleteInvestigation));
        };
    }

    async function deleteInvestigation(investigationId) {
        if (!confirm(`Delete investigation #${investigationId}? Its photos, suggestions and intervention actions will also be deleted. This cannot be undone.`)) return;
        try {
            await api(`/investigations/${investigationId}`, {method: "DELETE"});
            if (id) location.href = "investigation.html";
            else location.reload();
        } catch (error) { notice(error.message); }
    }

    /* ---------- Detail ---------- */
    async function showDetail() {
        const report = await api(`/reports/${id}`);
        current = report.investigation;
        editable = current.officer_id === user.id && ["draft", "returned"].includes(current.status);
        $("detailView").hidden = false;
        $("reportLink").href = `report.html?id=${id}`;
        $("deleteDetailBtn").hidden = !(current.officer_id === user.id && ["draft", "returned"].includes(current.status));
        $("deleteDetailBtn").onclick = () => deleteInvestigation(id);
        $("title").textContent = `Investigation #${id}: ${current.location_label || current.road_or_junction || current.district}`;
        $("meta").innerHTML = `${esc(current.district)} · Officer: ${esc(current.officer_name)} ·
            <span class="rs-badge rs-${current.status}">${current.status}</span>`;
        const comment = current.admin_comments ? ` Admin comments: ${esc(current.admin_comments)}` : "";
        const notes = {
            returned: `<div class="rs-alert rs-warning">Returned for changes.${comment}</div>`,
            submitted: `<div class="rs-alert rs-warning">Waiting for admin review. Figures are frozen as submitted.</div>`,
            approved: `<div class="rs-alert rs-success">Approved on ${day(current.reviewed_at)} by ${esc(current.reviewer_name)}. The report is locked.${comment}</div>`,
            draft: comment ? `<div class="rs-alert rs-warning">${comment}</div>` : ""
        };
        $("statusNote").innerHTML = notes[current.status] || "";
        renderData(report);

        $("visitDate").value = current.visit_date || "";
        $("observations").value = current.observations || "";
        $("actions").value = current.proposed_actions || "";
        ["visitDate", "observations", "actions"].forEach(f => ($(f).disabled = !editable));
        $("formActions").hidden = $("photoForm").hidden = !editable;
        if (editable && (!report.suggestions || report.suggestions.length === 0)) {
            $("suggestions").innerHTML = `<p class="rs-muted">Preparing evidence-based suggestions from the accident database...</p>`;
            try {
                const generated = await api(`/recommendations/investigation/${id}/generate`, {method: "POST"});
                $("profile").innerHTML = Recommendations.profileTable(generated.profile);
                $("suggestions").innerHTML = Recommendations.reviewList(generated.suggestions, editable);
                if (!generated.suggestions.length) $("suggestions").innerHTML = `<p class="rs-muted">No condition groups show a higher severe-accident share than the location baseline in the available records.</p>`;
            } catch (error) {
                $("suggestions").innerHTML = `<p class="rs-muted">Suggestions could not be prepared: ${esc(error.message)}</p>`;
            }
        } else {
            $("suggestions").innerHTML = Recommendations.reviewList(report.suggestions || [], editable);
        }
        await renderPhotos(report.photos);
        $("reviewPanel").hidden = !(user.role === "admin" && current.status === "submitted");
        if (current.status === "approved") await loadPlan();
    }

    function renderData({stats, insights, location: place, topLocations}) {
        ["total", "fatal", "serious", "slight"].forEach(k => ($(k).textContent = num(stats.cards[k])));
        chart("trendChart", {
            type: "bar", data: {labels: stats.yearly.map(r => r.year), datasets: severityDatasets(stats.yearly)},
            options: {scales: {x: {stacked: true}, y: {stacked: true}}, plugins: {legend: {position: "bottom"}}}
        });
        chart("hourChart", {
            type: "bar", data: {labels: stats.hours.map(h => h.hour), datasets: [{label: "Accidents", data: stats.hours.map(h => h.total), backgroundColor: COLORS.primary}]},
            options: {plugins: {legend: {display: false}}}
        });
        $("trendInsight").textContent = insights.trend;
        $("timeInsight").textContent = [insights.time, insights.danger].filter(Boolean).join(" ");
        $("conditions").innerHTML = `<p>${esc(insights.severity)}</p><table class="rs-table"><tbody>${[["weather", "Weather"], ["light", "Light"], ["road", "Road surface"]].map(([k, name]) =>
            `<tr><td>${name}</td><td>${stats.common[k].map(c => `${esc(c.value)} (${c.share.toFixed(0)}%)`).join("<br>")}</td></tr>`).join("")}</tbody></table>`;
        $("ranking").innerHTML = place
            ? `<p><span class="rs-badge rs-${place.priority}">${place.priority}</span> Rank ${num(place.rank_overall)} among ${place.location_type}s</p>
               <p>Risk score ${num(place.risk_score, 1)} · average ${num(place.avg_score, 2)} per accident</p>
               <p>${["rising", "hidden", "unexplained"].filter(f => place[f]).map(f => `<span class="rs-badge rs-Medium">${f} risk flag</span>`).join(" ") || "No special flags."}</p>`
            : topLocations.length
                ? `<p>Highest-risk locations in this district</p><table class="rs-table"><tbody>${topLocations.map(l =>
                    `<tr><td>${esc(l.label)}</td><td><span class="rs-badge rs-${l.priority}">${l.priority}</span></td><td>${num(l.risk_score, 1)}</td></tr>`).join("")}</tbody></table>`
                : "<p>No ranking available for this location.</p>";
    }

    async function renderPhotos(photos) {
        document.querySelectorAll("[data-photo-object-url]").forEach(node => URL.revokeObjectURL(node.dataset.photoObjectUrl));
        $("photos").innerHTML = photos.map(p => `<figure><a data-photo-link="${p.id}" target="_blank"><img data-photo-image="${p.id}" alt="${esc(p.caption || "Site photo")}"></a>
            <figcaption>${esc(p.caption || "No caption")}</figcaption>
            ${editable ? `<button type="button" class="rs-btn rs-danger" data-photo="${p.id}">Remove</button>` : ""}</figure>`).join("")
            || `<p class="rs-muted">No photos added.</p>`;
        await Promise.all(photos.map(async photo => {
            try {
                const response = await window.fetch(photo.file_path);
                if (!response.ok) throw new Error("Photo could not be loaded.");
                const objectUrl = URL.createObjectURL(await response.blob());
                const image = document.querySelector(`[data-photo-image="${photo.id}"]`);
                const link = document.querySelector(`[data-photo-link="${photo.id}"]`);
                if (image && link) { image.src = objectUrl; link.href = objectUrl; image.dataset.photoObjectUrl = objectUrl; }
                else URL.revokeObjectURL(objectUrl);
            } catch (error) { console.warn(error.message); }
        }));
    }

    const save = () => api(`/investigations/${id}`, {
        method: "PUT", body: {
            visit_date: $("visitDate").value || null, observations: $("observations").value, proposed_actions: $("actions").value
        }
    });

    async function refreshParts() {
        const data = await api(`/investigations/${id}`);
        $("suggestions").innerHTML = Recommendations.reviewList(data.recommendations, editable);
        await renderPhotos(data.photos);
    }

    function wireDetail() {
        $("reportForm").onsubmit = e => e.preventDefault();
        $("saveBtn").onclick = () => run($("saveBtn"), async () => {await save(); notice("Draft saved.", "success");});
        $("submitBtn").onclick = () => run($("submitBtn"), async () => {
            await save();
            if (!confirm("Submit for approval? You cannot edit while it is under review.")) return notice("Draft saved, not submitted.", "success");
            await api(`/investigations/${id}/submit`, {method: "PATCH"});
            await showDetail();
            notice("Submitted for approval.", "success");
        });
        $("suggestions").onclick = event => {
            const button = event.target.closest("[data-decision]");
            if (!button) return;
            const box = button.closest(".suggestion");
            run(button, async () => {
                await api(`/recommendations/${box.dataset.id}`, {
                    method: "PATCH",
                    body: {decision: button.dataset.decision, officer_text: box.querySelector("textarea").value}
                });
                const badge = box.querySelector(".rs-badge");
                badge.className = `rs-badge rs-${button.dataset.decision}`;
                badge.textContent = button.dataset.decision;
            });
        };
        $("uploadBtn").onclick = () => run($("uploadBtn"), async () => {
            const file = $("photoFile").files[0];
            if (!file) throw new Error("Choose a photo first.");
            if (file.size > 8 * 1024 * 1024) throw new Error("The photo is larger than 8 MB.");
            const caption = encodeURIComponent($("photoCaption").value);
            await api(`/investigations/${id}/photos?caption=${caption}`, {method: "POST", raw: file, type: file.type});
            $("photoFile").value = $("photoCaption").value = "";
            await refreshParts();
        });
        $("photos").onclick = event => {
            const button = event.target.closest("[data-photo]");
            if (button && confirm("Remove this photo?")) run(button, async () => {
                await api(`/investigations/${id}/photos/${button.dataset.photo}`, {method: "DELETE"});
                await refreshParts();
            });
        };
        document.querySelectorAll("[data-review]").forEach(button => (button.onclick = () => run(button, async () => {
            await api(`/investigations/${id}/review`, {
                method: "PATCH",
                body: {decision: button.dataset.review, admin_comments: $("adminComments").value}
            });
            await showDetail();
            notice(`Investigation ${button.dataset.review}.`, "success");
        })));
        $("actionForm").onsubmit = event => {
            event.preventDefault();
            run(event.submitter, async () => {
                await api("/interventions", {
                    method: "POST", body: {
                        investigation_id: id, action_title: $("actionTitle").value, responsible_department: $("actionDepartment").value,
                        priority: $("actionPriority").value, target_date: $("actionDate").value || null
                    }
                });
                event.target.reset();
                await loadPlan();
            });
        };
        $("plan").onchange = event => {
            const select = event.target.closest("[data-action]");
            if (select) run(select, async () => {
                try {await api(`/interventions/${select.dataset.action}/status`, {method: "PATCH", body: {status: select.value}});}
                finally {await loadPlan();}
            });
        };
    }

    // Follow-up actions on approved investigations (admin manages them)
    async function loadPlan() {
        $("planPanel").hidden = false;
        $("actionForm").hidden = user.role !== "admin";
        const actions = await api(`/interventions/investigation/${id}`);
        const statuses = ["pending", "in_progress", "completed", "cancelled"];
        $("plan").innerHTML = actions.length ? `<div class="rs-table-wrap"><table class="rs-table"><thead><tr><th>Action</th><th>Department</th><th>Priority</th><th>Target</th><th>Status</th></tr></thead><tbody>${actions.map(a =>
            `<tr><td>${esc(a.action_title)}</td><td>${esc(a.responsible_department || "—")}</td><td>${esc(a.priority)}</td><td>${day(a.target_date)}</td>
             <td>${user.role === "admin" ? `<select class="rs-input" data-action="${a.id}">${RS.options(statuses.map(s => [s, s.replace("_", " ")]), a.status)}</select>` : esc(a.status.replace("_", " "))}</td></tr>`).join("")}</tbody></table></div>`
            : `<p class="rs-muted">No actions recorded yet.</p>`;
    }

    RS.session.then(async session => {
        user = session.user;
        if (!user) return;
        if (id) {wireDetail(); await showDetail();}
        else await showList(session.users);
    }).catch(error => notice(error.message));
})();
