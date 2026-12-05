/* =========================================
   ROADSAFE AI - INVESTIGATION DASHBOARD
========================================= */

const API_BASE_URL = `${window.location.origin}/api`;

let investigationsData = [];
let investigationStatusFilter = "all";
let investigationSearchQuery = "";


/* =========================================
   FETCH INVESTIGATIONS
========================================= */

async function fetchInvestigations() {
    console.log("1️⃣ fetchInvestigations() started");

    const container = document.getElementById("investigationContainer");

    container.innerHTML = `
        <div class="investigation-loading">
            Loading investigations...
        </div>
    `;

    try {
        const response = await fetch(`${API_BASE_URL}/investigations`);

        console.log("2️⃣ Response received:", response.status);

        const result = await response.json();

        console.log("3️⃣ API data:", result);

        if (Array.isArray(result)) {
            investigationsData = result;
        } else if (Array.isArray(result.data)) {
            investigationsData = result.data;
        } else if (Array.isArray(result.investigations)) {
            investigationsData = result.investigations;
        } else {
            investigationsData = [];
        }

        console.log("4️⃣ investigationsData:", investigationsData);
        console.log("5️⃣ Calling renderInvestigationDashboard()");

        renderInvestigationDashboard();

        console.log("6️⃣ Dashboard rendering finished");

    } catch (error) {
        console.error("Investigation loading error:", error);
    }
}


/* =========================================
   DASHBOARD STATISTICS
========================================= */

function getInvestigationStatistics() {

    return {
        total: investigationsData.length,

        draft: investigationsData.filter(
            item => item.status === "draft"
        ).length,

        submitted: investigationsData.filter(
            item => item.status === "submitted"
        ).length,

        returned: investigationsData.filter(
            item => item.status === "returned"
        ).length,

        approved: investigationsData.filter(
            item => item.status === "approved"
        ).length
    };
}


/* =========================================
   RENDER DASHBOARD
========================================= */

