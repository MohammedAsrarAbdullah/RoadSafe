# RoadSafe AI

Road-accident analytics, risk ranking, district comparison and officer investigations. Historical accident severity probabilities are obtained only from the deployed Vercel model API. No local model artifact or local inference server is used.

## Requirements
- Node.js 18+
- Python 3.11+ (only for the optional Vercel-backed historical scoring/import job)
- MySQL 8
- Network access to the deployed Vercel API when running the scoring job

## Local setup
1. Back up your database.
2. Copy `.env.example` to `.env` and configure the local MySQL connection and Vercel API URL.
3. Run `npm install`.
4. Run `npm run setup` to create/migrate application tables.
5. Run `npm start` and open http://localhost:5000.

If upgrading an older database, run `npm run setup` again after backing up. To remove the two legacy, unused tables (`feature_importance` and `report_pins`), inspect and then run `database/cleanup_legacy_tables.sql` manually.

## Historical scoring
The optional `npm run score` job reads accident rows from local MySQL, maps them to the Vercel model's 17 input fields and calls the deployed `/predict/batch` endpoint. It rebuilds `accident_risk`, `location_risk`, `district_year_summary` and hotspot summaries. It does not load a local classifier. Install `ml-service/requirements.txt` before running it.

Deploy `vercel-api-update/main.py` to the Vercel-connected model repository if `/predict/batch` is not already available. Verify the route in the deployed `/docs` before scoring a large dataset.

## Suggestions
Investigation suggestions are evidence-led signals calculated from the MySQL accident records. They compare severe-accident shares for recorded condition groups with the selected location baseline. They are descriptive associations, not causal estimates or claims that an intervention will reduce risk by a stated amount.

## Photos
Investigation photos are stored as binary data in MySQL (`investigation_photos.photo_data`) with their MIME type. Back up the database accordingly.

## Database deployment
Use local MySQL while developing. Keep credentials in environment variables; when moving to Railway or another managed MySQL provider, update `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`, set `DB_SSL=true` if the provider requires TLS, and run a verified backup/restore migration.

## Security note
The current role selector is a demo role switcher, not authentication. Do not expose this deployment publicly until real authentication, authorization hardening, HTTPS and rate limiting are implemented.
