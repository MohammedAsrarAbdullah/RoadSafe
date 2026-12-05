"""Scores every accident through the deployed Vercel API and rebuilds app summaries.

Run from ml-service/ with: python score.py
The Vercel /predict/batch endpoint must be deployed before this job is run.
"""
import argparse
import json
import time

import numpy as np
import pandas as pd

import prediction as pred
from db_loader import connect
from vercel_client import predict_with_vercel

MIN_LOCATION_ACCIDENTS = 3      # roads/junctions with fewer accidents are not ranked
TREND_YEARS = 5
EXTRA = ["accident_index", "accident_severity", "district", "accident_year",
         "latitude", "longitude"]


def road_name(cls, number):
    if cls == "Motorway":
        return f"M{number}"
    if cls == "A(M)":
        return f"A{number}(M)"
    return f"{cls}{number}"


def location_keys(df):
    """Road = district + road class + number. Junction = junction accidents within
    the same ~100 m grid cell (latitude/longitude rounded to 3 decimals)."""
    number = pd.to_numeric(df.first_road_number, errors="coerce").fillna(0).astype(int)
    cls = df.first_road_class.fillna("")
    district = df.district.fillna("")
    road_ok = (number > 0) & (district != "") & cls.isin(["A", "A(M)", "B", "C", "Motorway"])
    roads = [f"{d}|{c}|{n}" if ok else None for ok, d, c, n in zip(road_ok, district, cls, number)]
    lat = pd.to_numeric(df.latitude, errors="coerce")
    lng = pd.to_numeric(df.longitude, errors="coerce")
    detail = df.junction_detail.fillna("")
    junc_ok = (~detail.isin(["", pred.OFF_JUNCTION, pred.MISSING])
               & lat.notna() & lng.notna() & (district != ""))
    junctions = [f"{d}|{a:.3f}|{o:.3f}" if ok else None
                 for ok, d, a, o in zip(junc_ok, district, lat, lng)]
    labels = [road_name(c, n) if n > 0 and c in ("A", "A(M)", "B", "C", "Motorway") else ""
              for c, n in zip(cls, number)]
    return roads, junctions, labels, lat, lng


def create_tables(cur):
    # Use the same type and collation as accidents.accident_index so joins use the index
    cur.execute("SELECT COLUMN_TYPE, COLLATION_NAME FROM information_schema.COLUMNS "
                "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'accidents' "
                "AND COLUMN_NAME = 'accident_index'")
    ctype, collation = (v.decode() if isinstance(v, (bytes, bytearray)) else v for v in cur.fetchone())
    collate = f"COLLATE {collation}" if collation else ""
    cur.execute("DROP TABLE IF EXISTS accident_risk")
    cur.execute(f"""CREATE TABLE accident_risk (
        accident_index {ctype} {collate} NOT NULL,
        district VARCHAR(120), accident_year SMALLINT, severity VARCHAR(10),
        p_fatal FLOAT, p_serious FLOAT, p_slight FLOAT, risk_score FLOAT,
        road_key VARCHAR(190), junction_key VARCHAR(190))""")


def insert_many(cur, table, columns, rows, size=5000):
    sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({', '.join(['%s'] * len(columns))})"
    for i in range(0, len(rows), size):
        cur.executemany(sql, rows[i:i + size])


def aggregate(part):
    return part.groupby(["type", "key", "year"], sort=False).agg(
        district=("district", "first"), accidents=("risk", "size"), risk=("risk", "sum"),
        fatal=("fatal", "sum"), serious=("serious", "sum"), slight=("slight", "sum"),
        exp_severe=("p_sev", "sum"), var_severe=("var", "sum"),
        lat_sum=("lat", "sum"), lng_sum=("lng", "sum"), geo=("lat", "count"),
        name=("name", "first")).reset_index()


