/* Lightweight Charts 4.2.3 is loaded locally by index.html. */
(function () {
    const container = document.getElementById('chart-container');
    const form = document.getElementById('chart-controls');
    const startInput = document.getElementById('start-date');
    const endInput = document.getElementById('end-date');
    const loadButton = document.getElementById('load-button');
    const status = document.getElementById('chart-status');

    const chart = LightweightCharts.createChart(container, {
        width: container.clientWidth,
        height: container.clientHeight,
        layout: { background: { color: '#ffffff' }, textColor: '#172033' },
        timeScale: { timeVisible: true, secondsVisible: false },
    });
    const candlesticks = chart.addCandlestickSeries();

    function resizeChart() {
        chart.resize(container.clientWidth, container.clientHeight);
    }

    new ResizeObserver(resizeChart).observe(container);
    window.addEventListener('resize', resizeChart);

    form.addEventListener('submit', async function (event) {
        event.preventDefault();

        const start = startInput.value;
        const end = endInput.value;
        if (!start || !end) {
            status.textContent = 'Choose both a start date and an end date.';
            return;
        }
        if (start >= end) {
            status.textContent = 'Start date must be before end date.';
            return;
        }

        loadButton.disabled = true;
        status.textContent = 'Loading…';

        try {
            const query = new URLSearchParams({ symbol: 'EURUSD', start: start, end: end });
            const response = await fetch('/api/candles?' + query.toString());
            const payload = await response.json();
            if (!response.ok) {
                const message = payload.error && payload.error.message
                    ? payload.error.message
                    : 'The candle request failed.';
                throw new Error(message);
            }

            if (!payload.candles || payload.candles.length === 0) {
                candlesticks.setData([]);
                status.textContent = 'No candles in this range';
                return;
            }

            candlesticks.setData(payload.candles);
            chart.timeScale().fitContent();
            status.textContent = payload.candles.length + ' candles loaded.';
        } catch (error) {
            status.textContent = error instanceof TypeError
                ? 'Network error while loading candles. Check your connection and try again.'
                : error.message;
        } finally {
            loadButton.disabled = false;
        }
    });
}());
