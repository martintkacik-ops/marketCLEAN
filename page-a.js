/* ===== PAGE A (KEEP) script block: table, chart, Economic Calendar, Holdings pop-up, vwSearch, add-ticker, columns ===== */
(function() {
    var GROUP_ORDER = ['Indices+', 'Indices', 'S&P Sectors', 'S&P ETFs', 'EW Sectors', 'Industries', 'Countries'];
    var RENAMES = { 'Sel Sectors': 'S&P Sectors', 'S&P Style ETFs': 'S&P ETFs' };
    /* Indices+ : same tickers and blank spacer rows (null) as the Indices tab of the other Market Pulse page */
    var IDXP = [['SPY','SPDR S&P 500 ETF Trust'],['QQQ','Invesco QQQ Trust'],['DIA','SPDR Dow Jones Industrial Average ETF Trust'],['MDY','SPDR S&P MidCap 400 ETF Trust'],['IWM','iShares Russell 2000 ETF'],null,['RSP','Invesco S&P 500 Equal Weight ETF'],['QQQE','Direxion NASDAQ-100 Equal Weighted Index Shares'],null,['UUP','Invesco DB US Dollar Index Bullish Fund'],['DVY','iShares Select Dividend ETF'],['TLT','iShares 20+ Year Treasury Bond ETF'],['HYG','iShares iBoxx $ High Yield Corporate Bond ETF'],null,['GLD','SPDR Gold Shares'],['SLV','iShares Silver Trust'],null,['IBIT','iShares Bitcoin Trust ETF'],['ETHA','iShares Ethereum Trust ETF'],['BSOL','Bitwise Solana Staking ETF'],null,['VUG','Vanguard Growth ETF'],['VTV','Vanguard Value ETF'],null,['IWO','iShares Russell 2000 Growth ETF'],['IWN','iShares Russell 2000 Value ETF'],['SPHB','Invesco S&P 500 High Beta ETF'],['IWD','iShares Russell 1000 Value ETF'],null,['ARKK','ARK Innovation ETF'],['FFTY','Innovator IBD 50 ETF']];
    var LF = false, gapRows = [];
    try { LF = localStorage.getItem('vw-letf') === '1'; } catch (e) {}
    function vx(open) {
        var label = (open ? 'Show' : 'Hide') + ' LETF column';
        return '<button type="button" class="vx ' + (open ? 'vx-open' : 'vx-close') + '" title="' + label + '" aria-label="' + label + '">' +
               (open ? '<svg viewBox="7 3 11 18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                     : '<svg viewBox="6 3 11 18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>') + '</button>';
    }
    /* after the data loads: rename Sel Sectors -> S&P Sectors and build the Indices+ tab (first) */
    function prepareGroups() {
        var g0 = snapshot.groups, g = {}, cr = snapshot.column_ranges;
        Object.keys(g0).forEach(function(k) { g[RENAMES[k] || k] = g0[k]; });
        if (cr) Object.keys(RENAMES).forEach(function(o) { if (cr[o] && !cr[RENAMES[o]]) { cr[RENAMES[o]] = cr[o]; delete cr[o]; } });
        var by = {};
        Object.keys(g).forEach(function(k) { (g[k] || []).forEach(function(r) { if (r && r.ticker && !by[r.ticker]) by[r.ticker] = r; }); });
      delete g['Indices+ extra'];
        var ordered = {};
        ordered['Indices+'] = IDXP.map(function(x) { if (!x) return { spacer: true }; return by[x[0]] || { ticker: x[0] }; });
        Object.keys(g).forEach(function(k) { if (k !== 'Indices+') ordered[k] = g[k]; });
        snapshot.groups = ordered;
        if (cr && cr['Indices'] && !cr['Indices+']) cr['Indices+'] = cr['Indices'];
    }
    var NCOLS = 11;                                           /* number of table columns (for the detail row) */
    var pageEl = document.getElementById('pg-viewer');
    var chartWidget = null, currentIndex = 0, allTickerRows = [], baseOrder = [];
    var snapshot = null, meta = null, multiChartMode = false, defaultSymbol = 'QQQE';
    var currentGroup = null, sortState = null, groupNames = [], curSymbol = null, chartDirty = false;
    var nameMap = null, holdingsCache = null, expanded = {};
    var pins = {}, showNames = false;
    try { pins = JSON.parse(localStorage.getItem('vw-pins') || '{}') || {}; } catch (e) {}
    try { showNames = localStorage.getItem('vw-names') === '1'; } catch (e) {}

    var CHEV_R = '<svg viewBox="7 3 11 18" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    var CHEV_L = '<svg viewBox="6 3 11 18" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    var PLUS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18"/><path d="M3 12h18"/></svg>';
    var PIN_SVG = '<svg viewBox="0 0 24 24"><path d="M12 17v5"/><path d="M5 17h14v-1.8a2 2 0 00-1.1-1.8l-1.8-.9A2 2 0 0115 10.8V6h1a2 2 0 000-4H8a2 2 0 000 4h1v4.8a2 2 0 01-1.1 1.7l-1.8.9A2 2 0 005 15.2z"/></svg>';

    function isDark() { return document.documentElement.getAttribute('data-theme') !== 'light'; }
    function chartBg() { return isDark() ? '#161616' : '#ffffff'; }
    function escapeHtml(s) {
        if (!s) return '';
        return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    function savePins() { try { localStorage.setItem('vw-pins', JSON.stringify(pins)); } catch (e) {} }
    function vizWidth(value, minVal, maxVal) {
        if (value == null || minVal >= maxVal) return 0;
        if (value >= 0) return maxVal <= 0 ? 0 : Math.min(100, Math.max(0, (value / maxVal) * 100));
        return minVal >= 0 ? 0 : Math.min(100, Math.max(0, (Math.abs(value) / Math.abs(minVal)) * 100));
    }
    /* ---- v8: live Day % hook (used by the live overlay; changes only the Day cell, same look as renderTable) ---- */
    window.VW_LIVE = {
        symbols: function() {
            var o = {};
            if (snapshot && snapshot.groups) Object.keys(snapshot.groups).forEach(function(g) { snapshot.groups[g].forEach(function(r) { if (r && r.ticker) o[r.ticker] = 1; }); });
            return Object.keys(o);
        },
        setDay: function(sym, v) {
            if (!snapshot || !snapshot.groups || v == null || !isFinite(v)) return;
            Object.keys(snapshot.groups).forEach(function(g) { snapshot.groups[g].forEach(function(r) { if (r && r.ticker === sym) r.daily = v; }); });
            var rg = ((snapshot.column_ranges && snapshot.column_ranges[currentGroup]) || { daily: [-10, 10] }).daily;
            [].forEach.call(pageEl.querySelectorAll('tr.ticker-row[data-symbol="' + sym + '"]'), function(tr) {
                var td = tr.cells[3]; if (!td) return;
                tr.setAttribute('data-daily', v);
                td.className = v > 0 ? 'price-up' : (v < 0 ? 'price-down' : '');
                td.innerHTML = '<div class="value-visualization"><div class="value-bar ' + (v >= 0 ? 'positive' : 'negative') + '" style="width:' + vizWidth(v, rg[0], rg[1]) + '%"></div><span class="value-text">' + (v >= 0 ? '+' : '') + v.toFixed(2) + '%</span></div>';
            });
        }
    };
    /* Industries: sector colour as a thin vertical bar on the left edge of the row */
    function sectorBar(groupName, ticker) {
        var c = (groupName === 'Industries' && meta && meta.Industries_COLORS) ? meta.Industries_COLORS[ticker] : '';
        return c ? ' style="--bar:' + c + '"' : '';
    }
    /* company names: from the data rows if present, otherwise from marketvibe's own name lists */
    function buildNameMap() {
        nameMap = {
            RSPT: 'Invesco S&P 500 Equal Weight Technology ETF', RSPC: 'Invesco S&P 500 Equal Weight Communication Services ETF',
            RSPN: 'Invesco S&P 500 Equal Weight Industrials ETF', RSPF: 'Invesco S&P 500 Equal Weight Financials ETF',
            RSPD: 'Invesco S&P 500 Equal Weight Consumer Discretionary ETF', RSPU: 'Invesco S&P 500 Equal Weight Utilities ETF',
            RSPR: 'Invesco S&P 500 Equal Weight Real Estate ETF', RSPH: 'Invesco S&P 500 Equal Weight Health Care ETF',
            RSPM: 'Invesco S&P 500 Equal Weight Materials ETF', RSPS: 'Invesco S&P 500 Equal Weight Consumer Staples ETF',
            RSPG: 'Invesco S&P 500 Equal Weight Energy ETF', EATZ: 'AdvisorShares Restaurant ETF'
        };
        try { if (typeof SEEDN !== 'undefined') Object.keys(SEEDN).forEach(function(k) { nameMap[k] = SEEDN[k]; }); } catch (e) {}
        try { if (typeof data !== 'undefined') Object.keys(data).forEach(function(g) { (data[g] || []).forEach(function(r) { if (r && r[0] && r[1]) nameMap[r[0]] = r[1]; }); }); } catch (e) {}
    }
    function nameOf(r) { return r.name || r.company || (nameMap && nameMap[r.ticker]) || (window.NAMEDB && NAMEDB[r.ticker]) || ''; }
    function symOf(row) { return row.getAttribute('data-symbol'); }

    /* ---------- tabs: page tab strip + Market Pulse sub-items in the side menu ---------- */
    function buildTabs() {
        var groups = snapshot && snapshot.groups ? snapshot.groups : {};
        groupNames = GROUP_ORDER.filter(function(n) { return groups[n] && groups[n].length; });
        Object.keys(groups).forEach(function(n) { if (groupNames.indexOf(n) < 0 && groups[n] && groups[n].length) groupNames.push(n); });

        var strip = document.getElementById('vw-tabs');
        strip.innerHTML = '';
        var subsEl = document.getElementById('subs');
        subsEl.innerHTML = '';
        groupNames.forEach(function(n) {
            var t = document.createElement('button');
            t.className = 'tab';
            t.setAttribute('data-g', n);
            t.textContent = gLabel(n);
            t.onclick = function() { selectGroup(n); };
            strip.appendChild(t);

            var b = document.createElement('button');
            b.className = 'subitem';
            b.setAttribute('data-g', n);
            b.dataset.t = n;
            b.textContent = gLabel(n);
            b.onclick = function() {
                showPage('market');
                selectGroup(n);
                document.getElementById('grpM').classList.add('open');
            };
            subsEl.appendChild(b);
        });
    }

    /* ---------- one table for the selected tab ---------- */
    function nHeadHtml() {
        return '<span class="vw-nlab">' + (showNames ? 'Name <span class="vw-ar sort0">' + SORT0_SVG + '</span>' : 'N') + '</span><button type="button" class="vw-nx" title="' +
               (showNames ? 'Collapse: hide names' : 'Expand: show names') + '" aria-label="' + (showNames ? 'Hide names' : 'Show names') + '">' + (showNames ? CHEV_L : CHEV_R) + '</button>';
    }
    function renderTable(groupName) {
        var rows = snapshot.groups[groupName] || [];
        var ranges = (snapshot.column_ranges && snapshot.column_ranges[groupName]) || { daily: [-10,10], '5d': [-20,20], '20d': [-30,30] };
        var html = '<table class="ticker-table' + (showNames ? ' names' : '') + (LF ? ' lf-open' : '') + '"><thead><tr>';
        var th = function(key, label, cls, extra) { return '<th class="sortable' + (cls ? ' ' + cls : '') + '" data-sort-by="' + key + '" title="Click to sort">' + label + ' <span class="vw-ar sort0">' + SORT0_SVG + '</span>' + (extra || '') + '</th>'; };
        html += th('symbol', 'Ticker') + '<th class="vw-hcol" title="Holdings">H</th>' +
                '<th class="vw-ncol' + (showNames ? ' sortable' : '') + '" data-sort-by="name" title="Click to sort">' + nHeadHtml() + '</th>' +
                th('daily', 'Day') + th('5d', 'Week') + th('20d', '20D') +
                th('atr_pct', 'ATR%') + th('dist_sma50_atr', 'ATRx') + th('rs', '1M-VARS') + th('rs', 'VARS', '', vx(true)) + th('letf', 'LETF', 'c-letf', vx(false));
        html += '</tr></thead><tbody>';
        function cell(v, rng) {
            if (v == null) return '<td>N/A</td>';
            var cl = v > 0 ? 'price-up' : (v < 0 ? 'price-down' : '');
            return '<td class="' + cl + '"><div class="value-visualization"><div class="value-bar ' + (v >= 0 ? 'positive' : 'negative') + '" style="width:' +
                   vizWidth(v, rng[0], rng[1]) + '%"></div><span class="value-text">' + (v >= 0 ? '+' : '') + v.toFixed(2) + '%</span></div></td>';
        }
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            if (!r || r.spacer) { html += '<tr class="gap-row" data-index="' + i + '"><td colspan="' + NCOLS + '">&nbsp;</td></tr>'; continue; }
            var t = r.ticker;
            var letf = (r.long && r.long.length) || (r.short && r.short.length) ? '1' : '0';
            html += '<tr class="ticker-row" data-symbol="' + t + '"' +
                ' data-name="' + escapeHtml(nameOf(r)) + '" data-daily="' + (r.daily != null ? r.daily : 0) + '"' +
                ' data-5d="' + (r['5d'] != null ? r['5d'] : 0) + '" data-20d="' + (r['20d'] != null ? r['20d'] : 0) + '"' +
                ' data-atr_pct="' + (r.atr_pct != null ? r.atr_pct : 0) + '" data-dist_sma50_atr="' + (r.dist_sma50_atr != null ? r.dist_sma50_atr : 0) + '"' +
                ' data-rs="' + (r.rs != null ? r.rs : 0) + '" data-letf="' + letf + '" data-index="' + i + '">';
            html += '<td class="ticker"' + sectorBar(groupName, t) + '><span class="tk"><button type="button" class="wexp" data-t="' + t + '" aria-label="Expand ' + t + '" aria-expanded="false"><svg viewBox="0 0 10 10"><path d="M2 .8l6.6 4.2L2 9.2z"/></svg></button>' +
                    '<span class="tkt">' + t + '</span>' +
                    '<button type="button" class="wpin" data-t="' + t + '" title="Pin to top" aria-label="Pin ' + t + '">' + PIN_SVG + '</button>' + (r.added ? '<button type="button" class="wdel" data-t="' + t + '" title="Remove ' + t + '" aria-label="Remove ' + t + '">\u00d7</button>' : '') + '</span></td>';
            html += '<td class="vw-hcol"><button type="button" class="vw-hold" data-t="' + t + '" title="Top 10 holdings" aria-label="Top 10 holdings of ' + t + '">' + PLUS_SVG + '</button></td>';
            html += '<td class="company vw-ncol"></td>';
            html += cell(r.daily, ranges.daily) + cell(r['5d'], ranges['5d']) + cell(r['20d'], ranges['20d']);
            html += '<td>' + (r.atr_pct != null ? r.atr_pct.toFixed(1) + '%' : 'N/A') + '</td>';
            html += '<td>' + (r.dist_sma50_atr != null ? r.dist_sma50_atr.toFixed(2) : 'N/A') + '</td>';
            html += '<td>' + (r.rs != null ? Math.round(r.rs) + '%' : 'N/A') + '</td>';
            html += '<td>' + (r.rs_chart ? '<img src="' + r.rs_chart + '" class="rs-chart" alt="RS">' : 'N/A') + '</td>';
            html += '<td class="etf-list c-letf">';
            var parts = [];
            if (r.long && r.long.length) parts.push(r.long.map(function(e) { return '<span class="long-etf" onclick="event.stopPropagation();updateChart(\'' + e + '\')">' + e + '</span>'; }).join(', '));
            if (r.short && r.short.length) parts.push(r.short.map(function(e) { return '<span class="short-etf" onclick="event.stopPropagation();updateChart(\'' + e + '\')">' + e + '</span>'; }).join(', '));
            html += parts.length ? parts.join(' ') : '-';
            html += '</td></tr>';
        }
        document.getElementById('vw-table').innerHTML = html + '</tbody></table>';
        gapRows = [].slice.call(document.querySelectorAll('#vw-table tr.gap-row'));
        fillNames();
        applyCols();
    }

    function refreshArrows() {
        var by = sortState && sortState.sortBy, asc = sortState && sortState.direction === 1;
        document.querySelectorAll('#vw-table th[data-sort-by]').forEach(function(th) {
            var ar = th.querySelector('.vw-ar');
            if (ar) { if (by && th.getAttribute('data-sort-by') === by) { ar.className = 'vw-ar'; ar.textContent = asc ? '\u25b2' : '\u25bc'; } else { ar.className = 'vw-ar sort0'; ar.innerHTML = SORT0_SVG; } }
        });
    }

    /* names column: filled only while expanded, so the collapsed column stays skinny */
    function fillNames() {
        document.querySelectorAll('#vw-table tr.ticker-row').forEach(function(row) {
            var c = row.querySelector('td.vw-ncol');
            if (c) c.textContent = showNames ? (row.getAttribute('data-name') || '') : '';
        });
    }
    function toggleNames() {
        showNames = !showNames;
        try { localStorage.setItem('vw-names', showNames ? '1' : '0'); } catch (e) {}
        var table = document.querySelector('#vw-table .ticker-table');
        if (table) {
            table.classList.toggle('names', showNames);
            var nth = table.querySelector('th.vw-ncol');
            nth.innerHTML = nHeadHtml();
            nth.classList.toggle('sortable', showNames);
        }
        refreshArrows();
        document.querySelector('.vw-split').classList.toggle('names', showNames);
        fillNames();
    }

    /* put rows in order: pinned first (pin icon), detail rows under expanded rows (arrow) */
    function layoutRows(order) {
        var table = document.querySelector('#vw-table .ticker-table');
        if (!table) return;
        var tbody = table.querySelector('tbody');
        [].slice.call(tbody.querySelectorAll('tr.wdet')).forEach(function(r) { r.remove(); });
        var P = pins[currentGroup] || [];
        var pinned = order.filter(function(r) { return P.indexOf(symOf(r)) >= 0; });
        var rest = order.filter(function(r) { return P.indexOf(symOf(r)) < 0; });
        var seq = pinned.concat(rest);
        gapRows.forEach(function(g) { g.remove(); });
        var natural = !(sortState && sortState.sortBy) && !pinned.length, gi = 0;
        seq.forEach(function(r, i) {
            var t = symOf(r), isP = P.indexOf(t) >= 0, open = !!(window.chartPop && chartPop.is(t));
            if (natural) { var ri = parseInt(r.getAttribute('data-index')); while (gi < gapRows.length && parseInt(gapRows[gi].getAttribute('data-index')) < ri) tbody.appendChild(gapRows[gi++]); }
            tbody.appendChild(r);
            r.classList.toggle('pinlast', pinned.length > 0 && i === pinned.length - 1);
            var pb = r.querySelector('.wpin');
            pb.classList.toggle('on', isP);
            pb.title = isP ? 'Unpin' : 'Pin to top';
            pb.setAttribute('aria-label', (isP ? 'Unpin ' : 'Pin ') + t);
            var eb = r.querySelector('.wexp');
            eb.classList.toggle('open', open);
            eb.setAttribute('aria-expanded', open);
        });
        if (natural) while (gi < gapRows.length) tbody.appendChild(gapRows[gi++]);
        allTickerRows = seq;
        var ar = tbody.querySelector('.ticker-row.active');
        if (ar) currentIndex = allTickerRows.indexOf(ar);
    }

    function renderLegend(groupName) {
        var html = '';
        if (groupName === 'Industries' && meta && meta.SECTOR_COLORS)
            for (var s in meta.SECTOR_COLORS) html += '<span style="--c:' + meta.SECTOR_COLORS[s] + '">' + s + '</span>';
        document.getElementById('vw-legend').innerHTML = html;
    }

    function selectGroup(groupName, preferSymbol) {
        if (!snapshot || !snapshot.groups || !snapshot.groups[groupName]) return;
        currentGroup = groupName;
        sortState = { sortBy: null, direction: 1, count: 0 };
        document.querySelectorAll('#vw-tabs .tab').forEach(function(b) { b.classList.toggle('active', b.getAttribute('data-g') === groupName); });
        document.querySelectorAll('#subs .subitem').forEach(function(b) { b.classList.toggle('on', b.getAttribute('data-g') === groupName); });
        document.getElementById('vw-ttl').textContent = gLabel(groupName);
        document.querySelector('.vw-split').classList.toggle('names', showNames);
        renderLegend(groupName);
        renderTable(groupName);
        document.getElementById('vw-table').scrollTop = 0;
        baseOrder = [].slice.call(document.querySelectorAll('#vw-table .ticker-row'));
        layoutRows(baseOrder);
        var start = null;
        if (preferSymbol) start = allTickerRows.filter(function(r) { return symOf(r) === preferSymbol; })[0];
        if (!start) start = allTickerRows[0];
        if (start) {
            start.classList.add('active');
            currentIndex = allTickerRows.indexOf(start);
            curSymbol = symOf(start);
            start.scrollIntoView({ block: 'nearest' });
        }
        if (pageEl.hidden) { chartDirty = true; return; }       /* chart is drawn when the page is shown */
        if (multiChartMode) buildMultiChart(groupName); else if (curSymbol) initChart(curSymbol);
    }

    /* ---------- charts ---------- */
    function buildMultiChart(groupName) {
        var panel = document.getElementById('vw-multipanel');
        panel.innerHTML = '';
        if (!allTickerRows.length) return;
        var block = document.createElement('div');
        var title = document.createElement('div');
        title.className = 'vw-multititle';
        title.textContent = gLabel(groupName);
        var grid = document.createElement('div');
        grid.className = 'vw-multigrid';
        allTickerRows.forEach(function(row) {
            var sym = (symOf(row) || '').trim();
            if (!sym) return;
            var wrap = document.createElement('div');
            wrap.className = 'tradingview-widget-container';
            wrap.style.height = '325px';
            wrap.style.width = '100%';
            wrap.innerHTML = '<div class="tradingview-widget-container__widget" style="height:100%;width:100%;border:1px solid rgba(128,128,128,0.15);border-radius:4px;"></div>';
            var script = document.createElement('script');
            script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
            script.async = true;
            script.textContent = JSON.stringify({
                "allow_symbol_change": true, "calendar": false, "details": false,
                "hide_side_toolbar": true, "hide_top_toolbar": false, "hide_legend": true, "hide_volume": true,
                "hotlist": false, "interval": "D", "locale": "en", "save_image": false, "style": "1",
                "symbol": sym, "theme": isDark() ? "dark" : "light", "timezone": "America/Toronto",
                "backgroundColor": chartBg(), "gridColor": "rgba(128, 128, 128, 0.12)",
                "watchlist": [], "withdateranges": false, "compareSymbols": [],
                "studies": ["STD;MA%Ribbon"], "autosize": true
            });
            wrap.querySelector('.tradingview-widget-container__widget').appendChild(script);
            grid.appendChild(wrap);
        });
        block.appendChild(title);
        block.appendChild(grid);
        panel.appendChild(block);
        chartDirty = false;
    }

    function setMultiMode(on) {
        multiChartMode = on;
        document.getElementById('vw-single').style.display = on ? 'none' : 'flex';
        document.getElementById('vw-multipanel').style.display = on ? 'block' : 'none';
        document.getElementById('vw-multi').textContent = on ? 'SingleChart' : 'MultiChart';
        if (on) {
            if (chartWidget) { chartWidget.remove(); chartWidget = null; }
            buildMultiChart(currentGroup);
        } else {
            initChart(curSymbol || defaultSymbol);
        }
    }

    function initChart(symbol) {
        if (chartWidget) { try { chartWidget.remove(); } catch (e) {} chartWidget = null; }
        curSymbol = symbol;
        chartDirty = false;
        chartWidget = new TradingView.widget({
            allow_symbol_change: true, calendar: false, details: true,
            hide_side_toolbar: true, hide_top_toolbar: false, hide_legend: false, hide_volume: false, studies_overrides:{"volume.volume.color.0":"#F23645","volume.volume.color.1":"#089981","volume.volume.transparency":0},
            hotlist: false, interval: 'D', locale: 'en', save_image: false, style: '1',
            symbol: symbol, theme: isDark() ? 'dark' : 'light', timezone: 'America/Toronto',
            toolbar_bg: chartBg(), backgroundColor: chartBg(), gridColor: 'rgba(128,128,128,0.15)',
            watchlist: [], withdateranges: true, studies: ['STD;MA%Ribbon'],
            compareSymbols: [{ symbol: 'AMEX:SPY', position: 'NewPane' }],
            autosize: true, enable_publishing: false, container_id: 'vw-chart'
        });
    }

    window.updateChart = function(symbol, element) {
        allTickerRows.forEach(function(row) { row.classList.remove('active'); });
        var row = element || allTickerRows.filter(function(r) { return symOf(r) === symbol; })[0];
        if (row) { row.classList.add('active'); currentIndex = allTickerRows.indexOf(row); row.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
        curSymbol = symbol;
        if (!multiChartMode) initChart(symbol);
    };

    /* search (side menu box + Home box): jump to the tab that holds the ticker */
    window.vwSearch = function(q) {
        q = (q || '').trim().toUpperCase().replace(/^\$/, '');
        if (!q || !snapshot || !snapshot.groups) return;
        var hitG = null, hitT = null, i, j, rows;
        var ord = groupNames.filter(function(n) { return n !== 'Indices+'; }).concat(groupNames.indexOf('Indices+') >= 0 ? ['Indices+'] : []);
        for (i = 0; i < ord.length && !hitG; i++) {
            rows = snapshot.groups[ord[i]] || [];
            for (j = 0; j < rows.length; j++) if (rows[j].ticker === q) { hitG = ord[i]; hitT = q; break; }
        }
        for (i = 0; i < ord.length && !hitG; i++) {
            rows = snapshot.groups[ord[i]] || [];
            for (j = 0; j < rows.length; j++) if ((rows[j].ticker || '').indexOf(q) === 0) { hitG = ord[i]; hitT = rows[j].ticker; break; }
        }
        if (hitG) {
            selectGroup(hitG, hitT);
            if (!pageEl.hidden && !multiChartMode) initChart(hitT);
        } else {
            var sub = document.getElementById('vw-sub'), old = sub.textContent;
            sub.textContent = 'No ticker matching "' + q + '" in these tables';
            setTimeout(function() { sub.textContent = old; }, 3000);
        }
    };

    /* ---------- pop-ups: economic calendar + top-10 holdings ---------- */
    window.openEconomicCalendar = function() {
        var ov = document.getElementById('economic-calendar-modal-overlay');
        if (ov) ov.style.display = 'flex';
    };
    window.closeEconomicCalendar = function(ev) {
        if (ev) ev.preventDefault();
        var ov = document.getElementById('economic-calendar-modal-overlay');
        if (ov) ov.style.display = 'none';
    };

    /* ---------- calendar popup: Economic / Earnings toggle ---------- */
    (function(){
        var ecoBox=document.getElementById('cal-eco'), ernBox=document.getElementById('cal-ern');
        function theme(){return document.documentElement.getAttribute('data-theme')==='light'?'light':'dark'}
        var built='';
        function buildEco(){
            var t=theme(); if(built===t) return; built=t;
            ecoBox.innerHTML='<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
            var sc=document.createElement('script');
            sc.src='https://s3.tradingview.com/external-embedding/embed-widget-events.js'; sc.async=true;
            sc.text=JSON.stringify({colorTheme:t,isTransparent:true,locale:'en',countryFilter:'us',importanceFilter:'1',width:'100%',height:550});
            ecoBox.firstChild.appendChild(sc);
        }
        function buildErnSample(){
            var src=document.querySelectorAll('#ern > div'),yr=new Date().getFullYear(),M={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11},W=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],h='';
            src.forEach(function(d){
                var lab=d.querySelector('b').textContent.split('/'),dm=lab[0].split(' '),dt=new Date(yr,M[dm[0]],+dm[1]);
                h+='<div class="ce-head ce-day"><b>'+W[dt.getDay()]+', '+dm[0]+' '+dm[1]+'</b><span>Estimate EPS</span><span>Actual EPS</span></div>';
                d.querySelectorAll('span:not(.more)').forEach(function(t){
                    var pm=(t.dataset.s||lab[1])==='a';
                    h+='<div class="ce-row"><i class="ce-ic '+(pm?'pm':'am')+'">'+(pm?'&#9790;':'&#9728;')+'</i><span class="ce-ses">'+(pm?'After close':'Before open')+'</span><span class="ce-pill">'+t.textContent+'</span><span class="ce-v">&mdash;</span><span class="ce-v">&mdash;</span></div>';
                });
            });
            ernBox.innerHTML=h+'<div class="ce-note">Sample data. <a href="https://www.tradingview.com/earnings-calendar/" target="_blank" rel="noopener nofollow">Full earnings calendar on TradingView</a></div>';
        }
        /* ---- v6: Earnings tab fed by data/earnings.json (daily job). If the file is missing, the old sample below is shown. ---- */
        var ERN=null,ernFail=false;
        function loadErn(){return fetch('data/earnings.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){if(!j||!j.days)throw new Error('empty');ERN=j}).catch(function(e){ernFail=true;console.warn('earnings.json unavailable, showing the sample:',e)})}
        function esc2(x){return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')}
        function epsFmt(v){return v==null?'&mdash;':(v<0?'-$':'$')+Math.abs(v).toFixed(2)}
        function buildErn(){
            if(!ERN&&!ernFail){ernBox.innerHTML='<div class="ce-note">Loading earnings\u2026</div>';loadErn().then(buildErn);return}
            if(!ERN){buildErnSample();return}
            var MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],W=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],ord={b:0,u:1,a:2};
            var today=new Date();today.setHours(0,0,0,0);var lo=today.getTime()-2*864e5,h='';
            var keys=Object.keys(ERN.days).sort().filter(function(k){var p=k.split('-');return new Date(+p[0],+p[1]-1,+p[2]).getTime()>=lo});
            if(!keys.length)h='<div class="ce-note">No earnings scheduled in this window.</div>';
            keys.forEach(function(k){
                var p=k.split('-'),dt=new Date(+p[0],+p[1]-1,+p[2]),isT=dt.getTime()===today.getTime();
                h+='<div class="ce-head ce-day"><b>'+W[dt.getDay()]+', '+MN[dt.getMonth()]+' '+dt.getDate()+(isT?' \u00B7 Today':'')+'</b><span>Estimate EPS</span><span>Actual EPS</span></div>';
                ERN.days[k].slice().sort(function(a,b){return (ord[a[2]]-ord[b[2]])||((b[5]||0)-(a[5]||0))}).forEach(function(r){
                    var s=r[2],est=r[3],act=r[4],col=(act!=null&&est!=null)?(act>=est?'color:var(--green)':'color:var(--red)'):'';
                    var cap=r[5]?' \u00B7 $'+(r[5]>=1000?(r[5]/1000).toFixed(2)+'T':r[5].toFixed(1)+'B'):'';
                    h+='<div class="ce-row"><i class="ce-ic '+(s==='a'?'pm':s==='b'?'am':'')+'">'+(s==='a'?'&#9790;':s==='b'?'&#9728;':'&middot;')+'</i><span class="ce-ses">'+(s==='a'?'After close':s==='b'?'Before open':'Time TBA')+'</span><span class="ce-pill" title="'+esc2(r[1]+cap)+'">'+esc2(r[0])+'</span><span class="ce-v">'+epsFmt(est)+'</span><span class="ce-v" style="'+col+'">'+epsFmt(act)+'</span></div>';
                });
            });
            var upd='';try{upd=new Date(ERN.asOf).toLocaleDateString(undefined,{month:'short',day:'numeric'})}catch(e){}
            ernBox.innerHTML=h+'<div class="ce-note">S&amp;P 500 + your extra tickers'+(upd?' \u00B7 updated '+upd:'')+'. <a href="https://www.tradingview.com/earnings-calendar/" target="_blank" rel="noopener nofollow">Full earnings calendar on TradingView</a></div>';
        }
        function show(which){
            document.querySelectorAll('.cal-tab').forEach(function(b){b.classList.toggle('active',b.dataset.cal===which)});
            ecoBox.hidden=which!=='eco'; ernBox.hidden=which!=='ern';
            if(which==='eco') buildEco(); else buildErn();
        }
        document.querySelectorAll('.cal-tab').forEach(function(b){b.onclick=function(){show(b.dataset.cal)}});
        var prev=window.openEconomicCalendar;
        window.openEconomicCalendar=function(){ if(prev) prev.apply(this,arguments); show('eco'); };
    })();
    window.closeHoldings = function(ev) {
        if (ev) ev.preventDefault();
        var ov = document.getElementById('vw-hold-overlay');
        if (ov) ov.style.display = 'none';
    };
    /* holdings come from the row itself (row.holdings) or from data/holdings.json  { "SPY": [ {symbol,name,weight}, ... ] } */
    function loadHoldings() {
        if (holdingsCache) return Promise.resolve(holdingsCache);
        return fetch('data/holdings.json').then(function(res) { return res.ok ? res.text().then(function(t) { return JSON.parse(t.replace(/\bNaN\b/g,'null').replace(/-?\bInfinity\b/g,'null')); }) : {}; }).catch(function() { return {}; })
            .then(function(j) { holdingsCache = j || {}; return holdingsCache; });
    }
    function normHoldings(list) {
        if (!Array.isArray(list)) return [];
        return list.slice(0, 10).map(function(h) {
           if (Array.isArray(h)) return { s: h[0], n: h[1], w: h[2], d: h[3] };
           return { s: h.symbol || h.ticker || h.s, n: h.name || h.n || '', w: h.weight != null ? h.weight : (h.pct != null ? h.pct : h.w), d: h.day != null ? h.day : h.d };
        });
    }
    window.openHoldings = function(t) {
        var ov = document.getElementById('vw-hold-overlay'), body = document.getElementById('vw-hold-body');
        document.getElementById('vw-hold-title').textContent = t + ' \u2014 Top 10 holdings';
        body.innerHTML = '<div class="vw-holdmsg">Loading…</div>';
        ov.style.display = 'flex';
        var row = null;
        ((snapshot && snapshot.groups && snapshot.groups[currentGroup]) || []).forEach(function(r) { if (r.ticker === t) row = r; });
        loadHoldings().then(function(all) {
            var items = normHoldings((row && row.holdings) || all[t] || (all.holdings && all.holdings[t]));
            if (!items.length) {
                body.innerHTML = '<div class="vw-holdmsg">No holdings data for ' + escapeHtml(t) + ' yet.</div>';
                return;
            }
                        var dir = 0, order = items.map(function(it, i) { return { it: it, i: i }; });
            function dayOf(it) { return (it.d != null && it.d !== '' && !isNaN(+it.d)) ? +it.d : null; }
            function draw() {
                var list = order.slice();
                if (dir) list.sort(function(p, q) {
                    var x = dayOf(p.it), y = dayOf(q.it);
                    if (x == null && y == null) return p.i - q.i;
                    if (x == null) return 1;
                    if (y == null) return -1;
                    return dir === 1 ? y - x : x - y;
                });
                var ar = dir === 1 ? '\u25BC' : (dir === 2 ? '\u25B2' : SORT0);
                var h = '<table class="vw-holdtbl"><thead><tr><th>#</th><th>Symbol</th><th>Name</th><th>Weight</th><th class="vw-hsort" style="cursor:pointer" title="Click to sort">Day % ' + ar + '</th></tr></thead><tbody>';
                list.forEach(function(o) {
                    var it = o.it, w = it.w != null && it.w !== '' ? (isNaN(+it.w) ? escapeHtml(it.w) : (+it.w).toFixed(2) + '%') : '';
                    var d = dayOf(it);
                    h += '<tr><td>' + (o.i + 1) + '</td><td><span class="tkp" data-t="' + escapeHtml(it.s) + '">' + escapeHtml(it.s) + '</span></td><td>' + escapeHtml(it.n) + '</td><td>' + w + '</td><td class="' + (d == null ? '' : (d > 0 ? 'pos' : (d < 0 ? 'neg' : ''))) + '">' + (d == null ? '' : (d > 0 ? '+' : '') + d.toFixed(2) + '%') + '</td></tr>';
                });
                body.innerHTML = h + '</tbody></table>';
            }
            body.onclick = function(ev) { if (ev.target.closest && ev.target.closest('.vw-hsort')) { dir = (dir + 1) % 3; draw(); } };
            draw();
        });
    };

    /* ---------- sorting (click a header: asc -> desc -> original order) ---------- */
    function sortTable(sortBy) {
        var table = document.querySelector('#vw-table .ticker-table');
        if (!table) return;
        var rows = [].slice.call(table.querySelectorAll('tbody .ticker-row'));
        var state = sortState;

        if (state.sortBy === sortBy) {
            state.count++;
            if (state.count >= 3) {
                state.sortBy = null; state.direction = 1; state.count = 0;
                rows.sort(function(a, b) { return parseInt(a.getAttribute('data-index')) - parseInt(b.getAttribute('data-index')); });
                baseOrder = rows; layoutRows(baseOrder); refreshArrows(); return;
            }
        } else state.count = 1;
        state.sortBy = sortBy;
        if (state.count === 2) state.direction *= -1; else state.direction = 1;

        var tickerToSector = (meta && meta.TICKER_TO_SECTOR) ? meta.TICKER_TO_SECTOR : {};
        var sectorOrder = (meta && meta.SECTOR_ORDER) ? meta.SECTOR_ORDER : [];
        function sectorIndex(s) { var i = sectorOrder.indexOf(s); return i >= 0 ? i : sectorOrder.length; }

        rows.sort(function(a, b) {
            if (sortBy === 'symbol') {
                var aT = a.getAttribute('data-symbol'), bT = b.getAttribute('data-symbol');
                /* v9: pure A-Z / Z-A on every tab (Industries used to be grouped by sector first, so it looked unsorted).
                   Each row still shows its sector colour bar. */
                return aT.toLowerCase().localeCompare(bT.toLowerCase(), undefined, {numeric: true}) * state.direction;
            } else if (sortBy === 'name') {
                /* v9: names compared without case/accents; rows with no real name (blank or a dash) always go last */
                var aN = (a.getAttribute('data-name') || '').trim(), bN = (b.getAttribute('data-name') || '').trim();
                var aE = !aN || aN === '\u2014' || aN === '-', bE = !bN || bN === '\u2014' || bN === '-';
                if (aE !== bE) return aE ? 1 : -1;
                var cmp = aN.localeCompare(bN, undefined, {sensitivity: 'base', numeric: true});
                if (!cmp) cmp = (a.getAttribute('data-symbol') || '').localeCompare(b.getAttribute('data-symbol') || '');
                return cmp * state.direction;
            } else if (sortBy === 'letf') {
                return (parseInt(a.getAttribute('data-letf') || '0') - parseInt(b.getAttribute('data-letf') || '0')) * state.direction;
            }
            return (parseFloat(a.getAttribute('data-' + sortBy)) - parseFloat(b.getAttribute('data-' + sortBy))) * state.direction;
        });
        baseOrder = rows;
        layoutRows(baseOrder);
        refreshArrows();
    }

    /* draw the chart the first time the page is shown (a hidden page has no size) */
    function onShow() {
        if (!snapshot || !currentGroup || !chartDirty) return;
        if (multiChartMode) buildMultiChart(currentGroup); else if (curSymbol) initChart(curSymbol);
    }
    var _showPage = window.showPage;
    window.showPage = function(p) { _showPage.apply(this, arguments); if (p === 'market') setTimeout(onShow, 0); };


    /* ---------- table header (copied from Watchlists): title, Add ticker, rename, Columns, Actions ---------- */
    var gnames = {};
    try { gnames = JSON.parse(localStorage.getItem('vw-gnames') || '{}') || {}; } catch (e) {}
    function gLabel(n) { return gnames[n] || n; }
    function refreshLabels() {
        document.querySelectorAll('#vw-tabs .tab,#subs .subitem').forEach(function(x) { var g = x.getAttribute('data-g'); if (g) x.textContent = gLabel(g); });
        var ttl = document.getElementById('vw-ttl');
        if (!ttl.querySelector('input') && currentGroup) ttl.textContent = gLabel(currentGroup);
    }
    var vmt;
    function vMsg(m, ms) { var e = document.getElementById('vwadd-msg'); e.textContent = m; clearTimeout(vmt); vmt = setTimeout(function() { e.textContent = ''; }, ms || 2500); }
    function vSave(g) {
        try { localStorage.setItem('vw-add-' + g, JSON.stringify((snapshot.groups[g] || []).filter(function(r) { return r && r.added; }).map(function(r) { return r.ticker; }))); } catch (e) {}
    }
    function vAdd(raw, quiet, grp) {
        var tk = String(raw || '').trim().toUpperCase().replace(/^\$/, '');
        if (!/^[A-Z0-9.\-^=]{1,10}$/.test(tk)) { if (!quiet) vMsg('Enter a valid ticker'); return false; }
        var g = grp || currentGroup, list = snapshot && snapshot.groups && snapshot.groups[g];
        if (!list) return false;
        if (list.some(function(r) { return r && r.ticker === tk; })) { if (!quiet) vMsg(tk + ' is already here'); return false; }
        var found = null;
        Object.keys(snapshot.groups).forEach(function(k) { (snapshot.groups[k] || []).forEach(function(r) { if (!found && r && !r.spacer && r.ticker === tk) found = r; }); });
        var row = found ? JSON.parse(JSON.stringify(found)) : { ticker: tk };
        row.ticker = tk; row.added = true;
        list.push(row);
        if (!quiet) {
            vSave(g);
            if (nameMap && !nameMap[tk]) nameMap[tk] = '';
            selectGroup(g, tk);
            if (!found) vMsg(tk + ' has no table data yet \u2013 chart only', 4500);
        }
        return true;
    }
    function applyAdded() {
        Object.keys(snapshot.groups).forEach(function(g) {
            try { var sv = JSON.parse(localStorage.getItem('vw-add-' + g) || 'null'); if (Array.isArray(sv)) sv.forEach(function(tk) { vAdd(tk, true, g); }); } catch (e) {}
        });
    }

    /* columns: show / hide + drag to reorder (Ticker, H and Name stay first; LETF keeps its own expand arrow) */
    var VCOLS = [['daily', 'Day'], ['5d', 'Week'], ['20d', '20D'], ['atr', 'ATR%'], ['atrx', 'ATRx'], ['rs1', '1M-VARS'], ['vars', 'VARS']];
    var VBASE = { daily: 3, '5d': 4, '20d': 5, atr: 6, atrx: 7, rs1: 8, vars: 9 };
    var VC = { order: VCOLS.map(function(c) { return c[0]; }), hidden: [] };
    try {
        var vsv = JSON.parse(localStorage.getItem('vw-cols') || 'null');
        if (vsv && Array.isArray(vsv.order) && vsv.order.length === VCOLS.length && vsv.order.every(function(k) { return VBASE[k] != null; }))
            VC = { order: vsv.order, hidden: Array.isArray(vsv.hidden) ? vsv.hidden : [], v: vsv.v | 0 };
    } catch (e) {}
    function vcSave() { try { localStorage.setItem('vw-cols', JSON.stringify(VC)); } catch (e) {} }
    (function() { if (VC.v >= 2) return; var o = VC.order.filter(function(k) { return k !== 'atrx'; }); o.splice(o.indexOf('atr') + 1, 0, 'atrx'); VC.order = o; VC.v = 2; vcSave(); })();
    function applyCols() {
        var tb = document.querySelector('#vw-table .ticker-table');
        if (!tb) return;
        [].forEach.call(tb.rows, function(tr) {
            if (tr.classList.contains('gap-row') || tr.classList.contains('wdet')) return;
            var cells = [].slice.call(tr.cells);
            if (cells.length < 11) return;
            if (!cells[3].hasAttribute('data-ck')) Object.keys(VBASE).forEach(function(k) { cells[VBASE[k]].setAttribute('data-ck', k); });
            var ref = tr.cells[tr.cells.length - 1], by = {};
            [].forEach.call(tr.cells, function(c) { var k = c.getAttribute('data-ck'); if (k) by[k] = c; });
            VC.order.forEach(function(k) { if (by[k]) tr.insertBefore(by[k], ref); });
            VC.order.forEach(function(k) { if (by[k]) by[k].style.display = VC.hidden.indexOf(k) >= 0 ? 'none' : ''; });
        });
    }
    function vwHeaderInit() {
        var colBtn = document.getElementById('vwcolbtn'), actBtn = document.getElementById('vwactbtn');
        var colPop = document.createElement('div'); colPop.className = 'wpop'; colPop.id = 'vwcolpop'; colPop.style.width = '290px';
        var actPop = document.createElement('div'); actPop.className = 'wpop'; actPop.id = 'vwactpop'; actPop.style.minWidth = '220px';
        actPop.innerHTML = '<button class="wact-i" data-a="csv">Export CSV<small>.csv</small></button><button class="wact-i" data-a="txt">Export tickers<small>.txt</small></button><button class="wact-i" data-a="imp">Import tickers<small>.txt .csv</small></button>';
        document.body.appendChild(colPop); document.body.appendChild(actPop);
        function place(pop, btn) {
            var r = btn.getBoundingClientRect(), w = pop.offsetWidth;
            pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
            var h = pop.offsetHeight;
            pop.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
        }
        function closeAll() { colPop.classList.remove('show'); actPop.classList.remove('show'); colBtn.classList.remove('open'); actBtn.classList.remove('open'); colBtn.blur(); actBtn.blur(); }
        function toggle(pop, btn) {
            var was = pop.classList.contains('show');
            closeAll();
            [].forEach.call(document.querySelectorAll('#wcolpop,#wactpop'), function(p) { p.classList.remove('show'); });
            if (was) return;
            if (pop === colPop) buildCols();
            pop.classList.add('show'); btn.classList.add('open'); place(pop, btn);
        }
        colBtn.onclick = function(e) { e.stopPropagation(); toggle(colPop, colBtn); };
        actBtn.onclick = function(e) { e.stopPropagation(); toggle(actPop, actBtn); };
        document.addEventListener('click', function(e) { if (!e.target.closest || !e.target.closest('.wpop')) closeAll(); });
        document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeAll(); });
        window.addEventListener('resize', closeAll);
        document.addEventListener('scroll', function(e) { if (!(e.target.closest && e.target.closest('.wpop'))) closeAll(); }, true);

        function buildCols() {
            var lab = function(k) { return VCOLS.filter(function(c) { return c[0] === k; })[0][1]; };
            var h = '<h6>Columns<i>drag to reorder</i></h6><div id="vwcl">';
            h += '<div class="wcol fixed" data-k="ticker"><span class="gr"></span><label><input type="checkbox" checked disabled>Ticker</label></div>';
            VC.order.forEach(function(k) {
                h += '<div class="wcol" data-k="' + k + '"><span class="gr">\u22EE\u22EE</span><label><input type="checkbox"' + (VC.hidden.indexOf(k) >= 0 ? '' : ' checked') + '>' + lab(k) + '</label></div>';
            });
            h += '<div class="wcol fixed" data-k="letf"><span class="gr"></span><label><input type="checkbox"' + (LF ? ' checked' : '') + '>LETF</label></div>';
            h += '</div><div class="wfoot"><span></span><button class="g" data-f="all">Reset all</button></div>';
            colPop.innerHTML = h;
            var list = colPop.querySelector('#vwcl');
            list.querySelectorAll('input').forEach(function(inp) {
                inp.onchange = function() {
                    var k = inp.closest('.wcol').getAttribute('data-k');
                    if (k === 'letf') {
                        LF = inp.checked;
                        try { localStorage.setItem('vw-letf', LF ? '1' : '0'); } catch (e) {}
                        var tb = document.querySelector('#vw-table .ticker-table'); if (tb) tb.classList.toggle('lf-open', LF);
                        return;
                    }
                    VC.hidden = VC.hidden.filter(function(x) { return x !== k; });
                    if (!inp.checked) VC.hidden.push(k);
                    vcSave(); applyCols();
                };
            });
            list.querySelectorAll('.wcol:not(.fixed) .gr').forEach(function(g) {
                g.addEventListener('pointerdown', function(e) {
                    e.preventDefault();
                    var row = g.closest('.wcol'); row.classList.add('drag'); g.setPointerCapture(e.pointerId);
                    var mv = function(ev) {
                        var rows = [].slice.call(list.querySelectorAll('.wcol:not(.fixed)'));
                        for (var i = 0; i < rows.length; i++) {
                            var o = rows[i]; if (o === row) continue;
                            var r = o.getBoundingClientRect();
                            if (ev.clientY > r.top && ev.clientY < r.bottom) {
                                var before = rows.indexOf(o) < rows.indexOf(row);
                                list.insertBefore(row, before ? o : o.nextSibling);
                                break;
                            }
                        }
                    };
                    var up = function() {
                        g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
                        row.classList.remove('drag');
                        VC.order = [].slice.call(list.querySelectorAll('.wcol:not(.fixed)')).map(function(x) { return x.getAttribute('data-k'); });
                        vcSave(); applyCols();
                    };
                    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
                });
            });
            colPop.querySelector('[data-f="all"]').onclick = function() {
                VC = { order: VCOLS.map(function(c) { return c[0]; }), hidden: [], v: 2 };
                vcSave(); applyCols(); buildCols(); place(colPop, colBtn);
            };
        }

        function dl(name, text, type) {
            var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type }));
            a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function() { URL.revokeObjectURL(u); }, 1000);
        }
        actPop.addEventListener('click', function(e) {
            var b = e.target.closest('[data-a]'); if (!b) return;
            closeAll();
            var nm = String(gLabel(currentGroup) || 'table').replace(/[^\w\-]+/g, '_');
            if (b.getAttribute('data-a') === 'imp') {
                var g = currentGroup; if (!g) return;
                pickTickers(function(all) {
                    var n = 0, last;
                    all.forEach(function(t) { var tk = t.toUpperCase().replace(/^\$/, ''); if (vAdd(tk, true, g)) { n++; last = tk; if (nameMap && !nameMap[tk]) nameMap[tk] = ''; } });
                    if (n) { vSave(g); selectGroup(g, last); }
                    fileToast('Added ' + n + ' of ' + all.length + ' to ' + gLabel(g));
                });
                return;
            }
            var rows = allTickerRows || [];
            if (b.getAttribute('data-a') === 'txt') { dl(nm + '.txt', rows.map(symOf).join(',') + '\n', 'text/plain;charset=utf-8'); return; }
            var F = {
                daily: ['Day %', 'data-daily'], '5d': ['Week %', 'data-5d'], '20d': ['20D %', 'data-20d'],
                atr: ['ATR %', 'data-atr_pct'], atrx: ['ATRx', 'data-dist_sma50_atr'], rs1: ['1M-VARS', 'data-rs'], vars: ['VARS', 'data-rs']
            };
            var ks = VC.order.filter(function(k) { return VC.hidden.indexOf(k) < 0; });
            var q = function(v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
            var lines = [['Ticker', 'Name'].concat(ks.map(function(k) { return F[k][0]; })).join(',')];
            rows.forEach(function(r) { lines.push([q(symOf(r)), q(r.getAttribute('data-name') || '')].concat(ks.map(function(k) { return q(r.getAttribute(F[k][1])); })).join(',')); });
            dl(nm + '.csv', '\ufeff' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
        });

        /* Add ticker */
        var inp = document.getElementById('vwadd-in');
        document.getElementById('vwadd-btn').onclick = function() {
            try { if (multiAdd(inp.value, vAdd, vMsg)) inp.value = ''; } catch (err) { vMsg('Could not add'); }
            inp.focus();
        };
        inp.addEventListener('keydown', function(e) { if (e.key === 'Enter') document.getElementById('vwadd-btn').click(); });

        /* rename the table (display name only) */
        var eb = document.getElementById('vwedit-btn'), wt = document.getElementById('vw-ttl');
        eb.onclick = function() {
            if (wt.querySelector('input') || !currentGroup) return;
            var g = currentGroup, cur = gLabel(g), ip = document.createElement('input');
            ip.value = cur; ip.maxLength = 30; ip.setAttribute('aria-label', 'Table name');
            wt.textContent = ''; wt.appendChild(ip); ip.focus(); ip.select();
            var done = false;
            function fin(save) {
                if (done) return; done = true;
                var v = ip.value.trim();
                if (save && v && v !== cur) {
                    if (v === g) delete gnames[g]; else gnames[g] = v;
                    try { localStorage.setItem('vw-gnames', JSON.stringify(gnames)); } catch (e) {}
                }
                wt.textContent = ''; refreshLabels();
            }
            ip.addEventListener('keydown', function(e) { if (e.key === 'Enter') fin(true); else if (e.key === 'Escape') fin(false); });
            ip.addEventListener('blur', function() { fin(true); });
        };
    }

    /* ---------- wiring ---------- */
    function wireUp() {
        document.getElementById('vw-tablepane').addEventListener('click', function(ev) {
            var t = ev.target, el;
            if ((el = t.closest('.wdel'))) {                    /* remove a ticker added with Add ticker */
                ev.stopPropagation();
                var rl = snapshot.groups[currentGroup] || [], ri = -1, tkr = el.getAttribute('data-t');
                rl.forEach(function(r, ix) { if (r && r.added && r.ticker === tkr) ri = ix; });
                if (ri >= 0) { rl.splice(ri, 1); vSave(currentGroup); selectGroup(currentGroup, curSymbol === tkr ? null : curSymbol); }
                return;
            }
            if ((el = t.closest('.vx'))) {                      /* expand / collapse LETF */
                ev.stopPropagation();
                LF = !LF;
                try { localStorage.setItem('vw-letf', LF ? '1' : '0'); } catch (e) {}
                var tb = document.querySelector('#vw-table .ticker-table');
                if (tb) tb.classList.toggle('lf-open', LF);
                return;
            }
            if ((el = t.closest('.vw-nx'))) { ev.stopPropagation(); toggleNames(); return; }
            if ((el = t.closest('.wexp'))) { chartPop.toggle(el.getAttribute('data-t')); return; }
            if ((el = t.closest('.wpin'))) {
                var L = pins[currentGroup] = pins[currentGroup] || [], tk = el.getAttribute('data-t'), i = L.indexOf(tk);
                if (i >= 0) L.splice(i, 1); else L.push(tk);
                savePins();
                layoutRows(baseOrder); return;
            }
            if ((el = t.closest('.vw-hold'))) { openHoldings(el.getAttribute('data-t')); return; }
            if ((el = t.closest('th.sortable'))) { sortTable(el.getAttribute('data-sort-by')); return; }
            if ((el = t.closest('tr.ticker-row')) && t.closest('td.ticker')) updateChart(symOf(el), el);
        });
        document.getElementById('calBtn').onclick = function () { document.getElementById('side').classList.remove('open'); window.openEconomicCalendar(); };
        document.getElementById('vw-multi').onclick = function() { if (currentGroup) setMultiMode(!multiChartMode); };
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') { window.closeEconomicCalendar(); window.closeHoldings(); }
            if (pageEl.hidden || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
            if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
            e.preventDefault();
            var next = currentIndex + (e.key === 'ArrowDown' ? 1 : -1);
            if (next < 0 || next >= allTickerRows.length) return;
            updateChart(symOf(allTickerRows[next]), allTickerRows[next]);
        });
        new MutationObserver(function() {                          /* dark/light switch: redraw the chart */
            if (!snapshot || !currentGroup) return;
            if (pageEl.hidden) { chartDirty = true; return; }
            if (multiChartMode) buildMultiChart(currentGroup); else if (curSymbol) initChart(curSymbol);
        }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    function loadData() {
        wireUp();
        vwHeaderInit();
        Promise.all([
            fetch('data/snapshot.json').then(function(res) { return res.ok ? res.text().then(function(t) { return JSON.parse(t.replace(/\bNaN\b/g,'null').replace(/-?\bInfinity\b/g,'null')); }) : null; }).catch(function() { return null; }),
            fetch('data/meta.json').then(function(res) { return res.ok ? res.text().then(function(t) { return JSON.parse(t.replace(/\bNaN\b/g,'null').replace(/-?\bInfinity\b/g,'null')); }) : null; }).catch(function() { return null; })
        ]).then(function(results) {
            snapshot = results[0];
            meta = results[1];
            try { var fpS = '', fpN = 0; if (snapshot && snapshot.groups) Object.keys(snapshot.groups).forEach(function(g) { snapshot.groups[g].forEach(function(r) { if (r && r.ticker) fpS += r.ticker + ':' + r.daily + ';'; }); }); for (var fi = 0; fi < fpS.length; fi++) fpN = (Math.imul(fpN, 31) + fpS.charCodeAt(fi)) | 0; window.VW_LIVE.base = fpS ? String(fpN) : ''; } catch (e) {}
            if (!snapshot || !snapshot.groups) {
                document.getElementById('vw-title').textContent = 'Market Pulse';
                document.getElementById('vw-table').innerHTML = '<div class="vw-loading">LOADING DATA... (Run scripts/build_data.py or wait for GitHub Actions)</div>';
                return;
            }
            defaultSymbol = (meta && meta.default_symbol) ? meta.default_symbol : 'QQQE';
            prepareGroups();
            applyAdded();
            buildNameMap();
            IDXP.forEach(function(x) { if (x && !nameMap[x[0]]) nameMap[x[0]] = x[1]; });
            buildTabs();
            if (groupNames.length) selectGroup(groupNames[0], defaultSymbol);
        });
    }

    loadData();
})();
