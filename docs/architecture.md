Browser (Lightweight Charts + JS UI)
        │  JSON over HTTP
Flask (thin routes: validate input, call services, return JSON)
        │
Services / domain layer (plain Python, no Flask imports)
   ├─ market data     candles, resampling
   ├─ sim engine      orders, fills, positions, PnL, slippage, spread, commission
   ├─ rules           prop firm limits, risk rules
   ├─ tax             computed on closed trades
   ├─ journal         notes, tags, screenshots linked to trades
   └─ strategy runner (later) drives the sim engine candle by candle
        │
Storage: Parquet/DuckDB for candles, SQLite/Postgres for everything else

backtester/                      # master folder (git repo root)
├── README.md
├── LICENSE
├── .gitignore                   # ignore data/, instance/, .venv/, __pycache__/
├── requirements.txt             # or pyproject.toml
├── .env.example                 # SECRET_KEY, DB path, data path (copy to .env)
├── run.py                       # entry point: creates the app and runs it
│
├── app/
│   ├── __init__.py              # create_app(): config, blueprints, session setup
│   ├── config.py                # dev/prod settings, paths
│   ├── db.py                    # SQLAlchemy/SQLite setup, session helpers
│   │
│   ├── web/                     # everything the browser touches
│   │   ├── __init__.py
│   │   ├── routes_pages.py      # "/", "/journal", "/settings" (render templates)
│   │   ├── routes_api.py        # /api/candles, /api/step, /api/order, ...
│   │   ├── templates/
│   │   │   ├── layout.html
│   │   │   ├── index.html       # chart + trade panel
│   │   │   ├── journal.html
│   │   │   └── reports.html     # prop firm / tax results
│   │   └── static/
│   │       ├── styles.css
│   │       ├── js/
│   │       │   ├── chart.js     # Lightweight Charts setup, markers, price lines
│   │       │   ├── replay.js    # Next/Play controls, cursor state
│   │       │   ├── trade.js     # Buy/Sell panel, order calls to the API
│   │       │   └── api.js       # small fetch wrapper
│   │       └── vendor/          # lightweight-charts.standalone.production.js
│   │
│   ├── data/                    # market data, no trading logic
│   │   ├── __init__.py
│   │   ├── fetch_dukascopy.py   # download with dukascopy_python → Parquet
│   │   ├── store.py             # read Parquet, slice by time range
│   │   └── resample.py          # 1m → 5m / 1h / 4h / 1d
│   │
│   ├── sim/                     # the engine: pure Python, no Flask imports
│   │   ├── __init__.py
│   │   ├── models.py            # Account, Order, Position, Trade, Fill
│   │   ├── engine.py            # on_candle(): check orders, stops, targets, equity
│   │   ├── fills.py             # fill model interface + implementations
│   │   ├── slippage.py          # fixed, spread-based, volatility-based
│   │   ├── costs.py             # spread, commission, swap
│   │   └── session.py           # replay session: cursor, state, save/load
│   │
│   ├── rules/                   # prop firm and risk rules
│   │   ├── __init__.py
│   │   ├── base.py              # Rule interface: check(account) → ok/breached
│   │   ├── prop_firm.py         # daily loss, max drawdown, profit target, min days
│   │   └── presets/             # one file per firm/challenge config (YAML or JSON)
│   │
│   ├── tax/
│   │   ├── __init__.py
│   │   ├── calculator.py        # takes closed trades + tax profile → report
│   │   └── profiles/            # per-jurisdiction rulesets (YAML or JSON)
│   │
│   ├── journal/
│   │   ├── __init__.py
│   │   ├── models.py            # JournalEntry, Tag, Attachment
│   │   └── service.py           # create/edit/search entries, link to trades
│   │
│   ├── strategies/              # later
│   │   ├── __init__.py
│   │   ├── base.py              # Strategy class: on_candle(candle, account) → orders
│   │   ├── runner.py            # feeds candles through the same sim engine
│   │   └── examples/            # sample strategies (e.g. moving average cross)
│   │
│   └── analytics/               # later: stats on any trade list
│       ├── __init__.py
│       └── metrics.py           # win rate, expectancy, drawdown, Sharpe, equity curve
│
├── data/                        # local only, gitignored
│   ├── raw/                     # downloaded Dukascopy files
│   └── parquet/
│       └── EURUSD/
│           ├── 2020.parquet
│           └── ...
│
├── instance/                    # local only, gitignored
│   ├── app.db                   # SQLite: sessions, trades, journal
│   └── flask_session/           # your filesystem sessions
│
├── scripts/                     # one-off command-line tools
│   ├── download_data.py         # wraps data/fetch_dukascopy.py
│   └── build_parquet.py         # convert raw → Parquet, validate gaps
│
├── tests/
│   ├── test_engine.py           # most important: fills, stops, PnL by hand-checked cases
│   ├── test_fills.py
│   ├── test_rules.py
│   ├── test_resample.py
│   └── test_tax.py
│
└── docs/
    ├── architecture.md
    └── fill-model-assumptions.md