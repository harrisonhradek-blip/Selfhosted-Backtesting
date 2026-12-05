/* Lightweight Charts 4.2.3 is loaded locally by index.html. */
(function () {
    const container = document.getElementById('chart-container');
    const form = document.getElementById('chart-controls');
    const startInput = document.getElementById('start-date');
    const endInput = document.getElementById('end-date');
    const loadButton = document.getElementById('load-button');
    const playButton = document.getElementById('play-button');
    const stepButton = document.getElementById('step-button');
    const speedInput = document.getElementById('playback-speed');
    const status = document.getElementById('chart-status');
    const initialCandleCount = 100;
    let playbackSpeedMs = 500;
    let allCandles = [];
    let visibleCandleCount = 0;
    let playbackTimer = null;

    const chart = LightweightCharts.createChart(container, {
        width: container.clientWidth,
        height: container.clientHeight,
        layout: { background: { color: '#ffffff' }, textColor: '#172033' },
        crosshair: {
            mode: LightweightCharts.CrosshairMode.Normal,
            vertLine: {
                color: '#64748b',
                width: 1,
                style: LightweightCharts.LineStyle.Dotted,
            },
            horzLine: {
                color: '#64748b',
                width: 1,
                style: LightweightCharts.LineStyle.Dotted,
            },
        },
        timeScale: { timeVisible: true, secondsVisible: false },
    });
    const candlesticks = chart.addCandlestickSeries();

    function renderVisibleCandles() {
        candlesticks.setData(allCandles.slice(0, visibleCandleCount));
    }

    function showNextCandle() {
        if (visibleCandleCount >= allCandles.length) {
            stopPlayback();
            return false;
        }
        visibleCandleCount += 1;
        renderVisibleCandles();
        status.textContent = visibleCandleCount + ' of ' + allCandles.length + ' candles shown.';
        if (visibleCandleCount >= allCandles.length) stopPlayback();
        return true;
    }

    function stopPlayback() {
        if (playbackTimer !== null) {
            clearInterval(playbackTimer);
            playbackTimer = null;
        }
        playButton.textContent = 'Play';
    }

    function playCandles() {
        if (playbackTimer !== null) {
            stopPlayback();
            return;
        }
        if (visibleCandleCount >= allCandles.length) return;
        playbackSpeedMs = Math.max(50, Number(speedInput.value) || 500);
        playButton.textContent = 'Pause';
        playbackTimer = setInterval(showNextCandle, playbackSpeedMs);
    }

    // Keep these callable from the browser console or other page controls.
    window.playCandles = playCandles;
    window.showNextCandle = showNextCandle;
    window.stopCandlePlayback = stopPlayback;
    speedInput.addEventListener('change', function () {
        playbackSpeedMs = Math.max(50, Number(speedInput.value) || 500);
        if (playbackTimer !== null) {
            stopPlayback();
            playCandles();
        }
    });
    playButton.addEventListener('click', playCandles);
    stepButton.addEventListener('click', showNextCandle);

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
        stopPlayback();
        playButton.disabled = true;
        stepButton.disabled = true;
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
                allCandles = [];
                visibleCandleCount = 0;
                candlesticks.setData([]);
                status.textContent = 'No candles in this range';
                return;
            }

            allCandles = payload.candles;
            visibleCandleCount = Math.min(initialCandleCount, allCandles.length);
            renderVisibleCandles();
            chart.timeScale().fitContent();
            status.textContent = visibleCandleCount + ' of ' + allCandles.length + ' candles shown.';
            playButton.disabled = visibleCandleCount >= allCandles.length;
            stepButton.disabled = visibleCandleCount >= allCandles.length;
        } catch (error) {
            status.textContent = error instanceof TypeError
                ? 'Network error while loading candles. Check your connection and try again.'
                : error.message;
        } finally {
            loadButton.disabled = false;
            playButton.disabled = allCandles.length === 0 || visibleCandleCount >= allCandles.length;
            stepButton.disabled = allCandles.length === 0 || visibleCandleCount >= allCandles.length;
        }
    });
}());
