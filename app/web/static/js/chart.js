/* Lightweight Charts 4.2.3 is loaded locally by index.html. */
(function () {
    const container = document.getElementById('chart-container');
    const form = document.getElementById('chart-controls');
    const startInput = document.getElementById('start-date');
    const endInput = document.getElementById('end-date');
    const loadButton = document.getElementById('load-button');
    const startCard = document.querySelector('.chart-start-card');
    const startCardTitle = document.getElementById('start-card-title');
    const playbackControls = document.getElementById('playback-controls');
    const playButton = document.getElementById('play-button');
    const stepButton = document.getElementById('step-button');
    const speedInput = document.getElementById('playback-speed');
    const status = document.getElementById('chart-status');
    const balanceDisplay = document.getElementById('account-balance');
    const positionDisplay = document.getElementById('position-summary');
    const orderForm = document.getElementById('order-form');
    const unitsInput = document.getElementById('order-units');
    const orderStatus = document.getElementById('order-status');
    const submitOrder = document.getElementById('submit-order');
    const sideButtons = Array.from(document.querySelectorAll('.side-button'));
    const metricValue = document.getElementById('metric-value');
    const metricPercent = document.getElementById('metric-percent');
    const metricLeftover = document.getElementById('metric-leftover');
    const submitLabel = document.getElementById('submit-label');
    const submitUnits = document.getElementById('submit-units');
    const positionsList = document.getElementById('positions-list');
    const equityDisplay = document.getElementById('account-equity');
    const accountTabs = Array.from(document.querySelectorAll('.account-tab'));
    const limitAdd = document.getElementById('limit-add');
    const limitMenu = document.getElementById('limit-menu');
    const chartStage = document.querySelector('.chart-stage');
    let accountView = 'positions';
    let candlesticks = null;
    let limitLines = [];
    let overlayItems = [];
    let overlaySig = '';
    let crosshairLimitPrice = null;
    let limitHoverTimer = null;
    const toast = document.getElementById('order-toast');
    const toastDetails = document.getElementById('order-toast-details');
    const pair = 'EUR/USD';
    const initialCandleCount = 100;
    let playbackSpeedMs = 500;
    let allCandles = [];
    let visibleCandleCount = 0;
    let playbackTimer = null;
    const accountKey = 'eurusd-paper-account-v1';
    let account;
    try {
        account = JSON.parse(localStorage.getItem(accountKey)) || { balance: 100000, positions: [], markers: [], orders: [] };
        if (!Array.isArray(account.positions)) account.positions = account.position ? [{ ...account.position, side: 'buy', openedAt: Date.now() }] : [];
        if (!Array.isArray(account.markers)) account.markers = [];
        if (!Array.isArray(account.orders)) account.orders = [];
        if (!Number.isFinite(account.balance) || account.balance < 0) throw new Error('Invalid account');
    } catch (error) {
        account = { balance: 100000, positions: [], markers: [], orders: [] };
    }
    let selectedSide = null;

    function money(value) { return '$' + Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function latestPrice() { return visibleCandleCount ? allCandles[visibleCandleCount - 1].close : 0; }
    function pnl(position, price) { return (position.side === 'buy' ? price - position.entryPrice : position.entryPrice - price) * position.units; }
    function positionDuration(position) {
        const seconds = Math.max(0, Math.floor((Date.now() - position.openedAt) / 1000));
        return seconds < 60 ? seconds + 's' : seconds < 3600 ? Math.floor(seconds / 60) + 'm' : Math.floor(seconds / 3600) + 'h ' + Math.floor(seconds % 3600 / 60) + 'm';
    }
    function showToast(message) {
        toastDetails.textContent = message;
        toast.classList.add('is-visible');
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(function () { toast.classList.remove('is-visible'); }, 5000);
    }

    function renderAccount() {
        balanceDisplay.textContent = '$' + account.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const price = latestPrice();
        const totalPnl = account.positions.reduce(function (sum, p) { return sum + (price ? pnl(p, price) : 0); }, 0);
        equityDisplay.textContent = money(account.balance + totalPnl);
        positionDisplay.textContent = account.positions.length ? account.positions.length + ' open' : 'None';
        positionsList.replaceChildren();
        const rows = accountView === 'orders' ? account.orders.filter(function (o) { return o.status !== 'closed'; }) : account.positions;
        if (!rows.length) {
            const empty = document.createElement('p'); empty.className = 'empty-positions'; empty.textContent = 'No open positions'; positionsList.appendChild(empty);
        }
        if (accountView === 'orders' && !rows.length) positionsList.firstChild.textContent = 'No outstanding orders';
        rows.forEach(function (p) {
            if (accountView === 'orders') {
                const side = p.side === 'buy' ? 'LONG' : 'SHORT';
                if (p.status === 'pending') {
                    const row = document.createElement('article'); row.className = 'position-row order-row';
                    row.innerHTML = '<strong class="position-side ' + p.side + '">' + side + ' LIMIT</strong><span>' + p.units.toLocaleString() + ' ' + pair + '</span><span>@ ' + p.entryPrice.toFixed(6) + '</span><button type="button" class="cancel-order">Cancel</button>';
                    row.querySelector('.cancel-order').addEventListener('click', function () { account.orders = account.orders.filter(function (o) { return o.id !== p.id; }); renderAccount(); });
                    positionsList.appendChild(row); return;
                } else {
                    if (p.takeProfit) { const tpRow = document.createElement('article'); tpRow.className = 'position-row order-row'; tpRow.innerHTML = '<strong class="order-tp">TAKE PROFIT</strong><span>' + side + ' ' + p.units.toLocaleString() + ' ' + pair + '</span><span>@ ' + p.takeProfit.toFixed(6) + '</span><strong class="order-tp">+' + money(Math.abs(p.takeProfit - p.entryPrice) * p.units) + '</strong>'; positionsList.appendChild(tpRow); }
                    if (p.stopLoss) { const slRow = document.createElement('article'); slRow.className = 'position-row order-row'; slRow.innerHTML = '<strong class="order-sl">STOP LOSS</strong><span>' + side + ' ' + p.units.toLocaleString() + ' ' + pair + '</span><span>@ ' + p.stopLoss.toFixed(6) + '</span><strong class="order-sl">-' + money(Math.abs(p.stopLoss - p.entryPrice) * p.units) + '</strong>'; positionsList.appendChild(slRow); }
                    return;
                }
                return;
            }
            const row = document.createElement('article'); row.className = 'position-row';
            const value = pnl(p, price);
            row.innerHTML = '<strong class="position-side ' + p.side + '">' + (p.side === 'buy' ? 'LONG' : 'SHORT') + '</strong><span>' + p.units.toLocaleString() + ' ' + pair + '</span><span>Trade ' + money(p.entryPrice * p.units) + '</span><span>' + new Date(p.openedAt).toLocaleTimeString() + '</span><strong class="pnl ' + (value >= 0 ? 'positive' : 'negative') + '">' + (value >= 0 ? '+' : '-') + money(value) + '</strong><span>' + positionDuration(p) + '</span>';
            positionsList.appendChild(row);
        });
        renderLimitOverlays();
        localStorage.setItem(accountKey, JSON.stringify(account));
        updateMetrics();
    }

    function updateMetrics() {
        const price = latestPrice(), units = Number(unitsInput.value) || 0, value = price * units;
        const equity = account.balance + account.positions.reduce(function (sum, p) { return sum + (price ? pnl(p, price) : 0); }, 0);
        metricValue.textContent = money(value);
        metricPercent.textContent = (equity ? value / equity * 100 : 0).toFixed(2) + '%';
        metricLeftover.textContent = money(Math.max(0, equity - value));
        submitLabel.textContent = selectedSide === 'sell' ? 'Sell' : 'Buy';
        submitUnits.textContent = units.toLocaleString();
        submitOrder.classList.toggle('is-sell', selectedSide === 'sell');
    }

    function updateOrderAvailability() {
        submitOrder.disabled = !selectedSide || allCandles.length === 0 || visibleCandleCount === 0;
        updateMetrics();
    }
    unitsInput.addEventListener('input', updateMetrics);
    renderAccount();
    sideButtons.forEach(function (button) {
        button.addEventListener('click', function () {
            selectedSide = button.dataset.side;
            sideButtons.forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
            updateOrderAvailability();
            orderStatus.textContent = selectedSide === 'buy' ? 'Buy to open a long. Rising prices create profit.' : 'Sell to open a short. Falling prices create profit.';
        });
    });
    accountTabs.forEach(function (button) { button.addEventListener('click', function () { accountView = button.dataset.view; accountTabs.forEach(function (tab) { tab.classList.toggle('is-active', tab === button); }); renderAccount(); }); });

    function renderLimitOverlays() {
        const pending = (candlesticks && visibleCandleCount)
            ? account.orders.filter(function (o) { return o.status === 'pending'; })
            : [];
        const sig = pending.map(function (o) { return [o.id, o.side, o.entryPrice, !!o.takeProfit, !!o.stopLoss].join(':'); }).join('|');
        if (sig === overlaySig) return;
        overlaySig = sig;
        limitLines.forEach(function (line) { try { candlesticks.removePriceLine(line); } catch (_) {} }); limitLines = [];
        overlayItems = [];
        chartStage.querySelectorAll('.limit-level, .limit-action, .risk-handle').forEach(function (el) { el.remove(); });
        pending.forEach(function (o) {
            const color = o.side === 'buy' ? '#2563eb' : '#dc2626';
            const line = candlesticks.createPriceLine({ price: o.entryPrice, color: color, lineWidth: 2, lineStyle: LightweightCharts.LineStyle.Dotted, axisLabelVisible: true, title: o.side === 'buy' ? 'BUY LIMIT' : 'SELL LIMIT' }); limitLines.push(line);
            const riskLines = {};
            [['TP', o.takeProfit, '#16a34a'], ['SL', o.stopLoss, '#f97316']].forEach(function (item) {
                if (!item[1]) return;
                riskLines[item[0]] = candlesticks.createPriceLine({ price: item[1], color: item[2], lineWidth: 1, lineStyle: LightweightCharts.LineStyle.Dotted, axisLabelVisible: true, title: item[0] }); limitLines.push(riskLines[item[0]]);
            });
            const bar = document.createElement('div'); bar.className = 'limit-level ' + o.side;
            bar.innerHTML = '<span class="limit-price">' + o.entryPrice.toFixed(6) + '</span>';
            const action = document.createElement('button'); action.type = 'button'; action.className = 'limit-action ' + o.side; action.textContent = o.side === 'buy' ? 'BUY' : 'SELL';
            action.addEventListener('click', function () { fillLimit(o); }); chartStage.appendChild(action);
            chartStage.appendChild(bar);
            overlayItems.push({ order: o, kind: 'entry', els: [bar, action] });
            [['TP', o.takeProfit], ['SL', o.stopLoss]].forEach(function (item) { if (!item[1]) return; const handle = document.createElement('button'); handle.type = 'button'; handle.className = 'risk-handle ' + item[0].toLowerCase(); handle.textContent = item[0]; handle.title = 'Drag ' + item[0] + ' level'; chartStage.appendChild(handle); makeRiskDraggable(handle, o, item[0], riskLines[item[0]]); overlayItems.push({ order: o, kind: item[0], els: [handle] }); });
        });
        syncOverlays();
    }
    function syncOverlays() {
        if (!overlayItems.length || !candlesticks) return;
        const h = container.clientHeight;
        overlayItems.forEach(function (it) {
            const price = it.kind === 'entry' ? it.order.entryPrice : it.kind === 'TP' ? it.order.takeProfit : it.order.stopLoss;
            const y = price ? candlesticks.priceToCoordinate(price) : null;
            const show = y !== null && y >= 0 && y <= h;
            it.els.forEach(function (el) {
                el.style.display = show ? '' : 'none';
                if (show) el.style.top = y + 'px';
            });
        });
    }
    function positionLimitAdd(y, price) {
        if (typeof y !== 'number' || !Number.isFinite(y)) {
            if (!limitAdd.parentElement.matches(':hover')) scheduleLimitHide();
            return;
        }
        clearTimeout(limitHoverTimer);
        crosshairLimitPrice = price;
        const priceText = price.toFixed(6);
        limitMenu.querySelector('[data-limit-side="buy"]').textContent = 'Buy ' + pair + ' at ' + priceText + ' limit';
        limitMenu.querySelector('[data-limit-side="sell"]').textContent = 'Sell ' + pair + ' at ' + priceText + ' limit';
        limitAdd.parentElement.style.top = y + 'px';
        limitAdd.parentElement.classList.add('is-crosshair-active');
    }
    function scheduleLimitHide() {
        clearTimeout(limitHoverTimer);
        limitHoverTimer = setTimeout(function () {
            if (limitAdd.parentElement.matches(':hover')) return;
            limitAdd.parentElement.classList.remove('is-crosshair-active');
            limitMenu.hidden = true;
        }, 300);
    }
    limitAdd.parentElement.addEventListener('pointerenter', function () { clearTimeout(limitHoverTimer); });
    limitAdd.parentElement.addEventListener('pointerleave', scheduleLimitHide);
    function makeRiskDraggable(handle, order, type, line) {
        handle.addEventListener('pointerdown', function (event) {
            handle.setPointerCapture(event.pointerId);
            function move(e) {
                const rect = container.getBoundingClientRect();
                const rawPrice = candlesticks.coordinateToPrice(e.clientY - rect.top);
                if (rawPrice === null) return;
                const epsilon = 0.000001;
                const price = order.side === 'buy'
                    ? (type === 'TP' ? Math.max(rawPrice, order.entryPrice + epsilon) : Math.min(rawPrice, order.entryPrice - epsilon))
                    : (type === 'TP' ? Math.min(rawPrice, order.entryPrice - epsilon) : Math.max(rawPrice, order.entryPrice + epsilon));
                const normalized = Number(price.toFixed(6));
                if (type === 'TP') order.takeProfit = normalized; else order.stopLoss = normalized;
                const y = candlesticks.priceToCoordinate(normalized);
                if (y === null) return;
                handle.style.top = y + 'px';
                if (line) line.applyOptions({ price: normalized });
            }
            function finish(e) {
                if (e.pointerId !== event.pointerId) return;
                handle.removeEventListener('pointermove', move);
                handle.removeEventListener('pointerup', finish);
                handle.removeEventListener('pointercancel', finish);
                renderAccount();
            }
            handle.addEventListener('pointermove', move);
            handle.addEventListener('pointerup', finish);
            handle.addEventListener('pointercancel', finish);
            event.preventDefault();
        });
    }
    function fillLimit(order) {
        if (order.status !== 'pending') return;
        order.status = 'filled'; order.filledAt = Date.now();
        account.positions.push({ side: order.side, units: order.units, entryPrice: order.entryPrice, openedAt: order.filledAt, takeProfit: order.takeProfit, stopLoss: order.stopLoss, orderId: order.id });
        const candle = allCandles[Math.max(0, visibleCandleCount - 1)]; account.markers.push({ time: candle.time, side: order.side, units: order.units, price: order.entryPrice });
        renderAccount(); renderMarkers(); showToast((order.side === 'buy' ? 'Long' : 'Short') + ' limit filled at ' + order.entryPrice.toFixed(6));
    }
    limitAdd.addEventListener('click', function () { limitMenu.hidden = !limitMenu.hidden; });
    limitMenu.querySelectorAll('[data-limit-side]').forEach(function (button) { button.addEventListener('click', function () { const side = button.dataset.limitSide; limitMenu.hidden = true; if (!visibleCandleCount) { orderStatus.textContent = 'Load candles before creating a limit order.'; return; } const price = crosshairLimitPrice || latestPrice(); const units = Math.max(1, Number(unitsInput.value) || 1); const buy = side === 'buy'; const entry = Number(price.toFixed(6)); account.orders.push({ id: Date.now() + Math.random(), side: side, units: units, entryPrice: entry, takeProfit: Number((entry + (buy ? 0.001 : -0.001)).toFixed(6)), stopLoss: Number((entry + (buy ? -0.001 : 0.001)).toFixed(6)), status: 'pending', createdAt: Date.now() }); accountView = 'orders'; accountTabs.forEach(function (tab) { tab.classList.toggle('is-active', tab.dataset.view === 'orders'); }); renderAccount(); orderStatus.textContent = (buy ? 'Buy' : 'Sell') + ' limit set at ' + entry.toFixed(6) + '. Drag TP and SL to adjust.'; }); });

    orderForm.addEventListener('submit', function (event) {
        event.preventDefault();
        const units = Number(unitsInput.value);
        if (!selectedSide || !Number.isSafeInteger(units) || units < 1 || visibleCandleCount === 0) return;
        const price = allCandles[visibleCandleCount - 1].close;
        const candle = allCandles[visibleCandleCount - 1];
        const tp = Number(document.getElementById('take-profit').value) || null;
        const sl = Number(document.getElementById('stop-loss').value) || null;
        if ((tp && (selectedSide === 'buy' ? tp <= price : tp >= price)) || (sl && (selectedSide === 'buy' ? sl >= price : sl <= price))) { orderStatus.textContent = 'Take profit and stop loss must be on the correct side of the entry price.'; return; }
        const pos = { side: selectedSide, units: units, entryPrice: price, openedAt: Date.now(), takeProfit: tp, stopLoss: sl };
        account.positions.push(pos);
        account.markers.push({ time: candle.time, side: selectedSide, units: units, price: price });
        orderStatus.textContent = (selectedSide === 'buy' ? 'Long' : 'Short') + ' opened: ' + units + ' ' + pair + ' at ' + price.toFixed(6) + '.';
        showToast(units.toLocaleString() + ' units | ' + pair + ' | ' + new Date().toLocaleTimeString() + ' | ' + money(price * units));
        renderAccount();
        renderMarkers();
    });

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
    candlesticks = chart.addCandlestickSeries({ priceFormat: { type: 'price', precision: 6, minMove: 0.000001 } });
    (function overlayLoop() { syncOverlays(); requestAnimationFrame(overlayLoop); }());
    chart.subscribeCrosshairMove(function (param) {
        const point = param && param.point;
        if (!point || point.y < 0 || point.y > container.clientHeight || !visibleCandleCount) { positionLimitAdd(null); return; }
        positionLimitAdd(point.y, candlesticks.coordinateToPrice(point.y));
    });

    function renderMarkers() {
        const visibleTimes = new Set(allCandles.slice(0, visibleCandleCount).map(function (c) { return c.time; }));
        candlesticks.setMarkers(account.markers.filter(function (m) { return visibleTimes.has(m.time); }).sort(function (a, b) { return a.time - b.time; }).map(function (m) { return { time: m.time, position: m.side === 'buy' ? 'belowBar' : 'aboveBar', color: m.side === 'buy' ? '#2563eb' : '#dc2626', shape: m.side === 'buy' ? 'arrowUp' : 'arrowDown', text: (m.side === 'buy' ? 'Buy ' : 'Sell ') + m.units }; }));
    }

    function renderVisibleCandles() {
        candlesticks.setData(allCandles.slice(0, visibleCandleCount));
        renderMarkers();
        // Historical playback honors optional exits once a candle crosses the level.
        const candle = allCandles[visibleCandleCount - 1];
        account.orders.forEach(function (o) { if (o.status !== 'pending') return; const hit = o.side === 'buy' ? candle.low <= o.entryPrice : candle.high >= o.entryPrice; if (hit) fillLimit(o); });
        account.positions = account.positions.filter(function (p) {
            const hitTarget = p.takeProfit && (p.side === 'buy' ? candle.high >= p.takeProfit : candle.low <= p.takeProfit);
            const hitStop = p.stopLoss && (p.side === 'buy' ? candle.low <= p.stopLoss : candle.high >= p.stopLoss);
            if (!hitTarget && !hitStop) return true;
            const exitPrice = hitTarget ? p.takeProfit : p.stopLoss;
            account.balance += pnl(p, exitPrice);
            if (p.orderId) { const linkedOrder = account.orders.find(function (o) { return o.id === p.orderId; }); if (linkedOrder) linkedOrder.status = 'closed'; }
            orderStatus.textContent = (p.side === 'buy' ? 'Long' : 'Short') + ' closed at ' + exitPrice.toFixed(6) + ' by ' + (hitTarget ? 'take profit.' : 'stop loss.');
            return false;
        });
        renderAccount();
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
        playbackControls.classList.remove('is-playing');
        playButton.setAttribute('aria-label', 'Play candles');
        playButton.title = 'Play candles';
    }

    function playCandles() {
        if (playbackTimer !== null) {
            stopPlayback();
            return;
        }
        if (visibleCandleCount >= allCandles.length) return;
        playbackSpeedMs = Math.max(50, Number(speedInput.value) || 500);
        playbackControls.classList.add('is-playing');
        playButton.setAttribute('aria-label', 'Pause candles');
        playButton.title = 'Pause candles';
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

    const dragHandle = playbackControls.querySelector('.playback-drag-handle');
    let dragState = null;
    dragHandle.addEventListener('pointerdown', function (event) {
        const bounds = playbackControls.getBoundingClientRect();
        const parentBounds = container.getBoundingClientRect();
        dragState = { pointerId: event.pointerId, offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top, parent: parentBounds };
        dragHandle.setPointerCapture(event.pointerId);
        dragHandle.style.cursor = 'grabbing';
        event.preventDefault();
    });
    dragHandle.addEventListener('pointermove', function (event) {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        const left = Math.max(0, Math.min(dragState.parent.width - playbackControls.offsetWidth, event.clientX - dragState.parent.left - dragState.offsetX));
        const top = Math.max(0, Math.min(dragState.parent.height - playbackControls.offsetHeight, event.clientY - dragState.parent.top - dragState.offsetY));
        playbackControls.style.left = left + 'px';
        playbackControls.style.top = top + 'px';
        playbackControls.style.transform = 'none';
    });
    function finishDrag(event) {
        if (!dragState || dragState.pointerId !== event.pointerId) return;
        dragState = null;
        dragHandle.style.cursor = '';
    }
    dragHandle.addEventListener('pointerup', finishDrag);
    dragHandle.addEventListener('pointercancel', finishDrag);

    function resizeChart() {
        chart.resize(container.clientWidth, container.clientHeight);
    }

    new ResizeObserver(resizeChart).observe(container);
    window.addEventListener('resize', resizeChart);
    window.setInterval(function () { if (account.positions.length) renderAccount(); }, 1000);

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
        playbackControls.hidden = true;
        startCard.hidden = false;
        startCard.classList.remove('is-hidden');
        startCard.classList.add('is-loading');
        startCardTitle.textContent = 'Loading...';
        status.textContent = 'Fetching candle data';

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
                playbackControls.hidden = true;
                status.textContent = 'No candles in this range';
                startCardTitle.textContent = 'Get started';
                startCard.classList.remove('is-loading', 'is-hidden');
                updateOrderAvailability();
                return;
            }

            allCandles = payload.candles;
            visibleCandleCount = Math.min(initialCandleCount, allCandles.length);
            renderVisibleCandles();
            chart.timeScale().fitContent();
            status.textContent = visibleCandleCount + ' of ' + allCandles.length + ' candles shown.';
            playbackControls.hidden = false;
            startCard.classList.remove('is-loading');
            startCard.classList.add('is-hidden');
            window.setTimeout(function () {
                startCard.hidden = true;
                document.body.classList.remove('start-overlay-active');
            }, 340);
            playButton.disabled = visibleCandleCount >= allCandles.length;
            stepButton.disabled = visibleCandleCount >= allCandles.length;
            updateOrderAvailability();
        } catch (error) {
            playbackControls.hidden = allCandles.length === 0;
            startCard.classList.remove('is-loading');
            startCardTitle.textContent = 'Get started';
            status.textContent = error instanceof TypeError
                ? 'Network error while loading candles. Check your connection and try again.'
                : error.message;
        } finally {
            loadButton.disabled = false;
            playButton.disabled = allCandles.length === 0 || visibleCandleCount >= allCandles.length;
            stepButton.disabled = allCandles.length === 0 || visibleCandleCount >= allCandles.length;
            updateOrderAvailability();
        }
    });
}());
