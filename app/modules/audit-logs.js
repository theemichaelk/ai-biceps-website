/* TSBR Growth OS Module: Live Audit Trail & Webhook Delivery Observability */
(function () {
  window.TSBRModules = window.TSBRModules || {};

  window.TSBRModules.initAuditLogsHub = function initAuditLogsHub(ctx) {
    var tbody = document.getElementById('audit-logs-body');
    if (!tbody) return;

    var esc = ctx.esc;
    var isStaticLocal = ctx.isStaticLocal;
    var getAccessCode = ctx.getAccessCode;

    var filterSel = document.getElementById('audit-logs-filter');
    var refreshBtn = document.getElementById('audit-logs-refresh-btn');
    var csvBtn = document.getElementById('audit-logs-csv-btn');
    var statusEl = document.getElementById('audit-logs-status');
    var kpiTotal = document.getElementById('audit-kpi-total');
    var kpiErrors = document.getElementById('audit-kpi-errors');
    var kpiDb = document.getElementById('audit-kpi-db');
    var kpiTypes = document.getElementById('audit-kpi-types');

    var SEED_PREVIEW_LOGS = [
      {
        id: 'aud_preview_01',
        eventType: 'auth.admin_login',
        actorRole: 'agency-admin',
        actorId: 'hello@tsbrenterprises.com',
        targetType: 'session',
        targetId: 'tsbr_session',
        status: 'ok',
        httpStatus: 200,
        latencyMs: 12,
        summary: 'Agency Admin authenticated with signed HttpOnly JWT session cookie',
        createdAt: new Date().toISOString()
      },
      {
        id: 'aud_preview_02',
        eventType: 'subscription.create',
        actorRole: 'agency-admin',
        actorId: 'admin',
        targetType: 'subscription',
        targetId: 'sub-lonestar-hvac',
        status: 'ok',
        httpStatus: 200,
        latencyMs: 18,
        summary: 'Active Multi-Metro Growth subscription synced to Cloudflare D1 (TSBR_DB)',
        createdAt: new Date(Date.now() - 3600000).toISOString()
      },
      {
        id: 'aud_preview_03',
        eventType: 'webhook.dispatched',
        actorRole: 'agency-admin',
        actorId: 'admin',
        targetType: 'webhook',
        targetId: 'del_preview01',
        status: 'ok',
        httpStatus: 200,
        latencyMs: 142,
        summary: 'Signed HMAC-SHA256 webhook subscription.created dispatched cleanly',
        meta: { event: 'subscription.created', targetUrl: '' },
        createdAt: new Date(Date.now() - 7200000).toISOString()
      }
    ];

    var currentLogs = SEED_PREVIEW_LOGS.slice();
    var d1Connected = false;

    function fmtTime(iso) {
      if (!iso) return '—';
      try {
        return new Date(iso).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (e) {
        return String(iso).slice(0, 19);
      }
    }

    function renderLogs() {
      var filter = filterSel ? filterSel.value : '';
      var rows = filter
        ? currentLogs.filter(function (l) { return l.eventType === filter; })
        : currentLogs;

      var errs = currentLogs.filter(function (l) {
        return l.status === 'error' || l.status === 'denied' || l.status === 'blocked';
      }).length;
      var types = [];
      currentLogs.forEach(function (l) {
        if (l.eventType && types.indexOf(l.eventType) === -1) types.push(l.eventType);
      });

      if (kpiTotal) kpiTotal.textContent = String(currentLogs.length);
      if (kpiErrors) kpiErrors.textContent = String(errs);
      if (kpiDb) kpiDb.textContent = d1Connected ? 'D1 Live' : (isStaticLocal ? 'Preview' : 'Fallback');
      if (kpiTypes) kpiTypes.textContent = String(types.length);

      if (filterSel) {
        var prev = filterSel.value;
        var opts = '<option value="">All Event Types (' + currentLogs.length + ')</option>' +
          types.sort().map(function (t) {
            return '<option value="' + esc(t) + '">' + esc(t) + '</option>';
          }).join('');
        filterSel.innerHTML = opts;
        filterSel.value = prev;
      }

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="muted">No audit events match the selected filter.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map(function (l) {
        var tagCls =
          l.status === 'ok'
            ? 'saas-tag saas-tag--ok'
            : (l.status === 'warn' || l.status === 'ignored' ? 'saas-tag saas-tag--warn' : 'saas-tag');
        var canReplay = l.eventType === 'webhook.dispatched' && l.meta && l.meta.event;
        return (
          '<tr>' +
          '  <td class="u-mono-xs">' + esc(fmtTime(l.createdAt)) + '</td>' +
          '  <td><code>' + esc(l.eventType) + '</code></td>' +
          '  <td>' + esc(l.actorRole || 'system') + '<br><small class="muted">' + esc(l.actorId || '') + '</small></td>' +
          '  <td><span class="' + tagCls + '">' + esc(String(l.status || 'ok').toUpperCase()) + ' · ' + Number(l.httpStatus || 200) + '</span></td>' +
          '  <td>' + esc(l.summary || '') + '</td>' +
          '  <td>' + (canReplay
            ? '<button type="button" class="saas-mini-btn" data-replay-log="' + esc(l.id) + '">Replay</button>'
            : '<span class="muted u-mono-xs">' + esc(l.targetId || '—') + '</span>') + '</td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('[data-replay-log]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var lid = btn.getAttribute('data-replay-log');
          var item = currentLogs.find(function (x) { return x.id === lid; });
          if (!item) return;
          btn.disabled = true;
          btn.textContent = 'Replaying...';
          ctx.callSaasApi(
            '/api/saas/audit-logs',
            {
              action: 'replay-webhook',
              event: (item.meta && item.meta.event) || 'subscription.created',
              targetUrl: (item.meta && item.meta.targetUrl) || '',
              dryRun: !(item.meta && item.meta.targetUrl),
              data: (item.meta && item.meta.payload) || {}
            },
            function () { return { ok: true, action: 'replay-webhook', replay: { mode: 'signed-dry-run' } }; }
          )
            .then(function () {
              if (statusEl) statusEl.textContent = 'Replayed webhook ' + lid + ' successfully.';
              fetchAuditLogs();
            })
            .catch(function (err) {
              if (statusEl) statusEl.textContent = 'Replay failed: ' + err.message;
            })
            .finally(function () {
              btn.disabled = false;
              btn.textContent = 'Replay';
            });
        });
      });
    }

    function fetchAuditLogs() {
      if (isStaticLocal) {
        renderLogs();
        return;
      }
      var headers = { Accept: 'application/json' };
      var code = getAccessCode();
      if (code) headers['X-TSBR-Access-Code'] = code;
      var typeQ = filterSel && filterSel.value ? '&type=' + encodeURIComponent(filterSel.value) : '';
      fetch('/api/saas/audit-logs?limit=80' + typeQ, {
        headers: headers,
        credentials: 'include'
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok && Array.isArray(d.logs)) {
            d1Connected = Boolean(d.d1Connected);
            currentLogs = d.logs;
            renderLogs();
            if (statusEl) {
              statusEl.textContent = 'Loaded ' + d.logs.length + ' audit event(s) from ' + (d1Connected ? 'Cloudflare D1 (TSBR_DB)' : 'edge telemetry') + '.';
            }
          }
        })
        .catch(function () {});
    }

    function exportAuditCsv() {
      var cols = ['id', 'createdAt', 'eventType', 'actorRole', 'actorId', 'targetType', 'targetId', 'status', 'httpStatus', 'latencyMs', 'summary'];
      var lines = [cols.join(',')].concat(
        currentLogs.map(function (r) {
          return cols.map(function (k) {
            return '"' + String(r[k] !== undefined && r[k] !== null ? r[k] : '').replace(/"/g, '""') + '"';
          }).join(',');
        })
      );
      var blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'tsbr-audit-logs-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
    }

    if (filterSel) filterSel.addEventListener('change', renderLogs);
    if (refreshBtn) refreshBtn.addEventListener('click', fetchAuditLogs);
    if (csvBtn) csvBtn.addEventListener('click', exportAuditCsv);

    renderLogs();
    fetchAuditLogs();

    return { refresh: fetchAuditLogs };
  };
})();
