/* TSBR Growth OS Module: TSBR Document Intelligence & OCR Engine */
(function () {
  window.TSBRModules = window.TSBRModules || {};
  window.TSBRModules.initDocIntelligenceHub = function mountDocIntelligenceHub(ctx) {
    var esc = ctx.esc;
    var callSaasApi = ctx.callSaasApi;
    var bindCopyButtons = ctx.bindCopyButtons;
    var switchAdminTab = ctx.switchAdminTab;
    /* ── TSBR Document Intelligence & OCR Engine Hub Wiring ── */
    function initDocIntelligenceHub() {
      var form = document.getElementById('doc-intel-form');
      if (!form) return;

      var SAMPLE_MD = [
        '# Brazos Industrial HVAC & Mechanical Services LLC',
        'Texas Commercial Mechanical Capability Statement & GBP Verification Packet',
        '',
        '**Legal Entity:** Brazos Industrial HVAC & Mechanical Services LLC',
        '**Physical Office:** 11480 Katy Fwy, Suite 240, Houston, TX 77043',
        '**Primary Phone:** (713) 555-0194',
        '**Dispatch Email:** estimating@brazosmechanical.example',
        '**Website:** https://brazosmechanical.example',
        '**TDLR License:** TACLA-0084921C | Insured $5M Commercial GL',
        '**Official Seal:** [SEAL: Texas Department of Licensing & Regulation — Active Commercial Contractor]',
        '',
        '## Core Texas B2B Commercial Capabilities',
        '| Service Line | Target Facilities | Coverage Corridor | Avg Response SLA |',
        '|---|---|---|---|',
        '| Industrial Chiller Retrofits | Plants, Data Centers, Hospitals | Houston Energy Corridor & Ship Channel | 2 Hours |',
        '| Commercial RTU Maintenance | Warehouses & Office Parks | Katy, Westpark & Northwest Industrial | Same Day |',
        '| Process Cooling & Piping | Petrochemical & Manufacturing | Gulf Coast & Statewide Texas | 24/7 Emergency |',
        '',
        '## GBP Reinstatement & Citation Verification Notes',
        '- Permanent illuminated exterior signage verified on Katy Fwy suite facade',
        '- Commercial electric utility bill & Texas Secretary of State filing match exact NAP',
        '- Service fleet of 14 lettered commercial trucks operating across Greater Houston'
      ].join('\n');

      var activeMode = 'doc-parse';
      var activeView = 'markdown';
      var uploadedDataUrl = '';
      var uploadedFileName = '';
      var currentDoc = null;
      var docHistory = [];

      function populateCompareClients() {
        var sel = document.getElementById('doc-compare-client');
        if (!sel) return;
        var prev = sel.value;
        var opts = ['<option value="">No Drift Comparison (Standalone Extract)</option>'];
        (ctx.getSubscriptions() || []).forEach(function (s) {
          opts.push('<option value="' + esc(s.id) + '">' + esc(s.businessName) + ' (' + esc(s.metro || 'TX') + ')</option>');
        });
        sel.innerHTML = opts.join('');
        if (prev) sel.value = prev;
      }

      function localCompareNap(nap, expected) {
        if (!expected) return null;
        var fields = [];
        var matched = 0;
        var total = 0;
        function check(k, label, act, exp, eq) {
          if (!exp) return;
          total++;
          var status = !act ? 'missing' : (eq(act, exp) ? 'match' : 'mismatch');
          if (status === 'match') matched++;
          fields.push({ field: k, label: label, expected: exp, actual: act || '', status: status });
        }
        check('businessName', 'Legal Business Name', nap.businessName, expected.businessName, function (a, e) {
          var na = a.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
          var ne = e.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
          return na === ne || na.indexOf(ne) !== -1 || ne.indexOf(na) !== -1;
        });
        check('metro', 'Texas Metro', nap.metro, expected.metro, function (a, e) {
          return a.toLowerCase().indexOf(e.toLowerCase()) !== -1 || e.toLowerCase().indexOf(a.toLowerCase()) !== -1;
        });
        check('phone', 'Primary Phone', nap.phone, expected.phone, function (a, e) {
          return a.replace(/[^0-9]/g, '').slice(-10) === e.replace(/[^0-9]/g, '').slice(-10);
        });
        if (!total) return null;
        var score = Math.round((matched / total) * 100);
        return {
          consistencyScore: score,
          status: score === 100 ? 'nap-locked' : score >= 60 ? 'drift-detected' : 'critical-mismatch',
          checkedCount: total,
          matchedCount: matched,
          mismatchCount: total - matched,
          fields: fields
        };
      }

      function extractLocalTablesCsv(md) {
        var lines = String(md || '').split(/\r?\n/);
        var csvBlocks = [];
        var i = 0;
        while (i < lines.length) {
          if (lines[i].trim().indexOf('|') === 0 && i + 1 < lines.length && /^\|\s*[-:]+/.test(lines[i + 1].trim())) {
            var rows = [];
            rows.push(lines[i].trim().split('|').slice(1, -1).map(function (c) { return '"' + c.trim().replace(/"/g, '""') + '"'; }).join(','));
            i += 2;
            while (i < lines.length && lines[i].trim().indexOf('|') === 0) {
              rows.push(lines[i].trim().split('|').slice(1, -1).map(function (c) { return '"' + c.trim().replace(/"/g, '""') + '"'; }).join(','));
              i++;
            }
            csvBlocks.push(rows.join('\r\n'));
            continue;
          }
          i++;
        }
        return csvBlocks.join('\r\n\r\n');
      }

      function localExtractDoc(text, mode, fileName, metroOverride, tenantBusiness, expectedNap) {
        var raw = String(text || SAMPLE_MD);
        var bizM = raw.match(/(?:Legal Entity|Business Name|Company|Organization)\s*:\s*([^\r\n|]+)/i);
        var biz = bizM ? bizM[1].replace(/\*\*/g, '').trim() : (raw.split(/\r?\n/).map(function (l) { return l.replace(/^[#*\-\s>]+/, '').trim(); }).filter(Boolean)[0] || 'Texas B2B Business').slice(0, 80);
        var phoneM = raw.match(/(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/);
        var emailM = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        var urlM = raw.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s),\]"]*)?/i);
        var addrM = raw.match(/(?:Physical Office|Address|Location|Street)\s*:\s*([^\r\n|]+)/i);
        var address = addrM ? addrM[1].replace(/\*\*/g, '').trim() : '';
        var metro = metroOverride || (/dallas/i.test(raw) ? 'Dallas' : /austin/i.test(raw) ? 'Austin' : /san antonio/i.test(raw) ? 'San Antonio' : /fort worth/i.test(raw) ? 'Fort Worth' : 'Houston');
        var licM = raw.match(/\b(?:TACLA|TECL|TACL|EIN|TDLR|License\s*#?)\s*[:#-]?\s*[A-Z0-9-]{4,18}\b/gi) || [];
        var sealM = raw.match(/\[\s*(?:SEAL|STAMP|SIGNATURE)\s*:\s*([^\]]+)\]/gi) || [];
        var signals = [];
        if (licM.length) signals.push('State License / Tax Identifier');
        if (sealM.length) signals.push('Official Seal / Stamp Verified');
        if (/signage|storefront|facade|fleet|truck/i.test(raw)) signals.push('Physical Signage / Fleet Evidence');
        if (/utility bill|electric|lease|secretary of state|w-9|insured/i.test(raw)) signals.push('Utility / Legal Registration Proof');
        if (metro) signals.push('Texas Metro Match (' + metro + ')');

        var score = (biz ? 25 : 0) + (address ? 25 : 0) + (phoneM ? 20 : 0) + ((urlM || emailM) ? 15 : 0) + (signals.length ? 15 : 0);
        var headings = raw.split(/\r?\n/).filter(function (l) { return /^#{1,4}\s+/.test(l.trim()); });
        var tablesCsv = extractLocalTablesCsv(raw);
        var tableCount = (raw.match(/\|\s*---+/g) || []).length;
        var napObj = {
          businessName: biz,
          address: address,
          metro: metro,
          phone: phoneM ? phoneM[0] : '',
          email: emailM ? emailM[0].toLowerCase() : '',
          website: urlM ? urlM[0] : '',
          licenses: licM,
          sealsAndCerts: sealM.map(function (s) { return s.replace(/^\[|\]$/g, ''); }).concat(licM)
        };

        return {
          ok: true,
          docId: 'doc-local-' + Date.now().toString(36),
          mode: mode || 'doc-parse',
          fileName: fileName || 'brazos-industrial-hvac-capability-statement.pdf',
          provider: 'tsbr-local-preview',
          model: 'tsbr-doc-rules-v2',
          namespace: tenantBusiness ? 'tenant-' + tenantBusiness.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') : 'agency-docs-intel',
          persistedToBrain: false,
          markdown: raw,
          tablesCsv: tablesCsv,
          nap: napObj,
          napDiff: localCompareNap(napObj, expectedNap),
          gbpReadinessScore: score,
          gbpReadinessTier: score >= 80 ? 'reinstatement-ready' : score >= 50 ? 'partial-packet' : 'needs-evidence',
          evidenceSignals: signals,
          missingFields: [].concat(!address ? ['Physical Texas Street Address'] : [], !phoneM ? ['Primary Local Phone Number'] : []),
          structure: {
            headingsCount: headings.length,
            tablesCount: tableCount,
            sealsCount: napObj.sealsAndCerts.length,
            wordCount: raw.trim().split(/\s+/).length
          }
        };
      }

      function renderDocHistory() {
        var wrap = document.getElementById('doc-history-wrap');
        var list = document.getElementById('doc-history-list');
        if (!wrap || !list) return;
        if (docHistory.length <= 1) { wrap.style.display = 'none'; return; }
        wrap.style.display = 'block';
        list.innerHTML = docHistory.map(function (d, idx) {
          var active = currentDoc && currentDoc.docId === d.docId;
          return '<button type="button" class="saas-mini-btn' + (active ? ' saas-mini-btn--red' : '') + '" data-doc-hist="' + idx + '">' + esc((d.nap && d.nap.businessName) || d.fileName) + ' (' + esc(d.mode) + ')</button>';
        }).join('');
        list.querySelectorAll('[data-doc-hist]').forEach(function (b) {
          b.addEventListener('click', function () {
            var item = docHistory[parseInt(b.getAttribute('data-doc-hist'), 10)];
            if (item) renderDocResult(item, false);
          });
        });
      }

      function renderDocResult(doc, pushHistory) {
        currentDoc = doc;
        if (pushHistory !== false) {
          docHistory = [doc].concat(docHistory.filter(function (x) { return x.docId !== doc.docId; })).slice(0, 6);
        }
        var scoreEl = document.getElementById('doc-kpi-score');
        var tierEl = document.getElementById('doc-kpi-tier');
        var metroEl = document.getElementById('doc-kpi-metro');
        var structEl = document.getElementById('doc-kpi-struct');
        var brainEl = document.getElementById('doc-kpi-brain');
        var provEl = document.getElementById('doc-kpi-provider');
        var napCard = document.getElementById('doc-nap-card');
        var driftBox = document.getElementById('doc-drift-box');
        var outPre = document.getElementById('doc-output-code');

        var nap = doc.nap || {};
        var st = doc.structure || {};
        if (scoreEl) scoreEl.textContent = String(doc.gbpReadinessScore || 0) + ' / 100';
        if (tierEl) tierEl.textContent = String(doc.gbpReadinessTier || 'parsed').toUpperCase();
        if (metroEl) metroEl.textContent = nap.metro || 'Texas';
        if (structEl) structEl.textContent = String(st.tablesCount || 0) + ' / ' + String(st.headingsCount || 0);
        if (brainEl) brainEl.textContent = doc.namespace || 'agency-docs-intel';
        if (provEl) provEl.textContent = (doc.provider || 'tsbr') + (doc.persistedToBrain ? ' · Brain Synced' : ' · Ready');

        if (napCard) {
          var sigHtml = (doc.evidenceSignals || []).map(function (s) {
            return '<span class="saas-tag saas-tag--ok">' + esc(s) + '</span>';
          }).join(' ');
          napCard.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem">' +
            '  <strong style="color:#fff;font-size:0.96rem">' + esc(nap.businessName || 'Extracted Business') + '</strong>' +
            '  <span class="saas-tag">' + esc(doc.mode || 'doc-parse') + ' &middot; ' + esc(nap.metro || 'Texas') + '</span>' +
            '</div>' +
            '<p class="muted" style="margin:0 0 0.5rem;font-size:0.8rem">' +
            (nap.address ? '<strong>Address:</strong> ' + esc(nap.address) + ' &middot; ' : '') +
            (nap.phone ? '<strong>Phone:</strong> ' + esc(nap.phone) + ' &middot; ' : '') +
            (nap.email ? '<strong>Email:</strong> ' + esc(nap.email) + ' ' : '') +
            (nap.website ? '&middot; <strong>Web:</strong> ' + esc(nap.website) : '') +
            '</p>' +
            '<div style="display:flex;gap:0.35rem;flex-wrap:wrap">' + sigHtml + '</div>';
        }

        if (driftBox) {
          if (doc.napDiff) {
            var df = doc.napDiff;
            var dCls = df.status === 'nap-locked' ? 'saas-tag saas-tag--ok' : df.status === 'drift-detected' ? 'saas-tag saas-tag--warn' : 'saas-tag';
            driftBox.style.display = 'block';
            driftBox.innerHTML =
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.4rem">' +
              '  <strong style="color:#fff;font-size:0.86rem">Client NAP Drift Audit</strong>' +
              '  <span class="' + dCls + '">' + esc(df.status.toUpperCase()) + ' &middot; ' + df.consistencyScore + '% Match</span>' +
              '</div>' +
              '<div style="display:flex;gap:0.35rem;flex-wrap:wrap">' +
              (df.fields || []).map(function (f) {
                var fc = f.status === 'match' ? 'saas-tag saas-tag--ok' : f.status === 'missing' ? 'saas-tag saas-tag--warn' : 'saas-tag';
                return '<span class="' + fc + '">' + esc(f.label) + ': ' + esc(f.status.toUpperCase()) + '</span>';
              }).join('') +
              '</div>';
          } else {
            driftBox.style.display = 'none';
          }
        }

        if (outPre) {
          if (activeView === 'markdown') {
            outPre.textContent = doc.markdown || '';
          } else if (activeView === 'tables') {
            outPre.textContent = doc.tablesCsv || 'No Markdown pipe tables detected in this document. Switch mode to "Table Extractor (CSV)" for PDFs/ctx.getInvoices() with grids.';
          } else if (activeView === 'nap') {
            outPre.textContent = JSON.stringify({
              nap: doc.nap,
              napDiff: doc.napDiff || null,
              gbpReadinessScore: doc.gbpReadinessScore,
              gbpReadinessTier: doc.gbpReadinessTier,
              evidenceSignals: doc.evidenceSignals,
              missingFields: doc.missingFields,
              keyValues: doc.keyValues || [],
              structure: doc.structure
            }, null, 2);
          } else {
            outPre.textContent = JSON.stringify(doc, null, 2);
          }
        }
        renderDocHistory();
      }

      var modeTabs = document.getElementById('doc-mode-tabs');
      var modeInput = document.getElementById('doc-mode-input');
      if (modeTabs) {
        modeTabs.querySelectorAll('[data-doc-mode]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            activeMode = btn.getAttribute('data-doc-mode');
            if (modeInput) modeInput.value = activeMode;
            modeTabs.querySelectorAll('[data-doc-mode]').forEach(function (b) {
              var on = b === btn;
              b.classList.toggle('is-active', on);
              b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
          });
        });
      }

      var viewTabs = document.getElementById('doc-view-tabs');
      if (viewTabs) {
        viewTabs.querySelectorAll('[data-doc-view]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            activeView = btn.getAttribute('data-doc-view');
            viewTabs.querySelectorAll('[data-doc-view]').forEach(function (b) {
              var on = b === btn;
              b.classList.toggle('is-active', on);
              b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            if (currentDoc) renderDocResult(currentDoc);
          });
        });
      }

      function handleIncomingFile(f) {
        if (!f) { uploadedDataUrl = ''; uploadedFileName = ''; return; }
        uploadedFileName = f.name;
        var prevWrap = document.getElementById('doc-file-preview-wrap');
        var prevImg = document.getElementById('doc-preview-img');
        var badge = document.getElementById('doc-file-badge');
        if (prevWrap) prevWrap.style.display = 'flex';
        if (badge) badge.textContent = f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + ' KB)';
        if (/^text\/|\.(txt|md|csv|html)$/i.test(f.type || f.name)) {
          if (prevImg) prevImg.style.display = 'none';
          var tr = new FileReader();
          tr.onload = function () {
            var rawEl = document.getElementById('doc-raw-text');
            if (rawEl) rawEl.value = String(tr.result || '');
            uploadedDataUrl = '';
          };
          tr.readAsText(f);
        } else {
          var dr = new FileReader();
          dr.onload = function () {
            uploadedDataUrl = String(dr.result || '');
            if (prevImg) {
              if (/^image\//i.test(f.type)) { prevImg.src = uploadedDataUrl; prevImg.style.display = 'block'; }
              else { prevImg.style.display = 'none'; }
            }
          };
          dr.readAsDataURL(f);
        }
      }

      var fileIn = document.getElementById('doc-file-input');
      var dropzone = document.getElementById('doc-dropzone');
      if (fileIn) {
        fileIn.addEventListener('change', function () { handleIncomingFile(fileIn.files && fileIn.files[0]); });
      }
      if (dropzone) {
        dropzone.addEventListener('dragover', function (e) { e.preventDefault(); dropzone.style.borderColor = '#e11d2e'; dropzone.style.background = 'rgba(225,29,46,0.12)'; });
        dropzone.addEventListener('dragleave', function () { dropzone.style.borderColor = 'rgba(225,29,46,0.45)'; dropzone.style.background = 'rgba(225,29,46,0.04)'; });
        dropzone.addEventListener('drop', function (e) {
          e.preventDefault();
          dropzone.style.borderColor = 'rgba(225,29,46,0.45)';
          dropzone.style.background = 'rgba(225,29,46,0.04)';
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleIncomingFile(e.dataTransfer.files[0]);
        });
      }

      var errEl = document.getElementById('doc-error');
      var submitBtn = document.getElementById('doc-submit-btn');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (errEl) errEl.style.display = 'none';
        var rawText = (document.getElementById('doc-raw-text').value || '').trim();
        var fileUrl = (document.getElementById('doc-url-input').value || '').trim();
        var tenantBusiness = (document.getElementById('doc-tenant-client').value || '').trim();
        var metroVal = (document.getElementById('doc-metro-select').value || '').trim();
        var syncBrain = Boolean(document.getElementById('doc-sync-brain') && document.getElementById('doc-sync-brain').checked);
        var compareSel = document.getElementById('doc-compare-client');
        var compareSub = compareSel && compareSel.value ? (ctx.getSubscriptions() || []).find(function (s) { return s.id === compareSel.value; }) : null;
        var expectedNap = compareSub ? { businessName: compareSub.businessName, metro: compareSub.metro || '', email: compareSub.email || '' } : null;

        var payload = {
          mode: activeMode,
          fileName: uploadedFileName || (fileUrl ? fileUrl.split('/').pop() : 'tsbr-document.md'),
          tenantBusiness: tenantBusiness || (compareSub ? compareSub.businessName : ''),
          metro: metroVal,
          expectedNap: expectedNap,
          syncToBrain: syncBrain
        };
        if (uploadedDataUrl) payload.fileDataUrl = uploadedDataUrl;
        else if (fileUrl) payload.fileUrl = fileUrl;
        else if (rawText) payload.rawText = rawText;
        else payload.useSample = true;

        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Parsing Document & Auditing NAP...'; }
        callSaasApi('/api/saas/doc-intel', payload, function (b) {
          return localExtractDoc(b.rawText || SAMPLE_MD, b.mode, b.fileName, b.metro, b.tenantBusiness, b.expectedNap);
        })
          .then(function (res) {
            renderDocResult(res, true);
          })
          .catch(function (err) {
            if (errEl) { errEl.textContent = err.message; errEl.style.display = 'block'; }
          })
          .finally(function () {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Parse, Extract NAP & Sync to Brain →'; }
          });
      });

      var sampleBtn = document.getElementById('doc-load-sample-btn');
      if (sampleBtn) {
        sampleBtn.addEventListener('click', function () {
          var rawEl = document.getElementById('doc-raw-text');
          if (rawEl) rawEl.value = SAMPLE_MD;
          renderDocResult(localExtractDoc(SAMPLE_MD, activeMode, 'brazos-industrial-hvac-capability-statement.pdf', 'Houston', '', null), true);
        });
      }

      var dlBtn = document.getElementById('doc-download-md-btn');
      if (dlBtn) {
        dlBtn.addEventListener('click', function () {
          if (!currentDoc) return;
          var blob = new Blob([currentDoc.markdown || ''], { type: 'text/markdown;charset=utf-8;' });
          var u = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = u;
          a.download = ((currentDoc.nap && currentDoc.nap.businessName) || 'tsbr-parsed-doc').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.md';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
        });
      }

      var dlCsvBtn = document.getElementById('doc-download-csv-btn');
      if (dlCsvBtn) {
        dlCsvBtn.addEventListener('click', function () {
          if (!currentDoc) return;
          var csvData = currentDoc.tablesCsv || 'Field,Value\r\nBusiness Name,"' + String((currentDoc.nap && currentDoc.nap.businessName) || '').replace(/"/g, '""') + '"';
          var blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
          var u = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = u;
          a.download = ((currentDoc.nap && currentDoc.nap.businessName) || 'tsbr-tables').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-tables.csv';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
        });
      }

      var dlWordBtn = document.getElementById('doc-download-word-btn');
      if (dlWordBtn) {
        dlWordBtn.addEventListener('click', function () {
          if (!currentDoc) return;
          var title = (currentDoc.nap && currentDoc.nap.businessName) || 'TSBR Parsed Document';
          var htmlDoc = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:Calibri,Arial,sans-serif;line-height:1.5;color:#111}pre{white-space:pre-wrap;font-family:Calibri,Arial,sans-serif}</style></head><body><h1>' + esc(title) + '</h1><pre>' + esc(currentDoc.markdown || '') + '</pre></body></html>';
          var blob = new Blob(['\ufeff' + htmlDoc], { type: 'application/msword;charset=utf-8;' });
          var u = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = u;
          a.download = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.doc';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
        });
      }

      populateCompareClients();

      var provBtn = document.getElementById('doc-handoff-provision');
      if (provBtn) {
        provBtn.addEventListener('click', function () {
          var nap = (currentDoc && currentDoc.nap) || {};
          var bizEl = document.getElementById('sub-biz');
          var emEl = document.getElementById('sub-email');
          if (bizEl && nap.businessName) bizEl.value = nap.businessName;
          if (emEl && nap.email) emEl.value = nap.email;
          switchAdminTab('ctx.getSubscriptions()');
          if (bizEl) bizEl.focus();
        });
      }

      var audBtn = document.getElementById('doc-handoff-audit');
      if (audBtn) {
        audBtn.addEventListener('click', function () {
          var nap = (currentDoc && currentDoc.nap) || {};
          updateEmbedFrame('audit.html', {
            id: 'doc-' + Date.now().toString(36),
            businessName: nap.businessName || 'Texas B2B Prospect',
            metro: nap.metro || 'Houston',
            vertical: 'Commercial B2B',
            planId: 'starter-audit',
            branches: 1,
            website: nap.website || 'https://tsbrenterprises.com'
          });
          switchAdminTab('growth-os');
        });
      }

      var stuBtn = document.getElementById('doc-handoff-studio');
      if (stuBtn) {
        stuBtn.addEventListener('click', function () {
          var nap = (currentDoc && currentDoc.nap) || {};
          var sBiz = document.getElementById('studio-biz');
          var sNotes = document.getElementById('studio-notes');
          if (sBiz && nap.businessName) sBiz.value = nap.businessName;
          if (sNotes && currentDoc && currentDoc.markdown) sNotes.value = currentDoc.markdown.slice(0, 1200);
          switchAdminTab('studio');
        });
      }

      var docPanel = document.getElementById('tab-doc-intel');
      if (docPanel) bindCopyButtons(docPanel);

      renderDocResult(localExtractDoc(SAMPLE_MD, 'doc-parse', 'brazos-industrial-hvac-capability-statement.pdf', 'Houston', ''));
    }

    initDocIntelligenceHub();
  };
})();
