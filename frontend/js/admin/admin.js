(function () {
    const $ = id => document.getElementById(id);
    const {api, esc, day, run, notice} = RS;
    const area = r => r.location_label || r.road_or_junction || r.district;

    async function load() {
        const rows = await api("/investigations");
        ["submitted", "draft", "returned", "approved"].forEach(s => ($(s).textContent = rows.filter(r => r.status === s).length));
        $("queue").innerHTML = rows.filter(r => r.status === "submitted").map(r => `<div class="queue-item" data-id="${r.id}">
            <strong>#${r.id} ${esc(area(r))}</strong> · ${esc(r.district)} · ${esc(r.officer_name)} · visit ${day(r.visit_date)}
            <div class="excerpt"><b>Observations:</b> ${esc(r.observations)}</div>
            <div class="excerpt"><b>Proposed actions:</b> ${esc(r.proposed_actions)}</div>
            <textarea class="rs-input" rows="2" maxlength="2000" aria-label="Comments" placeholder="Comments (required when returning)"></textarea>
            <div class="rs-actions">
                <a class="rs-btn rs-secondary" href="report.html?id=${r.id}">Read full report</a>
                <button class="rs-btn" data-review="approved">Approve and lock</button>
                <button class="rs-btn rs-danger" data-review="returned">Return</button>
            </div></div>`).join("") || `<p class="rs-muted">Nothing is waiting for review.</p>`;
        $("all").innerHTML = rows.map(r => `<tr><td><a href="investigation.html?id=${r.id}">#${r.id}</a></td>
            <td>${esc(area(r))}</td><td>${esc(r.officer_name)}</td>
            <td><span class="rs-badge rs-${r.status}">${r.status}</span></td><td>${day(r.updated_at)}</td></tr>`).join("")
            || `<tr><td colspan="5">No investigations yet.</td></tr>`;
    }

    $("queue").onclick = event => {
        const button = event.target.closest("[data-review]");
        if (!button) return;
        const item = button.closest(".queue-item");
        run(button, async () => {
            await api(`/investigations/${item.dataset.id}/review`, {
                method: "PATCH",
                body: {decision: button.dataset.review, admin_comments: item.querySelector("textarea").value}
            });
            await load();
            notice(`Investigation #${item.dataset.id} ${button.dataset.review}.`, "success");
        });
    };

    RS.session.then(async ({users, user}) => {
        if (!user || user.role !== "admin") {
            notice("This page is for the admin. Choose the administrator in the role switcher.", "warning");
            return;
        }
        $("content").hidden = false;
        $("officer").innerHTML = RS.options(users.filter(u => u.role === "officer")
            .map(u => [u.id, `${u.name} (${u.assigned_district || "no district"})`]), "", "Choose an officer");
        await load();
        const target = await RS.targetPicker($("picker"));
        $("assignForm").onsubmit = event => {
            event.preventDefault();
            run($("assignBtn"), async () => {
                const created = await api("/investigations", {method: "POST", body: {...target(), officer_id: $("officer").value}});
                await load();
                notice(`Investigation #${created.id} assigned.`, "success");
            });
        };
    }).catch(error => notice(error.message));
})();
