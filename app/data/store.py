from __future__ import annotations

from datetime import datetime
from typing import Iterator
from pathlib import Path

import pandas as pd

from app.data.fetch_dukascopy import PROJECT_ROOT, _validate_range


def _data_root(data_dir: Path | None) -> Path:
    return Path(data_dir) if data_dir is not None else PROJECT_ROOT / "data"


def _requested_months(start: datetime, end: datetime) -> Iterator[datetime]:
    month = start.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    while month < end:
        yield month
        year, number = month.year, month.month + 1
        if number == 13:
            year, number = year + 1, 1
        month = month.replace(year=year, month=number)


def missing_months(start: datetime, end: datetime, *, data_dir: Path | None = None) -> list[str]:
    _validate_range(start, end)
    base = _data_root(data_dir) / "parquet" / "EURUSD"
    return [month.strftime("%Y-%m") for month in _requested_months(start, end)
            if not (base / f"{month:%Y-%m}.parquet").is_file()]


def load_candles(start: datetime, end: datetime, *, data_dir: Path | None = None) -> list[dict[str, int | float]]:
    _validate_range(start, end)
    base = _data_root(data_dir) / "parquet" / "EURUSD"
    files = [base / f"{month:%Y-%m}.parquet" for month in _requested_months(start, end)]
    frames = [pd.read_parquet(path) for path in files if path.is_file()]
    if not frames:
        return []
    frame = pd.concat(frames).sort_index()
    if not isinstance(frame.index, pd.DatetimeIndex):
        raise ValueError("Parquet candles must have a timestamp index")
    if frame.index.tz is None:
        raise ValueError("Parquet candle timestamps must be timezone-aware")
    frame.index = frame.index.tz_convert("UTC")
    frame = frame.loc[(frame.index >= pd.Timestamp(start)) & (frame.index < pd.Timestamp(end))]
    candles = []
    for timestamp, row in frame.iterrows():
        candles.append({
            "time": int(timestamp.timestamp()),
            "open": float(row.open),
            "high": float(row.high),
            "low": float(row.low),
            "close": float(row.close),
        })
    return candles