def build_location_risk(parts, year_factor):
    data = pd.concat(parts, ignore_index=True)
    # Adjust expected severe counts for year-to-year changes in how severity was recorded
    factor = data.year.map(year_factor).fillna(1.0)
    data["exp_adj"] = data.exp_severe * factor
    data["var_adj"] = data.var_severe * factor
    last_year = int(data.year.max())
    years = list(range(last_year - TREND_YEARS + 1, last_year + 1))

    total = data.groupby(["type", "key"]).agg(
        district=("district", "first"), accidents=("accidents", "sum"), risk=("risk", "sum"),
        fatal=("fatal", "sum"), serious=("serious", "sum"), slight=("slight", "sum"),
        expected=("exp_adj", "sum"), var=("var_adj", "sum"), lat_sum=("lat_sum", "sum"),
        lng_sum=("lng_sum", "sum"), geo=("geo", "sum"), name=("name", "max"))
    total = total[total.accidents >= MIN_LOCATION_ACCIDENTS].copy()
    if total.empty:
        return []
    yearly = data.pivot_table(index=["type", "key"], columns="year", values="risk", aggfunc="sum")
    counts = data.pivot_table(index=["type", "key"], columns="year", values="accidents", aggfunc="sum")
    yearly = yearly.reindex(index=total.index, columns=years).fillna(0)
    counts = counts.reindex(index=total.index, columns=years).fillna(0)

    total["avg"] = total.risk / total.accidents
    total["actual"] = total.fatal + total.serious
    total["z"] = (total.actual - total.expected) / np.sqrt(total["var"].clip(lower=1e-6))
    x = np.arange(TREND_YEARS) - (TREND_YEARS - 1) / 2
    total["slope"] = yearly.to_numpy() @ x / (x ** 2).sum()
    mean = yearly.mean(axis=1)
    recent = counts.sum(axis=1)
    # Rising: score grows by at least 10% of its average per year, with enough records
    total["rising"] = (recent >= 5) & (total.slope >= 0.10 * mean) & (
        yearly[years[-2:]].mean(axis=1) > yearly[years[:2]].mean(axis=1))
    total["unexplained"] = (total.accidents >= 10) & (total.z >= 2) & (total.actual >= 1.25 * total.expected)

    position_of = {k: i for i, k in enumerate(total.index)}
    year_risk, year_count = yearly.to_numpy(), counts.to_numpy()
    rows = []
    for kind, group in total.groupby(level="type"):
        group = group.sort_values(["risk", "accidents"], ascending=False).copy()
        n = len(group)
        position = np.arange(1, n + 1)
        group["rank"] = position
        group["priority"] = np.where(position <= max(1, round(n * 0.10)), "High",
                                     np.where(position <= round(n * 0.30), "Medium", "Low"))
        # Hidden risk: at or below the median accident count, but top 10% average score
        group["hidden"] = (group.accidents <= group.accidents.median()) & (group.avg >= group.avg.quantile(0.90))
        for (_, key), r in group.iterrows():
            parts_ = key.split("|")
            lat = r.lat_sum / r.geo if r.geo else None
            lng = r.lng_sum / r.geo if r.geo else None
            if kind == "road":
                label = f"{road_name(parts_[1], parts_[2])} ({parts_[0]})"
            else:
                where = f" on {r['name']}" if r["name"] else ""
                label = f"Junction{where} at {parts_[1]}, {parts_[2]} ({parts_[0]})"
            at = position_of[(kind, key)]
            trend = [{"year": y, "accidents": int(year_count[at, i]),
                      "risk": round(float(year_risk[at, i]), 2)} for i, y in enumerate(years)]
            rows.append((kind, key, r.district, label[:255],
                         None if lat is None else float(lat), None if lng is None else float(lng),
                         int(r.accidents), int(r.fatal), int(r.serious), int(r.slight),
                         float(r.risk), float(r.avg), float(r.expected), int(r.actual), float(r.z),
                         r.priority, int(r["rank"]), int(r.rising), float(r.slope),
                         int(r.hidden), int(r.unexplained), json.dumps(trend)))
    return rows


