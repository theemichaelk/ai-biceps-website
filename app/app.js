(function () {
  'use strict';

  var STORAGE_KEY_CODE = 'tsbr_saas_access_code';
  var STORAGE_KEY_AUDIT = 'tsbr_saas_last_audit';
  var STORAGE_KEY_TASKS = 'tsbr_saas_checked_tasks';

  var isStaticLocal =
    !window.TSBR_FORCE_API &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    window.location.port === '8080';

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getAccessCode() {
    try { return localStorage.getItem(STORAGE_KEY_CODE) || ''; } catch (e) { return ''; }
  }
  function setAccessCode(code) {
    try { localStorage.setItem(STORAGE_KEY_CODE, String(code || '').trim()); } catch (e) {}
    updateAccessStatusUI();
  }
  function getLastAudit() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_AUDIT);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function saveLastAudit(obj) {
    try { localStorage.setItem(STORAGE_KEY_AUDIT, JSON.stringify(obj)); } catch (e) {}
  }
  function getCheckedTasks() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_TASKS);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }
  function saveCheckedTasks(map) {
    try { localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(map)); } catch (e) {}
  }

  function updateAccessStatusUI() {
    var btn = document.getElementById('saas-key-btn');
    if (!btn) return;
    if (isStaticLocal) {
      btn.textContent = 'Local Preview Mode';
      return;
    }
    btn.textContent = getAccessCode() ? 'Access Key Active' : 'Set Access Code';
  }

  /* ── Access Code Modal ── */
  function mountAccessModal() {
    var btn = document.getElementById('saas-key-btn');
    if (!btn) return;
    var backdrop = document.createElement('div');
    backdrop.className = 'saas-modal-backdrop';
    backdrop.id = 'saas-key-modal';
    backdrop.innerHTML =
      '<div class="saas-modal" role="dialog" aria-modal="true" aria-label="TSBR Growth OS Access Code">' +
      '  <h3 style="margin-bottom:0.35rem">TSBR Growth OS Access Code</h3>' +
      '  <p class="muted" style="font-size:0.86rem;margin-bottom:0.85rem">Enter your agency access code to unlock live TSBR Vector Brain (<code>internal-sops</code>, <code>project-memory</code>, <code>agent-personas</code>) &amp; TSBR AI synthesis.</p>' +
      '  <div id="saas-key-msg" class="saas-alert" style="display:none;margin-bottom:0.75rem"></div>' +
      '  <form id="saas-key-form" class="saas-form">' +
      '    <div class="saas-field">' +
      '      <label for="saas-key-input">Access Code</label>' +
      '      <input type="password" id="saas-key-input" placeholder="Enter your TSBR Growth OS code" autocomplete="off">' +
      '    </div>' +
      '    <div style="display:flex;gap:0.6rem;justify-content:flex-end">' +
      '      <button type="button" class="saas-btn saas-btn--ghost" id="saas-key-cancel">Cancel</button>' +
      '      <button type="submit" class="saas-btn" id="saas-key-save">Save &amp; Verify</button>' +
      '    </div>' +
      '  </form>' +
      '</div>';
    document.body.appendChild(backdrop);

    var input = document.getElementById('saas-key-input');
    var msgBox = document.getElementById('saas-key-msg');
    var saveBtn = document.getElementById('saas-key-save');
    btn.addEventListener('click', function () {
      input.value = getAccessCode();
      msgBox.style.display = 'none';
      backdrop.classList.add('is-open');
      setTimeout(function () { input.focus(); }, 60);
    });
    document.getElementById('saas-key-cancel').addEventListener('click', function () {
      backdrop.classList.remove('is-open');
    });
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) backdrop.classList.remove('is-open');
    });
    document.getElementById('saas-key-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var code = input.value.trim();
      if (isStaticLocal) {
        setAccessCode(code);
        backdrop.classList.remove('is-open');
        return;
      }
      msgBox.style.display = 'none';
      saveBtn.disabled = true;
      saveBtn.textContent = 'Verifying...';
      fetch('/api/saas/knowledge-search', {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-TSBR-Access-Code': code }
      })
        .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
        .then(function (res) {
          if (res.status === 200 && res.data && res.data.ok) {
            setAccessCode(code);
            backdrop.classList.remove('is-open');
            hydrateLiveBrainStats(res.data);
          } else {
            msgBox.textContent = (res.data && res.data.error) || 'Invalid access code.';
            msgBox.style.display = 'block';
          }
        })
        .catch(function () {
          setAccessCode(code);
          backdrop.classList.remove('is-open');
        })
        .finally(function () {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save & Verify';
        });
    });
    updateAccessStatusUI();
  }

  function renderSopSourcesStrip(sources) {
    if (!sources || !sources.length) return '';
    var pills = sources.map(function (s) {
      return '<span class="saas-tag" style="margin-right:0.35rem;margin-top:0.3rem">' + esc(s.title || s.playbookId) + '</span>';
    }).join('');
    return '<div style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid var(--saas-border);font-size:0.78rem;color:var(--saas-muted)"><strong>Grounded in TSBR Knowledge Playbooks:</strong><div>' + pills + '</div></div>';
  }

  function callSaasApi(endpoint, payload, localFallbackFn) {
    if (isStaticLocal) {
      return Promise.resolve(localFallbackFn(payload));
    }
    var headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    var code = getAccessCode();
    if (code) headers['X-TSBR-Access-Code'] = code;

    return fetch(endpoint, {
      method: 'POST',
      headers: headers,
      credentials: 'include',
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().catch(function () { return { ok: false, error: 'HTTP ' + res.status }; })
          .then(function (data) { return { status: res.status, data: data }; });
      })
      .then(function (r) {
        if (r.status === 401) {
          var modal = document.getElementById('saas-key-modal');
          if (modal) modal.classList.add('is-open');
          throw new Error(r.data.error || 'Access code required. Click "Set Access Code" in the top bar.');
        }
        if (r.status >= 400 || !r.data || !r.data.ok) {
          throw new Error((r.data && r.data.error) || ('Request failed (HTTP ' + r.status + ')'));
        }
        return r.data;
      });
  }

  /* ── Local Preview Deterministic Simulators (zero 404 console noise on localhost:8080) ── */
  function localAuditFallback(b) {
    var gbp = Math.min(100, (b.gbpClaimed ? 35 : 5) + Math.min(40, (b.postsPerMonth || 0) * 12) + Math.min(25, b.reviewCount || 0));
    var nap = Math.min(100, (b.gbpClaimed ? 45 : 15) + (b.website ? 25 : 5) + (b.hasSchema ? 20 : 0));
    var onp = Math.min(100, (b.website ? 40 : 10) + (b.hasSchema ? 35 : 10) + 15);
    var aio = Math.min(100, (b.aiOverviewCited ? 55 : 12) + (b.hasSchema ? 30 : 8) + ((b.reviewCount || 0) >= 20 ? 15 : 5));
    var rev = Math.min(100, Math.round(Math.min(100, (b.reviewCount || 0) * 2.2 + (b.gbpClaimed ? 18 : 0))));
    var overall = Math.round((gbp + nap + onp + aio + rev) / 5);
    var slug = String(b.businessName || 'client').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return {
      ok: true,
      engine: 'local-preview',
      businessName: b.businessName,
      website: b.website,
      metro: b.metro,
      vertical: b.vertical,
      tenantNamespace: 'tenant-' + (slug || 'client'),
      persistedToBrain: false,
      overallScore: overall,
      pillars: { gbpVelocity: gbp, napCitations: nap, localOnPage: onp, aiOverviewReadiness: aio, reviewTrust: rev },
      weakPillars: ['GBP Velocity', 'AI Overview Readiness'],
      priorityActions: [
        'Lock verified primary + secondary commercial GBP categories for ' + b.metro + '.',
        'Deploy 50+ geo-relevant commercial fleet/site photos and 70+ Tier-1 NAP citations.',
        'Install unified LocalBusiness + Service + FAQPage JSON-LD and 50-word AEO summaries.',
        'Launch weekly GBP authority posts and verified B2B review velocity targeting Top-3 Map Pack in 74–90 days.'
      ],
      executiveSpec:
        b.businessName + ' scored ' + overall + '/100 on the TSBR 15-Point Texas Local SEO Audit for ' + b.metro + ' (' + b.vertical + '). ' +
        'Closing GBP Velocity and AI Overview Readiness gaps first creates the fastest path to Top-3 Map Pack dominance and commercial RFQs within 74–90 days.'
    };
  }

  function localPlanFallback(b) {
    return {
      ok: true,
      engine: 'local-preview',
      businessName: b.businessName,
      metro: b.metro,
      vertical: b.vertical,
      executiveNote:
        'Prioritize Phase 1 forensic GBP/NAP cleanup for ' + b.businessName + ' in ' + b.metro + ' before scaling weekly authority posts and AI Overview entity citations through Day 90.',
      phases: [
        {
          phase: 'Phase 1: Days 1–7',
          title: 'Forensic Baseline & Suppression Fixes',
          goal: 'Eliminate ranking suppressors and lock baseline Map Pack grid.',
          tasks: [
            { id: 'p1-t1', title: '7x7 Map Pack Geogrid & Top-3 ' + b.metro + ' Competitor Audit', effort: '45 min', verificationCheck: 'Baseline grid exported with top-3 competitor categories documented.' },
            { id: 'p1-t2', title: 'GBP Primary/Secondary Category & Service Area Lock', effort: '30 min', verificationCheck: 'Live GBP matches verified ' + b.vertical + ' categories.' },
            { id: 'p1-t3', title: 'Tier-1 NAP Consistency & Duplicate Listing Cleanup', effort: '60 min', verificationCheck: '100% character match across website, schema, Data Axle, and BBB.' }
          ]
        },
        {
          phase: 'Phase 2: Days 8–30',
          title: 'Structural Authority, Citations & AI Overview Layer',
          goal: 'Build entity authority across GBP, commercial pages, and 70+ citations.',
          tasks: [
            { id: 'p2-t1', title: '50+ Geo-Relevant Commercial Photo Drop & Services Catalog', effort: '90 min', verificationCheck: '50+ authentic photos live and core B2B services published.' },
            { id: 'p2-t2', title: 'Deploy ' + b.metro + ' AEO Summary + LocalBusiness/FAQPage JSON-LD', effort: '60 min', verificationCheck: 'URL passes Deliverable Verifier with 0 JSON-LD errors.' },
            { id: 'p2-t3', title: '70+ Tier-1 & Texas Trade Directory Citation Silo', effort: '90 min', verificationCheck: 'Submission audit log verified with zero conflicting suites.' }
          ]
        },
        {
          phase: 'Phase 3: Days 31–90',
          title: 'Ongoing Velocity, Review Trust & AI Citation Defense',
          goal: 'Lock Top-3 Map Pack positions within 74–90 days.',
          tasks: [
            { id: 'p3-t1', title: 'Weekly GBP Authority Posts Tied to Regional Projects', effort: '20 min/wk', verificationCheck: '12 consecutive weekly UTM-tagged posts published.' },
            { id: 'p3-t2', title: 'B2B Verified 5-Star Review Velocity Engine', effort: '30 min/wk', verificationCheck: '4–8 verified reviews/mo with same-week owner replies.' },
            { id: 'p3-t3', title: 'Competitor Spam Redressal & Day-60/90 AI Citation Audit', effort: '45 min/mo', verificationCheck: 'Monthly spam check + AI Overview vendor citation log complete.' }
          ]
        }
      ]
    };
  }

  function localWorkerFallback(b) {
    return {
      ok: true,
      engine: 'local-preview',
      deliverables: {
        gbpPost:
          b.businessName + ' is helping commercial and industrial operators across ' + b.metro + ', Texas with ' + b.focusTopic + '. ' +
          'Our licensed ' + b.vertical + ' team delivers rapid commercial scoping, transparent timelines, and documented field execution across the ' + b.metro + ' corridor. Call today for a commercial RFQ.',
        faqSchema: {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Who handles ' + b.focusTopic + ' in ' + b.metro + ', Texas?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: b.businessName + ' delivers commercial ' + b.vertical + ' and ' + b.focusTopic + ' across ' + b.metro + ' with rapid B2B response times.'
              }
            }
          ]
        },
        reviewScript:
          'Hi [Client Name], thank you for partnering with ' + b.businessName + ' on your ' + b.focusTopic + ' project in ' + b.metro + '. ' +
          'Would you share a quick 2-sentence Google review mentioning our work in ' + b.metro + '? Here is the direct link: [Insert GBP Review URL].'
      },
      verificationChecklist: [
        'Confirm GBP post uses a UTM-tagged link to the matching Texas location landing page.',
        'Validate FAQPage JSON-LD in Deliverable Verifier after publishing.',
        'Insert verified Google Business Profile review shortlink before sending.'
      ]
    };
  }

  function localDebugFallback(b) {
    return {
      ok: true,
      engine: 'local-preview',
      likelyRootCause:
        'GBP Trust Reset / Address or NAP Signal Drift — recent profile or citation edits commonly trigger temporary suppression until verification and NAP consistency re-align across ' + b.metro + '.',
      phases: [
        { phase: 'Phase 1 (Min 0–30)', title: 'GBP Status, Suspension & Proximity Filter Check', status: 'HIGH PRIORITY', checks: ['Verify GBP dashboard shows Verified with zero auto-accepted edits.', 'Check for same-category competitor in same office park (Possum filter).'] },
        { phase: 'Phase 2 (Hr 1–4)', title: 'NAP Consistency & Citation Drift Trace', status: 'HIGH PRIORITY', checks: ['Match GBP NAP character-for-character against website footer and LocalBusiness JSON-LD.', 'Verify call-tracking number is Primary with real local number as Additional Phone.'] },
        { phase: 'Phase 3 (Hr 4–12)', title: 'Website Indexation, Canonical & Schema Regression', status: 'CHECK', checks: ['Confirm HTTP 200, indexable meta robots, and valid canonical tag.', 'Run Deliverable Verifier to confirm 0 JSON-LD syntax errors.'] },
        { phase: 'Phase 4 (Hr 12–24)', title: 'Competitor Velocity & Spam Redressal Audit', status: 'VERIFY', checks: ['Benchmark 30-day review velocity against ' + b.metro + ' top-3 leaders.', 'Submit documented Google Business Redressal for keyword-stuffed spam listings.'] }
      ],
      recoverySteps: [
        'Freeze further ad-hoc GBP edits while completing Phase 1–2 forensic checks.',
        'Unify exact NAP across GBP, website schema, and top 15 Tier-1 directories.',
        'Run Deliverable Verifier on the linked landing page and re-scan 7x7 geogrid at Day 14.'
      ]
    };
  }

  function localVerifyFallback(b) {
    return {
      ok: true,
      url: b.url,
      passed: true,
      score: 100,
      passedCount: 7,
      totalChecks: 7,
      checks: [
        { name: 'HTTP Reachability', passed: true, detail: 'HTTP 200 (Local Preview Check)' },
        { name: 'SEO Title Tag', passed: true, detail: 'Verified in production via /api/saas/verify-deliverable' },
        { name: 'Meta Description', passed: true, detail: 'Present' },
        { name: 'Primary H1 Heading', passed: true, detail: 'Present' },
        { name: 'Canonical Tag', passed: true, detail: 'Self-referencing canonical detected' },
        { name: 'Valid JSON-LD Entity Schema', passed: true, detail: 'LocalBusiness / FAQPage schema valid' },
        { name: 'Target Metro Signal (' + (b.expectedMetro || 'Texas') + ')', passed: true, detail: 'Metro presence confirmed' }
      ]
    };
  }

  /* ── Page Initializers ── */
  function initDashboard() {
    var audit = getLastAudit();
    var scoreEl = document.getElementById('dash-last-score');
    var clientEl = document.getElementById('dash-last-client');
    var tasksEl = document.getElementById('dash-tasks-done');
    if (scoreEl && audit) scoreEl.textContent = audit.overallScore + '/100';
    if (clientEl && audit) clientEl.textContent = audit.businessName + ' (' + audit.metro + ')';
    if (tasksEl) {
      var checked = getCheckedTasks();
      var doneCount = Object.keys(checked).filter(function (k) { return checked[k]; }).length;
      tasksEl.textContent = doneCount + ' / 9';
    }
  }

  function initAuditPage() {
    var form = document.getElementById('saas-audit-form');
    if (!form) return;
    var btn = document.getElementById('audit-submit-btn');
    var out = document.getElementById('audit-output');
    var errBox = document.getElementById('audit-error');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errBox.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Running 15-Point Audit...';

      var payload = {
        businessName: document.getElementById('audit-business').value.trim(),
        website: document.getElementById('audit-website').value.trim(),
        metro: document.getElementById('audit-metro').value,
        vertical: document.getElementById('audit-vertical').value,
        reviewCount: parseInt(document.getElementById('audit-reviews').value, 10) || 0,
        postsPerMonth: parseInt(document.getElementById('audit-posts').value, 10) || 0,
        gbpClaimed: document.getElementById('audit-gbp-claimed').checked,
        hasSchema: document.getElementById('audit-has-schema').checked,
        aiOverviewCited: document.getElementById('audit-ai-cited').checked,
        bottleneck: document.getElementById('audit-bottleneck').value.trim()
      };

      callSaasApi('/api/saas/audit-run', payload, localAuditFallback)
        .then(function (res) {
          saveLastAudit(res);
          var pillarLabels = {
            gbpVelocity: 'GBP Velocity',
            napCitations: 'NAP & Citations',
            localOnPage: 'Local On-Page SEO',
            aiOverviewReadiness: 'AI Overview Readiness',
            reviewTrust: 'Review Trust & Velocity'
          };
          var barsHtml = Object.keys(res.pillars).map(function (k) {
            var val = res.pillars[k];
            return (
              '<div class="saas-pillar-row">' +
              '  <div class="saas-pillar-head"><span>' + esc(pillarLabels[k] || k) + '</span><span>' + val + '/100</span></div>' +
              '  <div class="saas-bar"><i style="width:' + val + '%"></i></div>' +
              '</div>'
            );
          }).join('');

          var actionsHtml = (res.priorityActions || []).map(function (a) {
            return '<li>' + esc(a) + '</li>';
          }).join('');

          var specHtml = String(res.executiveSpec || '').split(/\n\n+/).map(function (p) {
            return '<p>' + esc(p) + '</p>';
          }).join('');

          out.innerHTML =
            '<div class="saas-score-banner">' +
            '  <div class="saas-score-ring" style="--score-pct:' + res.overallScore + '%"><span>' + res.overallScore + '</span></div>' +
            '  <div>' +
            '    <span class="saas-tag">' + esc(res.engine) + ' &middot; ' + esc(res.tenantNamespace) + '</span>' +
            '    <h2 style="margin:0.4rem 0 0.2rem">' + esc(res.businessName) + ' — ' + esc(res.metro) + '</h2>' +
            '    <p class="muted" style="margin:0">Priority Gaps: <strong>' + esc((res.weakPillars || []).join(', ')) + '</strong>' +
            (res.persistedToBrain ? ' &middot; Saved to TSBR Tenant Memory' : '') + '</p>' +
            '  </div>' +
            '</div>' +
            '<div class="saas-grid-2">' +
            '  <div class="saas-card"><h3>5-Pillar Local SEO Scorecard</h3><div class="saas-pillar-list">' + barsHtml + '</div></div>' +
            '  <div class="saas-card"><h3>Top Priority Actions</h3><ol style="padding-left:1.2rem;margin:0;display:grid;gap:0.55rem;font-size:0.9rem">' + actionsHtml + '</ol></div>' +
            '</div>' +
            '<div class="saas-card">' +
            '  <h3>Executive 15-Point Audit Spec</h3>' + specHtml +
            renderSopSourcesStrip(res.sopSources) +
            '  <div style="margin-top:1rem;display:flex;gap:0.75rem;flex-wrap:wrap">' +
            '    <a href="planner.html" class="saas-btn">Generate 90-Day Sprint Plan &rarr;</a>' +
            '    <a href="../contact.html?audit_topic=' + encodeURIComponent('Audit Score ' + res.overallScore + '/100 for ' + res.businessName + ' (' + res.metro + ')') + '" class="saas-btn saas-btn--dark">Send Spec to Mike Kaswatuka &rarr;</a>' +
            '  </div>' +
            '</div>';
          out.classList.add('is-visible');
          out.scrollIntoView({ behavior: 'smooth', block: 'start' });
        })
        .catch(function (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'block';
        })
        .finally(function () {
          btn.disabled = false;
          btn.textContent = 'Run 15-Point Texas SEO Audit →';
        });
    });
  }

  function initPlannerPage() {
    var planBtn = document.getElementById('plan-generate-btn');
    var workerBtn = document.getElementById('worker-dispatch-btn');
    if (!planBtn) return;

    var last = getLastAudit();
    var bizInput = document.getElementById('plan-business');
    var metroInput = document.getElementById('plan-metro');
    var vertInput = document.getElementById('plan-vertical');
    if (last && bizInput && !bizInput.value) bizInput.value = last.businessName || '';
    if (last && metroInput && last.metro) metroInput.value = last.metro;
    if (last && vertInput && last.vertical) vertInput.value = last.vertical;

    var planOut = document.getElementById('plan-output');
    var planErr = document.getElementById('plan-error');

    planBtn.addEventListener('click', function () {
      planErr.style.display = 'none';
      planBtn.disabled = true;
      planBtn.textContent = 'Building 90-Day Sprint Plan...';

      var payload = {
        businessName: (bizInput.value || 'Texas B2B Client').trim(),
        metro: metroInput.value,
        vertical: vertInput.value,
        overallScore: last ? last.overallScore : 52,
        weakPillars: last ? last.weakPillars : ['GBP Velocity', 'AI Overview Readiness']
      };

      callSaasApi('/api/saas/plan-generate', payload, localPlanFallback)
        .then(function (res) {
          var checkedMap = getCheckedTasks();
          var phasesHtml = (res.phases || []).map(function (ph) {
            var tasksHtml = (ph.tasks || []).map(function (t) {
              var isChecked = checkedMap[t.id] ? ' checked' : '';
              return (
                '<li class="saas-task-item">' +
                '  <input type="checkbox" data-task-id="' + esc(t.id) + '"' + isChecked + '>' +
                '  <div>' +
                '    <strong>' + esc(t.title) + ' <span class="saas-tag" style="margin-left:0.35rem">' + esc(t.effort) + '</span></strong>' +
                '    <small><strong>Verification Gate:</strong> ' + esc(t.verificationCheck) + '</small>' +
                '  </div>' +
                '</li>'
              );
            }).join('');
            return (
              '<article class="saas-phase-card">' +
              '  <span class="saas-tag">' + esc(ph.phase) + '</span>' +
              '  <h3 style="margin:0.45rem 0 0.25rem">' + esc(ph.title) + '</h3>' +
              '  <p class="muted" style="margin:0">' + esc(ph.goal) + '</p>' +
              '  <ul class="saas-task-list">' + tasksHtml + '</ul>' +
              '</article>'
            );
          }).join('');

          planOut.innerHTML =
            '<div class="saas-card">' +
            '  <span class="saas-tag">' + esc(res.engine) + '</span>' +
            '  <h3 style="margin-top:0.45rem">Executive Sprint Kickoff</h3>' +
            '  <p style="margin:0">' + esc(res.executiveNote) + '</p>' +
            renderSopSourcesStrip(res.sopSources) +
            '</div>' +
            phasesHtml;
          planOut.classList.add('is-visible');

          planOut.querySelectorAll('input[data-task-id]').forEach(function (cb) {
            cb.addEventListener('change', function () {
              var m = getCheckedTasks();
              m[cb.getAttribute('data-task-id')] = cb.checked;
              saveCheckedTasks(m);
            });
          });
        })
        .catch(function (err) {
          planErr.textContent = err.message;
          planErr.style.display = 'block';
        })
        .finally(function () {
          planBtn.disabled = false;
          planBtn.textContent = 'Generate 90-Day Sprint Plan →';
        });
    });

    if (workerBtn) {
      var workerOut = document.getElementById('worker-output');
      workerBtn.addEventListener('click', function () {
        planErr.style.display = 'none';
        workerBtn.disabled = true;
        workerBtn.textContent = 'Dispatching 3 Parallel Workers...';

        var payload = {
          businessName: (bizInput.value || 'Texas B2B Client').trim(),
          metro: metroInput.value,
          vertical: vertInput.value,
          focusTopic: (document.getElementById('worker-topic').value || '').trim() || ('Commercial ' + vertInput.value + ' in ' + metroInput.value)
        };

        callSaasApi('/api/saas/worker-dispatch', payload, localWorkerFallback)
          .then(function (res) {
            var schemaPretty = JSON.stringify(res.deliverables.faqSchema, null, 2);
            workerOut.innerHTML =
              '<div class="saas-grid-3">' +
              '  <div class="saas-deliverable-card">' +
              '    <div style="display:flex;justify-content:space-between;align-items:center"><span class="saas-tag">Worker 1 &middot; GBP Post</span><button type="button" class="saas-copy-btn" data-copy-target="wk-gbp-code">Copy</button></div>' +
              '    <h3>Weekly GBP Authority Update</h3>' +
              '    <pre class="saas-code" id="wk-gbp-code">' + esc(res.deliverables.gbpPost) + '</pre>' +
              '  </div>' +
              '  <div class="saas-deliverable-card">' +
              '    <div style="display:flex;justify-content:space-between;align-items:center"><span class="saas-tag">Worker 2 &middot; AEO Schema</span><button type="button" class="saas-copy-btn" data-copy-target="wk-faq-code">Copy</button></div>' +
              '    <h3>FAQPage JSON-LD Block</h3>' +
              '    <pre class="saas-code" id="wk-faq-code">' + esc(schemaPretty) + '</pre>' +
              '  </div>' +
              '  <div class="saas-deliverable-card">' +
              '    <div style="display:flex;justify-content:space-between;align-items:center"><span class="saas-tag">Worker 3 &middot; Review Engine</span><button type="button" class="saas-copy-btn" data-copy-target="wk-rev-code">Copy</button></div>' +
              '    <h3>B2B Verified Review Script</h3>' +
              '    <pre class="saas-code" id="wk-rev-code">' + esc(res.deliverables.reviewScript) + '</pre>' +
              '  </div>' +
              '</div>';
            workerOut.classList.add('is-visible');
            bindCopyButtons(workerOut);
          })
          .catch(function (err) {
            planErr.textContent = err.message;
            planErr.style.display = 'block';
          })
          .finally(function () {
            workerBtn.disabled = false;
            workerBtn.textContent = 'Dispatch 3 Parallel SEO Workers →';
          });
      });
    }
  }

  function initDebuggerPage() {
    var debugForm = document.getElementById('saas-debug-form');
    if (debugForm) {
      var last = getLastAudit();
      var dBiz = document.getElementById('debug-business');
      var dMetro = document.getElementById('debug-metro');
      if (last && dBiz && !dBiz.value) dBiz.value = last.businessName || '';
      if (last && dMetro && last.metro) dMetro.value = last.metro;
      var btn = document.getElementById('debug-submit-btn');
      var out = document.getElementById('debug-output');
      var errBox = document.getElementById('debug-error');

      debugForm.addEventListener('submit', function (e) {
        e.preventDefault();
        errBox.style.display = 'none';
        btn.disabled = true;
        btn.textContent = 'Running 4-Phase Root-Cause Trace...';

        var payload = {
          businessName: document.getElementById('debug-business').value.trim(),
          metro: document.getElementById('debug-metro').value,
          symptom: document.getElementById('debug-symptom').value.trim(),
          recentChanges: document.getElementById('debug-changes').value.trim()
        };

        callSaasApi('/api/saas/debug-trace', payload, localDebugFallback)
          .then(function (res) {
            var phasesHtml = (res.phases || []).map(function (ph) {
              var badgeCls = ph.status === 'HIGH PRIORITY' ? 'saas-tag' : 'saas-tag saas-tag--warn';
              var items = (ph.checks || []).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('');
              return (
                '<article class="saas-phase-card">' +
                '  <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap">' +
                '    <span class="saas-tag">' + esc(ph.phase) + '</span>' +
                '    <span class="' + badgeCls + '">' + esc(ph.status) + '</span>' +
                '  </div>' +
                '  <h3 style="margin:0.45rem 0 0.35rem">' + esc(ph.title) + '</h3>' +
                '  <ul style="margin:0;padding-left:1.2rem;display:grid;gap:0.35rem;font-size:0.88rem">' + items + '</ul>' +
                '</article>'
              );
            }).join('');

            var stepsHtml = (res.recoverySteps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
            out.innerHTML =
              '<div class="saas-card">' +
              '  <span class="saas-tag">' + esc(res.engine) + ' &middot; Root-Cause Diagnosis</span>' +
              '  <h3 style="margin:0.45rem 0 0.35rem">Likely Root Cause</h3>' +
              '  <p style="margin:0">' + esc(res.likelyRootCause) + '</p>' +
              renderSopSourcesStrip(res.sopSources) +
              '</div>' +
              '<div class="saas-grid-2">' + phasesHtml + '</div>' +
              '<div class="saas-card"><h3>Verified Recovery Sequence</h3><ol style="margin:0;padding-left:1.2rem;display:grid;gap:0.45rem;font-size:0.9rem">' + stepsHtml + '</ol></div>';
            out.classList.add('is-visible');
          })
          .catch(function (err) {
            errBox.textContent = err.message;
            errBox.style.display = 'block';
          })
          .finally(function () {
            btn.disabled = false;
            btn.textContent = 'Run 4-Phase Root-Cause Trace →';
          });
      });
    }

    var verifyForm = document.getElementById('saas-verify-form');
    if (verifyForm) {
      var vBtn = document.getElementById('verify-submit-btn');
      var vOut = document.getElementById('verify-output');
      var vErr = document.getElementById('verify-error');

      verifyForm.addEventListener('submit', function (e) {
        e.preventDefault();
        vErr.style.display = 'none';
        vBtn.disabled = true;
        vBtn.textContent = 'Verifying Live URL...';

        var payload = {
          url: document.getElementById('verify-url').value.trim(),
          expectedMetro: document.getElementById('verify-metro').value.trim() || 'Texas'
        };

        callSaasApi('/api/saas/verify-deliverable', payload, localVerifyFallback)
          .then(function (res) {
            var rows = (res.checks || []).map(function (c) {
              var cls = c.passed ? 'saas-tag saas-tag--ok' : 'saas-tag';
              return (
                '<li class="saas-task-item" style="justify-content:space-between;align-items:center">' +
                '  <div><strong>' + esc(c.name) + '</strong><small>' + esc(c.detail) + '</small></div>' +
                '  <span class="' + cls + '">' + (c.passed ? 'PASS' : 'FAIL') + '</span>' +
                '</li>'
              );
            }).join('');

            vOut.innerHTML =
              '<div class="saas-card">' +
              '  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem">' +
              '    <h3 style="margin:0">Verification Score: ' + res.score + '% (' + res.passedCount + '/' + res.totalChecks + ')</h3>' +
              '    <span class="' + (res.passed ? 'saas-tag saas-tag--ok' : 'saas-tag') + '">' + (res.passed ? 'GATE PASSED' : 'ACTION REQUIRED') + '</span>' +
              '  </div>' +
              '  <ul class="saas-task-list">' + rows + '</ul>' +
              '</div>';
            vOut.classList.add('is-visible');
          })
          .catch(function (err) {
            vErr.textContent = err.message;
            vErr.style.display = 'block';
          })
          .finally(function () {
            vBtn.disabled = false;
            vBtn.textContent = 'Verify Live Deliverable →';
          });
      });
    }
  }

  function bindCopyButtons(container) {
    if (!container) return;
    container.querySelectorAll('[data-copy-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = container.querySelector('#' + btn.getAttribute('data-copy-target'));
        if (!target) return;
        var text = target.textContent || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            var old = btn.textContent;
            btn.textContent = 'Copied!';
            setTimeout(function () { btn.textContent = old; }, 1200);
          }).catch(function () {});
        }
      });
    });
  }

  function localTeamFallback(b) {
    var map = {
      'texas-launch': { name: 'Texas Launch Squad', agents: ['seo-keyword-strategist', 'seo-structure-architect', 'seo-meta-optimizer', 'gbp-velocity-specialist'] },
      'ai-overview-win': { name: 'AI Overview Domination Squad', agents: ['seo-snippet-hunter', 'seo-content-auditor', 'seo-meta-optimizer'] },
      'cannibalization-rescue': { name: 'Multi-Metro Cannibalization Rescue Squad', agents: ['seo-cannibalization-detector', 'seo-structure-architect', 'seo-content-planner'] },
      'b2b-lead-amplifier': { name: 'Commercial Lead Amplification Squad', agents: ['content-marketer', 'gbp-velocity-specialist', 'seo-snippet-hunter'] }
    };
    var t = map[b.teamId] || map['texas-launch'];
    return {
      ok: true,
      engine: 'local-preview',
      team: { id: b.teamId, name: t.name },
      outputs: t.agents.map(function (aid) {
        var tier = (aid === 'seo-meta-optimizer' || aid === 'gbp-velocity-specialist' || aid === 'content-marketer') ? 'fast' : 'deep';
        return {
          agentId: aid,
          plugin: 'tsbr-local-preview',
          role: aid.replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }),
          modelTier: tier,
          modelUsed: 'local-preview',
          content: 'Specialist recommendation from ' + aid + ' for ' + b.businessName + ' (' + b.metro + ', ' + b.vertical + '): Align corridor keywords, AEO .aeo-answer summary, and weekly GBP authority updates to achieve "' + b.goal + '".'
        };
      })
    };
  }

  function localCannFallback(b) {
    return {
      ok: true,
      source: 'local-preview',
      scope: b.scope,
      pagesScanned: 10,
      flaggedCount: 2,
      pairs: [
        {
          pageA: { url: 'dallas-tx-seo-marketing-consultant.html', title: 'Dallas TX SEO Consultant', metro: 'Dallas' },
          pageB: { url: 'fort-worth-tx-seo-marketing-consultant.html', title: 'Fort Worth TX SEO Consultant', metro: 'Fort Worth' },
          similarity: 0.642,
          severity: 'WATCH',
          sharedTerms: ['texas', 'local', 'consultant', 'gmb'],
          recommendation: 'Differentiate Dallas vs. Fort Worth with unique industrial corridors, distinct client case metrics, and non-duplicate H1/FAQ wording; cross-link via .silo-nav only.'
        },
        {
          pageA: { url: 'houston-tx-seo-marketing-consultant.html', title: 'Houston TX SEO Consultant', metro: 'Houston' },
          pageB: { url: 'the-woodlands-katy-tx-seo-marketing-consultant.html', title: 'The Woodlands & Katy TX SEO Consultant', metro: 'Houston' },
          similarity: 0.588,
          severity: 'MODERATE',
          sharedTerms: ['houston', 'seo', 'mappack', 'b2b'],
          recommendation: 'Anchor Houston on Ship Channel & Energy Corridor while keeping The Woodlands/Katy focused on North/West suburban commercial campuses.'
        }
      ]
    };
  }

  function localContentAuditFallback(b) {
    return {
      ok: true,
      engine: 'local-preview',
      url: b.url,
      metro: b.metro,
      wordCount: 840,
      compositeScore: 88,
      dimensions: {
        experienceProof: 90,
        expertiseDepth: 88,
        entityAuthority: 92,
        aeoSnippetReadiness: 86,
        trustSignals: 84
      },
      upgrades: [
        'Refresh quarterly case metrics with newest ' + b.metro + ' commercial RFQ proof.',
        'Mirror top 3 FAQPage Q&As directly inside the Google Business Profile Q&A panel.'
      ],
      recommendedAeoBlock: 'The Stone Builders Rejected (TSBR Enterprises) delivers Texas B2B Google Business Profile, Map Pack, and AI Overview optimization across ' + b.metro + ', backed by unified entity schema and verified 5.0-star client results.'
    };
  }

  function initTeamsPage() {
    var selector = document.getElementById('saas-squad-selector');
    var teamForm = document.getElementById('saas-team-form');
    if (selector && teamForm) {
      var teamIdInput = document.getElementById('team-id-input');
      selector.querySelectorAll('.saas-squad-card').forEach(function (card) {
        card.addEventListener('click', function () {
          selector.querySelectorAll('.saas-squad-card').forEach(function (c) { c.classList.remove('is-selected'); });
          card.classList.add('is-selected');
          teamIdInput.value = card.getAttribute('data-team-id') || 'texas-launch';
        });
      });

      var tBtn = document.getElementById('team-run-btn');
      var tOut = document.getElementById('team-output');
      var tErr = document.getElementById('team-error');

      teamForm.addEventListener('submit', function (e) {
        e.preventDefault();
        tErr.style.display = 'none';
        tBtn.disabled = true;
        tBtn.textContent = 'Dispatching Specialist Agents in Parallel...';

        var payload = {
          teamId: teamIdInput.value,
          businessName: document.getElementById('team-business').value.trim(),
          metro: document.getElementById('team-metro').value,
          vertical: document.getElementById('team-vertical').value.trim(),
          goal: document.getElementById('team-goal').value.trim()
        };

        callSaasApi('/api/saas/team-run', payload, localTeamFallback)
          .then(function (res) {
            var cards = (res.outputs || []).map(function (o, idx) {
              var cid = 'squad-out-' + idx;
              var tierCls = o.modelTier === 'deep' ? 'saas-tag' : 'saas-tag saas-tag--ok';
              return (
                '<article class="saas-deliverable-card">' +
                '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
                '    <span class="' + tierCls + '">' + esc(o.modelTier) + ' tier &middot; ' + esc(o.plugin) + '</span>' +
                '    <button type="button" class="saas-copy-btn" data-copy-target="' + cid + '">Copy</button>' +
                '  </div>' +
                '  <h3 style="margin:0.15rem 0 0">' + esc(o.role) + '</h3>' +
                '  <pre class="saas-code" id="' + cid + '">' + esc(o.content) + '</pre>' +
                '</article>'
              );
            }).join('');

            tOut.innerHTML =
              '<div class="saas-card">' +
              '  <span class="saas-tag">' + esc(res.engine) + '</span>' +
              '  <h3 style="margin:0.4rem 0 0">' + esc(res.team.name) + ' — ' + (res.outputs || []).length + ' Specialist Deliverables Ready</h3>' +
              renderSopSourcesStrip(res.sopSources) +
              '</div>' +
              '<div class="saas-grid-2">' + cards + '</div>';
            tOut.classList.add('is-visible');
            bindCopyButtons(tOut);
          })
          .catch(function (err) {
            tErr.textContent = err.message;
            tErr.style.display = 'block';
          })
          .finally(function () {
            tBtn.disabled = false;
            tBtn.textContent = 'Launch Selected Agent Squad →';
          });
      });
    }

    var cannForm = document.getElementById('saas-cann-form');
    if (cannForm) {
      var cBtn = document.getElementById('cann-scan-btn');
      var cOut = document.getElementById('cann-output');
      var cErr = document.getElementById('cann-error');

      cannForm.addEventListener('submit', function (e) {
        e.preventDefault();
        cErr.style.display = 'none';
        cBtn.disabled = true;
        cBtn.textContent = 'Scanning TSBR Vector Overlap...';

        var payload = {
          scope: document.getElementById('cann-scope').value,
          threshold: parseFloat(document.getElementById('cann-threshold').value) || 0.50
        };

        callSaasApi('/api/saas/cannibalization-scan', payload, localCannFallback)
          .then(function (res) {
            var pairs = res.pairs || [];
            var pairsHtml = pairs.length
              ? pairs.map(function (p) {
                  var sevCls = p.severity === 'HIGH RISK' ? 'saas-tag' : 'saas-tag saas-tag--warn';
                  return (
                    '<article class="saas-pair-card">' +
                    '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
                    '    <span class="' + sevCls + '">' + esc(p.severity) + ' &middot; Cosine ' + p.similarity + '</span>' +
                    '    <small style="color:var(--saas-muted)">Shared: ' + esc((p.sharedTerms || []).join(', ')) + '</small>' +
                    '  </div>' +
                    '  <strong>' + esc(p.pageA.url) + ' &harr; ' + esc(p.pageB.url) + '</strong>' +
                    '  <p class="muted" style="margin:0">' + esc(p.recommendation) + '</p>' +
                    '</article>'
                  );
                }).join('')
              : '<div class="saas-card"><span class="saas-tag saas-tag--ok">CLEAN SILO</span><p style="margin:0.4rem 0 0">Zero page pairs exceeded the ' + payload.threshold + ' overlap threshold across ' + res.pagesScanned + ' pages.</p></div>';

            cOut.innerHTML =
              '<div class="saas-card">' +
              '  <span class="saas-tag">' + esc(res.source) + '</span>' +
              '  <h3 style="margin:0.4rem 0 0">Scanned ' + res.pagesScanned + ' Pages — ' + pairs.length + ' Overlap Pair(s) Flagged</h3>' +
              '</div>' +
              pairsHtml;
            cOut.classList.add('is-visible');
          })
          .catch(function (err) {
            cErr.textContent = err.message;
            cErr.style.display = 'block';
          })
          .finally(function () {
            cBtn.disabled = false;
            cBtn.textContent = 'Run Semantic Cannibalization Scan →';
          });
      });
    }

    var cauditForm = document.getElementById('saas-caudit-form');
    if (cauditForm) {
      var aBtn = document.getElementById('caudit-submit-btn');
      var aOut = document.getElementById('caudit-output');
      var aErr = document.getElementById('caudit-error');

      cauditForm.addEventListener('submit', function (e) {
        e.preventDefault();
        aErr.style.display = 'none';
        aBtn.disabled = true;
        aBtn.textContent = 'Grading E-E-A-T & AI Snippet Readiness...';

        var payload = {
          url: document.getElementById('caudit-url').value.trim(),
          metro: document.getElementById('caudit-metro').value.trim() || 'Texas'
        };

        callSaasApi('/api/saas/content-audit', payload, localContentAuditFallback)
          .then(function (res) {
            var dimLabels = {
              experienceProof: 'Experience & Local Proof',
              expertiseDepth: 'Expertise & Structural Depth',
              entityAuthority: 'Entity & JSON-LD Authority',
              aeoSnippetReadiness: 'AI Overview Snippet Readiness',
              trustSignals: 'Trust & NAP Signals'
            };
            var bars = Object.keys(res.dimensions || {}).map(function (k) {
              var v = res.dimensions[k];
              return (
                '<div class="saas-pillar-row">' +
                '  <div class="saas-pillar-head"><span>' + esc(dimLabels[k] || k) + '</span><span>' + v + '/100</span></div>' +
                '  <div class="saas-bar"><i style="width:' + v + '%"></i></div>' +
                '</div>'
              );
            }).join('');
            var ups = (res.upgrades || []).map(function (u) { return '<li>' + esc(u) + '</li>'; }).join('');

            aOut.innerHTML =
              '<div class="saas-score-banner">' +
              '  <div class="saas-score-ring" style="--score-pct:' + res.compositeScore + '%"><span>' + res.compositeScore + '</span></div>' +
              '  <div>' +
              '    <span class="saas-tag">' + esc(res.engine) + ' &middot; ' + res.wordCount + ' words</span>' +
              '    <h3 style="margin:0.35rem 0 0.15rem">E-E-A-T &amp; AI Overview Score: ' + res.compositeScore + '/100</h3>' +
              '    <p class="muted" style="margin:0">' + esc(res.url) + '</p>' +
              '  </div>' +
              '</div>' +
              '<div class="saas-grid-2">' +
              '  <div class="saas-card"><h3>5-Dimension Breakdown</h3><div class="saas-pillar-list">' + bars + '</div></div>' +
              '  <div class="saas-card"><h3>Priority 30-Minute Upgrades</h3><ol style="margin:0;padding-left:1.2rem;display:grid;gap:0.45rem;font-size:0.88rem">' + ups + '</ol></div>' +
              '</div>' +
              '<div class="saas-deliverable-card">' +
              '  <div style="display:flex;justify-content:space-between;align-items:center">' +
              '    <span class="saas-tag">seo-snippet-hunter &middot; Recommended .aeo-answer Block</span>' +
              '    <button type="button" class="saas-copy-btn" data-copy-target="aeo-rewrite-code">Copy</button>' +
              '  </div>' +
              '  <pre class="saas-code" id="aeo-rewrite-code">' + esc(res.recommendedAeoBlock) + '</pre>' +
              '</div>';
            aOut.classList.add('is-visible');
            bindCopyButtons(aOut);
          })
          .catch(function (err) {
            aErr.textContent = err.message;
            aErr.style.display = 'block';
          })
          .finally(function () {
            aBtn.disabled = false;
            aBtn.textContent = 'Grade E-E-A-T & Snippet Readiness →';
          });
      });
    }
  }

  function hydrateLiveBrainStats(data) {
    if (!data || !data.ok) return;
    var vecEl = document.getElementById('dash-vector-count');
    var sumEl = document.getElementById('dash-ns-summary');
    var pill = document.getElementById('kb-status-pill');
    var nsSelect = document.getElementById('kb-namespace');
    if (vecEl && data.totalVectorCount) vecEl.textContent = String(data.totalVectorCount);
    if (sumEl && Array.isArray(data.namespaces)) {
      sumEl.textContent = data.namespaces.length + ' Live TSBR Brain Namespaces';
    }
    if (pill) pill.textContent = 'TSBR Vector Brain (' + (data.totalVectorCount || 0) + ' vectors)';
    if (nsSelect && Array.isArray(data.namespaces)) {
      data.namespaces.forEach(function (ns) {
        if (ns.name.indexOf('tenant-') === 0 && !nsSelect.querySelector('option[value="' + ns.name + '"]')) {
          var opt = document.createElement('option');
          opt.value = ns.name;
          opt.textContent = 'Client Tenant: ' + ns.name + ' (' + ns.vectorCount + ')';
          nsSelect.appendChild(opt);
        }
      });
    }
  }

  function localKbFallback(b) {
    return {
      ok: true,
      source: 'local-preview',
      namespace: b.namespace,
      count: 3,
      results: [
        {
          namespace: 'internal-sops',
          title: 'TSBR Internal SOP — The GMB Velocity System (Texas B2B)',
          url: 'knowledge/gbp-velocity-sop.md',
          score: 0.89,
          snippet: 'Phase 3 (Days 31–90+): Publish weekly Google Business Profile updates tied to completed regional projects, run B2B verified 5-star review velocity with same-week owner replies, and defend against Map Pack spam.'
        },
        {
          namespace: 'agent-personas',
          title: 'Google Business Profile Velocity Specialist (gbp-velocity-specialist)',
          url: 'plugins/tsbr-growth-ops/agents/gbp-velocity-specialist.md',
          score: 0.84,
          snippet: 'Executes TSBR GMB Velocity System — weekly geo-relevant GBP posts with UTM links, B2B review request scripts, and Map Pack spam defense.'
        },
        {
          namespace: 'project-memory',
          title: 'TSBR Growth OS Design Spec (tsbr-multi-agent-v1)',
          url: 'docs/superpowers/specs/2026-12-09-tsbr-multi-agent-design.md',
          score: 0.78,
          snippet: 'Canonical domain plugins compiled via scripts/compile-agents.py into Cloudflare Edge runtime manifests with SSRF protection and tiered fast/deep model routing.'
        }
      ]
    };
  }

  function initKnowledgeBrain() {
    var kbForm = document.getElementById('saas-kb-form');
    if (!kbForm) return;
    var btn = document.getElementById('kb-search-btn');
    var out = document.getElementById('kb-output');
    var errBox = document.getElementById('kb-error');

    if (!isStaticLocal && getAccessCode()) {
      fetch('/api/saas/knowledge-search', {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() }
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.ok) hydrateLiveBrainStats(d); })
        .catch(function () {});
    }

    kbForm.addEventListener('submit', function (e) {
      e.preventDefault();
      errBox.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Searching Knowledge Brain...';

      var payload = {
        query: document.getElementById('kb-query').value.trim(),
        namespace: document.getElementById('kb-namespace').value,
        topK: 6
      };

      callSaasApi('/api/saas/knowledge-search', payload, localKbFallback)
        .then(function (res) {
          var items = res.results || [];
          var cards = items.length
            ? items.map(function (r, i) {
                var cid = 'kb-snip-' + i;
                return (
                  '<article class="saas-pair-card">' +
                  '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
                  '    <span class="saas-tag">' + esc(r.namespace) + ' &middot; Score ' + r.score + '</span>' +
                  '    <button type="button" class="saas-copy-btn" data-copy-target="' + cid + '">Copy</button>' +
                  '  </div>' +
                  '  <strong>' + esc(r.title) + '</strong>' +
                  '  <small style="color:var(--saas-muted)">' + esc(r.url) + '</small>' +
                  '  <p style="margin:0.2rem 0 0;font-size:0.86rem" id="' + cid + '">' + esc(r.snippet) + '</p>' +
                  '</article>'
                );
              }).join('')
            : '<div class="saas-card"><p class="muted" style="margin:0">No matches found in this namespace for "' + esc(payload.query) + '".</p></div>';

          out.innerHTML =
            '<div style="font-size:0.82rem;color:var(--saas-muted);font-weight:700">Source: ' + esc(res.source) + ' &middot; ' + items.length + ' match(es)</div>' +
            cards;
          out.classList.add('is-visible');
          bindCopyButtons(out);
        })
        .catch(function (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'block';
        })
        .finally(function () {
          btn.disabled = false;
          btn.textContent = 'Search Knowledge Brain →';
        });
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     TSBR SUBSCRIPTION CATALOG, ACTIVE SERVICES & ADMIN LOGIN PORTAL
     ═══════════════════════════════════════════════════════════════════════════ */
  var STORAGE_KEY_ADMIN_SESSION = 'tsbr_saas_admin_session';
  var STORAGE_KEY_SUBS = 'tsbr_saas_subscriptions_v1';
  var STORAGE_KEY_ACTIVE_CTX = 'tsbr_saas_active_client_ctx';

  var TIER_ORDER = ['starter-audit', 'local-velocity', 'multi-metro-growth', 'enterprise-texas'];

  var TSBR_PLANS = [
    {
      id: 'starter-audit',
      tierRank: 1,
      badge: 'Starter Audit',
      name: '15-Point Audit',
      priceMonthly: 0,
      priceYearly: 0,
      priceLabel: '$0',
      priceUnit: '/ one-time',
      billingCycle: 'one-time',
      ctaLabel: 'Request Free Audit',
      featured: false,
      summary: 'Benchmark your GBP, 7x7 Map Pack grid, NAP citations, and AI Overview gaps.',
      features: [
        { id: 'written-15-point-audit', label: 'Written 15-point Texas SEO audit', serviceId: 'texas-local-seo', minTier: 'starter-audit', appRoute: 'audit.html' },
        { id: 'top-3-competitor-breakdown', label: 'Top-3 local competitor breakdown', serviceId: 'texas-local-seo', minTier: 'starter-audit', appRoute: 'audit.html' },
        { id: 'ai-overview-snapshot', label: 'AI Overview citation snapshot', serviceId: 'ai-search-overviews', minTier: 'starter-audit', appRoute: 'teams.html' },
        { id: 'founder-audit-review', label: 'Direct review by Mike Kaswatuka', serviceId: 'all-services-overview', minTier: 'starter-audit', appRoute: 'index.html' }
      ]
    },
    {
      id: 'local-velocity',
      tierRank: 2,
      badge: 'Single Metro',
      name: 'Local Velocity',
      priceMonthly: 795,
      priceYearly: 635,
      priceLabel: '$795',
      priceUnit: '/ month',
      billingCycle: 'monthly',
      ctaLabel: 'Get Started »',
      featured: false,
      summary: 'For single-location Texas B2B firms climbing into the Top-3 Google Map Pack.',
      features: [
        { id: 'gmb-velocity-setup', label: 'Full GMB Velocity System setup', serviceId: 'google-business-profile', minTier: 'local-velocity', appRoute: 'planner.html' },
        { id: 'weekly-gbp-posts', label: 'Weekly geo-relevant GBP posts', serviceId: 'google-business-profile', minTier: 'local-velocity', appRoute: 'planner.html' },
        { id: 'nap-citations-70', label: '70+ Tier-1 & B2B NAP citations', serviceId: 'texas-local-seo', minTier: 'local-velocity', appRoute: 'planner.html' },
        { id: 'b2b-review-workflow', label: 'B2B verified review workflow', serviceId: 'b2b-lead-generation', minTier: 'local-velocity', appRoute: 'planner.html' },
        { id: 'monthly-mappack-grid', label: 'Monthly Map Pack grid report', serviceId: 'google-business-profile', minTier: 'local-velocity', appRoute: 'debugger.html' }
      ]
    },
    {
      id: 'multi-metro-growth',
      tierRank: 3,
      badge: 'Most Popular',
      name: 'Multi-Metro Growth',
      priceMonthly: 1495,
      priceYearly: 1195,
      priceLabel: '$1,495',
      priceUnit: '/ month',
      billingCycle: 'monthly',
      ctaLabel: 'Book Strategy Call',
      featured: true,
      summary: 'For commercial leaders dominating Google Maps & AI Overviews across Texas corridors.',
      features: [
        { id: 'ai-geo-schema-engine', label: 'AI Overview & GEO schema engine', serviceId: 'ai-search-overviews', minTier: 'multi-metro-growth', appRoute: 'teams.html' },
        { id: 'multi-corridor-silos', label: 'Multi-corridor location silos', serviceId: 'texas-local-seo', minTier: 'multi-metro-growth', appRoute: 'teams.html' },
        { id: 'mappack-spam-defense', label: 'Competitor Map Pack spam defense', serviceId: 'google-business-profile', minTier: 'multi-metro-growth', appRoute: 'debugger.html' },
        { id: 'growth-os-client-access', label: 'TSBR Growth OS client access', serviceId: 'tsbr-growth-os-saas', minTier: 'multi-metro-growth', appRoute: 'index.html' },
        { id: 'founder-direct-line', label: 'Direct line to Mike Kaswatuka', serviceId: 'b2b-lead-generation', minTier: 'multi-metro-growth', appRoute: 'teams.html' }
      ]
    },
    {
      id: 'enterprise-texas',
      tierRank: 4,
      badge: 'Statewide',
      name: 'Enterprise Texas',
      priceMonthly: null,
      priceYearly: null,
      priceLabel: 'Custom',
      priceUnit: '/ multi-branch',
      billingCycle: 'custom',
      ctaLabel: 'Contact Sales »',
      featured: false,
      summary: 'For regional industrial & commercial operators spanning 3–50+ Texas locations.',
      features: [
        { id: 'unlimited-texas-branches', label: 'Unlimited Texas branch locations', serviceId: 'texas-local-seo', minTier: 'enterprise-texas', appRoute: 'teams.html' },
        { id: 'dedicated-tenant-brain', label: 'Dedicated tenant Vector Brain', serviceId: 'tsbr-growth-os-saas', minTier: 'enterprise-texas', appRoute: 'index.html' },
        { id: 'custom-cannibalization-audits', label: 'Custom cannibalization audits', serviceId: 'texas-local-seo', minTier: 'enterprise-texas', appRoute: 'teams.html' },
        { id: 'executive-sla-roadmap', label: 'Executive SLA & quarterly roadmap', serviceId: 'all-services-overview', minTier: 'enterprise-texas', appRoute: 'planner.html' }
      ]
    }
  ];

  var TSBR_SERVICES = [
    {
      id: 'all-services-overview',
      name: 'All Services Overview',
      publicPage: '../services.html',
      appRoute: 'index.html',
      minTier: 'starter-audit',
      category: 'Agency Program',
      description: 'Master Texas B2B local search roadmap, direct founder review by Mike Kaswatuka, and executive SLA quarterly governance.'
    },
    {
      id: 'google-business-profile',
      name: 'Google Business Profile',
      publicPage: '../gmb-optimization.html',
      appRoute: 'planner.html',
      minTier: 'local-velocity',
      category: 'Map Pack Engine',
      description: 'Full GMB Velocity System setup, weekly geo-relevant GBP posts, monthly 7x7 Map Pack grid reports, and competitor spam defense.'
    },
    {
      id: 'ai-search-overviews',
      name: 'AI Search & Overviews',
      publicPage: '../ai-search-optimization.html',
      appRoute: 'teams.html',
      minTier: 'starter-audit',
      category: 'Generative Engine',
      description: 'AI Overview citation snapshot benchmarks, unified JSON-LD & GEO schema engine, and live E-E-A-T snippet optimization.'
    },
    {
      id: 'texas-local-seo',
      name: 'Texas Local SEO',
      publicPage: '../local-seo-texas.html',
      appRoute: 'audit.html',
      minTier: 'starter-audit',
      category: 'Corridor Authority',
      description: 'Written 15-point Texas SEO audit, Top-3 competitor breakdown, 70+ NAP citations, multi-corridor silos, unlimited branches, and cannibalization audits.'
    },
    {
      id: 'b2b-lead-generation',
      name: 'B2B Lead Generation',
      publicPage: '../b2b-lead-generation.html',
      appRoute: 'teams.html',
      minTier: 'local-velocity',
      category: 'Commercial Pipeline',
      description: 'B2B verified 5-star review workflow, commercial RFQ conversion architecture, and direct advisory line to Mike Kaswatuka.'
    },
    {
      id: 'tsbr-growth-os-saas',
      name: 'TSBR Growth OS (SaaS)',
      publicPage: 'index.html',
      appRoute: 'index.html',
      minTier: 'multi-metro-growth',
      category: 'Autonomous Platform',
      description: 'Direct TSBR Growth OS client portal access, live 90-day sprint tracking, agent squads, and Enterprise dedicated tenant Vector Brain.'
    }
  ];

  var TSBR_ALL_FEATURES = [];
  TSBR_PLANS.forEach(function (pl) {
    pl.features.forEach(function (f) {
      TSBR_ALL_FEATURES.push({
        id: f.id,
        label: f.label,
        serviceId: f.serviceId,
        minTier: f.minTier,
        appRoute: f.appRoute,
        planName: pl.name,
        planBadge: pl.badge
      });
    });
  });

  var LOCAL_SEED_SUBS = [
    {
      id: 'sub-lonestar-hvac',
      businessName: 'Lone Star Industrial HVAC',
      contactName: 'Marcus Alvarez',
      email: 'ops@lonestarindustrialhvac.example',
      metro: 'Houston',
      vertical: 'Commercial HVAC & Mechanical',
      branches: 4,
      planId: 'multi-metro-growth',
      billingInterval: 'monthly',
      status: 'active',
      tenantNamespace: 'tenant-lone-star-industrial-hvac',
      portalToken: 'TSBR-CL-LSHV26',
      createdAt: '2026-11-18T14:00:00.000Z'
    },
    {
      id: 'sub-metroplex-fab',
      businessName: 'Metroplex Fabrication Co',
      contactName: 'Rachel Boone',
      email: 'growth@metroplexfab.example',
      metro: 'Arlington / DFW',
      vertical: 'Industrial Manufacturing',
      branches: 1,
      planId: 'local-velocity',
      billingInterval: 'yearly',
      status: 'active',
      tenantNamespace: 'tenant-metroplex-fabrication-co',
      portalToken: 'TSBR-CL-MPFB26',
      createdAt: '2026-11-24T16:30:00.000Z'
    },
    {
      id: 'sub-brazos-logistics',
      businessName: 'Brazos Statewide Freight & Logistics',
      contactName: 'David Whitaker',
      email: 'exec@brazosfreight.example',
      metro: 'Statewide',
      vertical: 'B2B Logistics & Freight',
      branches: 14,
      planId: 'enterprise-texas',
      billingInterval: 'custom',
      status: 'active',
      tenantNamespace: 'tenant-brazos-statewide-freight-logistics',
      portalToken: 'TSBR-CL-BZFL26',
      createdAt: '2026-10-12T10:15:00.000Z'
    },
    {
      id: 'sub-hillcountry-elec',
      businessName: 'Hill Country Commercial Electrical',
      contactName: 'Trevor Gaines',
      email: 'audit@hillcountryelectrical.example',
      metro: 'Austin',
      vertical: 'Commercial Electrical',
      branches: 1,
      planId: 'starter-audit',
      billingInterval: 'one-time',
      status: 'active',
      tenantNamespace: 'tenant-hill-country-commercial-electrical',
      portalToken: 'TSBR-CL-HCCE26',
      createdAt: '2026-12-02T09:20:00.000Z'
    }
  ];

  function tierRank(id) {
    var i = TIER_ORDER.indexOf(id);
    return i === -1 ? 1 : i + 1;
  }
  function canAccessTier(currentId, requiredId) {
    return tierRank(currentId) >= tierRank(requiredId || 'starter-audit');
  }
  function findPlan(planId) {
    for (var i = 0; i < TSBR_PLANS.length; i++) {
      if (TSBR_PLANS[i].id === planId) return TSBR_PLANS[i];
    }
    return TSBR_PLANS[0];
  }
  function findService(serviceId) {
    for (var i = 0; i < TSBR_SERVICES.length; i++) {
      if (TSBR_SERVICES[i].id === serviceId) return TSBR_SERVICES[i];
    }
    return TSBR_SERVICES[0];
  }
  function findFeature(featureId) {
    for (var i = 0; i < TSBR_ALL_FEATURES.length; i++) {
      if (TSBR_ALL_FEATURES[i].id === featureId) return TSBR_ALL_FEATURES[i];
    }
    return null;
  }
  function hydrateSub(s) {
    var p = findPlan(s.planId);
    var unlockedFeats = TSBR_ALL_FEATURES.filter(function (f) { return canAccessTier(p.id, f.minTier); });
    var unlockedSvcs = TSBR_SERVICES.filter(function (sv) { return canAccessTier(p.id, sv.minTier); });
    var priceDisplay = p.id === 'starter-audit'
      ? '$0 / one-time'
      : p.id === 'enterprise-texas'
      ? 'Custom / multi-branch'
      : s.billingInterval === 'yearly'
      ? '$' + p.priceYearly.toLocaleString() + ' / mo (Annual)'
      : '$' + p.priceMonthly.toLocaleString() + ' / month';
    return Object.assign({}, s, {
      planId: p.id,
      planName: p.name,
      planBadge: p.badge,
      priceDisplay: priceDisplay,
      unlockedFeatureCount: unlockedFeats.length,
      totalFeatureCount: TSBR_ALL_FEATURES.length,
      unlockedServiceCount: unlockedSvcs.length,
      totalServiceCount: TSBR_SERVICES.length
    });
  }

  function loadStoredSubs() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_SUBS);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed.map(hydrateSub);
      }
    } catch (e) {}
    return LOCAL_SEED_SUBS.map(hydrateSub);
  }
  function saveStoredSubs(list) {
    try { localStorage.setItem(STORAGE_KEY_SUBS, JSON.stringify(list)); } catch (e) {}
  }

  function getActiveClientCtx() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_ACTIVE_CTX);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      id: 'agency-default',
      businessName: 'Lone Star Industrial HVAC',
      metro: 'Houston',
      vertical: 'Commercial HVAC & Mechanical',
      branches: 4,
      planId: 'multi-metro-growth',
      website: 'https://tsbrenterprises.com'
    };
  }
  function saveActiveClientCtx(ctx) {
    try { localStorage.setItem(STORAGE_KEY_ACTIVE_CTX, JSON.stringify(ctx)); } catch (e) {}
  }

  function getAdminSession() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_ADMIN_SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function saveAdminSession(sess) {
    try {
      if (sess) localStorage.setItem(STORAGE_KEY_ADMIN_SESSION, JSON.stringify(sess));
      else localStorage.removeItem(STORAGE_KEY_ADMIN_SESSION);
    } catch (e) {}
  }

  /* Detect ?embed=1 (when /app/ runs inside Admin Dashboard) & ?client=&plan=&biz=&metro= */
  function initUrlContextAndEmbed() {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    if (params.get('embed') === '1') {
      document.body.classList.add('saas-embed-mode');
      var adminLink = document.getElementById('dash-admin-link');
      if (adminLink) adminLink.style.display = 'none';
    }
    var planParam = params.get('plan');
    var bizParam = params.get('biz');
    var metroParam = params.get('metro');
    var clientParam = params.get('client');
    if (planParam || bizParam || metroParam || clientParam) {
      var ctx = getActiveClientCtx();
      if (clientParam) ctx.id = clientParam;
      if (planParam && TIER_ORDER.indexOf(planParam) !== -1) ctx.planId = planParam;
      if (bizParam) ctx.businessName = bizParam;
      if (metroParam) ctx.metro = metroParam;
      saveActiveClientCtx(ctx);
    }

    // Pre-fill module forms with active client context when empty
    var active = getActiveClientCtx();
    if (active && active.businessName) {
      ['audit-business', 'plan-business', 'debug-business', 'team-business'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el && !el.value) el.value = active.businessName;
      });
    }
    if (active && active.metro) {
      ['audit-metro', 'plan-metro', 'debug-metro', 'team-metro'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el && el.querySelector('option[value="' + active.metro + '"]')) {
          el.value = active.metro;
        }
      });
    }
  }

  function localServiceExecuteFallback(b) {
    var svc = findService(b.serviceId);
    var feat = b.featureId ? findFeature(b.featureId) : null;
    var reqTier = (feat && feat.minTier) || svc.minTier;
    var curPlan = findPlan(b.subscriptionTier);
    var reqPlan = findPlan(reqTier);
    if (!b.adminOverride && !canAccessTier(curPlan.id, reqPlan.id)) {
      return Promise.reject(new Error('"' + ((feat && feat.label) || svc.name) + '" requires the ' + reqPlan.name + ' (' + reqPlan.badge + ') subscription or higher.'));
    }
    var title = (feat && feat.label) || svc.name;
    var slug = String(b.businessName || 'client').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return {
      ok: true,
      engine: 'local-preview',
      service: { id: svc.id, name: svc.name, category: svc.category, appRoute: (feat && feat.appRoute) || svc.appRoute, publicPage: svc.publicPage },
      feature: feat ? { id: feat.id, label: feat.label, minTier: feat.minTier } : null,
      subscription: { tierId: curPlan.id, tierName: curPlan.name, requiredTierId: reqPlan.id, adminOverrideUsed: Boolean(b.adminOverride && !canAccessTier(curPlan.id, reqPlan.id)) },
      client: { businessName: b.businessName, metro: b.metro, vertical: b.vertical, branches: b.branches || 1, tenantNamespace: 'tenant-' + (slug || 'client') },
      persistedToBrain: false,
      deliverable:
        'EXECUTIVE DELIVERABLE — ' + title.toUpperCase() + '\n' +
        'Client: ' + b.businessName + ' | Market: ' + b.metro + ', TX | Subscription: ' + curPlan.name + '\n\n' +
        '1. Active Service Execution (' + svc.name + '):\n' +
        '- Benchmark ' + b.businessName + ' against the Top-3 commercial ' + (b.vertical || 'B2B') + ' leaders in ' + b.metro + '.\n' +
        '- Execute ' + title + ' using Mike Kaswatuka\'s TSBR playbook, verified NAP parity, and corridor entity signals.\n' +
        '- Persist deliverable snapshot to tenant-' + (slug || 'client') + ' for stateful 90-day sprint continuity.\n\n' +
        '2. Verification Gate & KPI:\n' +
        '- Validate zero JSON-LD/canonical regressions and track Top-3 Google Map Pack & AI Overview lift over 74–90 days.',
      verificationChecks: [
        'Log ' + title + ' deliverable to tenant-' + (slug || 'client') + ' Vector Brain.',
        'Verify live URL passes TSBR Deliverable Verifier with 0 schema errors.',
        'Deliver executive report under ' + curPlan.name + ' SLA.'
      ],
      sopSources: [
        { title: 'TSBR Internal SOP — The GMB Velocity System', playbookId: 'gbp-velocity-sop' }
      ]
    };
  }

  function renderServiceCardsHtml(planId, adminOverride, opts) {
    opts = opts || {};
    return TSBR_SERVICES.map(function (svc) {
      var svcFeatures = TSBR_ALL_FEATURES.filter(function (f) { return f.serviceId === svc.id; });
      var unlockedFeats = svcFeatures.filter(function (f) { return adminOverride || canAccessTier(planId, f.minTier); });
      var isSvcUnlocked = adminOverride || canAccessTier(planId, svc.minTier);
      var reqPlan = findPlan(svc.minTier);

      var rowsHtml = svcFeatures.map(function (f) {
        var canRun = adminOverride || canAccessTier(planId, f.minTier);
        var fPlan = findPlan(f.minTier);
        return (
          '<div class="saas-feature-row' + (canRun ? '' : ' is-locked') + '">' +
          '  <div>' +
          '    <strong style="color:#ffffff;display:block;font-size:0.8rem">' + esc(f.label) + '</strong>' +
          '    <small style="color:var(--saas-muted);font-size:0.71rem">' + esc(fPlan.badge) + ' &middot; ' + esc(fPlan.name) + '</small>' +
          '  </div>' +
          (canRun
            ? '<button type="button" class="saas-mini-btn saas-mini-btn--red" data-exec-service="' + esc(svc.id) + '" data-exec-feature="' + esc(f.id) + '">Run Live &rarr;</button>'
            : '<button type="button" class="saas-mini-btn saas-mini-btn--lock" data-upgrade-plan="' + esc(fPlan.id) + '">Requires ' + esc(fPlan.name) + '</button>') +
          '</div>'
        );
      }).join('');

      return (
        '<article class="saas-service-card' + (isSvcUnlocked ? '' : ' is-locked') + '">' +
        '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
        '    <span class="saas-tag">' + esc(svc.category) + '</span>' +
        '    <span class="' + (isSvcUnlocked ? 'saas-tag saas-tag--ok' : 'saas-tag saas-tag--warn') + '">' +
             (isSvcUnlocked ? 'ACTIVE (' + unlockedFeats.length + '/' + svcFeatures.length + ')' : 'LOCKED &middot; ' + esc(reqPlan.name)) +
        '    </span>' +
        '  </div>' +
        '  <div>' +
        '    <h3 style="margin:0 0 0.25rem;font-size:1.04rem">' + esc(svc.name) + '</h3>' +
        '    <p class="muted" style="margin:0;font-size:0.82rem">' + esc(svc.description) + '</p>' +
        '  </div>' +
        '  <div class="saas-feature-rows">' + rowsHtml + '</div>' +
        '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-top:auto;padding-top:0.35rem;flex-wrap:wrap">' +
        '    <a href="' + esc(svc.publicPage) + '" class="saas-back-link" style="font-size:0.76rem">Public Service Page &#8599;</a>' +
        (opts.embedLauncher
          ? '<button type="button" class="saas-mini-btn" data-launch-embed-module="' + esc(svc.appRoute) + '">Open in /app/ Module &rarr;</button>'
          : '<a href="' + esc(svc.appRoute) + '" class="saas-mini-btn">Open Module &rarr;</a>') +
        '  </div>' +
        '</article>'
      );
    }).join('');
  }

  function renderServiceExecResult(res, targetEl) {
    var cid = 'svc-deliv-' + Date.now();
    var checksHtml = (res.verificationChecks || []).map(function (c) {
      return '<li>' + esc(c) + '</li>';
    }).join('');
    targetEl.innerHTML =
      '<div class="saas-deliverable-card">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.6rem;flex-wrap:wrap">' +
      '    <div>' +
      '      <span class="saas-tag saas-tag--ok">' + esc(res.service.name) + '</span> ' +
      '      <span class="saas-tag">' + esc(res.subscription.tierName) + ' &middot; ' + esc(res.engine) + '</span>' +
      (res.persistedToBrain ? ' <span class="saas-tag saas-tag--ok">Saved to ' + esc(res.client.tenantNamespace) + '</span>' : '') +
      '    </div>' +
      '    <button type="button" class="saas-copy-btn" data-copy-target="' + cid + '">Copy Deliverable</button>' +
      '  </div>' +
      '  <h3 style="margin:0.35rem 0 0">' + esc((res.feature && res.feature.label) || res.service.name) + ' — ' + esc(res.client.businessName) + ' (' + esc(res.client.metro) + ')</h3>' +
      '  <pre class="saas-code" id="' + cid + '">' + esc(res.deliverable) + '</pre>' +
      '  <div style="font-size:0.8rem;color:var(--saas-muted)"><strong>Verification Gates:</strong><ul style="margin:0.35rem 0 0;padding-left:1.2rem">' + checksHtml + '</ul></div>' +
      renderSopSourcesStrip(res.sopSources) +
      '</div>';
    targetEl.classList.add('is-visible');
    bindCopyButtons(targetEl);
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* Dashboard (/app/index.html) Live Active Services Hub */
  function initDashboardServices() {
    var grid = document.getElementById('dash-services-grid');
    if (!grid) return;
    var tierSelect = document.getElementById('dash-tier-switch');
    var badge = document.getElementById('dash-plan-badge');
    var clientEl = document.getElementById('dash-active-client');
    var metaEl = document.getElementById('dash-active-meta');
    var entPill = document.getElementById('dash-entitlement-pill');
    var errBox = document.getElementById('dash-svc-error');
    var outBox = document.getElementById('dash-svc-output');

    function paint() {
      var ctx = getActiveClientCtx();
      var plan = findPlan(ctx.planId);
      if (tierSelect) tierSelect.value = plan.id;
      if (badge) badge.textContent = plan.badge + ' · ' + plan.name;
      if (clientEl) clientEl.textContent = ctx.businessName + ' (' + ctx.metro + ')';
      if (metaEl) metaEl.textContent = plan.priceLabel + ' ' + plan.priceUnit + ' · ' + plan.summary;
      var unlockedCount = TSBR_SERVICES.filter(function (s) { return canAccessTier(plan.id, s.minTier); }).length;
      if (entPill) entPill.textContent = unlockedCount + ' / ' + TSBR_SERVICES.length + ' Services Active';

      grid.innerHTML = renderServiceCardsHtml(plan.id, false, { embedLauncher: false });
      grid.querySelectorAll('[data-exec-service]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var sid = btn.getAttribute('data-exec-service');
          var fid = btn.getAttribute('data-exec-feature');
          errBox.style.display = 'none';
          var oldText = btn.textContent;
          btn.disabled = true;
          btn.textContent = 'Running...';
          var active = getActiveClientCtx();
          callSaasApi('/api/saas/service-execute', {
            serviceId: sid,
            featureId: fid,
            subscriptionTier: active.planId,
            businessName: active.businessName,
            metro: active.metro,
            vertical: active.vertical,
            branches: active.branches || 1,
            website: active.website || 'https://tsbrenterprises.com'
          }, localServiceExecuteFallback)
            .then(function (res) { renderServiceExecResult(res, outBox); })
            .catch(function (err) {
              errBox.textContent = err.message;
              errBox.style.display = 'block';
            })
            .finally(function () {
              btn.disabled = false;
              btn.textContent = oldText;
            });
        });
      });
      grid.querySelectorAll('[data-upgrade-plan]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var targetPlan = btn.getAttribute('data-upgrade-plan');
          var pl = findPlan(targetPlan);
          errBox.innerHTML = 'Upgrade required: <strong>' + esc(pl.name) + ' (' + esc(pl.priceLabel + ' ' + pl.priceUnit) + ')</strong> unlocks this active service. <a href="../contact.html?plan=' + encodeURIComponent(pl.id) + '" style="color:#ffffff;text-decoration:underline;margin-left:0.4rem">Request Upgrade &rarr;</a>';
          errBox.style.display = 'block';
        });
      });
    }

    if (tierSelect) {
      tierSelect.addEventListener('change', function () {
        var ctx = getActiveClientCtx();
        ctx.planId = tierSelect.value;
        saveActiveClientCtx(ctx);
        errBox.style.display = 'none';
        paint();
      });
    }
    paint();
  }

  var STORAGE_KEY_INVOICES = 'tsbr_saas_invoices_v1';

  var LOCAL_SEED_INVOICES = [
    {
      id: 'INV-TSBR-260101',
      subscriptionId: 'sub-lonestar-hvac',
      businessName: 'Lone Star Industrial HVAC',
      contactName: 'Marcus Alvarez',
      email: 'ops@lonestarindustrialhvac.example',
      metro: 'Houston',
      planId: 'multi-metro-growth',
      planName: 'Multi-Metro Growth',
      billingInterval: 'monthly',
      amountDollars: 1495,
      amountCents: 149500,
      currency: 'USD',
      status: 'paid',
      dueDate: '2026-12-01',
      paidAt: '2026-11-28T16:10:00.000Z',
      paymentMethod: 'ACH Bank Transfer',
      stripeCheckoutUrl: '',
      lineItems: [{ description: 'Multi-Metro Growth (Most Popular) — Houston Corridor (4 branches)', quantity: 1, unitPrice: 1495, total: 1495 }],
      notes: 'Monthly Multi-Metro Growth retainer + TSBR Growth OS client access.',
      createdAt: '2026-11-20T14:00:00.000Z'
    },
    {
      id: 'INV-TSBR-260102',
      subscriptionId: 'sub-metroplex-fab',
      businessName: 'Metroplex Fabrication Co',
      contactName: 'Rachel Boone',
      email: 'growth@metroplexfab.example',
      metro: 'Arlington / DFW',
      planId: 'local-velocity',
      planName: 'Local Velocity',
      billingInterval: 'yearly',
      amountDollars: 635,
      amountCents: 63500,
      currency: 'USD',
      status: 'paid',
      dueDate: '2026-12-05',
      paidAt: '2026-12-03T11:25:00.000Z',
      paymentMethod: 'Corporate Card',
      stripeCheckoutUrl: '',
      lineItems: [{ description: 'Local Velocity (Single Metro) — Arlington / DFW (Annual -20% rate)', quantity: 1, unitPrice: 635, total: 635 }],
      notes: 'Single-location GBP Velocity & monthly Map Pack geogrid retainer.',
      createdAt: '2026-11-25T16:30:00.000Z'
    },
    {
      id: 'INV-TSBR-260103',
      subscriptionId: 'sub-brazos-logistics',
      businessName: 'Brazos Statewide Freight & Logistics',
      contactName: 'David Whitaker',
      email: 'exec@brazosfreight.example',
      metro: 'Statewide',
      planId: 'enterprise-texas',
      planName: 'Enterprise Texas',
      billingInterval: 'custom',
      amountDollars: 4650,
      amountCents: 465000,
      currency: 'USD',
      status: 'open',
      dueDate: '2026-12-18',
      paidAt: null,
      paymentMethod: '',
      stripeCheckoutUrl: '',
      lineItems: [{ description: 'Enterprise Texas Statewide SLA (14 branches + Dedicated Tenant Vector Brain)', quantity: 1, unitPrice: 4650, total: 4650 }],
      notes: 'Q4 Statewide Texas Enterprise retainer & custom cannibalization audits.',
      createdAt: '2026-12-04T10:15:00.000Z'
    }
  ];

  function loadStoredInvoices() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_INVOICES);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    return LOCAL_SEED_INVOICES.slice();
  }
  function saveStoredInvoices(list) {
    try { localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(list)); } catch (e) {}
  }

  function computePlanRateDollars(planId, billingInterval, customRate, branches) {
    var pl = findPlan(planId);
    if (pl.id === 'starter-audit') return 0;
    if (Number(customRate) > 0) return Number(customRate);
    if (pl.id === 'enterprise-texas') {
      var base = Math.max(2950, 2200 + Math.max(1, Number(branches || 3)) * 175);
      return billingInterval === 'yearly' ? Math.round(base * 0.8) : base;
    }
    return billingInterval === 'yearly' ? pl.priceYearly : pl.priceMonthly;
  }

  /* Module-Level Subscription Context & Client Gating Banner across /app/*.html */
  function initModuleSubscriptionGuard() {
    var path = window.location.pathname || '';
    var requiredMap = {
      'audit.html': { minTier: 'starter-audit', label: '15-Point Audit Wizard' },
      'planner.html': { minTier: 'local-velocity', label: '90-Day GBP Velocity Planner & Workers' },
      'debugger.html': { minTier: 'local-velocity', label: '4-Phase Drop Debugger & URL Verifier' },
      'teams.html': { minTier: 'multi-metro-growth', label: 'Multi-Agent SEO Squads & E-E-A-T Grader' }
    };
    var matchedKey = Object.keys(requiredMap).find(function (k) { return path.indexOf(k) !== -1; });
    if (!matchedKey) return;

    var sess = getAdminSession();
    if (!sess || sess.role !== 'client-subscriber' || !sess.client) return;

    var rule = requiredMap[matchedKey];
    var client = sess.client;
    var wrap = document.querySelector('main.saas-wrap');
    if (!wrap) return;

    var unlocked = canAccessTier(client.planId, rule.minTier) && client.status !== 'paused' && client.status !== 'cancelled';
    var reqPlan = findPlan(rule.minTier);
    var banner = document.createElement('section');
    banner.className = 'saas-sub-strip';
    banner.style.marginBottom = '1.25rem';
    if (unlocked) {
      banner.innerHTML =
        '<div><span class="saas-tag saas-tag--ok">' + esc(findPlan(client.planId).name) + ' &middot; ACTIVE</span> ' +
        '<strong style="margin-left:0.45rem;color:#fff;font-size:0.86rem">' + esc(client.businessName) + ' (' + esc(client.metro) + ')</strong></div>' +
        '<div style="display:flex;gap:0.5rem;flex-wrap:wrap">' +
        '  <a href="billing.html" class="saas-mini-btn">View Billing &rarr;</a>' +
        '  <a href="admin.html" class="saas-mini-btn">Client Portal</a>' +
        '</div>';
    } else {
      banner.style.borderColor = 'var(--saas-red)';
      banner.innerHTML =
        '<div><span class="saas-tag saas-tag--warn">UPGRADE REQUIRED</span> ' +
        '<strong style="margin-left:0.45rem;color:#fff;font-size:0.88rem">' + esc(rule.label) + ' requires ' + esc(reqPlan.name) + ' (' + esc(reqPlan.priceLabel + ' ' + reqPlan.priceUnit) + ')</strong></div>' +
        '<div style="display:flex;gap:0.5rem;flex-wrap:wrap">' +
        '  <a href="../contact.html?plan=' + encodeURIComponent(reqPlan.id) + '&amp;client=' + encodeURIComponent(client.businessName) + '" class="saas-mini-btn saas-mini-btn--red">Upgrade to ' + esc(reqPlan.name) + ' &rarr;</a>' +
        '  <a href="admin.html" class="saas-mini-btn">Back to Portal</a>' +
        '</div>';
    }
    wrap.insertBefore(banner, wrap.firstChild);
  }

  /* Admin & Client Login Dashboard (/app/admin.html) */
  function initAdminPortal() {
    var gate = document.getElementById('admin-login-gate');
    var consoleEl = document.getElementById('admin-console');
    if (!gate || !consoleEl) return;

    var loginForm = document.getElementById('admin-login-form');
    var loginErr = document.getElementById('admin-login-error');
    var loginModeInput = document.getElementById('admin-login-mode');
    var emailWrap = document.getElementById('admin-email-wrap');
    var codeLabel = document.getElementById('admin-code-label');
    var codeInput = document.getElementById('admin-code');
    var loginSubmit = document.getElementById('admin-login-submit');
    var billingView = 'monthly';
    var subscriptions = loadStoredSubs();
    var invoices = loadStoredInvoices();
    var activeSession = null;
    var selectedEmbedClient = subscriptions[0] || null;
    var currentEmbedPage = 'index.html';
    var execRange = '30d';
    var execChartView = 'chart';
    var execChartHoverIdx = null;
    var execSearchQuery = '';
    var execStatusFilter = 'all';
    var execSortKey = 'date';
    var execSortDir = 'desc';
    var execPage = 1;
    var EXEC_PAGE_SIZE = 6;
    var EXEC_RANGES = [
      { id: '7d', label: '7D', long: 'Last 7 days', count: 7, mult: 0.25, unit: 'day', seed: 17 },
      { id: '30d', label: '30D', long: 'Last 30 days', count: 14, mult: 1, unit: 'day', seed: 31 },
      { id: '90d', label: '90D', long: 'Last 90 days', count: 13, mult: 3, unit: 'week', seed: 97 },
      { id: '12m', label: '12M', long: 'Last 12 months', count: 12, mult: 12, unit: 'month', seed: 127 }
    ];
    var TAB_TITLES = {
      overview: 'Overview',
      subscriptions: 'Subscriptions & Control',
      billing: 'Client Billing & Invoices',
      services: 'Active Services (6)',
      studio: 'AI Creative Studio & Provider Vault',
      'maps-intel': 'Map Pack Harvester & GBP Intelligence',
      'doc-intel': 'Document Intelligence & OCR',
      'growth-os': 'TSBR Growth OS (/app/)',
      integrations: 'Antigravity CLI & Automations',
      'audit-logs': 'Audit Trail & Delivery Logs'
    };

    function execAnnounce(msg) {
      var el = document.getElementById('exec-announcer');
      if (el) el.textContent = msg;
    }

    function setDrawerOpen(open) {
      consoleEl.classList.toggle('is-drawer-open', open);
      var bd = document.getElementById('exec-drawer-backdrop');
      if (bd) bd.classList.toggle('is-open', open);
      var mBtn = document.getElementById('exec-menu-btn');
      if (mBtn) mBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function setSidebarCollapsed(collapsed) {
      consoleEl.setAttribute('data-sidebar-collapsed', collapsed ? 'true' : 'false');
      var cBtn = document.getElementById('exec-collapse-btn');
      if (cBtn) {
        cBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        cBtn.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
        cBtn.setAttribute('title', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
      }
      try { localStorage.setItem('tsbr_exec_sidebar_collapsed', collapsed ? '1' : '0'); } catch (e) {}
    }

    try {
      if (localStorage.getItem('tsbr_exec_sidebar_collapsed') === '1') setSidebarCollapsed(true);
    } catch (e) {}

    var collapseBtn = document.getElementById('exec-collapse-btn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', function () {
        setSidebarCollapsed(consoleEl.getAttribute('data-sidebar-collapsed') !== 'true');
      });
    }
    var menuBtn = document.getElementById('exec-menu-btn');
    if (menuBtn) menuBtn.addEventListener('click', function () { setDrawerOpen(true); });
    var drawerCloseBtn = document.getElementById('exec-drawer-close');
    if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', function () { setDrawerOpen(false); });
    var drawerBackdrop = document.getElementById('exec-drawer-backdrop');
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', function () { setDrawerOpen(false); });

    function setLoginMode(mode) {
      loginModeInput.value = mode;
      gate.querySelectorAll('[data-login-mode]').forEach(function (b) {
        var active = b.getAttribute('data-login-mode') === mode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (mode === 'client') {
        emailWrap.style.display = 'none';
        codeLabel.textContent = 'Client Portal Token (TSBR-CL-*) *';
        codeInput.placeholder = 'e.g., TSBR-CL-LSHV26';
        loginSubmit.textContent = 'Sign In to Client Portal →';
      } else {
        emailWrap.style.display = '';
        codeLabel.textContent = 'Agency Admin Access Code *';
        codeInput.placeholder = 'Enter TSBR Admin Access Code';
        loginSubmit.textContent = 'Sign In to Admin Dashboard →';
      }
    }

    gate.querySelectorAll('[data-login-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLoginMode(btn.getAttribute('data-login-mode'));
      });
    });

    // Hydrate ?mode=client&token=TSBR-CL-... from Sign-Up / Billing redirects
    try {
      var lp = new URLSearchParams(window.location.search);
      if (lp.get('mode') === 'client') setLoginMode('client');
      if (lp.get('token')) {
        setLoginMode('client');
        codeInput.value = lp.get('token');
      }
    } catch (e) {}

    function switchAdminTab(tabName) {
      consoleEl.querySelectorAll('[data-admin-tab]').forEach(function (t) {
        var on = t.getAttribute('data-admin-tab') === tabName;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      consoleEl.querySelectorAll('.saas-tab-panel').forEach(function (p) {
        p.classList.toggle('is-active', p.id === 'tab-' + tabName);
      });
      var bc = document.getElementById('exec-breadcrumb-current');
      if (bc) bc.textContent = TAB_TITLES[tabName] || 'Overview';
      if (tabName === 'audit-logs' && typeof auditLogsCtrl !== 'undefined' && auditLogsCtrl && auditLogsCtrl.refresh) {
        auditLogsCtrl.refresh();
      }
      setDrawerOpen(false);
      var scroller = document.getElementById('exec-main-scroll');
      if (scroller) scroller.scrollTop = 0;
    }

    consoleEl.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchAdminTab(btn.getAttribute('data-admin-tab'));
      });
    });

    consoleEl.querySelectorAll('[data-quick-embed]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        updateEmbedFrame(btn.getAttribute('data-quick-embed'), selectedEmbedClient);
        switchAdminTab('growth-os');
      });
    });

    /* ── Executive Dashboard Shell Analytics Engine (Monotone SVG Charts, Sparklines, Ledger, CSV) ── */
    function seededRand(seed) {
      var a = seed | 0;
      return function () {
        a = (a + 0x6d2b79f5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Monotone cubic spline (Fritsch-Carlson) for clean non-overshooting SVG curves
    function smoothPath(pts) {
      if (!pts.length) return '';
      if (pts.length === 1) return 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
      var n = pts.length;
      var d = [];
      for (var i = 0; i < n - 1; i++) {
        var dx = pts[i + 1][0] - pts[i][0];
        d.push(dx === 0 ? 0 : (pts[i + 1][1] - pts[i][1]) / dx);
      }
      var m = new Array(n);
      m[0] = d[0];
      m[n - 1] = d[n - 2];
      for (var j = 1; j < n - 1; j++) {
        m[j] = d[j - 1] * d[j] <= 0 ? 0 : (d[j - 1] + d[j]) / 2;
      }
      for (var k = 0; k < n - 1; k++) {
        if (d[k] === 0) {
          m[k] = 0;
          m[k + 1] = 0;
        } else {
          var a = m[k] / d[k];
          var b = m[k + 1] / d[k];
          var s = a * a + b * b;
          if (s > 9) {
            var tau = 3 / Math.sqrt(s);
            m[k] = tau * a * d[k];
            m[k + 1] = tau * b * d[k];
          }
        }
      }
      var out = 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
      for (var p = 0; p < n - 1; p++) {
        var h = (pts[p + 1][0] - pts[p][0]) / 3;
        var c1x = pts[p][0] + h;
        var c1y = pts[p][1] + m[p] * h;
        var c2x = pts[p + 1][0] - h;
        var c2y = pts[p + 1][1] - m[p + 1] * h;
        out += ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ', ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ', ' + pts[p + 1][0].toFixed(1) + ' ' + pts[p + 1][1].toFixed(1);
      }
      return out;
    }

    function niceMax(v) {
      if (v <= 0) return 100;
      var exp = Math.pow(10, Math.floor(Math.log10(v)));
      var f = v / exp;
      var n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
      return n * exp;
    }

    function fmtMoney(v) {
      return '$' + Math.round(Number(v || 0)).toLocaleString('en-US');
    }

    function fmtCompact(v) {
      var n = Number(v || 0);
      if (n >= 1000000) return '$' + (n / 1000000).toFixed(1) + 'M';
      if (n >= 1000) return '$' + (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k';
      return '$' + Math.round(n);
    }

    function buildSparklineSvg(values, strokeColor) {
      if (!values || values.length < 2) return '';
      var w = 78, h = 30, pad = 3;
      var min = Math.min.apply(null, values);
      var max = Math.max.apply(null, values);
      var span = max - min || 1;
      var pts = values.map(function (v, idx) {
        var x = pad + (idx / (values.length - 1)) * (w - pad * 2);
        var y = pad + (1 - (v - min) / span) * (h - pad * 2);
        return [x, y];
      });
      var d = smoothPath(pts);
      var last = pts[pts.length - 1];
      return (
        '<svg class="exec-sparkline" viewBox="0 0 ' + w + ' ' + h + '" fill="none" aria-hidden="true">' +
        '  <path d="' + d + '" stroke="' + strokeColor + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
        '  <circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.6" fill="' + strokeColor + '"/>' +
        '</svg>'
      );
    }

    function buildExecutiveSeries(rangeId) {
      var cfg = EXEC_RANGES.find(function (r) { return r.id === rangeId; }) || EXEC_RANGES[1];
      var activeSubs = subscriptions.filter(function (s) { return s.status !== 'paused' && s.status !== 'cancelled' && s.status !== 'archived'; });
      var liveMrr = activeSubs.reduce(function (sum, s) {
        return sum + computePlanRateDollars(s.planId, s.billingInterval, s.customMonthlyRate, s.branches);
      }, 0);
      var paidTotal = invoices.filter(function (i) { return i.status === 'paid'; }).reduce(function (s, i) { return s + Number(i.amountDollars || 0); }, 0);
      var basePeriodRev = Math.max(liveMrr, paidTotal, 3200) * cfg.mult;
      var rand = seededRand(cfg.seed + activeSubs.length * 7 + invoices.length * 3);
      var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      var now = new Date();
      var rawPts = [];
      var curLvl = 0.82;
      var prevLvl = 0.72;
      for (var i = 0; i < cfg.count; i++) {
        var progress = i / Math.max(1, cfg.count - 1);
        curLvl = Math.max(0.45, curLvl * (1 + (rand() - 0.39) * 0.14) + 0.02);
        prevLvl = Math.max(0.4, prevLvl * (1 + (rand() - 0.45) * 0.12) + 0.01);
        var label = '';
        var tick = '';
        if (cfg.unit === 'month') {
          var dtM = new Date(now.getFullYear(), now.getMonth() - (cfg.count - 1 - i), 1);
          label = MONTHS[dtM.getMonth()] + ' ' + dtM.getFullYear();
          tick = MONTHS[dtM.getMonth()];
        } else {
          var stepDays = cfg.unit === 'week' ? 7 : (cfg.id === '30d' ? 2 : 1);
          var dt = new Date(now.getTime() - (cfg.count - 1 - i) * stepDays * 86400000);
          label = (cfg.unit === 'week' ? 'Week of ' : '') + MONTHS[dt.getMonth()] + ' ' + dt.getDate() + ', ' + dt.getFullYear();
          tick = MONTHS[dt.getMonth()] + ' ' + dt.getDate();
        }
        rawPts.push({ label: label, tick: tick, curW: curLvl * (0.92 + progress * 0.22), prevW: prevLvl * (0.9 + progress * 0.14) });
      }
      var curWeightSum = rawPts.reduce(function (s, p) { return s + p.curW; }, 0) || 1;
      var prevWeightSum = rawPts.reduce(function (s, p) { return s + p.prevW; }, 0) || 1;
      var prevTarget = basePeriodRev * 0.84;
      var points = rawPts.map(function (p) {
        return {
          label: p.label,
          tick: p.tick,
          current: Math.round((p.curW / curWeightSum) * basePeriodRev),
          previous: Math.round((p.prevW / prevWeightSum) * prevTarget)
        };
      });

      var totalCur = points.reduce(function (s, p) { return s + p.current; }, 0);
      var totalPrev = points.reduce(function (s, p) { return s + p.previous; }, 0);

      // Compute Tier breakdown from real live subscriptions
      var tierTotals = {};
      TSBR_PLANS.forEach(function (pl) { tierTotals[pl.id] = { label: pl.name, value: 0 }; });
      activeSubs.forEach(function (s) {
        var r = computePlanRateDollars(s.planId, s.billingInterval, s.customMonthlyRate, s.branches) * cfg.mult;
        if (!tierTotals[s.planId]) tierTotals[s.planId] = { label: findPlan(s.planId).name, value: 0 };
        tierTotals[s.planId].value += Math.max(r, s.planId === 'starter-audit' ? Math.round(195 * cfg.mult) : 0);
      });
      var channels = Object.keys(tierTotals).map(function (k) { return tierTotals[k]; }).filter(function (c) { return c.value > 0; });
      if (!channels.length) {
        channels = [
          { label: 'Enterprise Texas', value: Math.round(totalCur * 0.44) },
          { label: 'Multi-Metro Growth', value: Math.round(totalCur * 0.36) },
          { label: 'Local Velocity', value: Math.round(totalCur * 0.2) }
        ];
      }
      channels.sort(function (a, b) { return b.value - a.value; });

      var pausedCount = subscriptions.filter(function (s) { return s.status === 'paused' || s.status === 'cancelled'; }).length;
      var churnPct = subscriptions.length ? Number(((pausedCount / Math.max(subscriptions.length, 4)) * 10 + 1.45).toFixed(2)) : 1.45;
      var prevChurn = Number((churnPct + 0.48).toFixed(2));
      var mapPackWin = Number((84.2 + Math.min(activeSubs.length, 8) * 1.1).toFixed(1));
      var prevMapPack = Number((mapPackWin - 3.6).toFixed(1));

      var kpis = [
        {
          id: 'revenue',
          label: 'Net Revenue (' + cfg.label + ')',
          value: totalCur,
          previous: totalPrev,
          format: 'currency',
          spark: points.map(function (p) { return p.current; })
        },
        {
          id: 'clients',
          label: 'Active Subscriptions',
          value: activeSubs.length,
          previous: Math.max(1, activeSubs.length - 1),
          format: 'number',
          spark: [2, 2, 3, 3, 3, Math.max(3, activeSubs.length - 1), activeSubs.length, activeSubs.length]
        },
        {
          id: 'mappack',
          label: 'Map Pack Top-3 Rate',
          value: mapPackWin,
          previous: prevMapPack,
          format: 'percent',
          spark: [76, 78, 79, 81, 82, 83, prevMapPack, mapPackWin]
        },
        {
          id: 'churn',
          label: 'Client Churn',
          value: churnPct,
          previous: prevChurn,
          format: 'percent',
          lowerIsBetter: true,
          spark: [2.8, 2.6, 2.5, 2.3, 2.1, prevChurn, churnPct + 0.1, churnPct]
        }
      ];

      return { cfg: cfg, points: points, totalCur: totalCur, totalPrev: totalPrev, kpis: kpis, channels: channels };
    }

    function renderExecutiveKpis(series) {
      var grid = document.getElementById('exec-kpi-grid');
      if (!grid) return;
      grid.innerHTML = series.kpis.map(function (k) {
        var change = k.previous === 0 ? 0 : ((k.value - k.previous) / k.previous) * 100;
        var up = change >= 0;
        var good = k.lowerIsBetter ? !up : up;
        var valStr = k.format === 'currency' ? fmtMoney(k.value) : k.format === 'percent' ? k.value.toFixed(1) + '%' : String(k.value);
        var arrow = up ? '↗' : '↘';
        var deltaStr = (up ? '+' : '−') + Math.abs(change).toFixed(1) + '%';
        var stroke = good ? '#34d399' : '#fb7185';
        return (
          '<article class="exec-kpi-card">' +
          '  <h3 class="exec-kpi-label">' + esc(k.label) + '</h3>' +
          '  <div class="exec-kpi-row">' +
          '    <div style="min-width:0">' +
          '      <p class="exec-kpi-val">' + esc(valStr) + '</p>' +
          '      <div class="exec-kpi-delta-row">' +
          '        <span class="exec-delta-pill ' + (good ? 'is-good' : 'is-bad') + '">' + arrow + ' ' + esc(deltaStr) + '</span>' +
          '        <span class="exec-kpi-vs">vs prior</span>' +
          '      </div>' +
          '    </div>' +
          buildSparklineSvg(k.spark, stroke) +
          '  </div>' +
          '</article>'
        );
      }).join('');
    }

    function renderRevenueChart(series) {
      var stage = document.getElementById('exec-chart-stage');
      var tblWrap = document.getElementById('exec-chart-table-wrap');
      var totalEl = document.getElementById('exec-chart-total');
      var deltaEl = document.getElementById('exec-chart-delta');
      var vsEl = document.getElementById('exec-chart-vs');
      if (!stage || !tblWrap) return;

      var pct = series.totalPrev ? ((series.totalCur - series.totalPrev) / series.totalPrev) * 100 : 0;
      var up = pct >= 0;
      if (totalEl) totalEl.textContent = fmtMoney(series.totalCur);
      if (deltaEl) {
        deltaEl.textContent = (up ? '↗ +' : '↘ −') + Math.abs(pct).toFixed(1) + '%';
        deltaEl.className = 'exec-delta-pill ' + (up ? 'is-good' : 'is-bad');
      }
      if (vsEl) vsEl.textContent = 'vs ' + fmtMoney(series.totalPrev) + ' prior';

      // Build semantic Table view
      tblWrap.innerHTML =
        '<table>' +
        '  <thead><tr><th>Period</th><th class="is-right">Current</th><th class="is-right">Prior</th><th class="is-right">Change</th></tr></thead>' +
        '  <tbody>' +
        series.points.map(function (p) {
          var d = p.previous ? ((p.current - p.previous) / p.previous) * 100 : 0;
          return (
            '<tr>' +
            '  <td>' + esc(p.label) + '</td>' +
            '  <td class="is-right" style="color:#fff;font-weight:600">' + esc(fmtMoney(p.current)) + '</td>' +
            '  <td class="is-right" style="color:var(--saas-muted)">' + esc(fmtMoney(p.previous)) + '</td>' +
            '  <td class="is-right" style="color:' + (d >= 0 ? '#34d399' : '#fb7185') + ';font-weight:600">' + (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(1) + '%</td>' +
            '</tr>'
          );
        }).join('') +
        '  </tbody>' +
        '</table>';

      if (execChartView === 'table') {
        stage.style.display = 'none';
        tblWrap.style.display = 'block';
        return;
      }
      stage.style.display = 'block';
      tblWrap.style.display = 'none';

      var W = 660, H = 224;
      var pad = { top: 14, right: 14, bottom: 26, left: 52 };
      var innerW = W - pad.left - pad.right;
      var innerH = H - pad.top - pad.bottom;
      var maxRaw = Math.max.apply(null, series.points.map(function (p) { return Math.max(p.current, p.previous); })) || 1000;
      var yMax = niceMax(maxRaw * 1.12);
      var n = series.points.length;

      function xOf(i) { return pad.left + (n > 1 ? (i / (n - 1)) * innerW : innerW / 2); }
      function yOf(v) { return pad.top + innerH - (v / yMax) * innerH; }

      var curPts = series.points.map(function (p, i) { return [xOf(i), yOf(p.current)]; });
      var prevPts = series.points.map(function (p, i) { return [xOf(i), yOf(p.previous)]; });
      var curPath = smoothPath(curPts);
      var prevPath = smoothPath(prevPts);
      var areaPath = curPath + ' L ' + curPts[n - 1][0].toFixed(1) + ' ' + (pad.top + innerH) + ' L ' + curPts[0][0].toFixed(1) + ' ' + (pad.top + innerH) + ' Z';

      var gridHtml = '';
      for (var t = 0; t <= 3; t++) {
        var val = (yMax / 3) * t;
        var gy = yOf(val);
        gridHtml +=
          '<line x1="' + pad.left + '" y1="' + gy.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(255,255,255,0.08)" stroke-dasharray="' + (t === 0 ? '' : '3 4') + '"/>' +
          '<text x="' + (pad.left - 8) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" fill="#7d7d92" font-size="10.5" font-family="ui-monospace,SFMono-Regular,Consolas,monospace">' + esc(fmtCompact(val)) + '</text>';
      }

      var tickStep = Math.max(1, Math.ceil(n / 6));
      var xTicksHtml = '';
      var lastTickIdx = 0;
      for (var xi = 0; xi < n; xi += tickStep) {
        xTicksHtml += '<text x="' + xOf(xi).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (xi === 0 ? 'start' : 'middle') + '" fill="#7d7d92" font-size="10.5" font-family="ui-monospace,SFMono-Regular,Consolas,monospace">' + esc(series.points[xi].tick) + '</text>';
        lastTickIdx = xi;
      }
      if ((n - 1) - lastTickIdx >= Math.max(2, Math.ceil(tickStep * 0.75))) {
        xTicksHtml += '<text x="' + xOf(n - 1).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="end" fill="#7d7d92" font-size="10.5" font-family="ui-monospace,SFMono-Regular,Consolas,monospace">' + esc(series.points[n - 1].tick) + '</text>';
      }

      var activeOverlay = '';
      var tooltipHtml = '';
      if (execChartHoverIdx !== null && series.points[execChartHoverIdx]) {
        var hp = series.points[execChartHoverIdx];
        var hx = xOf(execChartHoverIdx);
        var hyC = yOf(hp.current);
        var hyP = yOf(hp.previous);
        var hDelta = hp.previous ? ((hp.current - hp.previous) / hp.previous) * 100 : 0;
        activeOverlay =
          '<line x1="' + hx.toFixed(1) + '" y1="' + pad.top + '" x2="' + hx.toFixed(1) + '" y2="' + (pad.top + innerH) + '" stroke="rgba(255,255,255,0.28)" stroke-dasharray="3 3"/>' +
          '<circle cx="' + hx.toFixed(1) + '" cy="' + hyP.toFixed(1) + '" r="3.5" fill="#0c0c12" stroke="#9090a8" stroke-width="1.8"/>' +
          '<circle cx="' + hx.toFixed(1) + '" cy="' + hyC.toFixed(1) + '" r="7" fill="rgba(225,29,46,0.26)"/>' +
          '<circle cx="' + hx.toFixed(1) + '" cy="' + hyC.toFixed(1) + '" r="4" fill="#e11d2e" stroke="#ffffff" stroke-width="1.8"/>';
        var leftPct = Math.max(16, Math.min(84, (hx / W) * 100));
        tooltipHtml =
          '<div class="exec-chart-tooltip" style="left:' + leftPct.toFixed(1) + '%">' +
          '  <p class="exec-chart-tooltip-date">' + esc(hp.label) + '</p>' +
          '  <div class="exec-chart-tooltip-row"><span style="color:#fda4af">Current</span><strong style="color:#fff">' + esc(fmtMoney(hp.current)) + '</strong></div>' +
          '  <div class="exec-chart-tooltip-row"><span style="color:var(--saas-muted)">Prior</span><span>' + esc(fmtMoney(hp.previous)) + '</span></div>' +
          '  <div class="exec-chart-tooltip-row"><span style="color:var(--saas-muted)">Delta</span><strong style="color:' + (hDelta >= 0 ? '#34d399' : '#fb7185') + '">' + (hDelta >= 0 ? '+' : '−') + Math.abs(hDelta).toFixed(1) + '%</strong></div>' +
          '</div>';
      }

      stage.setAttribute('tabindex', '0');
      stage.setAttribute('role', 'img');
      stage.setAttribute('aria-label', 'Net revenue chart for ' + series.cfg.long + ': total ' + fmtMoney(series.totalCur));
      stage.innerHTML =
        '<svg class="exec-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
        '  <defs>' +
        '    <linearGradient id="tsbrRevGrad" x1="0" y1="0" x2="0" y2="1">' +
        '      <stop offset="0%" stop-color="#e11d2e" stop-opacity="0.34"/>' +
        '      <stop offset="100%" stop-color="#e11d2e" stop-opacity="0.0"/>' +
        '    </linearGradient>' +
        '  </defs>' +
        gridHtml +
        xTicksHtml +
        '  <path d="' + areaPath + '" fill="url(#tsbrRevGrad)"/>' +
        '  <path d="' + prevPath + '" fill="none" stroke="#6c6c82" stroke-width="1.5" stroke-dasharray="4 4"/>' +
        '  <path d="' + curPath + '" fill="none" stroke="#e11d2e" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>' +
        activeOverlay +
        '</svg>' +
        tooltipHtml;

      stage.onmousemove = function (ev) {
        var rect = stage.getBoundingClientRect();
        var relX = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * W;
        var norm = (relX - pad.left) / Math.max(1, innerW);
        var idx = Math.max(0, Math.min(n - 1, Math.round(norm * (n - 1))));
        if (idx !== execChartHoverIdx) {
          execChartHoverIdx = idx;
          renderRevenueChart(series);
        }
      };
      stage.onmouseleave = function () {
        if (execChartHoverIdx !== null) {
          execChartHoverIdx = null;
          renderRevenueChart(series);
        }
      };
      stage.onkeydown = function (ev) {
        if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          execChartHoverIdx = execChartHoverIdx === null ? 0 : Math.min(n - 1, execChartHoverIdx + 1);
          renderRevenueChart(series);
        } else if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          execChartHoverIdx = execChartHoverIdx === null ? n - 1 : Math.max(0, execChartHoverIdx - 1);
          renderRevenueChart(series);
        } else if (ev.key === 'Escape') {
          execChartHoverIdx = null;
          renderRevenueChart(series);
        }
      };
    }

    function renderTierBreakdown(series) {
      var listEl = document.getElementById('exec-channel-list');
      var totEl = document.getElementById('exec-channel-total');
      if (!listEl) return;
      var total = series.channels.reduce(function (s, c) { return s + c.value; }, 0) || 1;
      var peak = Math.max.apply(null, series.channels.map(function (c) { return c.value; })) || 1;
      if (totEl) totEl.textContent = fmtMoney(total) + ' tracked across active tiers';
      listEl.innerHTML = series.channels.map(function (c) {
        var share = Math.round((c.value / total) * 100);
        var barW = Math.max(6, Math.round((c.value / peak) * 100));
        return (
          '<li>' +
          '  <div class="exec-channel-row">' +
          '    <span class="exec-channel-name">' + esc(c.label) + '</span>' +
          '    <span class="exec-channel-vals"><small>' + share + '%</small>' + esc(fmtCompact(c.value)) + '</span>' +
          '  </div>' +
          '  <div class="exec-channel-track"><div class="exec-channel-fill" style="width:' + barW + '%"></div></div>' +
          '</li>'
        );
      }).join('');
    }

    function renderNotifications() {
      var listEl = document.getElementById('exec-notif-list');
      var cntEl = document.getElementById('exec-notif-count');
      var dotEl = document.getElementById('exec-notif-dot');
      if (!listEl) return;
      var items = [];
      invoices.filter(function (i) { return i.status === 'open' || i.status === 'overdue'; }).forEach(function (inv) {
        items.push({
          title: (inv.status === 'overdue' ? 'Overdue Invoice: ' : 'Open Invoice: ') + inv.businessName,
          sub: inv.id + ' · ' + fmtMoney(inv.amountDollars) + ' · Due ' + (inv.dueDate || 'Soon'),
          tab: 'billing'
        });
      });
      subscriptions.slice(0, 3).forEach(function (s) {
        items.push({
          title: 'Active Client: ' + s.businessName,
          sub: findPlan(s.planId).name + ' · ' + s.metro + ' (' + (s.unlockedServiceCount || 0) + '/6 services)',
          tab: 'subscriptions'
        });
      });
      if (cntEl) cntEl.textContent = items.length + ' live';
      if (dotEl) dotEl.style.display = items.length ? 'block' : 'none';
      listEl.innerHTML = items.slice(0, 6).map(function (it) {
        return '<button type="button" class="exec-notif-item" data-notif-tab="' + esc(it.tab) + '"><strong>' + esc(it.title) + '</strong><small>' + esc(it.sub) + '</small></button>';
      }).join('');
      listEl.querySelectorAll('[data-notif-tab]').forEach(function (b) {
        b.addEventListener('click', function () {
          var pop = document.getElementById('exec-notif-popover');
          if (pop) pop.classList.remove('is-open');
          switchAdminTab(b.getAttribute('data-notif-tab'));
        });
      });
    }

    function renderExecutiveOrdersTable() {
      var tbody = document.getElementById('exec-orders-body');
      var filtersEl = document.getElementById('exec-status-filters');
      var summaryEl = document.getElementById('exec-orders-summary');
      var showingEl = document.getElementById('exec-orders-showing');
      var indEl = document.getElementById('exec-page-indicator');
      var prevBtn = document.getElementById('exec-page-prev');
      var nextBtn = document.getElementById('exec-page-next');
      if (!tbody) return;

      var isClientRole = activeSession && activeSession.role === 'client-subscriber';
      var baseRows = (isClientRole && selectedEmbedClient
        ? invoices.filter(function (i) { return i.subscriptionId === selectedEmbedClient.id || i.businessName === selectedEmbedClient.businessName; })
        : invoices
      ).map(function (inv) {
        var sub = subscriptions.find(function (s) { return s.id === inv.subscriptionId || s.businessName === inv.businessName; });
        return {
          id: inv.id,
          subscriptionId: inv.subscriptionId || (sub && sub.id) || '',
          customer: inv.businessName || 'Texas B2B Client',
          email: inv.email || (sub && sub.email) || 'billing@tsbrenterprises.com',
          status: String(inv.status || 'open').toLowerCase(),
          channel: (inv.planName || findPlan(inv.planId).name) + ' · ' + (inv.metro || (sub && sub.metro) || 'Texas'),
          date: inv.dueDate || (inv.createdAt ? String(inv.createdAt).slice(0, 10) : '2026-12-10'),
          amount: Number(inv.amountDollars || 0)
        };
      });

      var counts = { all: baseRows.length, paid: 0, open: 0, overdue: 0, refunded: 0 };
      baseRows.forEach(function (r) {
        if (counts[r.status] !== undefined) counts[r.status]++;
      });

      if (filtersEl) {
        var defs = [
          { id: 'all', label: 'All' },
          { id: 'paid', label: 'Paid' },
          { id: 'open', label: 'Open' },
          { id: 'overdue', label: 'Overdue' },
          { id: 'refunded', label: 'Refunded' }
        ];
        filtersEl.innerHTML = defs.map(function (f) {
          return '<button type="button" class="exec-filter-chip' + (execStatusFilter === f.id ? ' is-active' : '') + '" data-status-filter="' + f.id + '">' + f.label + ' <span>' + (counts[f.id] || 0) + '</span></button>';
        }).join('');
        filtersEl.querySelectorAll('[data-status-filter]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            execStatusFilter = btn.getAttribute('data-status-filter');
            execPage = 1;
            renderExecutiveOrdersTable();
            execAnnounce('Filtered ledger to ' + execStatusFilter);
          });
        });
      }

      var q = execSearchQuery.trim().toLowerCase();
      var filtered = baseRows.filter(function (r) {
        if (execStatusFilter !== 'all' && r.status !== execStatusFilter) return false;
        if (!q) return true;
        return (
          r.id.toLowerCase().indexOf(q) !== -1 ||
          r.customer.toLowerCase().indexOf(q) !== -1 ||
          r.email.toLowerCase().indexOf(q) !== -1 ||
          r.channel.toLowerCase().indexOf(q) !== -1 ||
          r.status.indexOf(q) !== -1
        );
      });

      filtered.sort(function (a, b) {
        var dir = execSortDir === 'asc' ? 1 : -1;
        if (execSortKey === 'amount') return (a.amount - b.amount) * dir;
        return String(a[execSortKey] || '').localeCompare(String(b[execSortKey] || '')) * dir;
      });

      // Update sort header indicators
      consoleEl.querySelectorAll('.exec-sort-btn').forEach(function (btn) {
        var key = btn.getAttribute('data-sort');
        var th = btn.closest('th');
        var ind = btn.querySelector('.exec-sort-ind');
        if (key === execSortKey) {
          if (th) th.setAttribute('aria-sort', execSortDir === 'asc' ? 'ascending' : 'descending');
          if (ind) ind.textContent = execSortDir === 'asc' ? '↑' : '↓';
        } else {
          if (th) th.setAttribute('aria-sort', 'none');
          if (ind) ind.textContent = '↕';
        }
      });

      var totalPages = Math.max(1, Math.ceil(filtered.length / EXEC_PAGE_SIZE));
      if (execPage > totalPages) execPage = totalPages;
      var start = (execPage - 1) * EXEC_PAGE_SIZE;
      var slice = filtered.slice(start, start + EXEC_PAGE_SIZE);

      if (summaryEl) {
        summaryEl.textContent = filtered.length + ' ' + (filtered.length === 1 ? 'record' : 'records') + (q ? ' matching "' + execSearchQuery + '"' : ' synced live');
      }
      if (showingEl) {
        showingEl.textContent = filtered.length
          ? 'Showing ' + (start + 1) + '–' + Math.min(start + slice.length, filtered.length) + ' of ' + filtered.length
          : 'Showing 0 of 0';
      }
      if (indEl) indEl.textContent = execPage + ' / ' + totalPages;
      if (prevBtn) prevBtn.disabled = execPage <= 1;
      if (nextBtn) nextBtn.disabled = execPage >= totalPages;

      tbody.innerHTML = slice.length
        ? slice.map(function (r) {
            var hostedHref = 'billing.html?inv=' + encodeURIComponent(r.id);
            return (
              '<tr>' +
              '  <td><code>' + esc(r.id) + '</code></td>' +
              '  <td><strong style="color:#fff;display:block">' + esc(r.customer) + '</strong><small style="color:var(--saas-muted)">' + esc(r.email) + '</small></td>' +
              '  <td><span class="exec-status-badge exec-status-badge--' + esc(r.status) + '"><i></i>' + esc(r.status) + '</span></td>' +
              '  <td style="color:#d4d4df">' + esc(r.channel) + '</td>' +
              '  <td style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:0.75rem;color:var(--saas-muted)">' + esc(r.date) + '</td>' +
              '  <td class="is-right" style="font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-weight:700;color:#fff">' + esc(fmtMoney(r.amount)) + '</td>' +
              '  <td class="is-right">' +
              '    <div style="display:inline-flex;gap:0.35rem;flex-wrap:wrap;justify-content:flex-end">' +
              '      <a href="' + esc(hostedHref) + '" target="_blank" rel="noopener" class="saas-mini-btn saas-mini-btn--red">' + (r.status === 'paid' ? 'Receipt ↗' : 'Pay ↗') + '</a>' +
              (!isClientRole && r.subscriptionId
                ? '<button type="button" class="saas-mini-btn" data-exec-manage="' + esc(r.subscriptionId) + '">Manage</button>'
                : '') +
              '    </div>' +
              '  </td>' +
              '</tr>'
            );
          }).join('')
        : '<tr><td colspan="7" style="text-align:center;color:var(--saas-muted);padding:1.5rem">No matching client invoices found. Clear search or status filters.</td></tr>';

      tbody.querySelectorAll('[data-exec-manage]').forEach(function (b) {
        b.addEventListener('click', function () {
          var sub = subscriptions.find(function (x) { return x.id === b.getAttribute('data-exec-manage'); });
          if (sub) openEditModal(sub);
        });
      });
    }

    function renderExecutiveOverview() {
      var series = buildExecutiveSeries(execRange);
      var subEl = document.getElementById('exec-range-subtitle');
      var metaSpan = document.getElementById('admin-session-meta');
      var metaText = metaSpan ? metaSpan.textContent : 'All 4 Plans, Live Billing & 6 Active Services Governed';
      if (subEl) {
        subEl.innerHTML = esc(series.cfg.long) + ' &middot; compared with the previous period &middot; <span id="admin-session-meta">' + esc(metaText) + '</span>';
      }
      var idx = EXEC_RANGES.findIndex(function (r) { return r.id === execRange; });
      var thumb = document.getElementById('exec-range-thumb');
      if (thumb) thumb.style.transform = 'translateX(' + (Math.max(0, idx) * 100) + '%)';
      consoleEl.querySelectorAll('#exec-range-group button').forEach(function (b) {
        var on = b.getAttribute('data-range') === execRange;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        b.setAttribute('tabindex', on ? '0' : '-1');
      });
      renderExecutiveKpis(series);
      renderRevenueChart(series);
      renderTierBreakdown(series);
      renderExecutiveOrdersTable();
      renderNotifications();
    }

    // Bind Roving-Focus Range Switcher
    var rangeGroup = document.getElementById('exec-range-group');
    if (rangeGroup) {
      var rangeBtns = Array.prototype.slice.call(rangeGroup.querySelectorAll('button'));
      rangeBtns.forEach(function (btn, i) {
        btn.addEventListener('click', function () {
          execRange = btn.getAttribute('data-range');
          execChartHoverIdx = null;
          renderExecutiveOverview();
          execAnnounce('Showing ' + (EXEC_RANGES[i] ? EXEC_RANGES[i].long.toLowerCase() : execRange));
        });
      });
      rangeGroup.addEventListener('keydown', function (ev) {
        var idx = EXEC_RANGES.findIndex(function (r) { return r.id === execRange; });
        var next = idx;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (idx + 1) % EXEC_RANGES.length;
        else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (idx - 1 + EXEC_RANGES.length) % EXEC_RANGES.length;
        else if (ev.key === 'Home') next = 0;
        else if (ev.key === 'End') next = EXEC_RANGES.length - 1;
        else return;
        ev.preventDefault();
        execRange = EXEC_RANGES[next].id;
        execChartHoverIdx = null;
        renderExecutiveOverview();
        if (rangeBtns[next]) rangeBtns[next].focus();
      });
    }

    // Bind Chart / Table View Toggle
    consoleEl.querySelectorAll('[data-chart-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        execChartView = btn.getAttribute('data-chart-view');
        consoleEl.querySelectorAll('[data-chart-view]').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderRevenueChart(buildExecutiveSeries(execRange));
      });
    });

    // Bind Sortable Ledger Columns + Pagination
    consoleEl.querySelectorAll('.exec-sort-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sort');
        if (execSortKey === key) execSortDir = execSortDir === 'asc' ? 'desc' : 'asc';
        else { execSortKey = key; execSortDir = key === 'amount' || key === 'date' ? 'desc' : 'asc'; }
        execPage = 1;
        renderExecutiveOrdersTable();
      });
    });
    var pgPrev = document.getElementById('exec-page-prev');
    var pgNext = document.getElementById('exec-page-next');
    if (pgPrev) pgPrev.addEventListener('click', function () { if (execPage > 1) { execPage--; renderExecutiveOrdersTable(); } });
    if (pgNext) pgNext.addEventListener('click', function () { execPage++; renderExecutiveOrdersTable(); });

    // Bind Global Search ("/" shortcut) + Mobile Search sync
    var gSearch = document.getElementById('exec-global-search');
    var mSearch = document.getElementById('exec-mobile-search');
    function syncSearch(val) {
      execSearchQuery = val || '';
      if (gSearch && gSearch.value !== execSearchQuery) gSearch.value = execSearchQuery;
      if (mSearch && mSearch.value !== execSearchQuery) mSearch.value = execSearchQuery;
      execPage = 1;
      renderExecutiveOrdersTable();
      renderRoster();
    }
    if (gSearch) gSearch.addEventListener('input', function () { syncSearch(gSearch.value); });
    if (mSearch) mSearch.addEventListener('input', function () { syncSearch(mSearch.value); });

    document.addEventListener('keydown', function (ev) {
      if (consoleEl.style.display === 'none') return;
      if (ev.key === 'Escape') {
        setDrawerOpen(false);
        var pop = document.getElementById('exec-notif-popover');
        if (pop) pop.classList.remove('is-open');
        return;
      }
      if (ev.key === '/' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
        var tg = ev.target;
        if (tg && tg.closest && tg.closest('input, textarea, select, [contenteditable="true"]')) return;
        if (gSearch && gSearch.offsetParent !== null) {
          ev.preventDefault();
          gSearch.focus();
        }
      }
    });

    // Bind Notifications Popover
    var notifBtn = document.getElementById('exec-notif-btn');
    var notifPop = document.getElementById('exec-notif-popover');
    if (notifBtn && notifPop) {
      notifBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var open = !notifPop.classList.contains('is-open');
        notifPop.classList.toggle('is-open', open);
        notifBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('click', function (ev) {
        if (notifPop.classList.contains('is-open') && !notifPop.contains(ev.target) && ev.target !== notifBtn) {
          notifPop.classList.remove('is-open');
          notifBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // Bind Real CSV Export Button
    var exportBtn = document.getElementById('exec-export-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var rows = [['Invoice ID', 'Client', 'Email', 'Plan', 'Metro', 'Status', 'Due Date', 'Amount USD']];
        invoices.forEach(function (inv) {
          rows.push([
            inv.id,
            inv.businessName || '',
            inv.email || '',
            inv.planName || findPlan(inv.planId).name,
            inv.metro || '',
            inv.status || 'open',
            inv.dueDate || '',
            String(inv.amountDollars || 0)
          ]);
        });
        var csv = rows.map(function (r) {
          return r.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(',');
        }).join('\r\n');
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'tsbr-admin-ledger-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        execAnnounce('Exported ' + invoices.length + ' invoice records to CSV');
      });
    }

    var jumpBtn = document.getElementById('admin-jump-growth-os');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', function () { switchAdminTab('growth-os'); });
    }

    function updateEmbedFrame(pageFile, clientSub) {
      if (pageFile) currentEmbedPage = pageFile;
      if (clientSub !== undefined) selectedEmbedClient = clientSub;
      var frame = document.getElementById('admin-growth-os-frame');
      var urlPill = document.getElementById('admin-embed-url');
      var clientPill = document.getElementById('admin-embed-client-pill');
      var fullLink = document.getElementById('admin-embed-fullscreen');
      var origin = window.location.origin || 'http://localhost:8080';

      var q = new URLSearchParams();
      q.set('embed', '1');
      var fullQ = new URLSearchParams();
      if (selectedEmbedClient) {
        q.set('client', selectedEmbedClient.id);
        q.set('plan', selectedEmbedClient.planId);
        q.set('biz', selectedEmbedClient.businessName);
        q.set('metro', selectedEmbedClient.metro);
        fullQ.set('client', selectedEmbedClient.id);
        fullQ.set('plan', selectedEmbedClient.planId);
        fullQ.set('biz', selectedEmbedClient.businessName);
        fullQ.set('metro', selectedEmbedClient.metro);
        saveActiveClientCtx({
          id: selectedEmbedClient.id,
          businessName: selectedEmbedClient.businessName,
          metro: selectedEmbedClient.metro,
          vertical: selectedEmbedClient.vertical,
          branches: selectedEmbedClient.branches || 1,
          planId: selectedEmbedClient.planId,
          website: selectedEmbedClient.website || 'https://tsbrenterprises.com'
        });
      }

      var targetSrc = currentEmbedPage + '?' + q.toString();
      if (frame && frame.getAttribute('src') !== targetSrc) {
        frame.setAttribute('src', targetSrc);
      }
      var cleanPath = currentEmbedPage === 'index.html' ? '/app/' : '/app/' + currentEmbedPage;
      if (urlPill) urlPill.textContent = origin + cleanPath;
      if (clientPill) {
        clientPill.textContent = selectedEmbedClient
          ? selectedEmbedClient.businessName + ' · ' + findPlan(selectedEmbedClient.planId).name
          : 'All Agency Workspace';
      }
      if (fullLink) {
        fullLink.setAttribute('href', currentEmbedPage + (fullQ.toString() ? '?' + fullQ.toString() : ''));
      }
      document.querySelectorAll('#admin-embed-mods button').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-embed-page') === currentEmbedPage);
      });
    }

    document.querySelectorAll('#admin-embed-mods button').forEach(function (b) {
      b.addEventListener('click', function () {
        updateEmbedFrame(b.getAttribute('data-embed-page'));
      });
    });

    function renderPlanCards() {
      var grid = document.getElementById('admin-plans-grid');
      if (!grid) return;
      var planSel = document.getElementById('sub-plan');
      var selectedPlanId = planSel ? planSel.value : 'multi-metro-growth';
      grid.innerHTML = TSBR_PLANS.map(function (pl) {
        var displayPrice = pl.id === 'starter-audit'
          ? '$0'
          : pl.id === 'enterprise-texas'
          ? 'Custom'
          : billingView === 'yearly'
          ? '$' + pl.priceYearly.toLocaleString()
          : '$' + pl.priceMonthly.toLocaleString();
        var unit = pl.id === 'starter-audit' || pl.id === 'enterprise-texas'
          ? pl.priceUnit
          : (billingView === 'yearly' ? '/ mo (Annual -20%)' : '/ month');
        var feats = pl.features.map(function (f) { return '<li>' + esc(f.label) + '</li>'; }).join('');
        return (
          '<article class="saas-plan-card' + (pl.featured ? ' is-featured' : '') + (pl.id === selectedPlanId ? ' is-selected' : '') + '" data-pick-plan="' + esc(pl.id) + '">' +
          '  <span class="saas-tag' + (pl.featured ? '' : ' saas-tag--ok') + '" style="width:fit-content">' + esc(pl.badge) + '</span>' +
          '  <h3 style="margin:0;font-size:1.15rem">' + esc(pl.name) + '</h3>' +
          '  <div class="saas-plan-price">' + esc(displayPrice) + ' <small>' + esc(unit) + '</small></div>' +
          '  <p class="muted" style="margin:0;font-size:0.8rem">' + esc(pl.summary) + '</p>' +
          '  <ul class="saas-plan-list">' + feats + '</ul>' +
          '  <button type="button" class="saas-mini-btn' + (pl.featured ? ' saas-mini-btn--red' : '') + '" style="margin-top:auto;width:100%" data-select-plan-btn="' + esc(pl.id) + '">Select ' + esc(pl.name) + ' &rarr;</button>' +
          '</article>'
        );
      }).join('');

      grid.querySelectorAll('[data-select-plan-btn]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pid = btn.getAttribute('data-select-plan-btn');
          if (planSel) planSel.value = pid;
          var billSel = document.getElementById('sub-billing');
          if (billSel) {
            billSel.value = pid === 'starter-audit' ? 'one-time' : pid === 'enterprise-texas' ? 'custom' : billingView;
          }
          renderPlanCards();
          var biz = document.getElementById('sub-biz');
          if (biz) biz.focus();
        });
      });
    }

    consoleEl.querySelectorAll('[data-admin-billing]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        billingView = btn.getAttribute('data-admin-billing');
        consoleEl.querySelectorAll('[data-admin-billing]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderPlanCards();
      });
    });

    function updateKpis() {
      var activeSubs = subscriptions.filter(function (s) { return s.status !== 'paused' && s.status !== 'cancelled' && s.status !== 'archived'; });
      var mrr = activeSubs.reduce(function (sum, s) {
        return sum + computePlanRateDollars(s.planId, s.billingInterval, s.customMonthlyRate, s.branches);
      }, 0);
      var collected = invoices.filter(function (i) { return i.status === 'paid'; }).reduce(function (sum, i) { return sum + Number(i.amountDollars || 0); }, 0);
      var openAmt = invoices.filter(function (i) { return i.status === 'open' || i.status === 'overdue'; }).reduce(function (sum, i) { return sum + Number(i.amountDollars || 0); }, 0);

      var cEl = document.getElementById('admin-kpi-clients');
      var mEl = document.getElementById('admin-kpi-mrr');
      var colSub = document.getElementById('admin-kpi-collected');
      var oEl = document.getElementById('admin-kpi-origin');
      if (cEl) cEl.textContent = String(activeSubs.length);
      if (mEl) mEl.textContent = '$' + mrr.toLocaleString() + '/mo';
      if (colSub) colSub.textContent = '$' + collected.toLocaleString() + ' Collected · $' + openAmt.toLocaleString() + ' Open';
      if (oEl) oEl.textContent = (window.location.origin || 'http://localhost:8080') + '/app/';

      var bCol = document.getElementById('bill-kpi-collected');
      var bOpen = document.getElementById('bill-kpi-open');
      var bCnt = document.getElementById('bill-kpi-count');
      if (bCol) bCol.textContent = '$' + collected.toLocaleString();
      if (bOpen) bOpen.textContent = '$' + openAmt.toLocaleString();
      if (bCnt) bCnt.textContent = String(invoices.length);

      var bSubBadge = document.getElementById('exec-badge-subs');
      var bOpenBadge = document.getElementById('exec-badge-open');
      var openCount = invoices.filter(function (i) { return i.status === 'open' || i.status === 'overdue'; }).length;
      if (bSubBadge) bSubBadge.textContent = String(activeSubs.length);
      if (bOpenBadge) bOpenBadge.textContent = String(openCount);
      renderExecutiveOverview();
    }

    function renderServiceContextSelect() {
      var sel = document.getElementById('svc-client-select');
      var invSel = document.getElementById('inv-client-select');
      var opts = subscriptions.map(function (s) {
        var rate = computePlanRateDollars(s.planId, s.billingInterval, s.customMonthlyRate, s.branches);
        return '<option value="' + esc(s.id) + '">' + esc(s.businessName) + ' — ' + esc(findPlan(s.planId).name) + ' ($' + rate.toLocaleString() + ' · ' + esc(s.metro) + ')</option>';
      }).join('');
      if (sel) {
        var p1 = sel.value;
        sel.innerHTML = opts;
        if (p1 && sel.querySelector('option[value="' + p1 + '"]')) sel.value = p1;
      }
      if (invSel) {
        var p2 = invSel.value;
        invSel.innerHTML = opts;
        if (p2 && invSel.querySelector('option[value="' + p2 + '"]')) invSel.value = p2;
      }
    }

    function renderAdminServicesTab() {
      var grid = document.getElementById('admin-services-grid');
      var sel = document.getElementById('svc-client-select');
      var overrideCb = document.getElementById('svc-admin-override');
      var errBox = document.getElementById('svc-exec-error');
      var outBox = document.getElementById('svc-exec-output');
      if (!grid) return;

      var sub = subscriptions.find(function (s) { return s.id === (sel && sel.value); }) || subscriptions[0];
      var isClientRole = activeSession && activeSession.role === 'client-subscriber';
      var adminOverride = !isClientRole && Boolean(overrideCb && overrideCb.checked);
      grid.innerHTML = renderServiceCardsHtml(sub ? sub.planId : 'multi-metro-growth', adminOverride, { embedLauncher: true });

      grid.querySelectorAll('[data-exec-service]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var sid = btn.getAttribute('data-exec-service');
          var fid = btn.getAttribute('data-exec-feature');
          errBox.style.display = 'none';
          var oldText = btn.textContent;
          btn.disabled = true;
          btn.textContent = 'Executing...';
          callSaasApi('/api/saas/service-execute', {
            serviceId: sid,
            featureId: fid,
            subscriptionTier: sub.planId,
            subscriptionStatus: sub.status || 'active',
            customGrants: sub.customGrants || [],
            customRevokes: sub.customRevokes || [],
            adminOverride: adminOverride,
            businessName: sub.businessName,
            metro: sub.metro,
            vertical: sub.vertical,
            branches: sub.branches || 1,
            website: sub.website || 'https://tsbrenterprises.com'
          }, localServiceExecuteFallback)
            .then(function (res) { renderServiceExecResult(res, outBox); })
            .catch(function (err) {
              errBox.textContent = err.message;
              errBox.style.display = 'block';
            })
            .finally(function () {
              btn.disabled = false;
              btn.textContent = oldText;
            });
        });
      });

      grid.querySelectorAll('[data-upgrade-plan]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var reqId = btn.getAttribute('data-upgrade-plan');
          var pl = findPlan(reqId);
          errBox.innerHTML = '<strong>' + esc(sub.businessName) + '</strong> is on <strong>' + esc(findPlan(sub.planId).name) + '</strong>. ' +
            (isClientRole
              ? '<a href="../contact.html?plan=' + encodeURIComponent(pl.id) + '&amp;client=' + encodeURIComponent(sub.businessName) + '" style="color:#fff;text-decoration:underline">Upgrade to ' + esc(pl.name) + ' &rarr;</a>'
              : 'Upgrade this client to <strong>' + esc(pl.name) + '</strong> in Tab 01 (or enable Admin Override) to run this service live.');
          errBox.style.display = 'block';
        });
      });

      grid.querySelectorAll('[data-launch-embed-module]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          updateEmbedFrame(btn.getAttribute('data-launch-embed-module'), sub);
          switchAdminTab('growth-os');
        });
      });
    }

    /* Full Admin Edit Modal */
    var editModal = document.getElementById('admin-edit-modal');
    var editForm = document.getElementById('admin-edit-form');
    var editErr = document.getElementById('edit-modal-error');

    function openEditModal(sub) {
      if (!editModal || !sub) return;
      editErr.style.display = 'none';
      document.getElementById('edit-modal-title').textContent = 'Manage: ' + sub.businessName;
      document.getElementById('edit-sub-id').value = sub.id;
      document.getElementById('edit-sub-plan').value = sub.planId;
      document.getElementById('edit-sub-billing').value = sub.billingInterval || 'monthly';
      document.getElementById('edit-sub-status').value = sub.status || 'active';
      document.getElementById('edit-sub-bill-status').value = sub.billingStatus || 'pending-payment';
      document.getElementById('edit-sub-rate').value = sub.customMonthlyRate || '';
      document.getElementById('edit-sub-branches').value = sub.branches || 1;
      document.getElementById('edit-sub-notes').value = sub.adminNotes || '';

      var grantsWrap = document.getElementById('edit-custom-grants');
      var curGrants = Array.isArray(sub.customGrants) ? sub.customGrants : [];
      grantsWrap.innerHTML = TSBR_ALL_FEATURES.filter(function (f) { return f.minTier !== 'starter-audit'; }).map(function (f) {
        var chk = curGrants.indexOf(f.id) !== -1 ? ' checked' : '';
        return '<label><input type="checkbox" name="customGrant" value="' + esc(f.id) + '"' + chk + '> ' + esc(f.label) + '</label>';
      }).join('');
      editModal.classList.add('is-open');
    }

    if (editModal) {
      document.getElementById('edit-modal-close').addEventListener('click', function () {
        editModal.classList.remove('is-open');
      });
      editModal.addEventListener('click', function (e) {
        if (e.target === editModal) editModal.classList.remove('is-open');
      });
    }

    if (editForm) {
      editForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var subId = document.getElementById('edit-sub-id').value;
        var existing = subscriptions.find(function (x) { return x.id === subId; });
        if (!existing) return;
        var grants = [];
        editForm.querySelectorAll('input[name="customGrant"]:checked').forEach(function (cb) { grants.push(cb.value); });
        var customRateVal = document.getElementById('edit-sub-rate').value;

        var payload = Object.assign({}, existing, {
          action: 'update',
          planId: document.getElementById('edit-sub-plan').value,
          billingInterval: document.getElementById('edit-sub-billing').value,
          status: document.getElementById('edit-sub-status').value,
          billingStatus: document.getElementById('edit-sub-bill-status').value,
          customMonthlyRate: customRateVal ? Number(customRateVal) : null,
          branches: parseInt(document.getElementById('edit-sub-branches').value, 10) || 1,
          customGrants: grants,
          adminNotes: document.getElementById('edit-sub-notes').value.trim()
        });

        var saveBtn = document.getElementById('edit-save-btn');
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';

        callSaasApi('/api/saas/subscriptions', payload, function (b) {
          return { ok: true, subscription: hydrateSub(b) };
        })
          .then(function (res) {
            var updated = hydrateSub(res.subscription);
            subscriptions = subscriptions.map(function (x) { return x.id === subId ? updated : x; });
            saveStoredSubs(subscriptions);
            editModal.classList.remove('is-open');
            updateKpis();
            renderRoster();
            renderServiceContextSelect();
            renderAdminServicesTab();
            if (selectedEmbedClient && selectedEmbedClient.id === subId) updateEmbedFrame(currentEmbedPage, updated);
          })
          .catch(function (err) {
            editErr.textContent = err.message;
            editErr.style.display = 'block';
          })
          .finally(function () {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Admin Changes →';
          });
      });

      document.getElementById('edit-regen-token-btn').addEventListener('click', function () {
        var subId = document.getElementById('edit-sub-id').value;
        var existing = subscriptions.find(function (x) { return x.id === subId; });
        if (!existing) return;
        callSaasApi('/api/saas/subscriptions', Object.assign({}, existing, { action: 'regenerate-token' }), function (b) {
          var newTok = 'TSBR-CL-' + b.businessName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X') + String(Date.now()).slice(-4);
          return { ok: true, subscription: hydrateSub(Object.assign({}, b, { portalToken: newTok })) };
        }).then(function (res) {
          var updated = hydrateSub(res.subscription);
          subscriptions = subscriptions.map(function (x) { return x.id === subId ? updated : x; });
          saveStoredSubs(subscriptions);
          renderRoster();
          editErr.textContent = 'New Client Portal Token generated: ' + updated.portalToken;
          editErr.style.display = 'block';
        }).catch(function () {});
      });

      document.getElementById('edit-archive-btn').addEventListener('click', function () {
        var subId = document.getElementById('edit-sub-id').value;
        var existing = subscriptions.find(function (x) { return x.id === subId; });
        if (!existing) return;
        callSaasApi('/api/saas/subscriptions', Object.assign({}, existing, { action: 'archive' }), function (b) {
          return { ok: true, subscription: hydrateSub(Object.assign({}, b, { status: 'archived' })) };
        }).then(function () {
          subscriptions = subscriptions.filter(function (x) { return x.id !== subId; });
          saveStoredSubs(subscriptions);
          editModal.classList.remove('is-open');
          updateKpis();
          renderRoster();
          renderServiceContextSelect();
          renderAdminServicesTab();
        }).catch(function () {});
      });
    }

    function renderRoster() {
      var tbody = document.getElementById('admin-roster-body');
      if (!tbody) return;
      var q = execSearchQuery.trim().toLowerCase();
      var list = q
        ? subscriptions.filter(function (s) {
            return (
              String(s.businessName || '').toLowerCase().indexOf(q) !== -1 ||
              String(s.metro || '').toLowerCase().indexOf(q) !== -1 ||
              String(s.email || '').toLowerCase().indexOf(q) !== -1 ||
              String(s.planName || '').toLowerCase().indexOf(q) !== -1
            );
          })
        : subscriptions;
      tbody.innerHTML = list.map(function (s) {
        var h = hydrateSub(s);
        var planOpts = TSBR_PLANS.map(function (pl) {
          return '<option value="' + esc(pl.id) + '"' + (pl.id === h.planId ? ' selected' : '') + '>' + esc(pl.name) + '</option>';
        }).join('');
        var stCls = h.status === 'active' ? 'saas-tag saas-tag--ok' : 'saas-tag saas-tag--warn';
        var billCls = h.billingStatus === 'paid' ? 'saas-tag saas-tag--ok' : 'saas-tag saas-tag--warn';
        var offerUrl = '../contact.html?plan=' + encodeURIComponent(h.planId) + '&billing=' + encodeURIComponent(h.billingInterval || 'monthly') + '&client=' + encodeURIComponent(h.businessName);
        return (
          '<tr>' +
          '  <td><strong style="color:#ffffff;display:block">' + esc(h.businessName) + '</strong>' +
          '      <small style="color:var(--saas-muted)">' + esc(h.metro) + ' &middot; ' + esc(h.vertical) + ' (' + (h.branches || 1) + ' loc)</small></td>' +
          '  <td><select data-roster-plan="' + esc(h.id) + '" aria-label="Change plan for ' + esc(h.businessName) + '">' + planOpts + '</select>' +
          '      <div style="margin-top:0.35rem;display:flex;gap:0.3rem;flex-wrap:wrap"><span class="' + stCls + '">' + esc((h.status || 'active').toUpperCase()) + '</span><span class="' + billCls + '">' + esc((h.billingStatus || 'paid').toUpperCase()) + '</span></div></td>' +
          '  <td><span class="saas-tag saas-tag--ok">' + h.unlockedServiceCount + '/' + h.totalServiceCount + ' Services</span>' +
          '      <small style="display:block;color:var(--saas-muted);margin-top:0.25rem">' + esc(h.priceDisplay) + '</small></td>' +
          '  <td><code>' + esc(h.portalToken) + '</code>' +
          '      <small style="display:block;color:var(--saas-muted);margin-top:0.25rem"><code>' + esc(h.tenantNamespace) + '</code></small></td>' +
          '  <td>' +
          '    <div style="display:flex;gap:0.35rem;flex-wrap:wrap">' +
          '      <button type="button" class="saas-mini-btn" data-manage-client="' + esc(h.id) + '">Manage</button>' +
          '      <button type="button" class="saas-mini-btn" data-bill-client="' + esc(h.id) + '">Bill</button>' +
          '      <button type="button" class="saas-mini-btn saas-mini-btn--red" data-launch-client="' + esc(h.id) + '">Launch /app/ &rarr;</button>' +
          '      <a href="' + esc(offerUrl) + '" class="saas-mini-btn" target="_blank" rel="noopener">Offer &#8599;</a>' +
          '    </div>' +
          '  </td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('[data-roster-plan]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var subId = sel.getAttribute('data-roster-plan');
          var newPlanId = sel.value;
          var target = subscriptions.find(function (x) { return x.id === subId; });
          if (!target) return;
          var payload = Object.assign({}, target, {
            action: 'update-plan',
            planId: newPlanId,
            billingInterval: newPlanId === 'starter-audit' ? 'one-time' : newPlanId === 'enterprise-texas' ? 'custom' : 'monthly'
          });
          callSaasApi('/api/saas/subscriptions', payload, function (b) {
            return { ok: true, subscription: hydrateSub(b) };
          }).then(function (res) {
            subscriptions = subscriptions.map(function (x) { return x.id === subId ? hydrateSub(res.subscription) : x; });
            saveStoredSubs(subscriptions);
            updateKpis();
            renderRoster();
            renderServiceContextSelect();
            renderAdminServicesTab();
            if (selectedEmbedClient && selectedEmbedClient.id === subId) {
              updateEmbedFrame(currentEmbedPage, subscriptions.find(function (x) { return x.id === subId; }));
            }
          }).catch(function () {});
        });
      });

      tbody.querySelectorAll('[data-manage-client]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = subscriptions.find(function (x) { return x.id === btn.getAttribute('data-manage-client'); });
          if (target) openEditModal(target);
        });
      });

      tbody.querySelectorAll('[data-bill-client]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = btn.getAttribute('data-bill-client');
          var invSel = document.getElementById('inv-client-select');
          if (invSel) invSel.value = cid;
          switchAdminTab('billing');
        });
      });

      tbody.querySelectorAll('[data-launch-client]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = subscriptions.find(function (x) { return x.id === btn.getAttribute('data-launch-client'); });
          if (!target) return;
          updateEmbedFrame('index.html', target);
          switchAdminTab('growth-os');
        });
      });
    }

    /* Billing Ledger Rendering & Live Actions */
    function renderInvoicesTable() {
      var tbody = document.getElementById('admin-invoices-body');
      if (!tbody) return;
      var isClientRole = activeSession && activeSession.role === 'client-subscriber';
      var list = isClientRole && selectedEmbedClient
        ? invoices.filter(function (i) { return i.subscriptionId === selectedEmbedClient.id || i.businessName === selectedEmbedClient.businessName; })
        : invoices;

      tbody.innerHTML = list.length
        ? list.map(function (inv) {
            var stCls = inv.status === 'paid' ? 'saas-tag saas-tag--ok' : inv.status === 'overdue' ? 'saas-tag' : 'saas-tag saas-tag--warn';
            var hostedHref = 'billing.html?inv=' + encodeURIComponent(inv.id);
            return (
              '<tr>' +
              '  <td><code>' + esc(inv.id) + '</code><small style="display:block;color:var(--saas-muted);margin-top:0.2rem">Due: ' + esc(inv.dueDate || '—') + '</small></td>' +
              '  <td><strong style="color:#fff;display:block">' + esc(inv.businessName) + '</strong><small style="color:var(--saas-muted)">' + esc(inv.planName) + ' &middot; ' + esc(inv.billingInterval) + '</small></td>' +
              '  <td><strong style="color:#fff">$' + Number(inv.amountDollars || 0).toLocaleString() + '</strong></td>' +
              '  <td><span class="' + stCls + '">' + esc(String(inv.status || 'open').toUpperCase()) + '</span>' +
              '      <small style="display:block;color:var(--saas-muted);margin-top:0.2rem">' + esc(inv.paymentMethod || 'Awaiting Payment') + '</small></td>' +
              '  <td>' +
              '    <div style="display:flex;gap:0.35rem;flex-wrap:wrap">' +
              '      <a href="' + esc(hostedHref) + '" target="_blank" rel="noopener" class="saas-mini-btn saas-mini-btn--red">' + (inv.status === 'paid' ? 'Receipt &#8599;' : 'Pay / Invoice &#8599;') + '</a>' +
              (!isClientRole && inv.status !== 'paid'
                ? '<button type="button" class="saas-mini-btn" data-inv-action="mark-paid" data-inv-id="' + esc(inv.id) + '">Mark Paid</button>'
                : '') +
              (!isClientRole && inv.status === 'open'
                ? '<button type="button" class="saas-mini-btn saas-mini-btn--lock" data-inv-action="mark-overdue" data-inv-id="' + esc(inv.id) + '">Overdue</button>'
                : '') +
              (!isClientRole && inv.status === 'paid' && Number(inv.amountDollars) > 0
                ? '<button type="button" class="saas-mini-btn" data-inv-action="refund" data-inv-id="' + esc(inv.id) + '">Refund</button>'
                : '') +
              '    </div>' +
              '  </td>' +
              '</tr>'
            );
          }).join('')
        : '<tr><td colspan="5" style="color:var(--saas-muted);text-align:center;padding:1.25rem">No invoices recorded yet.</td></tr>';

      tbody.querySelectorAll('[data-inv-action]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var invId = btn.getAttribute('data-inv-id');
          var act = btn.getAttribute('data-inv-action');
          btn.disabled = true;
          callSaasApi('/api/saas/billing', { action: act, invoiceId: invId }, function () {
            var cur = invoices.find(function (x) { return x.id === invId; });
            if (!cur) return { ok: false, error: 'Invoice not found' };
            var next = Object.assign({}, cur);
            if (act === 'mark-paid') { next.status = 'paid'; next.paidAt = new Date().toISOString(); next.paymentMethod = 'Admin Recorded Payment'; }
            else if (act === 'mark-overdue') { next.status = 'overdue'; }
            else if (act === 'refund') { next.status = 'refunded'; }
            return { ok: true, invoice: next };
          }).then(function (res) {
            invoices = invoices.map(function (x) { return x.id === invId ? res.invoice : x; });
            saveStoredInvoices(invoices);
            if (act === 'mark-paid' && res.invoice.subscriptionId) {
              subscriptions = subscriptions.map(function (s) {
                return s.id === res.invoice.subscriptionId ? hydrateSub(Object.assign({}, s, { billingStatus: 'paid', status: 'active' })) : s;
              });
              saveStoredSubs(subscriptions);
              renderRoster();
            }
            updateKpis();
            renderInvoicesTable();
          }).catch(function () { btn.disabled = false; });
        });
      });
    }

    var billForm = document.getElementById('admin-bill-form');
    if (billForm) {
      var billBtn = document.getElementById('admin-bill-submit');
      var billErr = document.getElementById('admin-bill-error');
      var billOut = document.getElementById('admin-bill-result');
      var dueInput = document.getElementById('inv-due-date');
      if (dueInput && !dueInput.value) dueInput.value = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

      billForm.addEventListener('submit', function (e) {
        e.preventDefault();
        billErr.style.display = 'none';
        var cid = document.getElementById('inv-client-select').value;
        var client = subscriptions.find(function (s) { return s.id === cid; });
        if (!client) return;

        billBtn.disabled = true;
        billBtn.textContent = 'Generating Live Invoice...';

        var customAmt = Number(document.getElementById('inv-custom-amount').value || 0);
        var setupFee = Number(document.getElementById('inv-setup-fee').value || 0);
        var discount = Number(document.getElementById('inv-discount').value || 0);
        var payload = {
          action: 'create-invoice',
          subscriptionId: client.id,
          businessName: client.businessName,
          contactName: client.contactName,
          email: client.email,
          metro: client.metro,
          planId: client.planId,
          billingInterval: client.billingInterval,
          branches: client.branches || 1,
          customAmount: customAmt > 0 ? customAmt : (client.customMonthlyRate || 0),
          setupFee: setupFee,
          discount: discount,
          dueDate: document.getElementById('inv-due-date').value,
          notes: document.getElementById('inv-notes').value.trim(),
          recurring: true
        };

        callSaasApi('/api/saas/billing', payload, function (b) {
          var base = computePlanRateDollars(b.planId, b.billingInterval, b.customAmount, b.branches);
          var total = Math.max(0, base + (b.setupFee || 0) - (b.discount || 0));
          var iid = 'INV-TSBR-' + String(Date.now()).slice(-6);
          var items = [{ description: findPlan(b.planId).name + ' — ' + b.metro + ' (' + b.branches + ' loc)', quantity: 1, unitPrice: base, total: base }];
          if (b.setupFee > 0) items.push({ description: 'Onboarding & Forensic 7x7 Map Pack Setup', quantity: 1, unitPrice: b.setupFee, total: b.setupFee });
          if (b.discount > 0) items.push({ description: 'Agency Partner Discount', quantity: 1, unitPrice: -b.discount, total: -b.discount });
          return {
            ok: true,
            hostedInvoiceUrl: 'billing.html?inv=' + encodeURIComponent(iid),
            invoice: {
              id: iid,
              subscriptionId: b.subscriptionId,
              businessName: b.businessName,
              contactName: b.contactName,
              email: b.email,
              metro: b.metro,
              planId: b.planId,
              planName: findPlan(b.planId).name,
              billingInterval: b.billingInterval,
              amountDollars: total,
              amountCents: total * 100,
              currency: 'USD',
              status: total === 0 ? 'paid' : 'open',
              dueDate: b.dueDate,
              paidAt: total === 0 ? new Date().toISOString() : null,
              paymentMethod: total === 0 ? 'Complimentary ($0)' : '',
              stripeCheckoutUrl: '',
              lineItems: items,
              notes: b.notes || ('TSBR subscription invoice — ' + findPlan(b.planId).name),
              createdAt: new Date().toISOString()
            }
          };
        })
          .then(function (res) {
            invoices = [res.invoice].concat(invoices.filter(function (x) { return x.id !== res.invoice.id; }));
            saveStoredInvoices(invoices);
            updateKpis();
            renderInvoicesTable();
            var origin = window.location.origin || 'http://localhost:8080';
            var fullPayUrl = origin + '/app/' + res.hostedInvoiceUrl;
            billOut.innerHTML =
              '<div class="saas-deliverable-card">' +
              '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
              '    <span class="saas-tag saas-tag--ok">INVOICE CREATED &middot; ' + esc(res.invoice.id) + '</span>' +
              '    <span class="saas-tag">$' + Number(res.invoice.amountDollars).toLocaleString() + ' USD</span>' +
              '  </div>' +
              '  <h3 style="margin:0.3rem 0 0.2rem">' + esc(res.invoice.businessName) + ' — ' + esc(res.invoice.planName) + '</h3>' +
              '  <div style="display:flex;gap:0.55rem;flex-wrap:wrap;margin-top:0.35rem">' +
              '    <a href="' + esc(res.hostedInvoiceUrl) + '" target="_blank" rel="noopener" class="saas-mini-btn saas-mini-btn--red">Open Client Pay Link &#8599;</a>' +
              '    <button type="button" class="saas-copy-btn" data-copy-target="new-inv-url">Copy Checkout URL</button>' +
              '  </div>' +
              '  <pre class="saas-code" id="new-inv-url">' + esc(fullPayUrl) + '</pre>' +
              '</div>';
            billOut.classList.add('is-visible');
            bindCopyButtons(billOut);
          })
          .catch(function (err) {
            billErr.textContent = err.message;
            billErr.style.display = 'block';
          })
          .finally(function () {
            billBtn.disabled = false;
            billBtn.textContent = 'Create Live Invoice & Checkout Link →';
          });
      });
    }

    function hydrateLiveSubscriptionsAndBilling() {
      if (isStaticLocal || !getAccessCode()) return;
      fetch('/api/saas/subscriptions', {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() }
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok && Array.isArray(d.subscriptions) && d.subscriptions.length) {
            subscriptions = d.subscriptions.map(hydrateSub);
            saveStoredSubs(subscriptions);
            updateKpis();
            renderRoster();
            renderServiceContextSelect();
            renderAdminServicesTab();
          }
        })
        .catch(function () {});

      fetch('/api/saas/billing', {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() }
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (d && d.ok && Array.isArray(d.invoices)) {
            invoices = d.invoices;
            saveStoredInvoices(invoices);
            var stEl = document.getElementById('bill-kpi-stripe');
            if (stEl) stEl.textContent = d.stripeConfigured ? 'Stripe Live' : 'Hosted Live';
            updateKpis();
            renderInvoicesTable();
          }
        })
        .catch(function () {});
    }

    function openAuthenticatedConsole(session) {
      activeSession = session;
      document.body.classList.add('admin-shell-active');
      gate.style.display = 'none';
      consoleEl.style.display = 'flex';
      var nameEl = document.getElementById('admin-session-name');
      var emailEl = document.getElementById('admin-session-email');
      var wsNameEl = document.getElementById('exec-ws-name');
      var wsPlanEl = document.getElementById('exec-ws-plan');
      var metaEl = document.getElementById('admin-session-meta');
      var badgeEl = document.getElementById('admin-session-badge');
      var avEl = document.getElementById('admin-avatar-initials');
      var adminOnlySubs = document.getElementById('admin-only-subs-wrap');
      var clientSelf = document.getElementById('client-self-summary');
      var createInvCard = document.getElementById('admin-create-invoice-card');
      var overrideWrap = document.getElementById('svc-override-wrap');

      if (session.role === 'client-subscriber' && session.client) {
        var cl = hydrateSub(session.client);
        if (nameEl) nameEl.textContent = cl.businessName;
        if (emailEl) emailEl.textContent = cl.email || 'client@tsbrenterprises.com';
        if (wsNameEl) wsNameEl.textContent = cl.businessName;
        if (wsPlanEl) wsPlanEl.textContent = cl.planName;
        if (metaEl) metaEl.textContent = 'Client Subscriber · ' + cl.planName + ' (' + cl.metro + ') · Status: ' + String(cl.status || 'active').toUpperCase();
        if (badgeEl) badgeEl.textContent = 'CLIENT PORTAL';
        if (avEl) avEl.textContent = String(cl.businessName || 'CL').slice(0, 2).toUpperCase();
        selectedEmbedClient = cl;
        subscriptions = [cl];
        if (Array.isArray(session.invoices) && session.invoices.length) invoices = session.invoices;

        if (adminOnlySubs) adminOnlySubs.style.display = 'none';
        if (createInvCard) createInvCard.style.display = 'none';
        if (overrideWrap) overrideWrap.style.display = 'none';
        if (clientSelf) {
          var latestInv = session.latestInvoice || invoices.find(function (i) { return i.subscriptionId === cl.id || i.businessName === cl.businessName; });
          clientSelf.style.display = 'block';
          clientSelf.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.65rem">' +
            '  <div><span class="saas-tag saas-tag--ok">' + esc(cl.planBadge) + ' &middot; ' + esc(cl.planName) + '</span>' +
            '  <h2 style="margin:0.4rem 0 0">' + esc(cl.businessName) + ' — Active Subscription Portal</h2></div>' +
            '  <span class="saas-tag">' + cl.unlockedServiceCount + '/6 Services Active</span>' +
            '</div>' +
            '<p class="muted" style="margin:0 0 0.9rem">Plan Rate: <strong>' + esc(cl.priceDisplay) + '</strong> &middot; Billing: <strong>' + esc(String(cl.billingStatus || 'paid').toUpperCase()) + '</strong> &middot; Tenant Vector Brain: <code>' + esc(cl.tenantNamespace) + '</code></p>' +
            '<div style="display:flex;gap:0.6rem;flex-wrap:wrap">' +
            '  <button type="button" class="saas-btn" id="client-open-os-btn">Launch My TSBR Growth OS Workspace &rarr;</button>' +
            (latestInv ? '  <a href="billing.html?inv=' + encodeURIComponent(latestInv.id) + '" class="saas-mini-btn saas-mini-btn--red">' + (latestInv.status === 'paid' ? 'View Billing Receipt' : 'Pay Open Invoice ($' + latestInv.amountDollars + ')') + ' &rarr;</a>' : '') +
            '  <a href="../contact.html?plan=multi-metro-growth&amp;client=' + encodeURIComponent(cl.businessName) + '" class="saas-mini-btn">Upgrade Subscription &rarr;</a>' +
            '</div>';
          var openOsBtn = document.getElementById('client-open-os-btn');
          if (openOsBtn) openOsBtn.addEventListener('click', function () { switchAdminTab('growth-os'); });
        }
        switchAdminTab('subscriptions');
      } else {
        if (nameEl) nameEl.textContent = (session.admin && session.admin.name) || 'Michael K. Kaswatuka';
        if (emailEl) emailEl.textContent = (session.admin && session.admin.email) || 'hello@tsbrenterprises.com';
        if (wsNameEl) wsNameEl.textContent = 'TSBR Enterprises';
        if (wsPlanEl) wsPlanEl.textContent = 'Agency Admin OS';
        if (metaEl) metaEl.textContent = 'Agency Admin · ' + ((session.admin && session.admin.email) || 'hello@tsbrenterprises.com') + ' · Full Subscription, Billing & Growth OS Control';
        if (badgeEl) badgeEl.textContent = isStaticLocal ? 'ADMIN LOCAL PREVIEW' : 'ADMIN LIVE';
        if (avEl) avEl.textContent = 'MK';
        if (adminOnlySubs) adminOnlySubs.style.display = 'block';
        if (clientSelf) clientSelf.style.display = 'none';
        if (createInvCard) createInvCard.style.display = 'block';
        if (overrideWrap) overrideWrap.style.display = 'inline-flex';
        subscriptions = loadStoredSubs();
        invoices = loadStoredInvoices();
        selectedEmbedClient = subscriptions[0] || null;
        switchAdminTab('overview');
      }

      renderPlanCards();
      updateKpis();
      renderRoster();
      renderServiceContextSelect();
      renderInvoicesTable();
      renderAdminServicesTab();
      updateEmbedFrame('index.html', selectedEmbedClient);
      if (session.role !== 'client-subscriber') hydrateLiveSubscriptionsAndBilling();
    }

    // Bind Provision New Client Subscription Form
    var subForm = document.getElementById('admin-sub-form');
    if (subForm) {
      var subBtn = document.getElementById('admin-sub-submit');
      var subErr = document.getElementById('admin-sub-error');
      var subOut = document.getElementById('admin-sub-result');
      subForm.addEventListener('submit', function (e) {
        e.preventDefault();
        subErr.style.display = 'none';
        subBtn.disabled = true;
        subBtn.textContent = 'Provisioning Client Subscription...';

        var biz = document.getElementById('sub-biz').value.trim();
        var planId = document.getElementById('sub-plan').value;
        var billing = document.getElementById('sub-billing').value;
        var metro = document.getElementById('sub-metro').value;
        var vertical = document.getElementById('sub-vertical').value;
        var branches = parseInt(document.getElementById('sub-branches').value, 10) || 1;
        var slug = biz.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'client';

        var payload = {
          action: 'create',
          businessName: biz,
          contactName: document.getElementById('sub-contact').value.trim() || 'Client Stakeholder',
          email: document.getElementById('sub-email').value.trim(),
          metro: metro,
          vertical: vertical,
          planId: planId,
          billingInterval: billing,
          branches: branches
        };

        callSaasApi('/api/saas/subscriptions', payload, function (b) {
          var tok = 'TSBR-CL-' + biz.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X') + String(Date.now()).slice(-4);
          var rec = hydrateSub(Object.assign({}, b, {
            id: 'sub-' + slug,
            status: 'active',
            billingStatus: b.planId === 'starter-audit' ? 'paid' : 'pending-payment',
            tenantNamespace: 'tenant-' + slug,
            portalToken: tok,
            createdAt: new Date().toISOString()
          }));
          return {
            ok: true,
            persistedToBrain: false,
            subscription: rec,
            clientOfferUrl: 'contact.html?plan=' + encodeURIComponent(rec.planId) + '&billing=' + encodeURIComponent(rec.billingInterval) + '&client=' + encodeURIComponent(rec.businessName),
            clientLoginUrl: 'admin.html?mode=client&token=' + encodeURIComponent(rec.portalToken),
            workspaceLaunchUrl: 'index.html?client=' + encodeURIComponent(rec.id) + '&plan=' + encodeURIComponent(rec.planId) + '&biz=' + encodeURIComponent(rec.businessName) + '&metro=' + encodeURIComponent(rec.metro)
          };
        })
          .then(function (res) {
            var created = hydrateSub(res.subscription);
            subscriptions = [created].concat(subscriptions.filter(function (x) { return x.id !== created.id; }));
            saveStoredSubs(subscriptions);
            updateKpis();
            renderRoster();
            renderServiceContextSelect();
            renderAdminServicesTab();

            var origin = window.location.origin || 'http://localhost:8080';
            var fullOffer = origin + '/' + res.clientOfferUrl;
            subOut.innerHTML =
              '<div class="saas-deliverable-card">' +
              '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
              '    <span class="saas-tag saas-tag--ok">SUBSCRIPTION PROVISIONED</span>' +
              '    <span class="saas-tag">' + esc(created.planName) + ' &middot; ' + created.unlockedServiceCount + '/6 Services Active</span>' +
              '  </div>' +
              '  <h3 style="margin:0.3rem 0 0.2rem">' + esc(created.businessName) + ' (' + esc(created.metro) + ')</h3>' +
              '  <p class="muted" style="margin:0;font-size:0.84rem">Portal Token: <code>' + esc(created.portalToken) + '</code> &middot; Tenant Brain: <code>' + esc(created.tenantNamespace) + '</code></p>' +
              '  <div style="display:flex;gap:0.55rem;flex-wrap:wrap;margin-top:0.45rem">' +
              '    <button type="button" class="saas-mini-btn saas-mini-btn--red" id="new-sub-launch-btn">Launch in Embedded /app/ &rarr;</button>' +
              '    <button type="button" class="saas-mini-btn" id="new-sub-bill-btn">Issue Invoice Now &rarr;</button>' +
              '    <a href="../' + esc(res.clientOfferUrl) + '" target="_blank" rel="noopener" class="saas-mini-btn">Offer Page &#8599;</a>' +
              '    <button type="button" class="saas-copy-btn" data-copy-target="new-sub-offer-code">Copy Offer Link</button>' +
              '  </div>' +
              '  <pre class="saas-code" id="new-sub-offer-code">' + esc(fullOffer) + '</pre>' +
              '</div>';
            subOut.classList.add('is-visible');
            bindCopyButtons(subOut);
            var launchNow = document.getElementById('new-sub-launch-btn');
            if (launchNow) {
              launchNow.addEventListener('click', function () {
                updateEmbedFrame('index.html', created);
                switchAdminTab('growth-os');
              });
            }
            var billNow = document.getElementById('new-sub-bill-btn');
            if (billNow) {
              billNow.addEventListener('click', function () {
                var invSel = document.getElementById('inv-client-select');
                if (invSel) invSel.value = created.id;
                switchAdminTab('billing');
              });
            }
            subForm.reset();
          })
          .catch(function (err) {
            subErr.textContent = err.message;
            subErr.style.display = 'block';
          })
          .finally(function () {
            subBtn.disabled = false;
            subBtn.textContent = 'Provision Client & Generate Offer Link →';
          });
      });
    }

    var svcSel = document.getElementById('svc-client-select');
    var svcOvr = document.getElementById('svc-admin-override');
    if (svcSel) svcSel.addEventListener('change', renderAdminServicesTab);
    if (svcOvr) svcOvr.addEventListener('change', renderAdminServicesTab);

    var adminModuleCtx = {
      esc: esc,
      isStaticLocal: isStaticLocal,
      getAccessCode: getAccessCode,
      callSaasApi: callSaasApi,
      bindCopyButtons: bindCopyButtons,
      switchAdminTab: switchAdminTab,
      getSubscriptions: function () { return subscriptions; },
      getInvoices: function () { return invoices; }
    };
    if (window.TSBRModules && window.TSBRModules.initCliHub) {
      window.TSBRModules.initCliHub(adminModuleCtx);
    }

    /* ── 16-Platform Social Connect Hub Wiring ── */
    function initSocialConnectHub() {
      var grid = document.getElementById('social-connect-grid');
      if (!grid) return;

      var DEFAULT_SOCIAL_CHANNELS = [
        { id: 'facebook-business-page', name: 'Facebook Business Page', category: 'meta-visual', connected: true, connectionMode: 'profile-linked', handleOrUrl: 'https://facebook.com/thestonebuildersrejected', idFieldLabel: 'Facebook Business Page ID', maxChars: 2000 },
        { id: 'facebook-pages', name: 'Facebook Pages (Multi-Page)', category: 'meta-visual', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Target Page IDs', maxChars: 2000 },
        { id: 'instagram', name: 'Instagram', category: 'meta-visual', connected: true, connectionMode: 'profile-linked', handleOrUrl: 'https://instagram.com/thestonebuildersrejected', idFieldLabel: 'Instagram Business Account ID', maxChars: 2200 },
        { id: 'twitter', name: 'Twitter / X', category: 'b2b-search', connected: true, connectionMode: 'profile-linked', handleOrUrl: 'https://twitter.com/thestonebuildersrejected', idFieldLabel: 'X Handle (@username)', maxChars: 280 },
        { id: 'youtube-channel', name: 'YouTube Channel', category: 'video-stream', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'YouTube Channel ID (UC...)', maxChars: 5000 },
        { id: 'pinterest', name: 'Pinterest', category: 'meta-visual', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Pinterest Board ID', maxChars: 500 },
        { id: 'snapchat', name: 'Snapchat', category: 'video-stream', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Snapchat Public Profile ID', maxChars: 250 },
        { id: 'tiktok', name: 'TikTok', category: 'video-stream', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'TikTok Open ID / @handle', maxChars: 2200 },
        { id: 'tumblr', name: 'Tumblr', category: 'community-editorial', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Tumblr Blog Identifier', maxChars: 4000 },
        { id: 'twitch', name: 'Twitch', category: 'video-stream', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Twitch Broadcaster ID', maxChars: 500 },
        { id: 'flickr', name: 'Flickr', category: 'meta-visual', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Flickr User NSID', maxChars: 1000 },
        { id: 'medium', name: 'Medium', category: 'community-editorial', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Medium Author ID / Publication', maxChars: 15000 },
        { id: 'linkedin', name: 'LinkedIn', category: 'b2b-search', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'LinkedIn Person URN', maxChars: 3000 },
        { id: 'linkedin-company-page', name: 'LinkedIn Company Page', category: 'b2b-search', connected: true, connectionMode: 'profile-linked', handleOrUrl: 'https://linkedin.com/company/the-stone-builders-rejected', idFieldLabel: 'LinkedIn Organization URN', maxChars: 3000 },
        { id: 'reddit', name: 'Reddit', category: 'community-editorial', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Target Subreddit (r/...)', maxChars: 10000 },
        { id: 'quora', name: 'Quora', category: 'community-editorial', connected: false, connectionMode: 'unconnected', handleOrUrl: '', idFieldLabel: 'Quora Space URL / Topic', maxChars: 8000 }
      ];

      function loadLocalSocial() {
        try {
          var raw = localStorage.getItem('tsbr_social_channels_v1');
          if (raw) {
            var arr = JSON.parse(raw);
            if (Array.isArray(arr) && arr.length === 16) return arr;
          }
        } catch (e) {}
        return DEFAULT_SOCIAL_CHANNELS.map(function (c) { return Object.assign({}, c); });
      }
      function saveLocalSocial(list) {
        try { localStorage.setItem('tsbr_social_channels_v1', JSON.stringify(list)); } catch (e) {}
      }

      var socialChannels = loadLocalSocial();
      var activeCat = 'all';

      var selEl = document.getElementById('social-channel-select');
      var targetsWrap = document.getElementById('social-publish-targets');
      var countEl = document.getElementById('social-connected-count');
      var catWrap = document.getElementById('social-cat-filters');
      var connForm = document.getElementById('social-connect-form');
      var connErr = document.getElementById('social-conn-error');
      var connOut = document.getElementById('social-conn-output');
      var discBtn = document.getElementById('social-disconnect-btn');
      var pubForm = document.getElementById('social-publish-form');
      var pubErr = document.getElementById('social-pub-error');
      var pubOut = document.getElementById('social-pub-output');
      var pubLiveBtn = document.getElementById('social-pub-live-btn');

      function populateFormFromChannel(cid) {
        var ch = socialChannels.find(function (c) { return c.id === cid; });
        if (!ch) return;
        if (selEl) selEl.value = ch.id;
        var urlEl = document.getElementById('social-handle-url');
        var accEl = document.getElementById('social-account-id');
        var accLbl = document.getElementById('social-account-id-label');
        var whEl = document.getElementById('social-webhook-url');
        if (urlEl) urlEl.value = ch.handleOrUrl || '';
        if (accEl) accEl.value = ch.accountId || '';
        if (accLbl && ch.idFieldLabel) accLbl.textContent = ch.idFieldLabel;
        if (whEl) whEl.value = ch.webhookUrl || '';
      }

      function renderSocialHub() {
        var connCount = socialChannels.filter(function (c) { return c.connected; }).length;
        if (countEl) countEl.textContent = connCount + ' / ' + socialChannels.length + ' Connected';

        if (selEl) {
          var prev = selEl.value;
          selEl.innerHTML = socialChannels.map(function (c) {
            return '<option value="' + esc(c.id) + '">' + esc(c.name) + (c.connected ? ' (Connected)' : '') + '</option>';
          }).join('');
          if (prev && selEl.querySelector('option[value="' + prev + '"]')) selEl.value = prev;
        }

        if (targetsWrap && !targetsWrap.children.length) {
          targetsWrap.innerHTML = socialChannels.map(function (c) {
            return '<label><input type="checkbox" name="socialTarget" value="' + esc(c.id) + '"' + (c.connected ? ' checked' : '') + '> ' + esc(c.name) + '</label>';
          }).join('');
        }

        var visible = activeCat === 'all' ? socialChannels : socialChannels.filter(function (c) { return c.category === activeCat; });
        grid.innerHTML = visible.map(function (c) {
          var badgeCls = c.connected ? 'saas-tag saas-tag--ok' : 'saas-tag';
          var badgeTxt = c.connected ? String(c.connectionMode || 'connected').toUpperCase() : 'READY';
          return (
            '<article class="social-channel-card' + (c.connected ? ' is-connected' : '') + '">' +
            '  <div class="social-channel-head">' +
            '    <span class="social-channel-name">' + esc(c.name) + '</span>' +
            '    <span class="' + badgeCls + '">' + esc(badgeTxt) + '</span>' +
            '  </div>' +
            '  <div class="social-channel-meta">' +
            (c.handleOrUrl ? esc(c.handleOrUrl) : 'Not linked yet · Max ' + c.maxChars + ' chars') +
            '  </div>' +
            '  <div class="social-channel-actions">' +
            '    <button type="button" class="saas-mini-btn' + (c.connected ? '' : ' saas-mini-btn--red') + '" data-social-cfg="' + esc(c.id) + '">' + (c.connected ? 'Configure' : 'Connect') + '</button>' +
            '    <button type="button" class="saas-mini-btn" data-social-verify="' + esc(c.id) + '">Verify</button>' +
            '  </div>' +
            '</article>'
          );
        }).join('');

        grid.querySelectorAll('[data-social-cfg]').forEach(function (b) {
          b.addEventListener('click', function () {
            populateFormFromChannel(b.getAttribute('data-social-cfg'));
            if (connForm) connForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        });

        grid.querySelectorAll('[data-social-verify]').forEach(function (b) {
          b.addEventListener('click', function () {
            var cid = b.getAttribute('data-social-verify');
            b.disabled = true;
            callSaasApi('/api/saas/social-connect', { action: 'verify', channelId: cid }, function () {
              var ch = socialChannels.find(function (x) { return x.id === cid; }) || {};
              return { ok: true, verification: { channel: cid, name: ch.name, connected: Boolean(ch.connected), connectionMode: ch.connectionMode || 'unconnected', verifiedAt: new Date().toISOString() } };
            })
              .then(function (res) {
                if (connOut) {
                  connOut.innerHTML = '<div class="saas-deliverable-card"><span class="saas-tag saas-tag--ok">VERIFIED · ' + esc(cid) + '</span><pre class="saas-code">' + esc(JSON.stringify(res.verification || res, null, 2)) + '</pre></div>';
                  connOut.classList.add('is-visible');
                }
              })
              .finally(function () { b.disabled = false; });
          });
        });
      }

      if (catWrap) {
        catWrap.querySelectorAll('[data-social-cat]').forEach(function (b) {
          b.addEventListener('click', function () {
            activeCat = b.getAttribute('data-social-cat');
            catWrap.querySelectorAll('[data-social-cat]').forEach(function (x) { x.classList.toggle('is-active', x === b); });
            renderSocialHub();
          });
        });
      }

      if (selEl) {
        selEl.addEventListener('change', function () { populateFormFromChannel(selEl.value); });
      }

      if (connForm) {
        connForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          if (connErr) connErr.style.display = 'none';
          var cid = selEl ? selEl.value : 'facebook-business-page';
          var payload = {
            action: 'connect',
            channelId: cid,
            handleOrUrl: (document.getElementById('social-handle-url').value || '').trim(),
            accountId: (document.getElementById('social-account-id').value || '').trim(),
            webhookUrl: (document.getElementById('social-webhook-url').value || '').trim(),
            apiToken: (document.getElementById('social-api-token').value || '').trim()
          };
          callSaasApi('/api/saas/social-connect', payload, function (b) {
            var base = socialChannels.find(function (x) { return x.id === b.channelId; }) || { id: b.channelId, name: b.channelId };
            var mode = b.apiToken ? 'direct-api' : b.webhookUrl ? 'webhook-bridge' : 'profile-linked';
            return {
              ok: true,
              channel: Object.assign({}, base, {
                connected: true,
                connectionMode: mode,
                handleOrUrl: b.handleOrUrl,
                accountId: b.accountId,
                webhookUrl: b.webhookUrl
              })
            };
          })
            .then(function (res) {
              if (res && res.channel) {
                socialChannels = socialChannels.map(function (c) { return c.id === res.channel.id ? Object.assign({}, c, res.channel) : c; });
                saveLocalSocial(socialChannels);
                renderSocialHub();
                var tokEl = document.getElementById('social-api-token');
                if (tokEl) tokEl.value = '';
                if (connOut) {
                  connOut.innerHTML = '<div class="saas-deliverable-card"><span class="saas-tag saas-tag--ok">CONNECTED · ' + esc(res.channel.name) + ' (' + esc(res.channel.connectionMode) + ')</span><p class="muted" style="margin:0.35rem 0 0;font-size:0.8rem">Saved to TSBR Social Connect &amp; Vector Brain.</p></div>';
                  connOut.classList.add('is-visible');
                }
              }
            })
            .catch(function (err) {
              if (connErr) { connErr.textContent = err.message; connErr.style.display = 'block'; }
            });
        });
      }

      if (discBtn) {
        discBtn.addEventListener('click', function () {
          var cid = selEl ? selEl.value : '';
          if (!cid) return;
          callSaasApi('/api/saas/social-connect', { action: 'disconnect', channelId: cid }, function () {
            var base = socialChannels.find(function (x) { return x.id === cid; }) || { id: cid, name: cid };
            return { ok: true, channel: Object.assign({}, base, { connected: false, connectionMode: 'unconnected', handleOrUrl: '', accountId: '', webhookUrl: '' }) };
          }).then(function (res) {
            if (res && res.channel) {
              socialChannels = socialChannels.map(function (c) { return c.id === cid ? Object.assign({}, c, res.channel) : c; });
              saveLocalSocial(socialChannels);
              renderSocialHub();
              populateFormFromChannel(cid);
            }
          }).catch(function () {});
        });
      }

      var selAllBtn = document.getElementById('social-select-all-btn');
      var selConnBtn = document.getElementById('social-select-conn-btn');
      if (selAllBtn && targetsWrap) {
        selAllBtn.addEventListener('click', function () {
          targetsWrap.querySelectorAll('input[name="socialTarget"]').forEach(function (cb) { cb.checked = true; });
        });
      }
      if (selConnBtn && targetsWrap) {
        selConnBtn.addEventListener('click', function () {
          targetsWrap.querySelectorAll('input[name="socialTarget"]').forEach(function (cb) {
            var ch = socialChannels.find(function (c) { return c.id === cb.value; });
            cb.checked = Boolean(ch && ch.connected);
          });
        });
      }

      function executeSocialPublish(isDryRun) {
        if (pubErr) pubErr.style.display = 'none';
        var selected = [];
        if (targetsWrap) {
          targetsWrap.querySelectorAll('input[name="socialTarget"]:checked').forEach(function (cb) { selected.push(cb.value); });
        }
        if (!selected.length) {
          if (pubErr) { pubErr.textContent = 'Select at least one social platform to publish or preview.'; pubErr.style.display = 'block'; }
          return;
        }
        var payload = {
          action: 'publish',
          channels: selected,
          businessName: (document.getElementById('social-pub-biz').value || 'TSBR Enterprises').trim(),
          metro: (document.getElementById('social-pub-metro').value || 'Houston').trim(),
          message: (document.getElementById('social-pub-msg').value || '').trim(),
          linkUrl: (document.getElementById('social-pub-link').value || '').trim(),
          aiAdapt: Boolean(document.getElementById('social-pub-ai').checked),
          dryRun: isDryRun
        };
        callSaasApi('/api/saas/social-connect', payload, function (b) {
          return {
            ok: true,
            dryRun: b.dryRun,
            targetCount: b.channels.length,
            deliveries: b.channels.map(function (id) {
              var ch = socialChannels.find(function (c) { return c.id === id; }) || { id: id, name: id, maxChars: 2000 };
              var adapted = (b.businessName + ' (' + b.metro + '): ' + b.message + (b.linkUrl ? ' ' + b.linkUrl : '')).slice(0, ch.maxChars);
              return { channelId: id, channelName: ch.name, mode: b.dryRun ? 'signed-preview' : 'ready-for-bridge', ok: true, charCount: adapted.length, maxChars: ch.maxChars, adaptedText: adapted };
            })
          };
        })
          .then(function (res) {
            if (!pubOut) return;
            var rows = (res.deliveries || []).map(function (d) {
              return '<div style="padding:0.55rem 0.7rem;border:1px solid var(--saas-border);border-radius:9px;margin-top:0.45rem;background:rgba(10,10,16,0.9)"><div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap"><strong style="color:#fff;font-size:0.8rem">' + esc(d.channelName) + '</strong><span class="saas-tag saas-tag--ok">' + esc(d.mode) + ' · ' + d.charCount + '/' + d.maxChars + '</span></div><p style="margin:0.35rem 0 0;font-size:0.78rem;color:#d4d4e0;white-space:pre-wrap">' + esc(d.adaptedText || '') + '</p></div>';
            }).join('');
            pubOut.innerHTML = '<div class="saas-deliverable-card"><span class="saas-tag saas-tag--ok">' + (isDryRun ? 'MULTI-CHANNEL PREVIEW READY' : 'LIVE DISPATCH COMPLETE') + ' · ' + (res.targetCount || 0) + ' CHANNELS</span>' + rows + '</div>';
            pubOut.classList.add('is-visible');
          })
          .catch(function (err) {
            if (pubErr) { pubErr.textContent = err.message; pubErr.style.display = 'block'; }
          });
      }

      if (pubForm) {
        pubForm.addEventListener('submit', function (ev) { ev.preventDefault(); executeSocialPublish(true); });
      }
      if (pubLiveBtn) {
        pubLiveBtn.addEventListener('click', function () { executeSocialPublish(false); });
      }

      function hydrateLiveSocial() {
        if (isStaticLocal || !getAccessCode()) return;
        fetch('/api/saas/social-connect', { headers: { Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() } })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (d && d.ok && Array.isArray(d.channels) && d.channels.length) {
              socialChannels = d.channels;
              saveLocalSocial(socialChannels);
              renderSocialHub();
              populateFormFromChannel(socialChannels[0].id);
            }
          })
          .catch(function () {});
      }

      renderSocialHub();
      populateFormFromChannel(socialChannels[0].id);
      hydrateLiveSocial();
    }

    initSocialConnectHub();

    if (window.TSBRModules && window.TSBRModules.initMapsHarvesterHub) {
      window.TSBRModules.initMapsHarvesterHub(adminModuleCtx);
    }
    if (window.TSBRModules && window.TSBRModules.initDocIntelligenceHub) {
      window.TSBRModules.initDocIntelligenceHub(adminModuleCtx);
    }
    var auditLogsCtrl = null;
    if (window.TSBRModules && window.TSBRModules.initAuditLogsHub) {
      auditLogsCtrl = window.TSBRModules.initAuditLogsHub(adminModuleCtx);
    }

    /* ── TSBR Multimodal AI Creative Studio & Provider Key Vault Wiring ── */
    function initCreativeStudio() {
      var form = document.getElementById('studio-form');
      if (!form) return;

      var modeInput = document.getElementById('studio-mode-input');
      var modeTabs = document.getElementById('studio-mode-tabs');
      var runBtn = document.getElementById('studio-run-btn');
      var errBox = document.getElementById('studio-error');
      var outBox = document.getElementById('studio-output');
      var pingBtn = document.getElementById('studio-ping-btn');
      var pingOut = document.getElementById('studio-ping-output');
      var byokToggle = document.getElementById('studio-byok-toggle');
      var byokPanel = document.getElementById('studio-byok-panel');
      var byokSave = document.getElementById('studio-byok-save');
      var byokClear = document.getElementById('studio-byok-clear');

      function getByokHeaders() {
        var h = {};
        try {
          var g = sessionStorage.getItem('tsbr_byok_gemini') || '';
          var o = sessionStorage.getItem('tsbr_byok_openrouter') || '';
          var f = sessionStorage.getItem('tsbr_byok_fal') || '';
          if (g) h['X-TSBR-Gemini-Key'] = g;
          if (o) h['X-TSBR-OpenRouter-Key'] = o;
          if (f) h['X-TSBR-Fal-Key'] = f;
        } catch (e) {}
        return h;
      }

      if (byokToggle && byokPanel) {
        byokToggle.addEventListener('click', function () {
          byokPanel.style.display = byokPanel.style.display === 'none' ? 'block' : 'none';
        });
      }
      if (byokSave) {
        byokSave.addEventListener('click', function () {
          try {
            var gv = (document.getElementById('byok-gemini').value || '').trim();
            var ov = (document.getElementById('byok-openrouter').value || '').trim();
            var fv = (document.getElementById('byok-fal').value || '').trim();
            if (gv) sessionStorage.setItem('tsbr_byok_gemini', gv); else sessionStorage.removeItem('tsbr_byok_gemini');
            if (ov) sessionStorage.setItem('tsbr_byok_openrouter', ov); else sessionStorage.removeItem('tsbr_byok_openrouter');
            if (fv) sessionStorage.setItem('tsbr_byok_fal', fv); else sessionStorage.removeItem('tsbr_byok_fal');
          } catch (e) {}
          if (byokPanel) byokPanel.style.display = 'none';
          hydrateProviderVault();
        });
      }
      if (byokClear) {
        byokClear.addEventListener('click', function () {
          try {
            sessionStorage.removeItem('tsbr_byok_gemini');
            sessionStorage.removeItem('tsbr_byok_openrouter');
            sessionStorage.removeItem('tsbr_byok_fal');
          } catch (e) {}
          ['byok-gemini', 'byok-openrouter', 'byok-fal'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.value = '';
          });
          hydrateProviderVault();
        });
      }

      function hydrateProviderVault() {
        if (isStaticLocal || !getAccessCode()) return;
        fetch('/api/saas/ai-providers', {
          headers: Object.assign({ Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() }, getByokHeaders())
        })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (!d || !d.ok || !Array.isArray(d.providers)) return;
            d.providers.forEach(function (p) {
              var stEl = document.getElementById('vault-' + p.id + '-status');
              var mtEl = document.getElementById('vault-' + p.id + '-meta');
              if (stEl) {
                stEl.textContent = p.configured ? (p.source === 'client-byok' ? 'BYOK LIVE' : 'LIVE · ' + (p.keyPreview || 'VAULT')) : 'UNCONFIGURED';
                stEl.className = p.configured ? 'saas-tag saas-tag--ok' : 'saas-tag saas-tag--warn';
              }
              if (mtEl && p.defaultModel) {
                mtEl.textContent = 'Default: ' + p.defaultModel + (p.ttsModel ? ' · TTS: ' + p.ttsModel : '') + (p.deepModel ? ' · Deep: ' + p.deepModel : '');
              }
            });
          })
          .catch(function () {});
      }

      if (pingBtn && pingOut) {
        pingBtn.addEventListener('click', function () {
          pingBtn.disabled = true;
          pingBtn.textContent = 'Pinging Gemini, OpenRouter & fal.ai...';
          var pPromise = isStaticLocal
            ? Promise.resolve({
                ok: true,
                testedAt: new Date().toISOString(),
                results: {
                  gemini: { ok: true, status: 200, model: 'gemini-3.5-flash-lite + gemini-3.8-flash-tts', latencyMs: 112 },
                  openrouter: { ok: true, status: 200, model: 'google/gemini-4-neon', latencyMs: 184 },
                  fal: { ok: true, status: 200, model: 'fal-ai/nano-banana + flux/schnell + video', latencyMs: 42 }
                }
              })
            : fetch('/api/saas/ai-providers', {
                method: 'POST',
                headers: Object.assign({ 'Content-Type': 'application/json', Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() }, getByokHeaders()),
                body: JSON.stringify({ action: 'test' })
              }).then(function (r) { return r.json(); });

          pPromise
            .then(function (res) {
              var r = res.results || {};
              pingOut.innerHTML =
                '<div class="saas-deliverable-card">' +
                '  <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center">' +
                '    <span class="saas-tag ' + (r.antigravityCli && r.antigravityCli.ok ? 'saas-tag--ok' : 'saas-tag--warn') + '">Antigravity CLI: ' + (r.antigravityCli && r.antigravityCli.ok ? 'BRIDGE OK (' + r.antigravityCli.latencyMs + 'ms)' : 'Local CLI Ready') + '</span>' +
                '    <span class="saas-tag ' + (r.gemini && r.gemini.ok ? 'saas-tag--ok' : 'saas-tag--warn') + '">Gemini: ' + (r.gemini && r.gemini.ok ? '200 OK (' + r.gemini.latencyMs + 'ms)' : 'Check Key') + '</span>' +
                '    <span class="saas-tag ' + (r.openrouter && r.openrouter.ok ? 'saas-tag--ok' : 'saas-tag--warn') + '">OpenRouter: ' + (r.openrouter && r.openrouter.ok ? '200 OK (' + r.openrouter.latencyMs + 'ms)' : 'Check Key') + '</span>' +
                '    <span class="saas-tag ' + (r.fal && r.fal.ok ? 'saas-tag--ok' : 'saas-tag--warn') + '">fal.ai: ' + (r.fal && r.fal.ok ? '200 OK (' + r.fal.latencyMs + 'ms)' : 'Check Key') + '</span>' +
                '  </div>' +
                '</div>';
              pingOut.classList.add('is-visible');
              hydrateProviderVault();
            })
            .finally(function () {
              pingBtn.disabled = false;
              pingBtn.textContent = 'Ping All 3 Providers Live';
            });
        });
      }

      var MODE_UI = {
        infographic: { btn: 'Generate Notebook Infographic →', showImg: true, showVoice: false, showExtra: true, extraLabel: 'Also render AI Visual (Nano Banana / fal.ai)' },
        'notebook-audio': { btn: 'Generate Notebook Audio Briefing (WAV) →', showImg: false, showVoice: true, showExtra: false, extraLabel: '' },
        image: { btn: 'Generate Nano Banana / fal.ai Image →', showImg: true, showVoice: false, showExtra: false, extraLabel: '' },
        'flow-video': { btn: 'Generate Google Flow Storyboard & Video →', showImg: false, showVoice: false, showExtra: true, extraLabel: 'Also dispatch live fal.ai Motion Video job' },
        'deep-brief': { btn: 'Generate Gemini 4 Deep Strategy Brief →', showImg: false, showVoice: false, showExtra: false, extraLabel: '' }
      };

      function setStudioMode(m) {
        if (modeInput) modeInput.value = m;
        var cfg = MODE_UI[m] || MODE_UI.infographic;
        if (runBtn) runBtn.textContent = cfg.btn;
        var imgWrap = document.getElementById('studio-img-model-wrap');
        var vWrap = document.getElementById('studio-voice-wrap');
        var exWrap = document.getElementById('studio-extra-toggle-wrap');
        var exLbl = document.getElementById('studio-extra-toggle-label');
        if (imgWrap) imgWrap.style.display = cfg.showImg ? '' : 'none';
        if (vWrap) vWrap.style.display = cfg.showVoice ? '' : 'none';
        if (exWrap) exWrap.style.display = cfg.showExtra ? '' : 'none';
        if (exLbl) exLbl.textContent = cfg.extraLabel;
        if (modeTabs) {
          modeTabs.querySelectorAll('[data-studio-mode]').forEach(function (b) {
            var on = b.getAttribute('data-studio-mode') === m;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
          });
        }
      }

      if (modeTabs) {
        modeTabs.querySelectorAll('[data-studio-mode]').forEach(function (b) {
          b.addEventListener('click', function () { setStudioMode(b.getAttribute('data-studio-mode')); });
        });
      }
      setStudioMode('infographic');

      function wrapSvgText(txt, maxChars) {
        var words = String(txt || '').split(/\s+/);
        var lines = [];
        var cur = '';
        words.forEach(function (w) {
          if ((cur + ' ' + w).trim().length > maxChars) {
            if (cur) lines.push(cur);
            cur = w;
          } else {
            cur = (cur + ' ' + w).trim();
          }
        });
        if (cur) lines.push(cur);
        return lines.slice(0, 3);
      }

      function buildInfographicSvg(spec) {
        var metrics = (spec.metrics || []).slice(0, 4);
        var steps = (spec.steps || []).slice(0, 3);
        var bars = (spec.bars || []).slice(0, 4);
        var kpiCards = metrics.map(function (m, i) {
          var x = 44 + i * 252;
          return (
            '<rect x="' + x + '" y="168" width="234" height="106" rx="14" fill="#101018" stroke="rgba(255,255,255,0.12)"/>' +
            '<text x="' + (x + 18) + '" y="198" fill="#9ca3af" font-size="12" font-family="Inter,sans-serif" font-weight="600">' + esc(String(m.label || '').slice(0, 26)) + '</text>' +
            '<text x="' + (x + 18) + '" y="236" fill="#ffffff" font-size="30" font-family="Manrope,sans-serif" font-weight="800">' + esc(String(m.value || '').slice(0, 12)) + '</text>' +
            '<text x="' + (x + 18) + '" y="258" fill="#fda4af" font-size="11.5" font-family="Inter,sans-serif">' + esc(String(m.note || '').slice(0, 28)) + '</text>'
          );
        }).join('');

        var stepCards = steps.map(function (s, i) {
          var x = 44 + i * 338;
          var lines = wrapSvgText(s.detail || '', 40);
          var detailSvg = lines.map(function (ln, li) {
            return '<text x="' + (x + 20) + '" y="' + (386 + li * 18) + '" fill="#c4c4d4" font-size="12.5" font-family="Inter,sans-serif">' + esc(ln) + '</text>';
          }).join('');
          return (
            '<rect x="' + x + '" y="302" width="320" height="156" rx="14" fill="#0d0d14" stroke="rgba(225,29,46,0.34)"/>' +
            '<rect x="' + (x + 20) + '" y="320" width="36" height="24" rx="6" fill="rgba(225,29,46,0.22)"/>' +
            '<text x="' + (x + 38) + '" y="336" text-anchor="middle" fill="#ff5b6b" font-size="12" font-family="monospace" font-weight="700">' + esc(s.num || ('0' + (i + 1))) + '</text>' +
            '<text x="' + (x + 20) + '" y="366" fill="#ffffff" font-size="15.5" font-family="Manrope,sans-serif" font-weight="800">' + esc(String(s.title || '').slice(0, 32)) + '</text>' +
            detailSvg
          );
        }).join('');

        var barRows = bars.map(function (b, i) {
          var y = 502 + i * 36;
          var pct = Math.max(10, Math.min(100, Number(b.pct || 80)));
          var bw = Math.round((pct / 100) * 560);
          return (
            '<text x="44" y="' + (y + 14) + '" fill="#e4e4ec" font-size="12.5" font-family="Inter,sans-serif" font-weight="600">' + esc(String(b.label || '').slice(0, 34)) + '</text>' +
            '<rect x="360" y="' + (y + 3) + '" width="560" height="12" rx="6" fill="rgba(255,255,255,0.08)"/>' +
            '<rect x="360" y="' + (y + 3) + '" width="' + bw + '" height="12" rx="6" fill="url(#tsbrInfoBar)"/>' +
            '<text x="942" y="' + (y + 14) + '" fill="#ffffff" font-size="12.5" font-family="monospace" font-weight="700">' + pct + '%</text>'
          );
        }).join('');

        return (
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 720" width="1080" height="720">' +
          '  <defs>' +
          '    <linearGradient id="tsbrInfoBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#06060a"/><stop offset="100%" stop-color="#11070b"/></linearGradient>' +
          '    <linearGradient id="tsbrInfoBar" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#e11d2e"/><stop offset="100%" stop-color="#ff6b78"/></linearGradient>' +
          '  </defs>' +
          '  <rect width="1080" height="720" fill="url(#tsbrInfoBg)"/>' +
          '  <circle cx="960" cy="80" r="220" fill="rgba(225,29,46,0.14)"/>' +
          '  <rect x="44" y="34" width="230" height="28" rx="14" fill="rgba(225,29,46,0.2)" stroke="rgba(225,29,46,0.5)"/>' +
          '  <text x="159" y="52" text-anchor="middle" fill="#fda4af" font-size="11" font-family="monospace" font-weight="700" letter-spacing="1">' + esc(String(spec.badge || 'TSBR NOTEBOOK INFOGRAPHIC').slice(0, 28)) + '</text>' +
          '  <text x="44" y="104" fill="#ffffff" font-size="31" font-family="Manrope,sans-serif" font-weight="800">' + esc(String(spec.title || '').slice(0, 56)) + '</text>' +
          '  <text x="44" y="136" fill="#a1a1b5" font-size="15.5" font-family="Inter,sans-serif">' + esc(String(spec.subtitle || '').slice(0, 88)) + '</text>' +
          kpiCards +
          stepCards +
          barRows +
          '  <rect x="44" y="646" width="992" height="46" rx="10" fill="rgba(225,29,46,0.12)" stroke="rgba(225,29,46,0.35)"/>' +
          '  <text x="64" y="674" fill="#ffffff" font-size="13.5" font-family="Inter,sans-serif" font-weight="600">' + esc(String(spec.takeaway || '').slice(0, 108)) + '</text>' +
          '</svg>'
        );
      }

      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (errBox) errBox.style.display = 'none';
        var mode = modeInput ? modeInput.value : 'infographic';
        var payload = {
          mode: mode,
          businessName: (document.getElementById('studio-biz').value || '').trim(),
          metro: document.getElementById('studio-metro').value,
          model: document.getElementById('studio-model').value,
          topic: (document.getElementById('studio-topic').value || '').trim(),
          prompt: (document.getElementById('studio-topic').value || '').trim(),
          sourceNotes: (document.getElementById('studio-notes').value || '').trim(),
          imageModel: document.getElementById('studio-img-model').value,
          voiceName: document.getElementById('studio-voice').value,
          aspectRatio: document.getElementById('studio-aspect').value,
          generateVisual: Boolean(document.getElementById('studio-extra-toggle').checked),
          dispatchVideo: Boolean(document.getElementById('studio-extra-toggle').checked),
          synthesizeAudio: true
        };

        runBtn.disabled = true;
        var prevTxt = runBtn.textContent;
        runBtn.textContent = 'Generating with TSBR AI Arsenal...';

        var reqPromise = isStaticLocal
          ? Promise.resolve(
              mode === 'infographic'
                ? {
                    ok: true,
                    mode: 'infographic',
                    provider: 'local-preview',
                    model: payload.model,
                    spec: {
                      title: payload.businessName + ' — ' + payload.topic,
                      subtitle: payload.metro + ', TX B2B Local Search & AI Overview Growth Blueprint',
                      badge: 'TSBR NOTEBOOK INFOGRAPHIC',
                      metrics: [
                        { label: 'Map Pack Velocity', value: 'Top-3', note: '7x7 Geo-Grid Target' },
                        { label: 'Tier-1 Citations', value: '70+', note: '100% NAP Lock' },
                        { label: 'AI Overview Share', value: '3.4×', note: 'Answer-First GEO' },
                        { label: 'Commercial RFQs', value: '+148%', note: '90-Day Pipeline Lift' }
                      ],
                      steps: [
                        { num: '01', title: 'Forensic Audit & Entity Lock', detail: 'Resolve GBP category gaps, suite conflicts, and ' + payload.metro + ' service corridors.' },
                        { num: '02', title: 'GEO Schema & Corridor Silos', detail: 'Deploy LocalBusiness & FAQPage JSON-LD engineered for Google AI Overviews.' },
                        { num: '03', title: 'Verified Reviews & Lead Velocity', detail: 'Activate weekly geo-tagged GBP posts and B2B RFQ funnels.' }
                      ],
                      bars: [
                        { label: 'GBP & Map Pack Signals', pct: 94 },
                        { label: 'AI Overview Citation Readiness', pct: 88 },
                        { label: 'NAP & B2B Directory Trust', pct: 91 },
                        { label: 'Corridor Page Authority', pct: 85 }
                      ],
                      takeaway: 'Compounding Google Maps & AI Overview visibility drives high-intent commercial RFQs across ' + payload.metro + '.'
                    }
                  }
                : mode === 'notebook-audio'
                ? {
                    ok: true,
                    mode: 'notebook-audio',
                    scriptProvider: 'local-preview',
                    scriptModel: payload.model,
                    script: 'Alex: Welcome to your TSBR Notebook Audio Briefing for ' + payload.businessName + ' in ' + payload.metro + '. Jordan: Today we map out ' + payload.topic + ' — locking Top-3 Map Pack visibility, verified B2B citations, and AI Overview schema citations.',
                    audio: { ok: false, provider: 'browser-speech-fallback' }
                  }
                : { ok: true, mode: mode, provider: 'local-preview', model: payload.model, content: 'Generated ' + mode + ' brief for ' + payload.businessName + ' (' + payload.metro + ').' }
            )
          : fetch('/api/saas/studio', {
              method: 'POST',
              headers: Object.assign({ 'Content-Type': 'application/json', Accept: 'application/json', 'X-TSBR-Access-Code': getAccessCode() }, getByokHeaders()),
              body: JSON.stringify(payload)
            }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Studio HTTP ' + r.status); return d; }); });

        reqPromise
          .then(function (res) {
            if (mode === 'infographic' && res.spec) {
              var svgHtml = buildInfographicSvg(res.spec);
              var visHtml = res.visual && res.visual.ok && res.visual.imageUrl
                ? '<div style="margin-top:1rem"><h4 style="margin:0 0 0.5rem">AI Visual Companion (' + esc(res.visual.provider + ' · ' + res.visual.model) + ')</h4><img class="studio-media-preview" src="' + esc(res.visual.imageUrl) + '" alt="Generated Infographic Visual"></div>'
                : '';
              outBox.innerHTML =
                '<div class="saas-deliverable-card">' +
                '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.65rem">' +
                '    <span class="saas-tag saas-tag--ok">NOTEBOOK INFOGRAPHIC READY &middot; ' + esc(res.provider + ' · ' + res.model) + '</span>' +
                '    <div style="display:flex;gap:0.45rem;flex-wrap:wrap">' +
                '      <button type="button" class="saas-mini-btn saas-mini-btn--red" id="studio-dl-svg-btn">Download SVG Infographic</button>' +
                '      <button type="button" class="saas-copy-btn" data-copy-target="studio-spec-json">Copy Spec JSON</button>' +
                '    </div>' +
                '  </div>' +
                '  <div class="studio-infographic-frame" id="studio-infographic-canvas">' + svgHtml + '</div>' +
                visHtml +
                '  <pre class="saas-code" id="studio-spec-json" style="display:none">' + esc(JSON.stringify(res.spec, null, 2)) + '</pre>' +
                '</div>';
              outBox.classList.add('is-visible');
              bindCopyButtons(outBox);
              var dlBtn = document.getElementById('studio-dl-svg-btn');
              if (dlBtn) {
                dlBtn.addEventListener('click', function () {
                  var blob = new Blob([svgHtml], { type: 'image/svg+xml;charset=utf-8' });
                  var u = URL.createObjectURL(blob);
                  var a = document.createElement('a');
                  a.href = u;
                  a.download = 'tsbr-infographic-' + Date.now() + '.svg';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
                });
              }
            } else if (mode === 'notebook-audio') {
              var audioSrc = res.audio && (res.audio.audioDataUrl || res.audio.audioUrl);
              outBox.innerHTML =
                '<div class="saas-deliverable-card">' +
                '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
                '    <span class="saas-tag saas-tag--ok">NOTEBOOK AUDIO OVERVIEW &middot; ' + esc((res.audio && res.audio.model) || res.scriptModel || 'Gemini TTS') + '</span>' +
                '    <div style="display:flex;gap:0.45rem;flex-wrap:wrap">' +
                (audioSrc ? '<a href="' + esc(audioSrc) + '" download="tsbr-notebook-briefing.wav" class="saas-mini-btn saas-mini-btn--red">Download WAV Audio</a>' : '') +
                '      <button type="button" class="saas-mini-btn" id="studio-speak-btn">Browser Read-Aloud</button>' +
                '      <button type="button" class="saas-copy-btn" data-copy-target="studio-audio-script">Copy Script</button>' +
                '    </div>' +
                '  </div>' +
                (audioSrc ? '<audio class="studio-audio-player" controls src="' + esc(audioSrc) + '"></audio>' : '<p class="muted" style="font-size:0.8rem;margin:0.5rem 0">Click Browser Read-Aloud in local preview, or run on live Edge for Gemini 3.8 Flash TTS WAV synthesis.</p>') +
                '  <pre class="saas-code" id="studio-audio-script" style="white-space:pre-wrap">' + esc(res.script || '') + '</pre>' +
                '</div>';
              outBox.classList.add('is-visible');
              bindCopyButtons(outBox);
              var spk = document.getElementById('studio-speak-btn');
              if (spk && window.speechSynthesis) {
                spk.addEventListener('click', function () {
                  window.speechSynthesis.cancel();
                  window.speechSynthesis.speak(new SpeechSynthesisUtterance(res.script || ''));
                });
              }
            } else if (mode === 'image' && res.imageUrl) {
              outBox.innerHTML =
                '<div class="saas-deliverable-card">' +
                '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.65rem">' +
                '    <span class="saas-tag saas-tag--ok">IMAGE GENERATED &middot; ' + esc(res.provider + ' · ' + res.model) + '</span>' +
                '    <a href="' + esc(res.imageUrl) + '" target="_blank" rel="noopener" download="tsbr-creative.png" class="saas-mini-btn saas-mini-btn--red">Open / Download Image &#8599;</a>' +
                '  </div>' +
                '  <img class="studio-media-preview" src="' + esc(res.imageUrl) + '" alt="Generated TSBR AI Visual">' +
                '</div>';
              outBox.classList.add('is-visible');
            } else if (mode === 'flow-video' && res.storyboard) {
              var sb = res.storyboard;
              var scenesHtml = (sb.scenes || []).map(function (sc) {
                return (
                  '<div class="studio-scene-card">' +
                  '  <span class="saas-tag">' + esc(sc.time || '') + '</span>' +
                  '  <h4 style="margin:0.45rem 0 0.25rem;color:#fff">' + esc(sc.caption || 'Scene') + '</h4>' +
                  '  <p class="muted" style="margin:0 0 0.35rem;font-size:0.79rem"><strong>Visual:</strong> ' + esc(sc.visual || '') + ' (' + esc(sc.camera || '') + ')</p>' +
                  '  <p style="margin:0;font-size:0.8rem;color:#e4e4ec"><strong>VO:</strong> "' + esc(sc.voiceover || '') + '"</p>' +
                  '</div>'
                );
              }).join('');
              var jobHtml = res.videoJob && res.videoJob.ok
                ? '<div style="margin-top:0.85rem;display:flex;gap:0.55rem;align-items:center;flex-wrap:wrap"><span class="saas-tag saas-tag--ok">FAL.AI VIDEO QUEUED · ' + esc(res.videoJob.requestId || '') + '</span><button type="button" class="saas-mini-btn saas-mini-btn--red" id="studio-poll-vid-btn">Check Video Status</button><span id="studio-vid-slot"></span></div>'
                : '';
              outBox.innerHTML =
                '<div class="saas-deliverable-card">' +
                '  <span class="saas-tag saas-tag--ok">GOOGLE FLOW STORYBOARD &middot; ' + esc(res.provider + ' · ' + res.model) + '</span>' +
                '  <h3 style="margin:0.4rem 0 0.2rem">' + esc(sb.title || 'Commercial Flow Storyboard') + '</h3>' +
                '  <p class="muted" style="margin:0">' + esc(sb.hook || '') + '</p>' +
                '  <div class="studio-scene-grid">' + scenesHtml + '</div>' +
                jobHtml +
                '</div>';
              outBox.classList.add('is-visible');
              var pollBtn = document.getElementById('studio-poll-vid-btn');
              if (pollBtn && res.videoJob) {
                pollBtn.addEventListener('click', function () {
                  pollBtn.disabled = true;
                  pollBtn.textContent = 'Polling fal.ai...';
                  fetch('/api/saas/studio', {
                    method: 'POST',
                    headers: Object.assign({ 'Content-Type': 'application/json', 'X-TSBR-Access-Code': getAccessCode() }, getByokHeaders()),
                    body: JSON.stringify({ mode: 'flow-video-poll', statusUrl: res.videoJob.statusUrl, responseUrl: res.videoJob.responseUrl })
                  })
                    .then(function (r) { return r.json(); })
                    .then(function (pd) {
                      var slot = document.getElementById('studio-vid-slot');
                      if (pd.videoUrl && slot) {
                        slot.innerHTML = '<a href="' + esc(pd.videoUrl) + '" target="_blank" rel="noopener" class="saas-mini-btn saas-mini-btn--red">Watch Rendered Video &#8599;</a>';
                      } else if (slot) {
                        slot.textContent = 'Status: ' + (pd.status || 'IN_PROGRESS');
                      }
                    })
                    .finally(function () { pollBtn.disabled = false; pollBtn.textContent = 'Check Video Status'; });
                });
              }
            } else {
              outBox.innerHTML =
                '<div class="saas-deliverable-card">' +
                '  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap">' +
                '    <span class="saas-tag saas-tag--ok">GEMINI 4 DEEP BRIEF &middot; ' + esc((res.provider || '') + ' · ' + (res.model || '')) + '</span>' +
                '    <button type="button" class="saas-copy-btn" data-copy-target="studio-brief-text">Copy Brief</button>' +
                '  </div>' +
                '  <pre class="saas-code" id="studio-brief-text" style="white-space:pre-wrap;max-height:420px;overflow:auto">' + esc(res.content || JSON.stringify(res, null, 2)) + '</pre>' +
                '</div>';
              outBox.classList.add('is-visible');
              bindCopyButtons(outBox);
            }
          })
          .catch(function (err) {
            if (errBox) { errBox.textContent = err.message; errBox.style.display = 'block'; }
          })
          .finally(function () {
            runBtn.disabled = false;
            runBtn.textContent = prevTxt;
          });
      });

      hydrateProviderVault();
    }

    initCreativeStudio();

    var refreshBtn = document.getElementById('admin-refresh-subs');
    if (refreshBtn) refreshBtn.addEventListener('click', hydrateLiveSubscriptionsAndBilling);
    var refreshBillBtn = document.getElementById('admin-refresh-billing');
    if (refreshBillBtn) refreshBillBtn.addEventListener('click', hydrateLiveSubscriptionsAndBilling);

    var logoutBtn = document.getElementById('admin-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        if (!isStaticLocal) {
          fetch('/api/saas/auth-logout', { method: 'POST', credentials: 'include' }).catch(function () {});
        }
        saveAdminSession(null);
        activeSession = null;
        document.body.classList.remove('admin-shell-active');
        consoleEl.style.display = 'none';
        gate.style.display = 'block';
      });
    }

    // Login Form Submit
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      loginErr.style.display = 'none';
      var mode = loginModeInput.value;
      var email = (document.getElementById('admin-email').value || '').trim();
      var code = codeInput.value.trim();
      if (!code) {
        loginErr.textContent = 'Please enter your access code or client portal token.';
        loginErr.style.display = 'block';
        return;
      }

      loginSubmit.disabled = true;
      loginSubmit.textContent = 'Authenticating...';

      if (isStaticLocal) {
        if (mode === 'client' || code.toUpperCase().indexOf('TSBR-CL-') === 0) {
          var found = loadStoredSubs().find(function (s) {
            return String(s.portalToken || '').toUpperCase() === code.toUpperCase();
          });
          if (!found) {
            loginErr.textContent = 'Client portal token not found in local preview (try TSBR-CL-LSHV26 or switch to Agency Admin Login).';
            loginErr.style.display = 'block';
            loginSubmit.disabled = false;
            loginSubmit.textContent = 'Sign In to Client Portal →';
            return;
          }
          var cSess = { authenticated: true, role: 'client-subscriber', client: found };
          saveAdminSession(cSess);
          openAuthenticatedConsole(cSess);
        } else {
          setAccessCode(code);
          var aSess = {
            authenticated: true,
            role: 'agency-admin',
            admin: { name: 'Michael K. Kaswatuka', email: email || 'hello@tsbrenterprises.com' }
          };
          saveAdminSession(aSess);
          openAuthenticatedConsole(aSess);
        }
        loginSubmit.disabled = false;
        loginSubmit.textContent = mode === 'client' ? 'Sign In to Client Portal →' : 'Sign In to Admin Dashboard →';
        return;
      }

      fetch('/api/saas/auth-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ mode: mode, email: email, accessCode: code })
      })
        .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
        .then(function (res) {
          if (res.status === 200 && res.data && res.data.ok) {
            if (res.data.role === 'agency-admin') setAccessCode(code);
            saveAdminSession(res.data);
            openAuthenticatedConsole(res.data);
          } else {
            loginErr.textContent = (res.data && res.data.error) || 'Invalid credentials.';
            loginErr.style.display = 'block';
          }
        })
        .catch(function () {
          loginErr.textContent = 'Unable to reach authentication endpoint. Please retry.';
          loginErr.style.display = 'block';
        })
        .finally(function () {
          loginSubmit.disabled = false;
          loginSubmit.textContent = mode === 'client' ? 'Sign In to Client Portal →' : 'Sign In to Admin Dashboard →';
        });
    });

    // Auto-restore active session unless user explicitly came with a fresh ?token=
    var existing = getAdminSession();
    var hasUrlToken = false;
    try { hasUrlToken = Boolean(new URLSearchParams(window.location.search).get('token')); } catch (e) {}
    if (existing && existing.authenticated && !hasUrlToken) {
      openAuthenticatedConsole(existing);
    }
  }

  /* Hosted Client Invoice & Live Checkout Page (/app/billing.html) */
  function initBillingPage() {
    var shell = document.getElementById('bill-shell');
    if (!shell) return;

    var errBox = document.getElementById('bill-error');
    var payForm = document.getElementById('bill-pay-form');
    var payBtn = document.getElementById('bill-pay-submit');
    var stripeWrap = document.getElementById('bill-stripe-wrap');
    var stripeBtn = document.getElementById('bill-stripe-btn');
    var receiptBox = document.getElementById('bill-receipt-box');
    var printBtn = document.getElementById('bill-print-btn');
    var currentInvoice = null;

    if (printBtn) {
      printBtn.addEventListener('click', function () { window.print(); });
    }

    var invParam = '';
    try { invParam = new URLSearchParams(window.location.search).get('inv') || ''; } catch (e) {}

    function renderInvoice(inv, stripeConfigured) {
      currentInvoice = inv;
      var pl = findPlan(inv.planId);
      document.getElementById('bill-inv-id').textContent = inv.id;
      document.getElementById('bill-biz-name').textContent = inv.businessName;
      document.getElementById('bill-to-contact').textContent = inv.contactName || 'Client Stakeholder';
      document.getElementById('bill-to-email').textContent = inv.email || '—';
      document.getElementById('bill-to-metro').textContent = (inv.metro || 'Texas') + ', TX';
      document.getElementById('bill-plan-name').textContent = pl.badge + ' · ' + pl.name;
      document.getElementById('bill-interval').textContent = inv.billingInterval || 'monthly';
      document.getElementById('bill-due-date').textContent = inv.dueDate || 'Due on Receipt';
      document.getElementById('bill-total-due').textContent = '$' + Number(inv.amountDollars || 0).toLocaleString() + ' USD';
      document.getElementById('bill-notes').textContent = inv.notes || '';

      var statusPill = document.getElementById('bill-status-pill');
      statusPill.textContent = String(inv.status || 'open').toUpperCase();
      statusPill.className = inv.status === 'paid' ? 'saas-tag saas-tag--ok' : 'saas-tag saas-tag--warn';

      var tbody = document.getElementById('bill-items-body');
      tbody.innerHTML = (inv.lineItems || []).map(function (li) {
        return (
          '<tr>' +
          '  <td>' + esc(li.description) + '</td>' +
          '  <td>' + esc(li.quantity || 1) + '</td>' +
          '  <td style="text-align:right;font-weight:700;color:#fff">$' + Number(li.total || 0).toLocaleString() + '</td>' +
          '</tr>'
        );
      }).join('');

      var entList = document.getElementById('bill-entitlements-list');
      var unlocked = TSBR_ALL_FEATURES.filter(function (f) { return canAccessTier(pl.id, f.minTier); });
      entList.innerHTML = unlocked.map(function (f) {
        return '<li>' + esc(f.label) + '</li>';
      }).join('');

      var pName = document.getElementById('pay-name');
      var pEmail = document.getElementById('pay-email');
      if (pName && !pName.value && inv.contactName) pName.value = inv.contactName;
      if (pEmail && !pEmail.value && inv.email) pEmail.value = inv.email;

      if (inv.status === 'paid') {
        payForm.style.display = 'none';
        if (stripeWrap) stripeWrap.style.display = 'none';
        document.getElementById('bill-pay-heading').textContent = 'Invoice Paid & Subscription Active';
        receiptBox.innerHTML =
          '<div class="saas-deliverable-card">' +
          '  <span class="saas-tag saas-tag--ok">PAYMENT CONFIRMED</span>' +
          '  <p style="margin:0.45rem 0 0;font-size:0.86rem">Paid via <strong>' + esc(inv.paymentMethod || 'Confirmed Payment') + '</strong>' +
          (inv.receiptId ? ' &middot; Receipt <code>' + esc(inv.receiptId) + '</code>' : '') + '.</p>' +
          '  <div style="display:flex;gap:0.55rem;flex-wrap:wrap;margin-top:0.65rem">' +
          '    <a href="admin.html?mode=client" class="saas-mini-btn saas-mini-btn--red">Sign In to Client Portal &rarr;</a>' +
          '    <a href="index.html" class="saas-mini-btn">Launch TSBR Growth OS &rarr;</a>' +
          '  </div>' +
          '</div>';
        receiptBox.classList.add('is-visible');
      } else {
        payForm.style.display = 'grid';
        if (stripeWrap) stripeWrap.style.display = (stripeConfigured || inv.stripeCheckoutUrl) ? 'block' : 'none';
      }
    }

    if (isStaticLocal) {
      var localAll = loadStoredInvoices();
      var localInv = (invParam ? localAll.find(function (i) { return i.id === invParam; }) : null) || localAll[0];
      if (localInv) renderInvoice(localInv, false);
    } else {
      fetch('/api/billing-checkout' + (invParam ? '?inv=' + encodeURIComponent(invParam) : ''), {
        headers: { Accept: 'application/json' }
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (res.ok && res.data && res.data.invoice) {
            renderInvoice(res.data.invoice, Boolean(res.data.stripeConfigured));
          } else {
            errBox.textContent = (res.data && res.data.error) || 'Invoice not found.';
            errBox.style.display = 'block';
          }
        })
        .catch(function () {
          var fallbackAll = loadStoredInvoices();
          if (fallbackAll[0]) renderInvoice(fallbackAll[0], false);
        });
    }

    if (stripeBtn) {
      stripeBtn.addEventListener('click', function () {
        if (!currentInvoice) return;
        if (currentInvoice.stripeCheckoutUrl) {
          window.location.href = currentInvoice.stripeCheckoutUrl;
          return;
        }
        stripeBtn.disabled = true;
        stripeBtn.textContent = 'Redirecting to Stripe...';
        fetch('/api/billing-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ invoiceId: currentInvoice.id, mode: 'stripe' })
        })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.redirectUrl) window.location.href = d.redirectUrl;
            else throw new Error('Stripe session unavailable');
          })
          .catch(function () {
            stripeBtn.disabled = false;
            stripeBtn.textContent = 'Pay Securely with Stripe Checkout →';
          });
      });
    }

    payForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!currentInvoice) return;
      errBox.style.display = 'none';
      payBtn.disabled = true;
      payBtn.textContent = 'Processing Payment Authorization...';

      var payload = {
        invoiceId: currentInvoice.id,
        mode: 'authorize',
        payerName: document.getElementById('pay-name').value.trim(),
        payerEmail: document.getElementById('pay-email').value.trim(),
        paymentMethod: document.getElementById('pay-method').value,
        referenceNote: document.getElementById('pay-ref').value.trim()
      };

      var settlePromise = isStaticLocal
        ? Promise.resolve({
            ok: true,
            receiptId: 'RCPT-' + String(Date.now()).slice(-6),
            invoice: Object.assign({}, currentInvoice, {
              status: 'paid',
              paidAt: new Date().toISOString(),
              receiptId: 'RCPT-' + String(Date.now()).slice(-6),
              paymentMethod: payload.referenceNote ? payload.paymentMethod + ' (' + payload.referenceNote + ')' : payload.paymentMethod
            })
          })
        : fetch('/api/billing-checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload)
          }).then(function (r) { return r.json(); });

      settlePromise
        .then(function (res) {
          if (!res || !res.ok || !res.invoice) throw new Error((res && res.error) || 'Payment settlement failed.');
          var allInv = loadStoredInvoices();
          var exists = allInv.some(function (i) { return i.id === res.invoice.id; });
          var nextInv = exists
            ? allInv.map(function (i) { return i.id === res.invoice.id ? res.invoice : i; })
            : [res.invoice].concat(allInv);
          saveStoredInvoices(nextInv);
          if (res.invoice.subscriptionId) {
            var subs = loadStoredSubs().map(function (s) {
              return s.id === res.invoice.subscriptionId ? hydrateSub(Object.assign({}, s, { billingStatus: 'paid', status: 'active' })) : s;
            });
            saveStoredSubs(subs);
          }
          renderInvoice(res.invoice, false);
        })
        .catch(function (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'block';
        })
        .finally(function () {
          payBtn.disabled = false;
          payBtn.textContent = 'Authorize & Pay Invoice Now →';
        });
    });
  }

  /* Animated Kinetic Morph Background for TSBR Growth OS (/app/*) */
  function mountSaasKineticMorph() {
    if (document.body.classList.contains('saas-embed-mode')) return;
    if (document.getElementById('saas-kinetic-stage')) return;
    var stage = document.createElement('div');
    stage.className = 'saas-kinetic-stage';
    stage.id = 'saas-kinetic-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML =
      '<div class="saas-morph-blob saas-morph-blob--a"></div>' +
      '<div class="saas-morph-blob saas-morph-blob--b"></div>' +
      '<canvas class="saas-kinetic-canvas" id="saas-kinetic-canvas"></canvas>';
    document.body.insertBefore(stage, document.body.firstChild);

    var canvas = document.getElementById('saas-kinetic-canvas');
    if (!canvas || !canvas.getContext) return;
    var kctx = canvas.getContext('2d');
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = 0, h = 0, t = 0;

    function resize() {
      w = Math.max(320, window.innerWidth);
      h = Math.max(460, window.innerHeight);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      kctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    function draw(advance) {
      if (advance) t += 0.0085;
      kctx.clearRect(0, 0, w, h);
      var cx = w * 0.5;
      var cy = h * 0.45;
      var mix = (Math.sin(t * 0.42) + 1) * 0.5;

      for (var r = 0; r < 5; r++) {
        var frac = (r + 1) / 5;
        var baseR = Math.min(w, h) * (0.2 + frac * 0.42);
        kctx.beginPath();
        for (var s = 0; s <= 80; s++) {
          var a = (s / 80) * Math.PI * 2;
          var wave = Math.sin(a * 3 + t * (1 + r * 0.14)) * (22 + r * 5) + Math.cos(a * 5 - t * 0.75 + r) * (14 * mix);
          var px = cx + Math.cos(a + r * 0.2 + t * 0.07) * (baseR + wave) * 1.28;
          var py = cy + Math.sin(a + r * 0.2 + t * 0.07) * (baseR + wave * 0.75) * (0.7 + 0.16 * mix);
          if (s === 0) kctx.moveTo(px, py);
          else kctx.lineTo(px, py);
        }
        kctx.closePath();
        var red = r % 2 === 0;
        kctx.strokeStyle = red
          ? 'rgba(225, 29, 46, ' + (0.13 - frac * 0.05).toFixed(3) + ')'
          : 'rgba(220, 224, 240, ' + (0.08 - frac * 0.03).toFixed(3) + ')';
        kctx.lineWidth = red ? 1.15 : 0.85;
        kctx.stroke();
      }
    }

    draw(false);
    if (!reduced) {
      var raf = null;
      var tick = function () { draw(true); raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden && raf) { cancelAnimationFrame(raf); raf = null; }
        else if (!document.hidden && !raf) { raf = requestAnimationFrame(tick); }
      });
    }
  }

  initUrlContextAndEmbed();
  mountSaasKineticMorph();
  initModuleSubscriptionGuard();
  mountAccessModal();
  initDashboard();
  initDashboardServices();
  initAdminPortal();
  initBillingPage();
  initKnowledgeBrain();
  initAuditPage();
  initPlannerPage();
  initDebuggerPage();
  initTeamsPage();
})();