function renderInvestigationDashboard() {

    const container = document.getElementById(
        "investigationContainer"
    );

    if (!container) return;

    const statistics = getInvestigationStatistics();

    const filteredInvestigations = investigationsData.filter(
        investigation => {

            const matchesStatus =
                investigationStatusFilter === "all" ||
                investigation.status === investigationStatusFilter;

            const searchableText = [
                investigation.district,
                investigation.road_or_junction,
                investigation.observations,
                investigation.proposed_actions,
                investigation.status,
                investigation.id
            ]
                .join(" ")
                .toLowerCase();

            const matchesSearch = searchableText.includes(
                investigationSearchQuery.toLowerCase()
            );

            return matchesStatus && matchesSearch;
        }
    );


    /* =========================================
       RENDER DASHBOARD HTML
    ========================================= */

    container.innerHTML = `

        <div class="investigation-dashboard">

            <!-- HEADER -->

            <div class="investigation-dashboard-header">

                <div class="investigation-header-content">


                    <h2>Investigation Dashboard</h2>

                    <p>
                        Monitor, review and manage road safety
                        investigations across hotspots.
                    </p>

                </div>

                <button
                    class="investigation-refresh-btn"
                    id="investigationRefreshBtn"
                >

                    <i class="fa-solid fa-rotate-right"></i>

                    Refresh

                </button>

            </div>


            <!-- STATISTICS -->

            <div class="investigation-stat-grid">

                <div class="investigation-stat-card total">

                    <div class="investigation-stat-icon">
                        <i class="fa-solid fa-folder-open"></i>
                    </div>

                    <div>
                        <span>Total Investigations</span>

                        <h3>${statistics.total}</h3>
                    </div>

                </div>


                <div class="investigation-stat-card draft">

                    <div class="investigation-stat-icon">
                        <i class="fa-solid fa-file-pen"></i>
                    </div>

                    <div>
                        <span>Draft</span>

                        <h3>${statistics.draft}</h3>
                    </div>

                </div>


                <div class="investigation-stat-card submitted">

                    <div class="investigation-stat-icon">
                        <i class="fa-solid fa-paper-plane"></i>
                    </div>

                    <div>
                        <span>Submitted</span>

                        <h3>${statistics.submitted}</h3>
                    </div>

                </div>


                <div class="investigation-stat-card returned">

                    <div class="investigation-stat-icon">
                        <i class="fa-solid fa-rotate-left"></i>
                    </div>

                    <div>
                        <span>Returned</span>

                        <h3>${statistics.returned}</h3>
                    </div>

                </div>


                <div class="investigation-stat-card approved">

                    <div class="investigation-stat-icon">
                        <i class="fa-solid fa-circle-check"></i>
                    </div>

                    <div>
                        <span>Approved</span>

                        <h3>${statistics.approved}</h3>
                    </div>

                </div>

            </div>


            <!-- FILTERS -->

            <div class="investigation-toolbar">

                <div class="investigation-search">

                    <i class="fa-solid fa-magnifying-glass"></i>

                    <input
                        type="text"
                        id="investigationSearch"
                        placeholder="Search district, road or investigation..."
                        value="${escapeInvestigationHTML(investigationSearchQuery)}"
                    >

                </div>


                <div class="investigation-filter">

                    <select id="investigationStatusFilter">

                        <option value="all"
                            ${investigationStatusFilter === "all" ? "selected" : ""}
                        >
                            All Statuses
                        </option>

                        <option value="draft"
                            ${investigationStatusFilter === "draft" ? "selected" : ""}
                        >
                            Draft
                        </option>

                        <option value="submitted"
                            ${investigationStatusFilter === "submitted" ? "selected" : ""}
                        >
                            Submitted
                        </option>

                        <option value="returned"
                            ${investigationStatusFilter === "returned" ? "selected" : ""}
                        >
                            Returned
                        </option>

                        <option value="approved"
                            ${investigationStatusFilter === "approved" ? "selected" : ""}
                        >
                            Approved
                        </option>

                    </select>

                </div>

            </div>


            <!-- INVESTIGATION LIST HEADER -->

            <div class="investigation-list-header">

                <div>
                    <h3>Investigation Records</h3>

                    <p>
                        ${filteredInvestigations.length}
                        investigation(s) found
                    </p>
                </div>

            </div>


            <!-- INVESTIGATION LIST -->

            <div class="investigation-list">

                ${filteredInvestigations.length > 0
            ?
            filteredInvestigations.map(
                investigation =>
                    createInvestigationCard(investigation)
            ).join("")
            :
            `
                        <div class="investigation-empty">

                            <div class="investigation-empty-icon">
                                <i class="fa-solid fa-folder-open"></i>
                            </div>

                            <h3>No investigations found</h3>

                            <p>
                                There are no investigations matching
                                your current search or filter.
                            </p>

                        </div>
                    `
        }

            </div>

        </div>

    `;


    /* =========================================
       REFRESH BUTTON
    ========================================= */

    const refreshButton = document.getElementById(
        "investigationRefreshBtn"
    );

    refreshButton.addEventListener("click", function () {

        fetchInvestigations();

    });


    /* =========================================
       SEARCH EVENT
    ========================================= */

    const searchInput = document.getElementById(
        "investigationSearch"
    );

    searchInput.addEventListener("input", function () {

        investigationSearchQuery = this.value;

        const cursorPosition = this.selectionStart;

        renderInvestigationDashboard();

        const newSearchInput = document.getElementById(
            "investigationSearch"
        );

        newSearchInput.focus();

        newSearchInput.setSelectionRange(
            cursorPosition,
            cursorPosition
        );

    });


    /* =========================================
       STATUS FILTER EVENT
    ========================================= */

    const statusFilter = document.getElementById(
        "investigationStatusFilter"
    );

    statusFilter.addEventListener("change", function () {

        investigationStatusFilter = this.value;

        renderInvestigationDashboard();

    });


    /* =========================================
       VIEW DETAILS BUTTON EVENTS
       NAVIGATE TO SEPARATE PAGE
    ========================================= */

    container
        .querySelectorAll(".investigation-view-btn")
        .forEach(button => {

            button.addEventListener("click", function () {

                const investigationId =
                    this.dataset.investigationId;

                window.location.href =
                    `investigation.html?id=${investigationId}`;

            });

        });

}

/* =========================================
   INVESTIGATION CARD
========================================= */


