# Frontend JavaScript guide

The scripts are organized around the existing pages. They share the `RS` helpers
created by `api.js`; do not create page-specific copies of the API client.

| File | Responsibility |
|---|---|
| `api.js` | Shared HTTP client, demo-user header, formatting, notices, charts and location picker |
| `navigation.js` | Shared sidebar/header shell |
| `role-switcher.js` | Demo role selection in the header |
| `main.js` | Overview map, hotspot layer and investigation-related map interactions |
| `dashboard/eda.js` | EDA filters, KPI cards, charts and district detail |
| `hotspots/hotspots.js` | Hotspot page controls and map rendering |
| `ranking/ranking.js` | Risk ranking filters, comparison and location detail panels |
| `investigation/investigation.js` | Officer/admin investigation workflow and actions |
| `investigation/recommendations.js` | Recommendation review and preview rendering |
| `admin/admin.js` | Admin investigation queue and officer assignment |
| `comparison/compare.js` | District comparison filters and visualizations |
| `reports/report_pdf.js` | Investigation report layout and PDF export |

All frontend and backend JavaScript files were passed through a consistent
formatting pass. The pass only changes whitespace/indentation; it does not rename
functions, change request URLs, or alter application logic. Syntax was checked
with Node.js after formatting.
