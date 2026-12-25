/* TSBR Growth OS Module: Antigravity CLI (agy), TSBR CLI Runner & Webhooks Hub */
(function () {
  window.TSBRModules = window.TSBRModules || {};
  window.TSBRModules.initCliHub = function initCliHub(ctx) {
    var esc = ctx.esc;
    var isStaticLocal = ctx.isStaticLocal;
    var getAccessCode = ctx.getAccessCode;
    var callSaasApi = ctx.callSaasApi;
    var bindCopyButtons = ctx.bindCopyButtons;
    /* ── Antigravity CLI (agy), TSBR CLI & Automation Webhooks Hub Wiring ── */
    var CLI_SAMPLE_ARGS = {
      search: { query: 'Houston Map Pack industrial HVAC', topK: 4 },
      ask: { question: 'How does TSBR Enterprises get Texas B2B firms into the Top-3 Google Map Pack?' },
      audit: { businessName: 'Lone Star Industrial HVAC', metro: 'Houston', vertical: 'Commercial HVAC & Mechanical', website: 'https://tsbrenterprises.com' },
      plan: { businessName: 'Lone Star Industrial HVAC', metro: 'Houston', vertical: 'Commercial HVAC & Mechanical', branches: 2 },
      debug: { businessName: 'Metroplex Fabrication Co', metro: 'Dallas', symptom: 'Dropped from #2 to #11 after suite address edit' },
      squad: { teamId: 'local-pack-launch', businessName: 'Lone Star Industrial HVAC', metro: 'Houston' },
      subs: { action: 'list' },
      billing: { action: 'list' },
      service: { serviceId: 'google-business-profile', subscriptionTier: 'multi-metro-growth', businessName: 'Lone Star Industrial HVAC', metro: 'Houston' },
      webhook: { action: 'test', event: 'subscription.created', dryRun: true },
      'studio-infographic': { businessName: 'Lone Star Industrial HVAC', metro: 'Houston', topic: '90-Day Houston Map Pack & AI Overview Velocity', generateVisual: false },
      'studio-audio': { businessName: 'Lone Star Industrial HVAC', metro: 'Houston', topic: 'Texas B2B Local SEO Executive Briefing', synthesizeAudio: false },
      'studio-media': { mode: 'flow-video', businessName: 'Lone Star Industrial HVAC', metro: 'Houston', topic: 'Top-3 Map Pack Dominance Reel', dispatchVideo: false },
      social: { action: 'list' },
      'social-publish': { channels: ['facebook-business-page', 'instagram', 'twitter', 'linkedin-company-page', 'youtube-channel', 'tiktok'], message: 'TSBR Enterprises launches 90-Day Texas Map Pack & AI Overview Velocity Sprints.', businessName: 'TSBR Enterprises', metro: 'Houston', dryRun: true },
      maps: { action: 'grid-plan', metro: 'Houston', vertical: 'Commercial HVAC & Mechanical', gridSize: 5 },
      doc: { mode: 'doc-parse', useSample: true, metro: 'Houston' },
      catalog: { name: 'plans' }
    };

    function buildIntegrationSnippet(kind) {
      var origin = window.location.origin || 'https://tsbr-enterprises.pages.dev';
      var liveBase = origin.indexOf('localhost') !== -1 ? 'https://tsbr-enterprises.pages.dev' : origin;
      if (kind === 'claude') {
        return JSON.stringify({
          mode: 'cli-native',
          tsbrCliEntrypoint: 'node cli/tsbr.mjs <command> --json',
          inspectCommands: 'node cli/tsbr.mjs commands --json',
          edgeCommandRunner: liveBase + '/api/saas/cli-exec',
          env: { TSBR_API_BASE: liveBase, TSBR_SAAS_ACCESS_CODE: '${TSBR_SAAS_ACCESS_CODE}' }
        }, null, 2);
      }
      if (kind === 'antigravity') {
        return JSON.stringify({
          mode: 'antigravity-cli-native',
          primaryHeadlessTextEngine: {
            command: 'agy -p "<prompt>" --output-format json --disable-slash-commands --effort low',
            cliStatus: '.\\scripts\\tsbr.ps1 agy status',
            cliAsk: '.\\scripts\\tsbr.ps1 agy ask "Houston commercial HVAC Map Pack plan"',
            localBridge: '.\\scripts\\tsbr-agy-bridge.ps1',
            edgeBridgeEnv: ['TSBR_AGY_BRIDGE_URL', 'TSBR_AGY_BRIDGE_TOKEN']
          },
          tsbrCliCommands: {
            listAll: '.\\scripts\\tsbr.ps1 commands',
            audit: '.\\scripts\\tsbr.ps1 audit --biz "Lone Star Industrial HVAC" --metro Houston --json',
            mapsGrid: '.\\scripts\\tsbr.ps1 maps grid --metro Houston --grid 7x7 --json',
            edgeRunnerEndpoint: liveBase + '/api/saas/cli-exec',
            skillFile: '.agents/skills/tsbr-antigravity-cli-engine/SKILL.md'
          }
        }, null, 2);
      }
      if (kind === 'openai') {
        return JSON.stringify({
          openapi_schema_url: liveBase + '/api/openapi.json',
          ai_plugin_manifest: liveBase + '/.well-known/ai-plugin.json',
          llms_txt: liveBase + '/llms.txt',
          cli_exec_endpoint: liveBase + '/api/saas/cli-exec',
          authentication: { type: 'api_key', header: 'X-TSBR-Access-Code' }
        }, null, 2);
      }
      if (kind === 'automation') {
        return JSON.stringify({
          inbound_trigger_endpoint: 'POST ' + liveBase + '/api/saas/webhooks',
          cli_exec_endpoint: 'POST ' + liveBase + '/api/saas/cli-exec',
          headers: { 'Content-Type': 'application/json', 'X-TSBR-Access-Code': '${TSBR_SAAS_ACCESS_CODE}' },
          sample_payload: {
            action: 'inbound-trigger',
            workflow: 'run-audit',
            input: { businessName: 'Alamo Commercial Roofing', metro: 'San Antonio', vertical: 'Commercial Construction & Roofing' }
          },
          outbound_signature_header: 'X-TSBR-Signature (HMAC-SHA256)',
          importable_blueprint: 'integrations/n8n-tsbr-workflow.json'
        }, null, 2);
      }
      return [
        '# 1. Official Antigravity CLI (agy) Headless Engine (Primary Text -> API Fallback)',
        '.\\scripts\\tsbr.ps1 agy status',
        '.\\scripts\\tsbr.ps1 agy ask "Draft a Houston Map Pack GBP velocity checklist"',
        '.\\scripts\\tsbr-agy-bridge.ps1',
        '',
        '# 2. Check Live Edge Health, CLI Command Runner, OpenAPI & Vector Brain',
        '.\\scripts\\tsbr.ps1 health',
        '.\\scripts\\tsbr.ps1 commands',
        '',
        '# 3. Run 15-Point Audit & 7x7 Map Pack Grid (machine-readable JSON)',
        'node cli/tsbr.mjs audit --biz "Lone Star Industrial HVAC" --metro "Houston" --json',
        'node cli/tsbr.mjs maps grid --metro Houston --keyword "Commercial HVAC" --grid 7x7 --json',
        '',
        '# 4. List Subscriptions, Create Invoices & Query Live Catalogs',
        'node cli/tsbr.mjs subs list',
        'node cli/tsbr.mjs billing invoice --biz "Lone Star Industrial HVAC" --plan multi-metro-growth',
        'node cli/tsbr.mjs catalog plans --json',
        '',
        '# 5. Execute Any Command via Unified Edge Runner',
        'node cli/tsbr.mjs exec --cmd search --args \'{"query":"Houston Map Pack"}\' --json'
      ].join('\n');
    }

    function initIntegrationsHub() {
      var codeEl = document.getElementById('int-config-code');
      var cfgTabs = document.getElementById('int-config-tabs');
      if (codeEl) codeEl.textContent = buildIntegrationSnippet('antigravity');
      if (cfgTabs) {
        cfgTabs.querySelectorAll('[data-int-cfg]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var k = btn.getAttribute('data-int-cfg');
            cfgTabs.querySelectorAll('[data-int-cfg]').forEach(function (b) {
              var on = b === btn;
              b.classList.toggle('is-active', on);
              b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            if (codeEl) codeEl.textContent = buildIntegrationSnippet(k);
          });
        });
      }
      var intPanel = document.getElementById('tab-integrations');
      if (intPanel) bindCopyButtons(intPanel);

      var cmdSel = document.getElementById('int-cli-cmd');
      var argsEl = document.getElementById('int-cli-args');
      if (cmdSel && argsEl) {
        var syncCmdArgs = function () {
          var sample = CLI_SAMPLE_ARGS[cmdSel.value] || {};
          argsEl.value = JSON.stringify(sample, null, 2);
        };
        syncCmdArgs();
        cmdSel.addEventListener('change', syncCmdArgs);
      }

      var cliForm = document.getElementById('int-cli-form');
      if (cliForm) {
        var cliBtn = document.getElementById('int-cli-run-btn');
        var cliOut = document.getElementById('int-cli-output');
        cliForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var cmdName = cmdSel ? cmdSel.value : 'search';
          var parsedArgs = {};
          try { parsedArgs = JSON.parse((argsEl && argsEl.value) || '{}'); } catch (e) {
            cliOut.innerHTML = '<div class="saas-alert">Invalid JSON arguments: ' + esc(e.message) + '</div>';
            cliOut.classList.add('is-visible');
            return;
          }
          cliBtn.disabled = true;
          cliBtn.textContent = 'Running CLI Command...';
          var payload = { command: cmdName, args: parsedArgs };
          var runPromise = isStaticLocal
            ? Promise.resolve({
                ok: true,
                mode: 'local-preview',
                command: cmdName,
                cliEquivalent: 'node cli/tsbr.mjs ' + cmdName + ' --json',
                status: 200,
                data: { ok: true, command: cmdName, args: parsedArgs, endpoint: '/api/saas/cli-exec' }
              })
            : fetch('/api/saas/cli-exec', {
                method: 'POST',
                headers: Object.assign({ 'Content-Type': 'application/json', Accept: 'application/json' }, getAccessCode() ? { 'X-TSBR-Access-Code': getAccessCode() } : {}),
                body: JSON.stringify(payload)
              }).then(function (r) { return r.json(); });

          runPromise
            .then(function (res) {
              var ok = Boolean(res && res.ok);
              cliOut.innerHTML =
                '<div class="saas-deliverable-card">' +
                '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
                '    <span class="saas-tag ' + (ok ? 'saas-tag--ok' : '') + '">' + (ok ? 'CLI 200 OK' : 'CLI ERROR') + ' &middot; tsbr ' + esc(cmdName) + '</span>' +
                '    <button type="button" class="saas-copy-btn" data-copy-target="cli-exec-json">Copy Output JSON</button>' +
                '  </div>' +
                '  <pre class="saas-code" id="cli-exec-json" style="max-height:280px;overflow:auto">' + esc(JSON.stringify(res, null, 2)) + '</pre>' +
                '</div>';
              cliOut.classList.add('is-visible');
              bindCopyButtons(cliOut);
            })
            .catch(function (err) {
              cliOut.innerHTML = '<div class="saas-alert">CLI execution failed: ' + esc(err.message) + '</div>';
              cliOut.classList.add('is-visible');
            })
            .finally(function () {
              cliBtn.disabled = false;
              cliBtn.textContent = 'Execute CLI Command →';
            });
        });
      }

      var whForm = document.getElementById('int-wh-form');
      var whErr = document.getElementById('int-wh-error');
      var whOut = document.getElementById('int-wh-output');
      var whTestBtn = document.getElementById('int-wh-test-btn');

      function runWebhookCall(payload, label) {
        if (whErr) whErr.style.display = 'none';
        callSaasApi('/api/saas/webhooks', payload, function (b) {
          return {
            ok: true,
            mode: b.action === 'register' ? 'registered-local-preview' : 'signed-dry-run',
            event: b.event || 'subscription.created',
            signatureHeader: 'X-TSBR-Signature',
            headers: {
              'X-TSBR-Event': b.event || 'subscription.created',
              'X-TSBR-Signature': 'sha256=tsbr_local_hmac_preview_verified'
            },
            webhook: b.action === 'register' ? { id: 'wh-local-' + Date.now().toString(36), name: b.name, provider: b.provider, targetUrl: b.targetUrl, status: 'active' } : undefined,
            payload: b.action !== 'register' ? { event: b.event || 'subscription.created', source: 'tsbr-growth-os', timestamp: new Date().toISOString() } : undefined
          };
        })
          .then(function (res) {
            whOut.innerHTML =
              '<div class="saas-deliverable-card">' +
              '  <span class="saas-tag saas-tag--ok">' + esc(label) + '</span>' +
              '  <pre class="saas-code" style="max-height:240px;overflow:auto">' + esc(JSON.stringify(res, null, 2)) + '</pre>' +
              '</div>';
            whOut.classList.add('is-visible');
          })
          .catch(function (err) {
            if (whErr) { whErr.textContent = err.message; whErr.style.display = 'block'; }
          });
      }

      if (whForm) {
        whForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var targetUrl = (document.getElementById('int-wh-url').value || '').trim();
          if (!targetUrl) {
            if (whErr) { whErr.textContent = 'Enter a target HTTPS webhook URL to register, or click "Test Signed HMAC Event" for a dry-run.'; whErr.style.display = 'block'; }
            return;
          }
          runWebhookCall({
            action: 'register',
            name: (document.getElementById('int-wh-name').value || '').trim(),
            provider: document.getElementById('int-wh-provider').value,
            targetUrl: targetUrl,
            events: [document.getElementById('int-wh-event').value]
          }, 'WEBHOOK REGISTERED');
        });
      }
      if (whTestBtn) {
        whTestBtn.addEventListener('click', function () {
          runWebhookCall({
            action: 'test',
            event: document.getElementById('int-wh-event').value,
            targetUrl: (document.getElementById('int-wh-url').value || '').trim(),
            dryRun: true
          }, 'SIGNED HMAC-SHA256 EVENT READY');
        });
      }

      function refreshLiveIntegrationStatus() {
        if (isStaticLocal || !getAccessCode()) return;
        fetch('/api/saas/integrations', {
          headers: { Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() },
          credentials: 'include'
        })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (!d || !d.ok || !d.connectors) return;
            var c = d.connectors;
            var cliK = document.getElementById('int-kpi-cli');
            var llmK = document.getElementById('int-kpi-llm');
            var llmS = document.getElementById('int-kpi-llm-sub');
            var whS = document.getElementById('int-kpi-wh-sub');
            if (cliK && c.cliRunner) cliK.textContent = c.cliRunner.commandCount + ' Commands';
            if (llmK && c.llmRouter) llmK.textContent = c.llmRouter.primary === 'antigravity-cli' ? 'Antigravity CLI (Primary)' : c.llmRouter.primary === 'gemini' ? 'Gemini Live' : c.llmRouter.primary;
            if (llmS && c.llmRouter) llmS.textContent = c.llmRouter.activeCount + ' active provider(s) · Multi-LLM Router';
            if (whS && c.webhooks) whS.textContent = (c.webhooks.supportedEvents ? c.webhooks.supportedEvents.length : 12) + ' Events · ' + (c.webhooks.inboundWorkflows ? c.webhooks.inboundWorkflows.length : 8) + ' Inbound Workflows';
            if (c.vectorBrain && c.vectorBrain.totalVectors) {
              var qVal = document.getElementById('exec-quota-val');
              var qSub = document.getElementById('exec-quota-sub');
              var qFill = document.getElementById('exec-quota-fill');
              var qTrack = document.getElementById('exec-quota-track');
              var cap = Math.max(2000, Math.ceil(c.vectorBrain.totalVectors / 1000) * 1000);
              var pct = Math.min(100, Math.round((c.vectorBrain.totalVectors / cap) * 100));
              if (qVal) qVal.textContent = c.vectorBrain.totalVectors.toLocaleString('en-US') + ' / ' + (cap / 1000) + 'K';
              if (qSub) qSub.textContent = c.vectorBrain.namespaces + ' active namespaces · Edge synced';
              if (qFill) qFill.style.width = pct + '%';
              if (qTrack) { qTrack.setAttribute('aria-valuenow', String(pct)); qTrack.setAttribute('aria-valuetext', pct + ' percent used'); }
            }
          })
          .catch(function () {});
      }

      var refIntBtn = document.getElementById('int-refresh-btn');
      if (refIntBtn) refIntBtn.addEventListener('click', refreshLiveIntegrationStatus);
      refreshLiveIntegrationStatus();
    }

    initIntegrationsHub();
  };
})();
