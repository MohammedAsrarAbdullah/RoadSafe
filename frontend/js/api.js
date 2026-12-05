// Shared browser helpers for API requests, demo sessions, charts and form controls.
(function initializeRoadSafeHelpers() {
    const API_BASE = window.location.protocol.startsWith("http")
        ? `${window.location.origin}/api`
        : "http://localhost:5000/api";

    const nativeFetch = window.fetch.bind(window);

    // The role selector is a demo convenience, not an authentication mechanism.
    const userStore = {
        get() {
            try {
                return Number(localStorage.getItem("rs-user")) || null;
            } catch {
                return null;
            }
        },
        set(userId) {
            try {
                localStorage.setItem("rs-user", userId);
            } catch {
                // Private browsing may disable local storage.
            }
        }
    };

    // Resolve the available demo users once. Other API requests wait for this promise.
    const session = nativeFetch(`${API_BASE}/users`)
        .then(response => response.json())
        .then(({data = []}) => {
            data.forEach(user => {
                user.role = String(user.role).toLowerCase();
            });

            const selectedUser = data.find(user => user.id === userStore.get()) || data[0] || null;
            if (selectedUser) userStore.set(selectedUser.id);

            return {users: data, user: selectedUser};
        })
        .catch(() => ({users: [], user: null}));

    // Attach the currently selected demo user to every request made to this backend.
    window.fetch = async (url, options = {}) => {
        if (!String(url).includes("/api/")) {
            return nativeFetch(url, options);
        }

        const {user} = await session;
        const headers = new Headers(options.headers || {});
        if (user) headers.set("X-User-Id", user.id);

        return nativeFetch(url, {...options, headers});
    };

    async function api(path, {method = "GET", body, raw, type} = {}) {
        const options = {method, headers: {}};

        if (raw) {
            options.body = raw;
            options.headers["Content-Type"] = type;
        } else if (body !== undefined) {
            options.body = JSON.stringify(body);
            options.headers["Content-Type"] = "application/json";
        }

        let response;
        try {
            response = await window.fetch(`${API_BASE}${path}`, options);
        } catch {
            throw new Error("Cannot reach the server. Is it running (npm start)?");
        }

        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(result.message || `Request failed (${response.status}).`);
        }

        return result.data !== undefined ? result.data : result;
    }

    // Escape values before placing them in HTML templates.
    const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);

    const formatNumber = (value, digits = 0) => Number(value || 0).toLocaleString("en-GB", {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits
    });

    const percentage = (part, whole) => (whole ? (100 * part) / whole : 0);

    const formatDate = value => {
        if (!value) return "—";
        const dateValue = String(value).length === 10 ? `${value}T00:00:00` : value;
        return new Date(dateValue).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    };

    const COLORS = {
        fatal: "#b91c1c",
        serious: "#f97316",
        slight: "#60a5fa",
        primary: "#2563eb",
        second: "#7c3aed",
        grey: "#cbd5e1"
    };

    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const chartInstances = new Map();

    function renderChart(id, config) {
        chartInstances.get(id)?.destroy();

        const canvas = document.getElementById(id);
        if (!canvas || !window.Chart) return null;

        config.options = {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            ...config.options
        };

        const instance = new Chart(canvas, config);
        chartInstances.set(id, instance);
        return instance;
    }

    function severityDatasets(rows, stack = "s") {
        return ["slight", "serious", "fatal"].map(key => ({
            label: key[0].toUpperCase() + key.slice(1),
            data: rows.map(row => row[key]),
            backgroundColor: COLORS[key],
            stack
        }));
    }

    function showNotice(message, kind = "error") {
        const noticeBox = document.getElementById("rsNotice");
        if (!noticeBox) {
            alert(message);
            return;
        }

        noticeBox.textContent = message;
        noticeBox.className = `rs-alert rs-${kind}`;
        noticeBox.hidden = false;
        noticeBox.scrollIntoView({block: "nearest", behavior: "smooth"});
    }

    function clearNotice() {
        const noticeBox = document.getElementById("rsNotice");
        if (noticeBox) noticeBox.hidden = true;
    }

    // Run an async action with button state and shared error reporting.
    async function runAction(button, action) {
        clearNotice();
        if (button) button.disabled = true;

        try {
            return await action();
        } catch (error) {
            showNotice(error.message);
            return undefined;
        } finally {
            if (button) button.disabled = false;
        }
    }

    function buildOptions(values, selected, blankLabel) {
        const blankOption = blankLabel !== undefined
            ? `<option value="">${escapeHtml(blankLabel)}</option>`
            : "";

        const optionsHtml = values.map(item => {
            const [value, label] = Array.isArray(item) ? item : [item, item];
            const isSelected = String(value) === String(selected ?? "");
            return `<option value="${escapeHtml(value)}" ${isSelected ? "selected" : ""}>${escapeHtml(label)}</option>`;
        }).join("");

        return blankOption + optionsHtml;
    }

    // Build the district/road/junction picker and return a function that reads its selection.
    async function targetPicker(container, preset = {}) {
        const filterOptions = await api("/dashboard/filters");
        const districts = Array.isArray(filterOptions.districts)
            ? filterOptions.districts
            : (Array.isArray(filterOptions.district) ? filterOptions.district : []);
        const selectedDistrict = preset.district || (preset.type === "district" ? preset.key : "");

        container.innerHTML = `
            <label>Investigate
                <select data-f="type">${buildOptions([
            ["district", "Whole district"],
            ["road", "Road"],
            ["junction", "Junction"]
        ], preset.type || "district")}</select>
            </label>
            <label>District
                <select data-f="district">${buildOptions(districts, selectedDistrict, "Choose a district")}</select>
            </label>
            <label data-f="locationWrap">Location (highest risk first)
                <select data-f="location"></select>
            </label>`;

        const field = name => container.querySelector(`[data-f="${name}"]`);
        let latestRequest = 0;

        async function refreshLocations() {
            const type = field("type").value;
            const district = field("district").value;
            field("locationWrap").hidden = type === "district";

            if (type === "district" || !district) {
                field("location").innerHTML = buildOptions([], "", "Choose a district first");
                return;
            }

            const requestId = ++latestRequest;
            const query = new URLSearchParams({type, district, pageSize: 100});
            const result = await api(`/ranking?${query}`);
            if (requestId !== latestRequest) return;

            const locations = (Array.isArray(result.rows) ? result.rows : []).map(row => [
                row.location_key,
                `${row.label} · ${row.priority} · score ${formatNumber(row.risk_score)}`
            ]);

            if (preset.key && preset.type === type && !locations.some(([key]) => key === preset.key)) {
                locations.unshift([preset.key, preset.label || preset.key]);
            }

            field("location").innerHTML = buildOptions(
                locations,
                preset.key,
                locations.length ? "Choose a location" : "No ranked locations here"
            );
        }

        field("type").onchange = field("district").onchange = () => {
            refreshLocations().catch(error => showNotice(error.message));
        };
        await refreshLocations();

        return () => {
            const type = field("type").value;
            const key = type === "district" ? field("district").value : field("location").value;
            if (!key) throw new Error("Choose what to investigate.");
            return {location_type: type, location_key: key};
        };
    }

    window.RS = {
        BASE: API_BASE,
        session,
        setUser: userStore.set,
        api,
        esc: escapeHtml,
        num: formatNumber,
        pct: percentage,
        day: formatDate,
        chart: renderChart,
        severityDatasets,
        notice: showNotice,
        clearNotice,
        run: runAction,
        options: buildOptions,
        targetPicker,
        COLORS,
        MONTHS,
        DAYS
    };
})();
