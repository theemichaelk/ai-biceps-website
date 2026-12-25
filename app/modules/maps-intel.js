/* TSBR Growth OS Module: TSBR Map Pack Harvester, 7x7 Geo-Grid & B2B Lead Scorer */
(function () {
  window.TSBRModules = window.TSBRModules || {};
  window.TSBRModules.initMapsHarvesterHub = function mountMapsHarvesterHub(ctx) {
    var esc = ctx.esc;
    var callSaasApi = ctx.callSaasApi;
    var bindCopyButtons = ctx.bindCopyButtons;
    var switchAdminTab = ctx.switchAdminTab;
    /* ── TSBR Map Pack Harvester, 7x7 Geo-Grid & B2B Lead Scorer Wiring ── */
    function initMapsHarvesterHub() {
      var tbody = document.getElementById('maps-leads-body');
      if (!tbody) return;

      var SAMPLE_MAPS_RECORDS = [
        { title: 'Bayou Industrial Cooling & Sheet Metal', category: 'HVAC contractor', rating: 3.9, reviewCount: 11, phone: '(713) 555-0188', website: '', address: '4820 Hempstead Rd, Houston, TX 77092', emails: [], claimed: false, opportunityScore: 100, prospectTier: 'hot', gaps: ['Unclaimed GBP', 'Missing Website', 'Low Reviews (11)', 'Sub-4.3★ Rating (3.9)', 'Incomplete NAP/Hours'], spamSuspect: false, spamReasons: [], metro: 'Houston' },
        { title: 'Westpark Commercial Refrigeration & Boilers', category: 'Mechanical contractor', rating: 4.1, reviewCount: 17, phone: '(281) 555-0164', website: 'https://westparkboilers.example', address: '6210 Westpark Dr, Houston, TX 77057', emails: ['service@westparkboilers.example'], claimed: false, opportunityScore: 65, prospectTier: 'hot', gaps: ['Unclaimed GBP', 'Low Reviews (17)', 'Sub-4.3★ Rating (4.1)'], spamSuspect: false, spamReasons: [], metro: 'Houston' },
        { title: 'Houston Best Commercial HVAC | 24/7 Chiller Repair | Industrial AC | Energy Corridor TX', category: 'Air conditioning contractor', rating: 4.9, reviewCount: 68, phone: '(713) 555-0199', website: 'https://houstonbesthvac.example', address: '800 Town and Country Blvd, Houston, TX 77024', emails: [], claimed: true, opportunityScore: 10, prospectTier: 'established', gaps: ['Incomplete NAP/Hours'], spamSuspect: true, spamReasons: ['Keyword-stuffed GBP title'], metro: 'Houston' },
        { title: 'Gulf Coast Commercial Mechanical & Chiller Systems', category: 'HVAC contractor', rating: 4.8, reviewCount: 142, phone: '(713) 555-0142', website: 'https://gulfcoastmech.example', address: '11420 Katy Fwy Suite 300, Houston, TX 77043', emails: ['bids@gulfcoastmech.example'], claimed: true, opportunityScore: 0, prospectTier: 'established', gaps: [], spamSuspect: false, spamReasons: [], metro: 'Houston' }
      ];

      var mapsRecords = SAMPLE_MAPS_RECORDS.slice();
      var activeFilter = 'all';

      function localScoreCsvOrJson(rawText, metro) {
        var trimmed = String(rawText || '').trim();
        if (!trimmed) return SAMPLE_MAPS_RECORDS.slice();
        var items = [];
        if (trimmed.indexOf('[') === 0 || trimmed.indexOf('{') === 0) {
          try {
            var p = JSON.parse(trimmed);
            items = Array.isArray(p) ? p : [p];
          } catch (e) { items = []; }
        } else {
          var lines = trimmed.split(/\r?\n/).filter(function (l) { return l.trim(); });
          if (lines.length >= 2) {
            var hdrs = lines[0].split(',').map(function (h) { return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'); });
            items = lines.slice(1).map(function (ln) {
              var cols = ln.split(',');
              var obj = {};
              hdrs.forEach(function (h, i) { obj[h] = (cols[i] || '').trim().replace(/^"|"$/g, ''); });
              return obj;
            });
          }
        }
        return items.filter(function (r) { return r && (r.title || r.name); }).map(function (r) {
          var title = String(r.title || r.name || '').trim();
          var rating = Number(r.rating || r.review_rating || 0) || 0;
          var rev = parseInt(String(r.review_count || r.reviews || '0'), 10) || 0;
          var website = String(r.website || r.web_site || '').trim();
          var claimed = String(r.claimed).toLowerCase() !== 'false';
          var score = (!claimed ? 30 : 0) + (!website ? 25 : 0) + (rev < 25 ? 20 : 0) + (rating > 0 && rating < 4.3 ? 15 : 0);
          var gaps = [];
          if (!claimed) gaps.push('Unclaimed GBP');
          if (!website) gaps.push('Missing Website');
          if (rev < 25) gaps.push('Low Reviews (' + rev + ')');
          if (rating > 0 && rating < 4.3) gaps.push('Sub-4.3★ Rating (' + rating + ')');
          var spam = title.length > 58 || (title.match(/[|\-—,/]/g) || []).length >= 3;
          return {
            title: title,
            category: r.category || 'Commercial B2B',
            rating: rating,
            reviewCount: rev,
            phone: r.phone || '',
            website: website,
            address: r.address || (metro + ', TX'),
            emails: r.email ? [r.email] : [],
            claimed: claimed,
            opportunityScore: score,
            prospectTier: score >= 60 ? 'hot' : score >= 35 ? 'warm' : 'established',
            gaps: gaps,
            spamSuspect: spam,
            spamReasons: spam ? ['Keyword-stuffed GBP title'] : [],
            metro: metro || 'Houston'
          };
        }).sort(function (a, b) { return b.opportunityScore - a.opportunityScore; });
      }

      function renderMapsTable() {
        var totalEl = document.getElementById('maps-kpi-total');
        var hotEl = document.getElementById('maps-kpi-hot');
        var uncEl = document.getElementById('maps-kpi-unclaimed');
        var spamEl = document.getElementById('maps-kpi-spam');
        var sumEl = document.getElementById('maps-table-summary');
        if (totalEl) totalEl.textContent = String(mapsRecords.length);
        if (hotEl) hotEl.textContent = String(mapsRecords.filter(function (r) { return r.prospectTier === 'hot'; }).length);
        if (uncEl) uncEl.textContent = String(mapsRecords.filter(function (r) { return !r.claimed; }).length);
        if (spamEl) spamEl.textContent = String(mapsRecords.filter(function (r) { return r.spamSuspect; }).length);

        var filtered = mapsRecords.filter(function (r) {
          if (activeFilter === 'hot') return r.prospectTier === 'hot';
          if (activeFilter === 'unclaimed') return !r.claimed;
          if (activeFilter === 'weak') return r.rating > 0 && r.rating < 4.3;
          if (activeFilter === 'spam') return r.spamSuspect;
          return true;
        });
        if (sumEl) sumEl.textContent = 'Showing ' + filtered.length + ' of ' + mapsRecords.length + ' harvested listings';

        tbody.innerHTML = filtered.length
          ? filtered.map(function (r, idx) {
              var tierCls = r.prospectTier === 'hot' ? 'saas-tag' : r.prospectTier === 'warm' ? 'saas-tag saas-tag--warn' : 'saas-tag saas-tag--ok';
              var gapHtml = (r.gaps || []).slice(0, 3).map(function (g) { return '<span class="saas-tag saas-tag--warn">' + esc(g) + '</span>'; }).join(' ');
              var spamHtml = r.spamSuspect ? ' <span class="saas-tag">SPAM SUSPECT</span>' : '';
              return (
                '<tr>' +
                '  <td><strong style="color:#fff;display:block">' + esc(r.title) + '</strong>' +
                '      <small style="color:var(--saas-muted)">' + esc(r.address || r.metro) + (r.phone ? ' · ' + esc(r.phone) : '') + '</small></td>' +
                '  <td style="color:#d4d4df">' + esc(r.category || 'Commercial B2B') + '</td>' +
                '  <td style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace;color:#fff">' + (r.rating ? r.rating.toFixed(1) + '★' : '—') + ' <small style="color:var(--saas-muted)">(' + (r.reviewCount || 0) + ')</small></td>' +
                '  <td><span class="' + tierCls + '">Score ' + r.opportunityScore + '</span>' + spamHtml + '<div style="margin-top:0.35rem;display:flex;gap:0.28rem;flex-wrap:wrap">' + gapHtml + '</div></td>' +
                '  <td class="is-right">' +
                '    <div style="display:inline-flex;gap:0.35rem;flex-wrap:wrap;justify-content:flex-end">' +
                '      <button type="button" class="saas-mini-btn saas-mini-btn--red" data-maps-provision="' + idx + '">Provision Client</button>' +
                '      <button type="button" class="saas-mini-btn" data-maps-audit="' + idx + '">Audit /app/</button>' +
                '    </div>' +
                '  </td>' +
                '</tr>'
              );
            }).join('')
          : '<tr><td colspan="5" style="text-align:center;color:var(--saas-muted);padding:1.4rem">No listings match this filter.</td></tr>';

        tbody.querySelectorAll('[data-maps-provision]').forEach(function (b) {
          b.addEventListener('click', function () {
            var item = filtered[parseInt(b.getAttribute('data-maps-provision'), 10)];
            if (!item) return;
            var bizEl = document.getElementById('sub-biz');
            var emEl = document.getElementById('sub-email');
            if (bizEl) bizEl.value = item.title;
            if (emEl && item.emails && item.emails[0]) emEl.value = item.emails[0];
            switchAdminTab('ctx.getSubscriptions()');
            if (bizEl) bizEl.focus();
          });
        });

        tbody.querySelectorAll('[data-maps-audit]').forEach(function (b) {
          b.addEventListener('click', function () {
            var item = filtered[parseInt(b.getAttribute('data-maps-audit'), 10)];
            if (!item) return;
            updateEmbedFrame('audit.html', {
              id: 'prospect-' + Date.now().toString(36),
              businessName: item.title,
              metro: item.metro || 'Houston',
              vertical: item.category || 'Commercial B2B',
              planId: 'starter-audit',
              branches: 1,
              website: item.website || 'https://tsbrenterprises.com'
            });
            switchAdminTab('growth-os');
          });
        });
      }

      var chips = document.getElementById('maps-filter-chips');
      if (chips) {
        chips.querySelectorAll('[data-maps-filter]').forEach(function (b) {
          b.addEventListener('click', function () {
            activeFilter = b.getAttribute('data-maps-filter');
            chips.querySelectorAll('[data-maps-filter]').forEach(function (x) { x.classList.toggle('is-active', x === b); });
            renderMapsTable();
          });
        });
      }

      var gridForm = document.getElementById('maps-grid-form');
      var gridOut = document.getElementById('maps-grid-output');
      var gapBtn = document.getElementById('maps-gap-btn');
      if (gridForm && gridOut) {
        gridForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var metro = document.getElementById('maps-metro').value;
          var vertical = document.getElementById('maps-vertical').value.trim();
          var gridSize = parseInt(document.getElementById('maps-grid-size').value, 10) || 5;
          var radiusKm = parseInt(document.getElementById('maps-radius').value, 10) || 16;
          callSaasApi('/api/saas/maps-intel', { action: 'grid-plan', metro: metro, vertical: vertical, gridSize: gridSize, radiusKm: radiusKm }, function (b) {
            return {
              ok: true,
              plan: {
                metro: b.metro,
                vertical: b.vertical,
                gridSize: b.gridSize + 'x' + b.gridSize,
                cellCount: b.gridSize * b.gridSize,
                radiusKm: b.radiusKm,
                queries: [b.vertical + ' ' + b.metro + ' TX', b.vertical + ' Industrial Corridor ' + b.metro + ' TX'],
                workerCommand: '.\\scripts\\tsbr-maps-worker.ps1 -Metro "' + b.metro + '" -Query "' + b.vertical + ' ' + b.metro + ' TX" -RadiusKm ' + b.radiusKm + ' -Depth 2 -ExtractEmails'
              }
            };
          }).then(function (res) {
            var pl = res.plan || {};
            gridOut.innerHTML =
              '<div class="saas-deliverable-card">' +
              '  <span class="saas-tag saas-tag--ok">GRID READY · ' + esc(pl.gridSize || '5x5') + ' (' + (pl.cellCount || 25) + ' CELLS)</span>' +
              '  <p class="muted" style="margin:0.4rem 0 0.25rem;font-size:0.8rem">Corridor Queries: <strong>' + esc((pl.queries || []).join(' · ')) + '</strong></p>' +
              '  <pre class="saas-code" id="maps-worker-cmd">' + esc(pl.workerCommand || '') + '</pre>' +
              '  <button type="button" class="saas-copy-btn" data-copy-target="maps-worker-cmd">Copy Worker Command</button>' +
              '</div>';
            gridOut.classList.add('is-visible');
            bindCopyButtons(gridOut);
          }).catch(function () {});
        });
      }

      if (gapBtn && gridOut) {
        gapBtn.addEventListener('click', function () {
          gapBtn.disabled = true;
          gapBtn.textContent = 'Analyzing Top-3...';
          var metro = document.getElementById('maps-metro').value;
          var vertical = document.getElementById('maps-vertical').value.trim();
          callSaasApi('/api/saas/maps-intel', { action: 'analyze-gaps', metro: metro, vertical: vertical, records: mapsRecords }, function () {
            return {
              ok: true,
              provider: 'local-preview',
              brief: 'Top-3 Map Pack Gap Teardown (' + metro + ' · ' + vertical + '): Lock primary category, target 65+ verified B2B reviews, file Google Redressal on keyword-stuffed competitor names, and launch 15-Point Audit outreach to unclaimed listings.'
            };
          })
            .then(function (res) {
              gridOut.innerHTML = '<div class="saas-deliverable-card"><span class="saas-tag saas-tag--ok">TOP-3 COMPETITOR GAP TEARDOWN · ' + esc(res.provider || 'AI') + '</span><pre class="saas-code" style="white-space:pre-wrap">' + esc(res.brief || '') + '</pre></div>';
              gridOut.classList.add('is-visible');
            })
            .finally(function () { gapBtn.disabled = false; gapBtn.textContent = 'AI Top-3 Competitor Teardown'; });
        });
      }

      var fileIn = document.getElementById('maps-file-input');
      var rawIn = document.getElementById('maps-raw-input');
      if (fileIn && rawIn) {
        fileIn.addEventListener('change', function () {
          var f = fileIn.files && fileIn.files[0];
          if (!f) return;
          var reader = new FileReader();
          reader.onload = function () { rawIn.value = String(reader.result || ''); };
          reader.readAsText(f);
        });
      }

      var ingestForm = document.getElementById('maps-ingest-form');
      var ingestErr = document.getElementById('maps-ingest-error');
      var ingestSt = document.getElementById('maps-ingest-status');
      if (ingestForm) {
        ingestForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          if (ingestErr) ingestErr.style.display = 'none';
          var raw = (rawIn && rawIn.value || '').trim();
          var metro = document.getElementById('maps-metro').value;
          var vertical = document.getElementById('maps-vertical').value.trim();
          var tenant = (document.getElementById('maps-tenant-client').value || '').trim();
          callSaasApi('/api/saas/maps-intel', { action: 'ingest', metro: metro, vertical: vertical, tenantBusiness: tenant, csv: raw || undefined, useSample: !raw }, function (b) {
            var recs = localScoreCsvOrJson(b.csv, b.metro);
            return { ok: true, namespace: tenant ? 'tenant-' + tenant.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'agency-maps-intel', persistedToBrain: false, records: recs, summary: { totalIngested: recs.length } };
          })
            .then(function (res) {
              if (res && Array.isArray(res.records) && res.records.length) {
                mapsRecords = res.records;
                renderMapsTable();
                if (ingestSt) {
                  ingestSt.innerHTML = '<div class="saas-deliverable-card"><span class="saas-tag saas-tag--ok">INGESTED ' + res.records.length + ' LISTINGS · ' + esc(res.namespace || 'agency-maps-intel') + '</span></div>';
                  ingestSt.classList.add('is-visible');
                }
              }
            })
            .catch(function (err) {
              if (ingestErr) { ingestErr.textContent = err.message; ingestErr.style.display = 'block'; }
            });
        });
      }

      var sampleBtn = document.getElementById('maps-load-sample-btn');
      if (sampleBtn) {
        sampleBtn.addEventListener('click', function () {
          mapsRecords = SAMPLE_MAPS_RECORDS.slice();
          activeFilter = 'all';
          renderMapsTable();
        });
      }

      var expBtn = document.getElementById('maps-export-csv-btn');
      if (expBtn) {
        expBtn.addEventListener('click', function () {
          var rows = [['Business Name', 'Category', 'Rating', 'Reviews', 'Phone', 'Website', 'Address', 'Claimed', 'Opportunity Score', 'Tier', 'Spam Suspect', 'Gaps']];
          mapsRecords.forEach(function (r) {
            rows.push([r.title, r.category, r.rating, r.reviewCount, r.phone, r.website, r.address, r.claimed ? 'Yes' : 'No', r.opportunityScore, r.prospectTier, r.spamSuspect ? 'Yes' : 'No', (r.gaps || []).join('; ')]);
          });
          var csv = rows.map(function (row) { return row.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
          var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
          var u = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = u;
          a.download = 'tsbr-maps-scored-leads-' + new Date().toISOString().slice(0, 10) + '.csv';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
        });
      }

      renderMapsTable();
    }

    initMapsHarvesterHub();
  };
})();