def build_summaries(cur):
    cur.execute("DROP TABLE IF EXISTS district_year_summary")
    cur.execute("""CREATE TABLE district_year_summary AS
        SELECT district, accident_year, COUNT(*) AS total,
               SUM(severity = 'Fatal') AS fatal, SUM(severity = 'Serious') AS serious,
               SUM(severity = 'Slight') AS slight, SUM(p_fatal) AS exp_fatal,
               SUM(p_serious) AS exp_serious, SUM(p_slight) AS exp_slight
        FROM accident_risk WHERE district IS NOT NULL
        GROUP BY district, accident_year""")

    # Grid hotspots used by the overview map; only built when missing
    cur.execute("SELECT COUNT(*) FROM information_schema.TABLES "
                "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hotspot_summary'")
    if cur.fetchone()[0]:
        return
    print("Building hotspot_summary...")
    cur.execute("""CREATE TABLE hotspot_summary AS
        SELECT grid_lat, grid_lng, grid_lat + 0.005 AS center_lat, grid_lng + 0.005 AS center_lng,
               COUNT(*) AS total_accidents, SUM(accident_severity = 'Fatal') AS fatal,
               SUM(accident_severity = 'Serious') AS serious,
               SUM(accident_severity = 'Slight') AS slight,
               SUM(number_of_casualties) AS total_casualties,
               ROUND(100 * SUM(accident_severity IN ('Fatal','Serious')) / COUNT(*), 2) AS severe_percentage,
               ROUND(SUM(number_of_casualties) / COUNT(*), 2) AS casualties_per_accident
        FROM (SELECT FLOOR(latitude * 100) / 100 AS grid_lat, FLOOR(longitude * 100) / 100 AS grid_lng,
                     accident_severity, number_of_casualties
              FROM accidents WHERE latitude IS NOT NULL AND longitude IS NOT NULL) AS g
        GROUP BY grid_lat, grid_lng""")
    cur.execute("CREATE INDEX idx_hotspot_grid ON hotspot_summary (grid_lat, grid_lng)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--batch", type=int, default=50000)
    args = ap.parse_args()
    conn = connect()
    cur = conn.cursor()
    create_tables(cur)
    columns = EXTRA + pred.DB_COLUMNS
    select = f"SELECT {', '.join(columns)} FROM accidents"
    last, done, started = None, 0, time.time()
    parts, year_totals = [], {}

    while True:
        if last is None:
            cur.execute(f"{select} ORDER BY accident_index LIMIT %s", (args.batch,))
        else:
            cur.execute(f"{select} WHERE accident_index > %s ORDER BY accident_index LIMIT %s",
                        (last, args.batch))
        rows = cur.fetchall()
        if not rows:
            break
        df = pd.DataFrame(rows, columns=columns)
        last = df.accident_index.iloc[-1]
        # Primary scoring is performed by the deployed Vercel model API.
        features = pred.build_features(df)
        p = predict_with_vercel(features)
        risk = pred.risk_scores(p)
        roads, junctions, names, lat, lng = location_keys(df)
        year = pd.to_numeric(df.accident_year, errors="coerce")

        out = [(i, d, None if pd.isna(y) else int(y), s, float(a), float(b), float(c), float(r), rk, jk)
               for i, d, y, s, a, b, c, r, rk, jk in zip(
                   df.accident_index, df.district, year, df.accident_severity,
                   p[:, 0], p[:, 1], p[:, 2], risk, roads, junctions)]
        insert_many(cur, "accident_risk",
                    ["accident_index", "district", "accident_year", "severity", "p_fatal",
                     "p_serious", "p_slight", "risk_score", "road_key", "junction_key"], out)
        conn.commit()

        p_sev = p[:, 0] + p[:, 1]
        base = pd.DataFrame({
            "year": year, "district": df.district, "risk": risk, "p_sev": p_sev,
            "var": p_sev * (1 - p_sev), "fatal": (df.accident_severity == "Fatal").astype(int),
            "serious": (df.accident_severity == "Serious").astype(int),
            "slight": (df.accident_severity == "Slight").astype(int),
            "lat": lat, "lng": lng, "name": names})
        for y, g in base.groupby("year"):
            t = year_totals.setdefault(int(y), [0.0, 0.0])
            t[0] += float((g.fatal + g.serious).sum())
            t[1] += float(g.p_sev.sum())
        for kind, keys in (("road", roads), ("junction", junctions)):
            part = base.assign(type=kind, key=keys).dropna(subset=["key", "year"])
            if len(part):
                parts.append(aggregate(part.astype({"year": int})))
        done += len(df)
        print(f"  scored {done:,} accidents ({time.time() - started:.0f}s)", flush=True)

    if not done:
        raise SystemExit("The accidents table is empty.")
    print("Indexing...")
    cur.execute("ALTER TABLE accident_risk ADD PRIMARY KEY (accident_index), "
                "ADD KEY idx_risk_district (district, accident_year), "
                "ADD KEY idx_risk_road (road_key), ADD KEY idx_risk_junction (junction_key)")

    print("Ranking roads and junctions...")
    factor = {y: (a / e if e else 1.0) for y, (a, e) in year_totals.items()}
    ranked = build_location_risk(parts, factor)
    cur.execute("DROP TABLE IF EXISTS location_risk")
    cur.execute("""CREATE TABLE location_risk (
        id INT AUTO_INCREMENT PRIMARY KEY, location_type VARCHAR(10) NOT NULL,
        location_key VARCHAR(190) NOT NULL, district VARCHAR(120), label VARCHAR(255),
        latitude DOUBLE, longitude DOUBLE, accidents INT, fatal INT, serious INT, slight INT,
        risk_score DOUBLE, avg_score DOUBLE, expected_severe DOUBLE, actual_severe INT,
        severe_z DOUBLE, priority VARCHAR(8), rank_overall INT, rising TINYINT,
        rising_slope DOUBLE, hidden TINYINT, unexplained TINYINT, yearly TEXT,
        UNIQUE KEY uq_location (location_type, location_key),
        KEY idx_loc_rank (location_type, risk_score),
        KEY idx_loc_district (location_type, district, risk_score))""")
    insert_many(cur, "location_risk",
                ["location_type", "location_key", "district", "label", "latitude", "longitude",
                 "accidents", "fatal", "serious", "slight", "risk_score", "avg_score",
                 "expected_severe", "actual_severe", "severe_z", "priority", "rank_overall",
                 "rising", "rising_slope", "hidden", "unexplained", "yearly"], ranked, 2000)

    print("Building summary tables...")
    build_summaries(cur)
    conn.commit()
    cur.close()
    conn.close()
    print(f"Done: {done:,} accidents, {len(ranked):,} ranked locations.")


if __name__ == "__main__":
    main()