function createInvestigationCard(investigation) {
    const status = investigation.status || "unknown";
    const statusInfo = getInvestigationStatusInfo(status);

    const investigationId = String(investigation.id ?? "");
    const district = investigation.district || "District not specified";
    const road = investigation.road_or_junction || "Road/Junction not specified";

    const visitDate = investigation.visit_date
        ? formatInvestigationDate(investigation.visit_date)
        : "Not specified";

    // Show only a short preview on the overview card
    const observations = (
        investigation.observations || "No observations provided."
    ).trim();

    const observationPreview = observations.length > 110
        ? observations.slice(0, 110).trimEnd() + "..."
        : observations;

    return `
        <article class="investigation-card investigation-card-compact">

            <div class="investigation-card-header">
                <div class="investigation-card-title">

                    <div class="investigation-card-icon">
                        <i class="fa-solid fa-clipboard-list"></i>
                    </div>

                    <div>
                        <h3>
                            Investigation #${escapeInvestigationHTML(investigationId)}
                        </h3>

                        <span class="investigation-card-date">
                            <i class="fa-regular fa-calendar"></i>
                            Visit date: ${escapeInvestigationHTML(visitDate)}
                        </span>
                    </div>
                </div>

                <span class="investigation-status ${statusInfo.className}">
                    <i class="${statusInfo.icon}"></i>
                    ${escapeInvestigationHTML(statusInfo.label)}
                </span>
            </div>

            <div class="investigation-card-location">

                <div class="investigation-location-item">
                    <i class="fa-solid fa-map-location-dot"></i>
                    <div>
                        <span>District</span>
                        <strong>${escapeInvestigationHTML(district)}</strong>
                    </div>
                </div>

                <div class="investigation-location-item">
                    <i class="fa-solid fa-road"></i>
                    <div>
                        <span>Road / Junction</span>
                        <strong>${escapeInvestigationHTML(road)}</strong>
                    </div>
                </div>

            </div>

            <div class="investigation-card-section investigation-card-summary">
                <div class="investigation-section-title">
                    <i class="fa-solid fa-eye"></i>
                    Officer Observations
                </div>

                <p>${escapeInvestigationHTML(observationPreview)}</p>
            </div>

            <div class="investigation-card-footer">

                <span class="investigation-record-id">
                    <i class="fa-solid fa-hashtag"></i>
                    ID: ${escapeInvestigationHTML(investigationId)}
                </span>

                <button
                    class="investigation-view-btn"
                    data-investigation-id="${escapeInvestigationHTML(investigationId)}"
                >
                    View Details
                    <i class="fa-solid fa-arrow-right"></i>
                </button>

            </div>

        </article>
    `;
}



/* =========================================
   STATUS HELPERS
========================================= */

function getInvestigationStatusInfo(status) {

    const statuses = {

        draft: {
            label: "Draft",
            className: "status-draft",
            icon: "fa-solid fa-file-pen"
        },

        submitted: {
            label: "Submitted",
            className: "status-submitted",
            icon: "fa-solid fa-paper-plane"
        },

        returned: {
            label: "Returned",
            className: "status-returned",
            icon: "fa-solid fa-rotate-left"
        },

        approved: {
            label: "Approved",
            className: "status-approved",
            icon: "fa-solid fa-circle-check"
        }

    };

    return statuses[status] || {

        label: status,

        className: "status-unknown",

        icon: "fa-solid fa-circle-question"

    };
}


/* =========================================
   DATE FORMATTER
========================================= */

function formatInvestigationDate(dateString) {

    const date = new Date(dateString);

    if (isNaN(date.getTime())) {
        return dateString;
    }

    return date.toLocaleDateString("en-GB", {

        day: "2-digit",

        month: "short",

        year: "numeric"

    });
}


/* =========================================
   HTML ESCAPE
========================================= */

function escapeInvestigationHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


/* =========================================
   VIEW DETAILS
========================================= */

