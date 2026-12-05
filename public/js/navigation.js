// Builds the sidebar and header around each page's <main id="page">
(function () {
    const PAGES = [
        ["index", "index.html", "fa-house", "Overview"],
        ["dashboard", "dashboard.html", "fa-chart-line", "EDA Dashboard"],
        ["hotspots", "hotspots.html", "fa-map-location-dot", "Hotspot Analysis"],
        ["compare", "compare.html", "fa-code-compare", "District Comparison"],
        ["ranking", "ranking.html", "fa-ranking-star", "Risk Ranking"],
        ["investigation", "investigation.html", "fa-clipboard-list", "Investigations"],
        ["admin", "admin.html", "fa-user-shield", "Admin Review"]
    ];
    const main = document.getElementById("page");
    if (!main) return;
    const {page, title, subtitle} = document.body.dataset;
    const shell = document.createElement("div");
    shell.className = "app-layout";
    shell.innerHTML = `
        <aside class="sidebar">
            <div class="brand">
                <div class="brand-icon"><i class="fa-solid fa-shield-halved"></i></div>
                <div class="brand-text"><h2>RoadSafe <span>AI</span></h2></div>
            </div>
            <div class="sidebar-label">MAIN MENU</div>
            <nav class="sidebar-nav">${PAGES.map(([id, href, icon, name]) => `
                <a href="${href}" class="nav-link ${id === page ? "active" : ""}" data-nav="${id}" title="${name}">
                    <i class="fa-solid ${icon}"></i><span>${name}</span></a>`).join("")}
            </nav>
        </aside>
        <div class="main-wrapper">
            <header class="top-header">
                <div class="header-title"><h1></h1><p></p></div>
                <div class="header-right"></div>
            </header>
        </div>`;
    shell.querySelector("h1").textContent = title || "";
    shell.querySelector(".header-title p").textContent = subtitle || "";
    document.body.prepend(shell);
    shell.querySelector(".main-wrapper").appendChild(main);
    const note = document.createElement("div");
    note.id = "rsNotice";
    note.hidden = true;
    note.setAttribute("role", "alert");
    main.prepend(note);
})();
