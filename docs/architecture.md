# MVP architecture

This project downloads and displays EUR/USD 1-minute bid candles. It has no trading, replay, simulation, account, journal, authentication, or database features.

## Data flow

```text
scripts/download_data.py
        -> app/data/fetch_dukascopy.py
        -> data/parquet/EURUSD/YYYY-MM.parquet

Browser -> Flask page and /api/candles -> app/data/store.py -> Parquet
                                      -> local Lightweight Charts bundle
```

## Components

- `app/data/fetch_dukascopy.py` downloads Dukascopy EUR/USD candles by calendar month, converts timestamps to UTC, and atomically writes Parquet files. Completed months have a `.complete` marker so reruns can skip them.
- `scripts/download_data.py` accepts UTC `--start` and exclusive `--end` dates and invokes the downloader. Any month touched by the requested range is downloaded as a whole calendar month.
- `app/data/store.py` reads monthly files, filters timestamps to `[start, end)`, and formats rows as UTC Unix-second OHLC records.
- `app/web/routes_api.py` serves `GET /api/candles` for `EURUSD`. It validates the date range, reports missing month files, and caps responses at 50,000 candles.
- `app/web/routes_pages.py` renders the single page. `index.html` provides the date controls and chart container; `chart.js` fetches candles and renders them with the locally vendored Lightweight Charts 4.2.3 bundle.
- `run.py` starts the Flask development server.

## Data and time conventions

Parquet files live under `data/parquet/EURUSD/` and are excluded from Git. All date inputs and stored timestamps use UTC. API ranges include the start and exclude the end. Dukascopy has no candle for market-closed periods, so weekends and other feed gaps remain absent.

The API response uses Lightweight Charts' candle format: `time` is a UTC Unix timestamp in seconds, with numeric `open`, `high`, `low`, and `close` fields. Missing month files return 404; invalid requests return 400; ranges exceeding the candle limit return 413. Users select shorter ranges instead of the server resampling data.

## Dependencies

Python dependencies are listed in `requirements.txt`: Flask, `dukascopy-python`, pandas, and pyarrow. Lightweight Charts is served from `app/web/static/vendor/`; no frontend package manager or external CDN is needed.