async function viewInvestigationDetails(investigationId) {

    try {

        const container = document.getElementById(
            "investigationContainer"
        );

        if (!container) return;

        // Loading state
        container.innerHTML = `
            <div class="investigation-loading">
                <div class="loading-spinner"></div>
                <p>Loading investigation details...</p>
            </div>
        `;

        const response = await fetch(
            `${API_BASE_URL}/investigations/${investigationId}`
        );

        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status}`);
        }

        const result = await response.json();

        console.log("Investigation Details:", result);

        const investigation =
            result.data ||
            result.investigation ||
            result;

        // Normalize status
        const status = (
            investigation.status || "unknown"
        ).toLowerCase();

        const statusClass = [
            "draft",
            "submitted",
            "returned",
            "approved"
        ].includes(status)
            ? `status-${status}`
            : "status-unknown";

        const statusLabel =
            status.charAt(0).toUpperCase() +
            status.slice(1);

        // Escape text before inserting into HTML
        const district = escapeInvestigationHTML(
            investigation.district || "N/A"
        );

        const road = escapeInvestigationHTML(
            investigation.road_or_junction || "N/A"
        );

        const observations = escapeInvestigationHTML(
            investigation.observations || "No observations provided."
        );

        const proposedActions = escapeInvestigationHTML(
            investigation.proposed_actions || "No proposed actions provided."
        );

        const adminComments = escapeInvestigationHTML(
            investigation.admin_comments || "No admin feedback available."
        );

        const visitDate = investigation.visit_date
            ? new Date(investigation.visit_date).toLocaleDateString(
                "en-IN",
                {
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                }
            )
            : "N/A";


        // Render details view
        container.innerHTML = `

            <div class="investigation-details-view">

                <!-- TOP BAR -->

                <div class="investigation-details-header">

                    <button
                        class="investigation-back-btn"
                        id="investigationBackBtn"
                    >
                        <i class="fa-solid fa-arrow-left"></i>
                        Back to Investigations
                    </button>

                    <div class="investigation-details-heading">

                        <div>
                            <span class="investigation-eyebrow">
                                FIELD INVESTIGATION
                            </span>

                            <h2>
                                Investigation #${investigationId}
                            </h2>
                        </div>

                        <span class="investigation-status ${statusClass}">
                            ${statusLabel}
                        </span>

                    </div>

                </div>


                <!-- OVERVIEW -->

                <div class="investigation-details-card">

                    <div class="investigation-details-section-header">
                        <i class="fa-solid fa-circle-info"></i>
                        <h3>Investigation Overview</h3>
                    </div>

                    <div class="investigation-details-grid">

                        <div class="investigation-details-item">

                            <span>District</span>

                            <strong>${district}</strong>

                        </div>

                        <div class="investigation-details-item">

                            <span>Road / Junction</span>

                            <strong>${road}</strong>

                        </div>

                        <div class="investigation-details-item">

                            <span>Visit Date</span>

                            <strong>${visitDate}</strong>

                        </div>

                        <div class="investigation-details-item">

                            <span>Investigation ID</span>

                            <strong>#${investigationId}</strong>

                        </div>

                    </div>

                </div>


                <!-- OBSERVATIONS -->

                <div class="investigation-details-card">

                    <div class="investigation-details-section-header">

                        <i class="fa-solid fa-eye"></i>

                        <h3>Officer Observations</h3>

                    </div>

                    <p class="investigation-details-text">
                        ${observations}
                    </p>

                </div>


                <!-- PROPOSED ACTIONS -->

                <div class="investigation-details-card">

                    <div class="investigation-details-section-header">

                        <i class="fa-solid fa-lightbulb"></i>

                        <h3>Proposed Actions</h3>

                    </div>

                    <p class="investigation-details-text">
                        ${proposedActions}
                    </p>

                </div>


                <!-- ADMIN FEEDBACK -->

                <div class="investigation-details-card admin">

                    <div class="investigation-details-section-header">

                        <i class="fa-solid fa-comment-dots"></i>

                        <h3>Admin Review</h3>

                    </div>

                    <div class="investigation-details-admin-status">

                        <span class="investigation-status ${statusClass}">
                            ${statusLabel}
                        </span>

                    </div>

                    <p class="investigation-details-text">
                        ${adminComments}
                    </p>

                </div>

            </div>

        `;


        // Back button
        document.getElementById(
            "investigationBackBtn"
        ).addEventListener("click", function () {

            renderInvestigationDashboard();

        });


    } catch (error) {

        console.error(
            "Unable to fetch investigation details:",
            error
        );

        const container = document.getElementById(
            "investigationContainer"
        );

        if (container) {

            container.innerHTML = `
                <div class="investigation-error">

                    <div class="investigation-error-icon">
                        <i class="fa-solid fa-circle-exclamation"></i>
                    </div>

                    <h3>Unable to load investigation</h3>

                    <p>
                        Something went wrong while retrieving
                        the investigation details.
                    </p>

                    <button
                        class="investigation-view-btn"
                        id="investigationBackBtn"
                    >
                        <i class="fa-solid fa-arrow-left"></i>
                        Back to Investigations
                    </button>

                </div>
            `;

            document.getElementById(
                "investigationBackBtn"
            ).addEventListener("click", function () {

                renderInvestigationDashboard();

            });

        }

    }

}


/* =========================================
   INITIALIZE DASHBOARD
========================================= */

fetchInvestigations();
