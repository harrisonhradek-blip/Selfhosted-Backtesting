# EUR/USD Candle Viewer

A small, self-hosted Flask app for downloading EUR/USD 1-minute bid candles from Dukascopy, storing them as local Parquet files, and viewing a date range as a candlestick chart.

![Preview of what it looks like](docs/preview.png)

## Requirements

Python is the only development/runtime requirement. The chart library is included locally; Node.js and a CDN are not used.

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

### macOS / Linux

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

## Download candles

```sh
python scripts/download_data.py --start 2024-01-01 --end 2024-02-01
```

The dates are UTC and end is exclusive. Downloads are made in whole calendar months intersecting the selected range. Files are stored at `data/parquet/EURUSD/YYYY-MM.parquet`. The `data/` directory is gitignored. Candles are EUR/USD bid prices at 1-minute intervals; timestamps are UTC. Rerunning the command skips completed months and retries unfinished months.

Downloading requires internet access to Dukascopy. FX market closures, including weekends, naturally have no candles.

## Run

```sh
python run.py
```

Open <http://127.0.0.1:5000>. Select a start date and an end date, then click **Load**. The page sends a GET request for the selected range. If the required month files are missing, the server downloads them from Dukascopy before returning candles for the exact selected window. The end date is exclusive. Responses are limited to 50,000 candles, roughly one to two months of 1-minute FX data; choose a shorter range if the API reports that the limit was exceeded.

The chart library is served from the app's local static files, so running the app does not require npm or a CDN.
