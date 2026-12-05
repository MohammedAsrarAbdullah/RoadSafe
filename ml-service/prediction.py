"""Turns database rows into model inputs and returns calibrated probabilities."""
import numpy as np
import pandas as pd

WEIGHTS = np.array([10.0, 3.0, 1.0])          # risk score weights, same order
FEATURES = ["Weather_Conditions", "Light_Conditions", "Road_Surface_Conditions", "Road_Type",
    "Speed_limit", "Urban_or_Rural_Area", "1st_Road_Class", "Junction_Detail", "Junction_Control",
    "Number_of_Vehicles", "Special_Conditions_at_Site", "2nd_Road_Class", "2nd_Road_Number",
    "1st_Road_Number", "Hour", "Weekday", "Month"]
OFF_JUNCTION = "Not at junction or within 20 metres"
MISSING = "Data missing or out of range"
WEEKDAYS = {1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday",
            5: "Friday", 6: "Saturday", 7: "Sunday"}

# Columns needed from the accidents table
DB_COLUMNS = [
    "weather_conditions", "light_conditions", "road_surface_conditions", "road_type",
    "speed_limit", "urban_or_rural_area", "first_road_class", "junction_detail",
    "junction_control", "number_of_vehicles", "special_conditions_at_site",
    "second_road_class", "second_road_number", "first_road_number",
    "accident_hour", "recorded_day_of_week", "accident_month",
]


def _text(series, fill):
    """Strings with blanks and NULLs replaced by `fill`."""
    out = series.astype("object").where(series.notna(), fill)
    return out.map(lambda v: fill if str(v).strip() in ("", "NULL") else str(v).strip())


def _int_text(series, fill, width=0):
    num = pd.to_numeric(series, errors="coerce")
    return pd.Series([fill if pd.isna(v) else str(int(v)).zfill(width) for v in num],
                     index=series.index, dtype="object")


def _road_number(cls, number):
    """The model was trained on 'CLASS|NUMBER' (for example 'A|3218'), or '0'."""
    num = pd.to_numeric(number, errors="coerce").fillna(0).astype(int)
    return pd.Series([f"{c}|{n}" if n > 0 else "0" for c, n in zip(cls, num)],
                     index=number.index, dtype="object")


def build_features(df):
    """Map database columns to the training columns. The CSV import stored the
    values 'None' and 'Data missing or out of range' as NULL, so they are restored here."""
    x = pd.DataFrame(index=df.index)
    x["Weather_Conditions"] = _text(df["weather_conditions"], MISSING)
    x["Light_Conditions"] = _text(df["light_conditions"], "Darkness - lighting unknown")
    x["Road_Surface_Conditions"] = _text(df["road_surface_conditions"], MISSING)
    x["Road_Type"] = _text(df["road_type"], "Unknown")
    x["Speed_limit"] = _int_text(df["speed_limit"], "")
    x["Urban_or_Rural_Area"] = _text(df["urban_or_rural_area"], "Unallocated")
    first = _text(df["first_road_class"], "Unclassified")
    x["1st_Road_Class"] = first
    x["Junction_Detail"] = _text(df["junction_detail"], MISSING)
    control = _text(df["junction_control"], "")
    off = x["Junction_Detail"] == OFF_JUNCTION
    control = control.mask((control == "") & off, "Not applicable - off junction")
    x["Junction_Control"] = control.mask(control == "", MISSING)
    x["Number_of_Vehicles"] = pd.to_numeric(df["number_of_vehicles"], errors="coerce").astype(float)
    x["Special_Conditions_at_Site"] = _text(df["special_conditions_at_site"], "None")
    second = _text(df["second_road_class"], "NA")
    x["2nd_Road_Class"] = second
    x["2nd_Road_Number"] = _road_number(second, df["second_road_number"])
    x["1st_Road_Number"] = _road_number(first, df["first_road_number"])
    x["Hour"] = _int_text(df["accident_hour"], "<blank>", 2)
    day = pd.to_numeric(df["recorded_day_of_week"], errors="coerce")
    x["Weekday"] = pd.Series([WEEKDAYS.get(int(d), "") if not pd.isna(d) else "" for d in day],
                             index=df.index, dtype="object")
    x["Month"] = _int_text(df["accident_month"], "", 2)
    return x[FEATURES]


def risk_scores(p):
    """10 x P(Fatal) + 3 x P(Serious) + 1 x P(Slight) for every accident."""
    return p @ WEIGHTS
