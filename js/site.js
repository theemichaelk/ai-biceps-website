(function () {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isNested = window.location.pathname.indexOf('/blog/') !== -1;
  var pathPrefix = isNested ? '../' : '';
  var isStaticLocal =
    !window.TSBR_FORCE_API &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    window.location.port === '8080';

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function resolveHref(url) {
    if (!url) return pathPrefix + 'index.html';
    if (/^https?:\/\//i.test(url) || url.charAt(0) === '#' || url.charAt(0) === '/') return url;
    return pathPrefix + url.replace(/^\/+/, '');
  }

  /* ── Shared Public Search Index Loader + Local Semantic Scorer ── */
  var LOCAL_INDEX_CACHE = null;
  var LOCAL_INDEX_PROMISE = null;

  var SYNONYMS = {
    gbp: ['gmb', 'google', 'business', 'profile', 'maps', 'mappack', 'pack'],
    gmb: ['gbp', 'google', 'business', 'profile', 'maps', 'mappack', 'pack'],
    maps: ['gmb', 'gbp', 'mappack', 'pack', 'local', 'ranking'],
    geo: ['ai', 'overview', 'overviews', 'generative', 'chatgpt', 'perplexity', 'entity'],
    aeo: ['ai', 'overview', 'overviews', 'answer', 'entity', 'schema'],
    ai: ['geo', 'overview', 'overviews', 'generative', 'chatgpt', 'perplexity'],
    dfw: ['arlington', 'dallas', 'fort', 'worth', 'plano', 'frisco', 'metroplex'],
    roi: ['case', 'study', 'results', 'revenue', 'leads', 'rfq'],
    price: ['pricing', 'cost', 'retainer', 'audit', 'investment', 'plan'],
    pricing: ['price', 'cost', 'retainer', 'audit', 'investment', 'plan'],
    cost: ['pricing', 'price', 'retainer', 'audit', 'investment'],
    reviews: ['velocity', 'reputation', 'gmb', 'gbp', 'rating'],
    long: ['timeline', 'days', 'months', '90', 'fast', 'time'],
    timeline: ['long', 'days', 'months', '90', 'weeks']
  };

  var FALLBACK_QUICK_ITEMS = [
    { url: 'gmb-optimization.html', title: 'Google Business Profile Optimization', category: 'service', metro: 'Statewide', description: 'Elite Google Business Profile optimization for Top-3 Map Pack positions across Texas B2B markets.', text: 'GMB GBP Google Maps Map Pack reviews velocity posts photos categories Texas B2B' },
    { url: 'ai-search-optimization.html', title: 'AI Search & Overview Optimization (GEO)', category: 'service', metro: 'Statewide', description: 'Generative Engine Optimization for Texas B2B — get cited in Google AI Overviews and AI-powered search.', text: 'AI Overviews GEO AEO generative ChatGPT Perplexity entity authority FAQ schema' },
    { url: 'local-seo-texas.html', title: 'Texas Local SEO & Citation Building', category: 'service', metro: 'Statewide', description: 'Full local SEO services for Texas B2B companies — citations, NAP consistency, content, and technical optimization.', text: 'Local SEO citations NAP technical organic rankings Texas commercial' },
    { url: 'b2b-lead-generation.html', title: 'B2B Commercial Lead Generation', category: 'service', metro: 'Statewide', description: 'Turn local search visibility into qualified Texas B2B RFQs and commercial pipeline.', text: 'B2B leads RFQ pipeline commercial industrial sales calls' },
    { url: 'houston-tx-seo-marketing-consultant.html', title: 'Houston TX SEO Consultant', category: 'location', metro: 'Houston', description: 'GMB and local SEO for B2B companies in Houston, Energy Corridor, Katy, and Gulf Coast.', text: 'Houston Energy Corridor Gulf Coast Katy Woodlands commercial contractors' },
    { url: 'arlington-tx-seo-marketing-consultant.html', title: 'Arlington & DFW HQ SEO Consultant', category: 'location', metro: 'Arlington / DFW', description: 'TSBR headquarters in Arlington serving the entire DFW Metroplex.', text: 'Arlington DFW Irving Grand Prairie Mansfield home base' },
    { url: 'case-studies.html', title: 'Proven Texas B2B Case Studies', category: 'case-study', metro: 'Statewide', description: 'Verified Texas B2B Map Pack rankings, RFQ lift, and ROI proof.', text: 'Case studies results proof 620% 4.3x ROI industrial commercial' },
    { url: 'contact.html', title: 'Request Free 15-Point Texas SEO Audit', category: 'core', metro: 'Statewide', description: 'Get a free 15-point written GMB, Map Pack, and AI Overview audit from Mike Kaswatuka.', text: 'Free audit contact quote pricing consultation Mike Kaswatuka' }
  ];

  function loadPublicIndex() {
    if (LOCAL_INDEX_CACHE) return Promise.resolve(LOCAL_INDEX_CACHE);
    if (LOCAL_INDEX_PROMISE) return LOCAL_INDEX_PROMISE;

    LOCAL_INDEX_PROMISE = fetch(pathPrefix + 'assets/data/search-index.json', {
      headers: { Accept: 'application/json' }
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        LOCAL_INDEX_CACHE = Array.isArray(data && data.items) ? data.items : FALLBACK_QUICK_ITEMS;
        return LOCAL_INDEX_CACHE;
      })
      .catch(function () {
        LOCAL_INDEX_CACHE = FALLBACK_QUICK_ITEMS;
        return LOCAL_INDEX_CACHE;
      });

    return LOCAL_INDEX_PROMISE;
  }

  function trimSnippet(text, maxLen) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLen) return clean;
    return clean.slice(0, maxLen).replace(/\s+\S*$/, '').replace(/[\s.,;:]+$/, '') + '...';
  }

  function scorePublicItems(items, query, topK) {
    var qLower = String(query || '').toLowerCase().trim();
    if (!qLower) return [];
    var rawTerms = qLower.match(/[a-z0-9]+/g) || [];
    var expanded = {};
    rawTerms.forEach(function (t) {
      expanded[t] = true;
      if (SYNONYMS[t]) {
        SYNONYMS[t].forEach(function (s) { expanded[s] = true; });
      }
    });

    var scored = [];
    items.forEach(function (item) {
      var title = String(item.title || '');
      var desc = String(item.description || '');
      var text = String(item.text || '');
      var metro = String(item.metro || 'Statewide');
      var cat = String(item.category || 'core');

      var titleL = title.toLowerCase();
      var descL = desc.toLowerCase();
      var textL = text.toLowerCase();
      var metaL = (metro + ' ' + cat).toLowerCase();

      var score = 0;
      if (titleL.indexOf(qLower) !== -1) score += 16;
      if (descL.indexOf(qLower) !== -1) score += 9;
      if (textL.indexOf(qLower) !== -1) score += 6;

      rawTerms.forEach(function (term) {
        if (term.length < 2) return;
        if (titleL.indexOf(term) !== -1) score += 5.5;
        if (metaL.indexOf(term) !== -1) score += 4.0;
        if (descL.indexOf(term) !== -1) score += 3.0;
        if (textL.indexOf(term) !== -1) score += 1.5;
      });

      Object.keys(expanded).forEach(function (syn) {
        if (rawTerms.indexOf(syn) !== -1 || syn.length < 2) return;
        if (titleL.indexOf(syn) !== -1) score += 2.0;
        if (metaL.indexOf(syn) !== -1) score += 1.5;
        if (textL.indexOf(syn) !== -1) score += 0.6;
      });

      if (score > 0) {
        scored.push({
          url: item.url,
          title: title,
          category: cat,
          metro: metro,
          snippet: trimSnippet(desc || text, 165),
          fullText: desc || text,
          score: score
        });
      }
    });

    scored.sort(function (a, b) { return b.score - a.score; });
    var seenTitles = {};
    var unique = [];
    for (var i = 0; i < scored.length; i++) {
      var key = scored[i].title.toLowerCase().trim();
      if (seenTitles[key]) continue;
      seenTitles[key] = true;
      unique.push(scored[i]);
      if (unique.length >= (topK || 6)) break;
    }
    return unique;
  }

  function formatCategoryTag(hit) {
    var cat = (hit.category || 'core').replace('-', ' ');
    if (hit.metro && hit.metro !== 'Statewide' && hit.category === 'location') {
      return hit.metro;
    }
    if (cat === 'faq') return 'FAQ';
    if (cat === 'case study') return 'Case Study';
    return cat.charAt(0).toUpperCase() + cat.slice(1);
  }

  function runSemanticSearch(query, topK) {
    if (!isStaticLocal) {
      return fetch('/api/search?q=' + encodeURIComponent(query) + '&topK=' + (topK || 6), {
        headers: { Accept: 'application/json' }
      })
        .then(function (res) {
          var ct = res.headers.get('content-type') || '';
          if (!res.ok || ct.indexOf('application/json') === -1) throw new Error('API unavailable');
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok) throw new Error('Search error');
          return {
            source: data.source === 'tsbr-vector' ? 'TSBR Semantic Engine' : 'TSBR Index',
            results: data.results || []
          };
        })
        .catch(function () {
          return loadPublicIndex().then(function (items) {
            return { source: 'TSBR Semantic Index', results: scorePublicItems(items, query, topK || 6) };
          });
        });
    }

    return loadPublicIndex().then(function (items) {
      return { source: 'TSBR Semantic Index', results: scorePublicItems(items, query, topK || 6) };
    });
  }

  function buildLocalGroundedAnswer(question, hits) {
    if (!hits || !hits.length) {
      return (
        'I could not find an exact public page match for that specific question in TSBR\'s Texas Local SEO library. ' +
        'Mike Kaswatuka personally reviews every Texas B2B Google Business Profile, Map Pack gap, and AI Overview visibility score — ' +
        'use the button below to send this question directly for a free 15-point written audit, or call (682) 358-3942.'
      );
    }

    var top = hits[0];
    var secondary = null;
    for (var i = 1; i < hits.length; i++) {
      if (hits[i].url !== top.url) {
        secondary = hits[i];
        break;
      }
    }

    var parts = [];
    var lead = trimSnippet(top.fullText || top.snippet, 300);
    if (top.category === 'faq') {
      parts.push(lead);
    } else {
      parts.push('From TSBR\'s ' + top.title + ': ' + lead);
    }

    if (secondary) {
      var secText = trimSnippet(secondary.fullText || secondary.snippet, 220);
      if (secText && secText !== lead) {
        parts.push('Related TSBR insight (' + secondary.title + '): ' + secText);
      }
    }

    parts.push('Want numbers benchmarked against your exact Texas metro and competitors? Send this question to Mike Kaswatuka for a free 15-point written audit.');
    return parts.join('\n\n');
  }

  function runAskTsbrAi(question) {
    if (!isStaticLocal) {
      return fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ question: question })
      })
        .then(function (res) {
          var ct = res.headers.get('content-type') || '';
          if (!res.ok || ct.indexOf('application/json') === -1) throw new Error('Ask API unavailable');
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok) throw new Error('Ask error');
          return {
            source: data.source && data.source.indexOf('tsbr-') === 0 ? 'TSBR AI Intelligence' : 'Verified TSBR Knowledge',
            answer: data.answer || '',
            citations: data.citations || [],
            suggestedAuditPrompt: data.suggestedAuditPrompt || ('Free 15-Point Audit inquiry regarding: "' + question + '"')
          };
        })
        .catch(function () {
          return loadPublicIndex().then(function (items) {
            var hits = scorePublicItems(items, question, 5);
            return {
              source: 'Verified TSBR Knowledge',
              answer: buildLocalGroundedAnswer(question, hits),
              citations: hits.slice(0, 4),
              suggestedAuditPrompt: 'Free 15-Point Audit inquiry regarding: "' + question + '"'
            };
          });
        });
    }

    return loadPublicIndex().then(function (items) {
      var hits = scorePublicItems(items, question, 5);
      return {
        source: 'Verified TSBR Knowledge',
        answer: buildLocalGroundedAnswer(question, hits),
        citations: hits.slice(0, 4),
        suggestedAuditPrompt: 'Free 15-Point Audit inquiry regarding: "' + question + '"'
      };
    });
  }

  /* ── Sticky header shadow ── */
  var header = document.querySelector('.site-header');
  if (header) {
    window.addEventListener('scroll', function () {
      header.classList.toggle('is-scrolled', (window.scrollY || 0) > 16);
    }, { passive: true });
  }

  /* ── Mobile navigation ── */
  var toggle = document.getElementById('nav-toggle');
  var mobileNav = document.getElementById('nav-mobile');
  if (toggle && mobileNav) {
    toggle.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    mobileNav.querySelectorAll('a, button').forEach(function (a) {
      a.addEventListener('click', function () {
        mobileNav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ── Global "Ask TSBR AI" Advisor Drawer (All Pages) ── */
  var aiOverlay = null;
  var aiMessages = null;
  var aiInput = null;
  var aiSubmitBtn = null;
  var aiBusy = false;

  var STARTER_QUESTIONS = [
    'How long to hit Top 3 in Houston?',
    'What is the GMB Velocity System?',
    'How do you get cited in AI Overviews?',
    'How does TSBR pricing and ROI work?'
  ];

  function handoffToAudit(promptText) {
    closeAiDrawer();
    var msgBox = document.querySelector('#contact textarea[name="message"], main form textarea[name="message"]');
    if (msgBox) {
      msgBox.value = promptText;
      var formTarget = document.getElementById('contact') || msgBox.closest('form');
      if (formTarget) {
        formTarget.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      }
      setTimeout(function () { msgBox.focus(); }, 250);
    } else {
      window.location.href = pathPrefix + 'contact.html?audit_topic=' + encodeURIComponent(promptText);
    }
  }

  function appendAiMessage(role, contentHtml) {
    if (!aiMessages) return;
    var el = document.createElement('div');
    el.className = 'ts-ai-msg ts-ai-msg--' + role;
    el.innerHTML = contentHtml;
    aiMessages.appendChild(el);
    aiMessages.scrollTop = aiMessages.scrollHeight;
    return el;
  }

  function submitAiQuestion(questionText) {
    var q = String(questionText || '').trim();
    if (!q || aiBusy) return;
    aiBusy = true;
    if (aiSubmitBtn) aiSubmitBtn.disabled = true;

    appendAiMessage('user', escHtml(q));
    var thinkingEl = appendAiMessage('bot', '<p style="color:var(--text-muted)">Searching TSBR Texas Local SEO knowledge...</p>');

    runAskTsbrAi(q).then(function (res) {
      if (thinkingEl && thinkingEl.parentNode) thinkingEl.parentNode.removeChild(thinkingEl);

      var paragraphs = String(res.answer || '').split(/\n\n+/).map(function (p) {
        return '<p>' + escHtml(p) + '</p>';
      }).join('');

      var citesHtml = '';
      if (res.citations && res.citations.length) {
        citesHtml =
          '<div class="ts-ai-cites">' +
          '<div class="ts-ai-cites-label">Verified TSBR Sources</div>' +
          res.citations.map(function (c) {
            return (
              '<a class="ts-ai-cite" href="' + escHtml(resolveHref(c.url)) + '">' +
              '<strong>' + escHtml(c.title) + '</strong>' +
              '<span>' + escHtml(formatCategoryTag(c)) + ' &rarr;</span>' +
              '</a>'
            );
          }).join('') +
          '</div>';
      }

      var handoffBtnHtml =
        '<button type="button" class="ts-ai-handoff" data-audit-handoff="' +
        escHtml(res.suggestedAuditPrompt) +
        '">Send This to Mike for a Free 15-Point Audit &rarr;</button>';

      var msgEl = appendAiMessage(
        'bot',
        '<span class="ts-ai-source-tag">' + escHtml(res.source) + '</span>' +
        paragraphs +
        citesHtml +
        handoffBtnHtml
      );

      var handoffBtn = msgEl ? msgEl.querySelector('[data-audit-handoff]') : null;
      if (handoffBtn) {
        handoffBtn.addEventListener('click', function () {
          handoffToAudit(handoffBtn.getAttribute('data-audit-handoff') || q);
        });
      }
    }).finally(function () {
      aiBusy = false;
      if (aiSubmitBtn) aiSubmitBtn.disabled = false;
      if (aiInput) aiInput.focus();
    });
  }

  function openAiDrawer(prefillQuestion) {
    if (!aiOverlay) return;
    aiOverlay.classList.add('is-open');
    aiOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (prefillQuestion && String(prefillQuestion).trim()) {
      submitAiQuestion(prefillQuestion);
    } else if (aiInput) {
      setTimeout(function () { aiInput.focus(); }, 120);
    }
  }

  function closeAiDrawer() {
    if (!aiOverlay) return;
    aiOverlay.classList.remove('is-open');
    aiOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function mountAskTsbrAi() {
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'ts-ai-fab';
    fab.id = 'ts-ai-fab';
    fab.setAttribute('aria-label', 'Open Ask US Local SEO Advisor');
    fab.innerHTML = '<span class="ts-ai-fab-pulse" aria-hidden="true"></span><span>Ask US</span>';
    document.body.appendChild(fab);

    aiOverlay = document.createElement('div');
    aiOverlay.className = 'ts-ai-overlay';
    aiOverlay.id = 'ts-ai-overlay';
    aiOverlay.setAttribute('role', 'dialog');
    aiOverlay.setAttribute('aria-modal', 'true');
    aiOverlay.setAttribute('aria-hidden', 'true');
    aiOverlay.setAttribute('aria-label', 'Ask US Local SEO Advisor');

    var chipsHtml = STARTER_QUESTIONS.map(function (q) {
      return '<button type="button" class="ts-ai-chip" data-ai-chip="' + escHtml(q) + '">' + escHtml(q) + '</button>';
    }).join('');

    aiOverlay.innerHTML =
      '<div class="ts-ai-drawer">' +
      '  <div class="ts-ai-header">' +
      '    <div class="ts-ai-header-title">' +
      '      <strong>Ask US</strong>' +
      '      <span>Grounded in TSBR Texas B2B Local SEO &amp; GMB Data</span>' +
      '    </div>' +
      '    <button type="button" class="ts-ai-close" id="ts-ai-close" aria-label="Close AI Advisor">&times;</button>' +
      '  </div>' +
      '  <div class="ts-ai-messages" id="ts-ai-messages">' +
      '    <div class="ts-ai-msg ts-ai-msg--bot">' +
      '      <span class="ts-ai-source-tag">TSBR Texas SEO Intelligence</span>' +
      '      <p>Ask anything about ranking in the Texas Google Map Pack, getting cited in Google AI Overviews, our Arlington/DFW/Houston/Austin playbooks, or requesting a free 15-point audit.</p>' +
      '      <div class="ts-ai-chips">' + chipsHtml + '</div>' +
      '    </div>' +
      '  </div>' +
      '  <form class="ts-ai-form" id="ts-ai-form">' +
      '    <label for="ts-ai-input" class="visually-hidden">Ask a Texas local SEO question</label>' +
      '    <input type="text" id="ts-ai-input" placeholder="Ask about Houston Map Pack, GMB, AI Overviews..." autocomplete="off" maxlength="450">' +
      '    <button type="submit" id="ts-ai-submit">Ask &rarr;</button>' +
      '  </form>' +
      '</div>';

    document.body.appendChild(aiOverlay);

    aiMessages = document.getElementById('ts-ai-messages');
    aiInput = document.getElementById('ts-ai-input');
    aiSubmitBtn = document.getElementById('ts-ai-submit');
    var aiForm = document.getElementById('ts-ai-form');
    var aiClose = document.getElementById('ts-ai-close');

    fab.addEventListener('click', function () { openAiDrawer(); });
    aiClose.addEventListener('click', closeAiDrawer);
    aiOverlay.addEventListener('click', function (e) {
      if (e.target === aiOverlay) closeAiDrawer();
    });

    aiOverlay.querySelectorAll('[data-ai-chip]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        submitAiQuestion(chip.getAttribute('data-ai-chip'));
      });
    });

    aiForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = aiInput ? aiInput.value.trim() : '';
      if (!val) return;
      aiInput.value = '';
      submitAiQuestion(val);
    });

    document.querySelectorAll('[data-open-tsbr-ai]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openAiDrawer(btn.getAttribute('data-ai-prompt') || '');
      });
    });
  }

  mountAskTsbrAi();

  /* ── Pre-fill audit textarea from ?audit_topic=... ── */
  try {
    var urlParams = new URLSearchParams(window.location.search);
    var auditTopic = urlParams.get('audit_topic');
    if (auditTopic) {
      var contactTextarea = document.querySelector('#contact textarea[name="message"], main form textarea[name="message"]');
      if (contactTextarea && !contactTextarea.value) {
        contactTextarea.value = auditTopic;
      }
    }
  } catch (e) {}

  /* ── Interactive Semantic Texas Metro & Service Quick-Search ── */
  var quickForm = document.getElementById('ts-quick-search-form');
  var quickInput = document.getElementById('ts-quick-search-input');
  var quickResults = document.getElementById('ts-quick-search-results');
  var quickTimer = null;
  var quickSelectedIdx = -1;

  function updateQuickSelection(links) {
    links.forEach(function (a, i) {
      a.classList.toggle('is-selected', i === quickSelectedIdx);
    });
  }

  function renderQuickSearch(val) {
    if (!quickResults) return;
    var q = (val || '').trim();
    if (q.length < 2) {
      quickResults.classList.remove('is-open');
      quickResults.innerHTML = '';
      quickSelectedIdx = -1;
      return;
    }

    runSemanticSearch(q, 6).then(function (payload) {
      if (!quickInput || quickInput.value.trim() !== q) return;
      var hits = payload.results || [];
      quickSelectedIdx = -1;

      var headerBar =
        '<div class="ts-search-meta-bar">' +
        '<span>' + hits.length + ' match' + (hits.length === 1 ? '' : 'es') + ' found</span>' +
        '<span class="ts-search-engine-pill">' + escHtml(payload.source) + '</span>' +
        '</div>';

      var bodyHtml = '';
      if (!hits.length) {
        bodyHtml =
          '<a class="ts-search-hit" href="' + escHtml(pathPrefix + 'contact.html?audit_topic=' + encodeURIComponent(q)) + '">' +
          '<div class="ts-search-hit-head"><span>Request a custom audit for &ldquo;' + escHtml(q) + '&rdquo;</span><span class="ts-search-hit-tag">Free Audit &rarr;</span></div>' +
          '<div class="ts-search-hit-snippet">Mike Kaswatuka will analyze your Texas market, Google Map Pack rankings, and AI Overview gaps.</div>' +
          '</a>';
      } else {
        bodyHtml = hits.map(function (h) {
          return (
            '<a class="ts-search-hit" href="' + escHtml(resolveHref(h.url)) + '">' +
            '<div class="ts-search-hit-head">' +
            '<span>' + escHtml(h.title) + '</span>' +
            '<span class="ts-search-hit-tag">' + escHtml(formatCategoryTag(h)) + '</span>' +
            '</div>' +
            (h.snippet ? '<div class="ts-search-hit-snippet">' + escHtml(h.snippet) + '</div>' : '') +
            '</a>'
          );
        }).join('');
      }

      var askRow =
        '<button type="button" class="ts-search-ask-row" data-ask-query="' + escHtml(q) + '">' +
        '<span>Ask US about &ldquo;' + escHtml(q) + '&rdquo;</span>' +
        '<span>Get Grounded Answer &rarr;</span>' +
        '</button>';

      quickResults.innerHTML = headerBar + bodyHtml + askRow;
      quickResults.classList.add('is-open');

      var askBtn = quickResults.querySelector('[data-ask-query]');
      if (askBtn) {
        askBtn.addEventListener('click', function () {
          quickResults.classList.remove('is-open');
          openAiDrawer(askBtn.getAttribute('data-ask-query'));
        });
      }
    });
  }

  if (quickInput) {
    quickInput.addEventListener('input', function () {
      if (quickTimer) clearTimeout(quickTimer);
      var v = quickInput.value;
      quickTimer = setTimeout(function () { renderQuickSearch(v); }, 140);
    });
    quickInput.addEventListener('keydown', function (e) {
      if (!quickResults || !quickResults.classList.contains('is-open')) return;
      var links = Array.prototype.slice.call(quickResults.querySelectorAll('a.ts-search-hit'));
      if (!links.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        quickSelectedIdx = (quickSelectedIdx + 1) % links.length;
        updateQuickSelection(links);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        quickSelectedIdx = (quickSelectedIdx - 1 + links.length) % links.length;
        updateQuickSelection(links);
      } else if (e.key === 'Enter' && quickSelectedIdx >= 0 && links[quickSelectedIdx]) {
        e.preventDefault();
        window.location.href = links[quickSelectedIdx].getAttribute('href');
      } else if (e.key === 'Escape') {
        quickResults.classList.remove('is-open');
      }
    });
  }
  if (quickForm) {
    quickForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = quickInput ? quickInput.value.trim() : '';
      if (!q) return;
      var selected = quickResults ? (quickResults.querySelector('a.ts-search-hit.is-selected') || quickResults.querySelector('a.ts-search-hit')) : null;
      if (selected && quickResults.classList.contains('is-open')) {
        window.location.href = selected.getAttribute('href');
      } else {
        renderQuickSearch(q);
      }
    });
  }
  document.addEventListener('click', function (e) {
    if (quickResults && quickForm && !quickForm.contains(e.target) && !quickResults.contains(e.target)) {
      quickResults.classList.remove('is-open');
    }
  });

  /* ── Video Reel Lightbox Modal ── */
  var videoTriggers = document.querySelectorAll('[data-video-src]');
  var closeVideo = function () {};
  if (videoTriggers.length) {
    var modal = document.createElement('div');
    modal.className = 'cw-video-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'TSBR Strategy Video Player');
    modal.innerHTML =
      '<div class="cw-video-box">' +
      '<button type="button" class="cw-video-close" aria-label="Close video">&times;</button>' +
      '<video controls playsinline id="cw-modal-video"></video>' +
      '</div>';
    document.body.appendChild(modal);

    var modalVideo = modal.querySelector('#cw-modal-video');
    var modalClose = modal.querySelector('.cw-video-close');

    closeVideo = function () {
      modal.classList.remove('is-open');
      modalVideo.pause();
      modalVideo.removeAttribute('src');
      modalVideo.load();
    };

    function openVideoFromEl(el) {
      var src = el.getAttribute('data-video-src');
      if (!src) return;
      modalVideo.src = src;
      modal.classList.add('is-open');
      modalVideo.play().catch(function () {});
    }

    videoTriggers.forEach(function (el) {
      el.addEventListener('click', function () { openVideoFromEl(el); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openVideoFromEl(el);
        }
      });
    });

    modalClose.addEventListener('click', closeVideo);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeVideo();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeVideo();
      closeAiDrawer();
      if (quickResults) quickResults.classList.remove('is-open');
    }
  });

  /* ── Smooth anchor scrolling ── */
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      var href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      var target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    });
  });

  /* ── Scroll reveal (eager pre-reveal + hash-jump failsafe so cards never stall invisible) ── */
  if ('IntersectionObserver' in window && !reducedMotion) {
    var revealEls = document.querySelectorAll(
      '.ts-svc-card, .ts-3d-card, .ts-reel-card, .ts-why-item, .ts-impact-card, .ts-process-step, .ts-blog-card, .card, .case-study'
    );
    var revealIfInView = function () {
      var vh = window.innerHeight || 900;
      revealEls.forEach(function (el) {
        if (el.classList.contains('is-visible')) return;
        var rect = el.getBoundingClientRect();
        if (rect.top < vh + 120 && rect.bottom > -120) {
          el.classList.add('is-visible');
        }
      });
    };
    revealEls.forEach(function (el) { el.classList.add('cw-reveal'); });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: '120px 0px 120px 0px' });
    revealEls.forEach(function (el) { obs.observe(el); });
    revealIfInView();
    window.addEventListener('hashchange', function () { setTimeout(revealIfInView, 60); });
    window.addEventListener('scroll', revealIfInView, { passive: true });
  }

  /* ── Animated stat counters ── */
  if (!reducedMotion && 'IntersectionObserver' in window) {
    var statEls = document.querySelectorAll('.ts-about-stats strong, .ts-impact-stat strong');
    var statObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        statObs.unobserve(el);
        var raw = el.textContent.trim();
        var m = raw.match(/^([^0-9]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
        if (!m) return;
        var pre = m[1], target = parseFloat(m[2]), suf = m[3];
        var dec = m[2].indexOf('.') !== -1 ? m[2].split('.')[1].length : 0;
        var start = performance.now(), dur = 900;
        function step(now) {
          var t = Math.min(1, (now - start) / dur);
          var ease = 1 - Math.pow(1 - t, 3);
          el.textContent = pre + (target * ease).toFixed(dec) + suf;
          if (t < 1) requestAnimationFrame(step);
          else el.textContent = raw;
        }
        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    statEls.forEach(function (el) { statObs.observe(el); });
  }

  /* ── Blog hero carousel ── */
  var carousel = document.getElementById('blog-hero-carousel');
  var progressBar = document.getElementById('blog-hero-progress');
  var slideInterval = 6000;
  var progressTimer = null;

  function resetProgress() {
    if (!progressBar) return;
    progressBar.style.transition = 'none';
    progressBar.style.width = '0%';
    void progressBar.offsetWidth;
    if (reducedMotion) return;
    progressBar.style.transition = 'width ' + slideInterval + 'ms linear';
    progressBar.style.width = '100%';
  }

  if (carousel) {
    var slides = carousel.querySelectorAll('.blog-hero-slide');
    var dots = document.querySelectorAll('.blog-hero-dot');
    var current = 0;

    function showSlide(index) {
      slides.forEach(function (slide, i) { slide.classList.toggle('is-active', i === index); });
      dots.forEach(function (dot, i) { dot.classList.toggle('is-active', i === index); });
      current = index;
      resetProgress();
    }

    dots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        showSlide(parseInt(dot.getAttribute('data-slide'), 10));
        if (progressTimer) clearInterval(progressTimer);
        if (slides.length > 1 && !reducedMotion) {
          progressTimer = setInterval(function () { showSlide((current + 1) % slides.length); }, slideInterval);
        }
      });
    });

    showSlide(0);
    if (slides.length > 1 && !reducedMotion) {
      progressTimer = setInterval(function () { showSlide((current + 1) % slides.length); }, slideInterval);
    }
  }

  /* ── Blog sidebar drawer & search ── */
  var sidebar = document.getElementById('blog-sidebar');
  var sidebarOpen = document.getElementById('blog-sidebar-open');
  var sidebarClose = document.getElementById('blog-sidebar-close');
  var blogSearch = document.querySelector('[data-blog-search]');

  function setSidebarOpen(open) {
    if (!sidebar) return;
    sidebar.classList.toggle('is-open', open);
    if (sidebarOpen) sidebarOpen.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.style.overflow = open && window.innerWidth < 1080 ? 'hidden' : '';
  }

  if (sidebarOpen) sidebarOpen.addEventListener('click', function () { setSidebarOpen(true); });
  if (sidebarClose) sidebarClose.addEventListener('click', function () { setSidebarOpen(false); });
  if (sidebar) {
    sidebar.addEventListener('click', function (e) {
      if (e.target === sidebar) setSidebarOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sidebar.classList.contains('is-open')) setSidebarOpen(false);
    });
  }

  if (blogSearch) {
    blogSearch.addEventListener('input', function () {
      var q = blogSearch.value.toLowerCase().trim();
      document.querySelectorAll('.blog-sidebar-post[data-search-title]').forEach(function (el) {
        var title = el.getAttribute('data-search-title') || '';
        el.style.display = !q || title.indexOf(q) !== -1 ? '' : 'none';
      });
      document.querySelectorAll('.blog-sidebar-list a[data-search-title]').forEach(function (el) {
        var title = el.getAttribute('data-search-title') || '';
        var li = el.closest('li');
        if (li) li.style.display = !q || title.indexOf(q) !== -1 ? '' : 'none';
      });
    });
  }

  /* ── Live Self-Serve Subscription Sign-Up Flow on contact.html ── */
  var contactSubSelect = document.getElementById('contact-subscription-tier');
  if (contactSubSelect) {
    var contactForm = contactSubSelect.closest('form');
    if (contactForm) {
      contactForm.setAttribute('data-tsbr-subscription-form', '1');
      contactForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var submitBtn = contactForm.querySelector('button[type="submit"]');
        var origText = submitBtn ? submitBtn.textContent : 'Submit';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Activating Live Subscription...';
        }

        var fd = new FormData(contactForm);
        var biz = String(fd.get('business') || '').trim();
        var planId = String(fd.get('subscription_tier') || 'starter-audit').trim();
        var billing = String(fd.get('billing_interval') || 'monthly').trim();
        var metro = String(fd.get('city') || 'Arlington / DFW').trim();
        var branches = parseInt(String(fd.get('branches') || '1'), 10) || 1;
        var payload = {
          contactName: String(fd.get('name') || '').trim(),
          businessName: biz,
          email: String(fd.get('email') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          website: String(fd.get('website') || '').trim(),
          metro: metro,
          vertical: String(fd.get('industry') || 'Commercial Contracting').trim(),
          branches: branches,
          planId: planId,
          billingInterval: planId === 'starter-audit' ? 'one-time' : planId === 'enterprise-texas' ? 'custom' : billing,
          message: String(fd.get('message') || '').trim()
        };

        var localSignupFn = function () {
          var slug = biz.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'client';
          var subId = 'sub-' + slug + '-' + String(Date.now()).slice(-4);
          var tok = 'TSBR-CL-' + biz.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X') + String(Date.now()).slice(-4);
          var invId = 'INV-TSBR-' + String(Date.now()).slice(-6);
          var prices = {
            'starter-audit': 0,
            'local-velocity': payload.billingInterval === 'yearly' ? 635 : 795,
            'multi-metro-growth': payload.billingInterval === 'yearly' ? 1195 : 1495,
            'enterprise-texas': Math.max(2950, 2200 + branches * 175)
          };
          var planNames = {
            'starter-audit': '15-Point Audit',
            'local-velocity': 'Local Velocity',
            'multi-metro-growth': 'Multi-Metro Growth',
            'enterprise-texas': 'Enterprise Texas'
          };
          var amt = prices[planId] !== undefined ? prices[planId] : 0;
          var nowIso = new Date().toISOString();
          var subObj = {
            id: subId,
            businessName: biz,
            contactName: payload.contactName || 'Client Owner',
            email: payload.email,
            phone: payload.phone,
            website: payload.website || 'https://tsbrenterprises.com',
            metro: metro,
            vertical: payload.vertical,
            branches: branches,
            planId: planId,
            planName: planNames[planId] || '15-Point Audit',
            billingInterval: payload.billingInterval,
            customMonthlyRate: planId === 'enterprise-texas' ? amt : null,
            status: 'active',
            billingStatus: amt === 0 ? 'paid' : 'pending-payment',
            tenantNamespace: 'tenant-' + slug,
            portalToken: tok,
            customGrants: [],
            customRevokes: [],
            adminNotes: payload.message || 'Self-serve website signup',
            createdAt: nowIso
          };
          var invObj = {
            id: invId,
            subscriptionId: subId,
            businessName: biz,
            contactName: subObj.contactName,
            email: payload.email,
            metro: metro,
            planId: planId,
            planName: subObj.planName,
            billingInterval: payload.billingInterval,
            amountDollars: amt,
            amountCents: amt * 100,
            currency: 'USD',
            status: amt === 0 ? 'paid' : 'open',
            dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
            paidAt: amt === 0 ? nowIso : null,
            paymentMethod: amt === 0 ? 'Complimentary Starter Audit' : '',
            lineItems: [{ description: subObj.planName + ' — ' + metro + ' (' + branches + ' branch' + (branches > 1 ? 'es' : '') + ')', quantity: 1, unitPrice: amt, total: amt }],
            notes: 'Self-serve subscription invoice generated on sign-up.',
            createdAt: nowIso
          };
          try {
            var curSubs = JSON.parse(localStorage.getItem('tsbr_saas_subscriptions_v1') || '[]');
            if (!Array.isArray(curSubs)) curSubs = [];
            curSubs.unshift(subObj);
            localStorage.setItem('tsbr_saas_subscriptions_v1', JSON.stringify(curSubs));

            var curInvs = JSON.parse(localStorage.getItem('tsbr_saas_invoices_v1') || '[]');
            if (!Array.isArray(curInvs)) curInvs = [];
            curInvs.unshift(invObj);
            localStorage.setItem('tsbr_saas_invoices_v1', JSON.stringify(curInvs));
          } catch (err) {}

          return Promise.resolve({
            ok: true,
            subscription: subObj,
            invoice: invObj,
            portalToken: tok,
            loginUrl: 'app/admin.html?mode=client&token=' + encodeURIComponent(tok),
            billingUrl: 'app/billing.html?inv=' + encodeURIComponent(invId),
            checkoutUrl: 'app/billing.html?inv=' + encodeURIComponent(invId)
          });
        };

        var reqPromise = isStaticLocal
          ? localSignupFn()
          : fetch('/api/signup-subscription', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify(payload)
            }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
              .then(function (res) {
                if (!res.ok || !res.data || !res.data.ok) throw new Error((res.data && res.data.error) || 'Subscription signup failed');
                return res.data;
              });

        reqPromise
          .then(function (data) {
            var statusEl = contactForm.querySelector('.ts-form-status');
            if (!statusEl) {
              statusEl = document.createElement('div');
              statusEl.className = 'ts-form-status alert-box';
              statusEl.setAttribute('role', 'status');
              statusEl.style.marginTop = '1rem';
              contactForm.appendChild(statusEl);
            }
            var invAmt = data.invoice ? Number(data.invoice.amountDollars || 0) : 0;
            var payBtnHtml = invAmt > 0
              ? '<a href="' + escHtml(data.checkoutUrl || data.billingUrl) + '" class="btn btn-primary btn-sm" style="margin-right:0.5rem;margin-top:0.65rem">Pay Invoice ($' + invAmt.toLocaleString() + ') &rarr;</a>'
              : '<a href="' + escHtml(data.billingUrl) + '" class="btn btn-outline-light btn-sm" style="margin-right:0.5rem;margin-top:0.65rem">View $0 Audit Receipt</a>';

            statusEl.innerHTML =
              '<strong>Live Subscription Provisioned: ' + escHtml(data.subscription.businessName) + ' (' + escHtml(data.subscription.planName) + ')</strong><br>' +
              '<span style="font-size:0.86rem">Client Portal Token: <code>' + escHtml(data.portalToken) + '</code> &middot; Invoice: <code>' + escHtml(data.invoice ? data.invoice.id : '') + '</code></span><br>' +
              payBtnHtml +
              '<a href="' + escHtml(data.loginUrl) + '" class="btn btn-outline-light btn-sm" style="margin-top:0.65rem">Sign In to Your Client Portal &rarr;</a>';
            statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          })
          .catch(function (err) {
            var statusEl = contactForm.querySelector('.ts-form-status');
            if (!statusEl) {
              statusEl = document.createElement('div');
              statusEl.className = 'ts-form-status alert-box';
              statusEl.style.marginTop = '1rem';
              contactForm.appendChild(statusEl);
            }
            statusEl.textContent = err.message || 'Unable to activate subscription right now. Please call (682) 358-3942.';
          })
          .finally(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = origText;
            }
          });
      });
    }
  }

  /* ── Progressive Lead-Enriched Form Handling via /api/subscribe (Cloudflare Pages) ── */
  if (!isStaticLocal) {
    document.querySelectorAll('form[action*="formsubmit.co"]').forEach(function (form) {
      if (form.getAttribute('data-tsbr-subscription-form') === '1') return;
      form.addEventListener('submit', function (e) {
        if (form.getAttribute('data-tsbr-native-submit') === '1') return;
        var emailInput = form.querySelector('input[type="email"], input[name="email"]');
        if (!emailInput || !emailInput.value.trim()) return;
        e.preventDefault();

        var submitBtn = form.querySelector('button[type="submit"]');
        var origText = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Sending...';
        }

        var fd = new FormData(form);
        var isNewsletter = form.classList.contains('blog-sidebar-subscribe') ||
          String(fd.get('_subject') || '').toLowerCase().indexOf('newsletter') !== -1;

        var estTierNode = form.querySelector('#ts-estimate-tier');
        var rawMsg = String(fd.get('message') || '').trim();
        var locationsVal = String(fd.get('locations') || '').trim();
        var estTierVal = estTierNode ? String(estTierNode.textContent || '').trim() : '';
        var enrichedMsg = rawMsg;
        if (estTierVal) {
          enrichedMsg = '[Scope: ' + estTierVal + (locationsVal ? ' | Locations: ' + locationsVal : '') + '] ' + rawMsg;
        }
        var payload = {
          campaign: isNewsletter ? 'newsletter' : 'audit-series',
          email: String(fd.get('email') || emailInput.value || '').trim(),
          name: String(fd.get('name') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          business: String(fd.get('business') || fd.get('company') || '').trim(),
          metro: String(fd.get('metro') || fd.get('city') || fd.get('market') || '').trim(),
          service: String(fd.get('service') || '').trim(),
          locations: locationsVal,
          estimated_tier: estTierVal,
          subscription_tier: String(fd.get('subscription_tier') || '').trim(),
          billing_interval: String(fd.get('billing_interval') || '').trim(),
          message: enrichedMsg
        };

        fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        })
          .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, data: d }; }); })
          .then(function (r) {
            if (!r.ok || !r.data || !r.data.ok) throw new Error('fallback');
            var statusEl = form.querySelector('.ts-form-status');
            if (!statusEl) {
              statusEl = document.createElement('div');
              statusEl.className = 'ts-form-status alert-box';
              statusEl.setAttribute('role', 'status');
              form.appendChild(statusEl);
            }
            var rec = r.data.recommended || {};
            var links = '';
            if (rec.caseStudy && rec.caseStudy.url) {
              links += '<br><strong>Recommended Proof:</strong> <a href="' + escHtml(resolveHref(rec.caseStudy.url)) + '">' + escHtml(rec.caseStudy.title) + ' &rarr;</a>';
            }
            if (rec.guide && rec.guide.url) {
              links += '<br><strong>Quick-Win Guide:</strong> <a href="' + escHtml(resolveHref(rec.guide.url)) + '">' + escHtml(rec.guide.title) + ' &rarr;</a>';
            }
            statusEl.innerHTML = '<strong>' + escHtml(r.data.message || 'Request received!') + '</strong>' + links;
            form.reset();
          })
          .catch(function () {
            form.setAttribute('data-tsbr-native-submit', '1');
            form.submit();
          })
          .finally(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = origText;
            }
          });
      });
    });
  }

  /* ── Global Animated Kinetic Morph Background (All Pages, Self-Contained) ── */
  (function mountKineticMorphStage() {
    if (document.getElementById('ts-kinetic-stage')) return;
    var stage = document.createElement('div');
    stage.className = 'ts-kinetic-stage';
    stage.id = 'ts-kinetic-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML =
      '<div class="ts-morph-blob ts-morph-blob--a"></div>' +
      '<div class="ts-morph-blob ts-morph-blob--b"></div>' +
      '<div class="ts-morph-blob ts-morph-blob--c"></div>' +
      '<canvas class="ts-kinetic-canvas" id="ts-kinetic-morph-canvas"></canvas>' +
      '<div class="ts-kinetic-grain"></div>';
    document.body.insertBefore(stage, document.body.firstChild);

    var canvas = document.getElementById('ts-kinetic-morph-canvas');
    if (!canvas || !canvas.getContext) return;
    var kctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = 0, h = 0;
    var ptrX = 0.5, ptrY = 0.45, curX = 0.5, curY = 0.45;
    var tPhase = 0;

    function resizeKinetic() {
      w = Math.max(320, window.innerWidth);
      h = Math.max(460, window.innerHeight);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      kctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeKinetic();
    window.addEventListener('resize', resizeKinetic, { passive: true });
    window.addEventListener('pointermove', function (e) {
      if (w > 0 && h > 0) {
        ptrX = e.clientX / w;
        ptrY = e.clientY / h;
      }
    }, { passive: true });

    function drawKineticFrame(advance) {
      if (advance) {
        tPhase += 0.0095;
        curX += (ptrX - curX) * 0.04;
        curY += (ptrY - curY) * 0.04;
      }
      kctx.clearRect(0, 0, w, h);

      var scrollShift = (window.scrollY || 0) * 0.00045;
      var cx = w * (0.5 + (curX - 0.5) * 0.12);
      var cy = h * (0.48 + (curY - 0.5) * 0.1);
      var morphMix = (Math.sin(tPhase * 0.45) + 1) * 0.5;

      // 1. Kinetic Morphing Harmonic Contour Rings (morph smoothly between circle, organic wave, and architectural diamond)
      var ringTotal = 6;
      var segs = 96;
      for (var r = 0; r < ringTotal; r++) {
        var frac = (r + 1) / ringTotal;
        var baseR = Math.min(w, h) * (0.18 + frac * 0.44);
        kctx.beginPath();
        for (var s = 0; s <= segs; s++) {
          var a = (s / segs) * Math.PI * 2;
          var wave1 = Math.sin(a * 3 + tPhase * (1.1 + r * 0.12) + scrollShift * 3) * (24 + r * 5);
          var wave2 = Math.cos(a * 5 - tPhase * 0.85 + r * 0.7) * (16 * morphMix);
          var pinch = Math.cos(a * 2 + tPhase * 0.5) * (28 * (1 - morphMix));
          var radX = (baseR + wave1 + wave2 + pinch) * (1.28 + 0.12 * Math.sin(tPhase * 0.3 + r));
          var radY = (baseR + wave1 * 0.8 - wave2) * (0.72 + 0.18 * morphMix);
          var px = cx + Math.cos(a + r * 0.18 + tPhase * 0.08) * radX;
          var py = cy + Math.sin(a + r * 0.18 + tPhase * 0.08) * radY;
          if (s === 0) kctx.moveTo(px, py);
          else kctx.lineTo(px, py);
        }
        kctx.closePath();
        var isCrimson = r % 2 === 0;
        var alpha = isCrimson ? (0.14 - frac * 0.06) : (0.1 - frac * 0.04);
        kctx.strokeStyle = isCrimson
          ? 'rgba(225, 29, 46, ' + Math.max(0.03, alpha).toFixed(3) + ')'
          : 'rgba(220, 224, 240, ' + Math.max(0.025, alpha).toFixed(3) + ')';
        kctx.lineWidth = isCrimson ? 1.25 : 0.9;
        kctx.stroke();
      }

      // 2. Flowing Kinetic Morph Ribbons spanning viewport width
      var ribbonCount = 4;
      for (var b = 0; b < ribbonCount; b++) {
        kctx.beginPath();
        var yBase = h * (0.22 + b * 0.2);
        var steps = 64;
        for (var k = 0; k <= steps; k++) {
          var u = k / steps;
          var x = u * w;
          var y = yBase
            + Math.sin(u * Math.PI * (2.2 + b * 0.45) + tPhase * (0.9 + b * 0.15) + scrollShift * 4) * (36 + b * 12)
            + Math.cos(u * Math.PI * 4.5 - tPhase * 0.6 + b) * (18 * morphMix)
            + (curY - 0.5) * 40 * Math.sin(u * Math.PI);
          if (k === 0) kctx.moveTo(x, y);
          else kctx.lineTo(x, y);
        }
        var grad = kctx.createLinearGradient(0, yBase, w, yBase);
        grad.addColorStop(0, 'rgba(225, 29, 46, 0)');
        grad.addColorStop(0.3, b % 2 === 0 ? 'rgba(225, 29, 46, 0.22)' : 'rgba(255, 255, 255, 0.11)');
        grad.addColorStop(0.7, b % 2 === 0 ? 'rgba(251, 113, 133, 0.16)' : 'rgba(225, 29, 46, 0.16)');
        grad.addColorStop(1, 'rgba(225, 29, 46, 0)');
        kctx.strokeStyle = grad;
        kctx.lineWidth = 1.15;
        kctx.stroke();
      }
    }

    drawKineticFrame(false);
    if (!reducedMotion) {
      var kRaf = null;
      var kTick = function () {
        drawKineticFrame(true);
        kRaf = requestAnimationFrame(kTick);
      };
      kRaf = requestAnimationFrame(kTick);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden && kRaf) { cancelAnimationFrame(kRaf); kRaf = null; }
        else if (!document.hidden && !kRaf) { kRaf = requestAnimationFrame(kTick); }
      });
    }
  })();

  /* ── Obsidian Kinetic Morphing Particle Vortex (Self-Contained Hero Background) ── */
  var vortexCanvas = document.getElementById('ts-vortex-canvas');
  if (vortexCanvas && vortexCanvas.getContext) {
    var ctx = vortexCanvas.getContext('2d');
    var particles = [];
    var ringCount = 34;
    var dotsPerRing = 36;
    var vPhase = 0;
    for (var r = 0; r < ringCount; r++) {
      var t = r / (ringCount - 1);
      for (var d = 0; d < dotsPerRing; d++) {
        particles.push({
          t: t,
          angle: (d / dotsPerRing) * Math.PI * 2 + r * 0.21,
          speed: 0.0024 + (1 - Math.abs(t - 0.55)) * 0.0042,
          size: 0.75 + ((r + d) % 3) * 0.45,
          accent: (r === 14 || r === 18 || r === 22) && d % 4 === 0
        });
      }
    }

    function resizeVortex() {
      var rect = vortexCanvas.parentElement ? vortexCanvas.parentElement.getBoundingClientRect() : { width: window.innerWidth, height: 760 };
      vortexCanvas.width = Math.max(320, Math.floor(rect.width));
      vortexCanvas.height = Math.max(460, Math.floor(rect.height));
    }
    resizeVortex();
    window.addEventListener('resize', resizeVortex, { passive: true });

    function drawVortex(advance) {
      var w = vortexCanvas.width;
      var h = vortexCanvas.height;
      ctx.clearRect(0, 0, w, h);
      if (advance) vPhase += 0.007;
      var cx = w * 0.5;
      // Smooth 3-state morph factor: funnel <-> twisted ribbon <-> orbital sphere-torus
      var morphA = (Math.sin(vPhase) + 1) * 0.5;
      var morphB = (Math.cos(vPhase * 0.65) + 1) * 0.5;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (advance) p.angle += p.speed;
        var yNorm = p.t;
        var waist = Math.abs(yNorm - 0.62);
        var funnelR = (0.075 + Math.pow(waist * 1.45, 1.85) * 0.56) * w;
        var sphereR = (Math.sin(yNorm * Math.PI) * 0.36 + 0.08) * w;
        var ribbonWave = Math.sin(p.angle * 2 + vPhase * 1.5 + yNorm * 4) * (0.06 * w * morphB);
        var radiusX = funnelR * (1 - morphA * 0.48) + sphereR * (morphA * 0.48) + ribbonWave;
        var radiusY = radiusX * (0.2 + 0.1 * morphB);
        var x = cx + Math.cos(p.angle) * radiusX;
        var y = (0.03 + yNorm * 0.92) * h + Math.sin(p.angle) * radiusY;
        var depth = (Math.sin(p.angle) + 1) * 0.5;
        var alpha = 0.09 + depth * 0.46;
        ctx.fillStyle = p.accent
          ? 'rgba(225, 29, 46, ' + (0.34 + depth * 0.56).toFixed(2) + ')'
          : 'rgba(232, 232, 244, ' + alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawVortex(false);
    if (!reducedMotion) {
      var rafId = null;
      var tick = function () {
        drawVortex(true);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden && rafId) { cancelAnimationFrame(rafId); rafId = null; }
        else if (!document.hidden && !rafId) { rafId = requestAnimationFrame(tick); }
      });
    }
  }

  /* ── Obsidian Pricing Monthly / Yearly Toggle + Plan Handoff Links ── */
  var priceToggleBtns = document.querySelectorAll('[data-billing-mode]');
  if (priceToggleBtns.length) {
    priceToggleBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-billing-mode');
        priceToggleBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        document.querySelectorAll('[data-price-monthly]').forEach(function (el) {
          var val = mode === 'yearly' ? el.getAttribute('data-price-yearly') : el.getAttribute('data-price-monthly');
          if (val) el.textContent = val;
        });
        document.querySelectorAll('[data-plan-cta]').forEach(function (a) {
          var pid = a.getAttribute('data-plan-cta');
          if (pid === 'local-velocity' || pid === 'multi-metro-growth') {
            a.setAttribute('href', 'contact.html?plan=' + encodeURIComponent(pid) + '&billing=' + encodeURIComponent(mode));
          }
        });
      });
    });
  }

  /* ── Contact Page Subscription Plan Banner & Auto-Selection (?plan=&billing=&client=) ── */
  var planBanner = document.getElementById('ts-plan-banner');
  var planSelect = document.getElementById('contact-subscription-tier');
  if (planBanner && planSelect) {
    var PLAN_META = {
      'starter-audit': {
        title: 'Starter Audit — 15-Point Audit ($0 / one-time)',
        cta: 'Request Free 15-Point Audit',
        summary: 'Includes Written 15-point Texas SEO audit, Top-3 local competitor breakdown, AI Overview citation snapshot, and direct review by Mike Kaswatuka.',
        services: ['Texas Local SEO', 'AI Search & Overviews', 'All Services Overview']
      },
      'local-velocity': {
        title: 'Single Metro — Local Velocity',
        monthly: '$795 / month',
        yearly: '$635 / month (Annual -20%)',
        cta: 'Activate Local Velocity Plan',
        summary: 'Includes Full GMB Velocity System setup, Weekly geo-relevant GBP posts, 70+ Tier-1 & B2B NAP citations, B2B verified review workflow, and Monthly Map Pack grid report.',
        services: ['Google Business Profile', 'Texas Local SEO', 'B2B Lead Generation']
      },
      'multi-metro-growth': {
        title: 'Most Popular — Multi-Metro Growth',
        monthly: '$1,495 / month',
        yearly: '$1,195 / month (Annual -20%)',
        cta: 'Book Multi-Metro Strategy Call',
        summary: 'Everything in Local Velocity + AI Overview & GEO schema engine, Multi-corridor location silos, Competitor Map Pack spam defense, TSBR Growth OS client access, and direct line to Mike Kaswatuka.',
        services: ['Google Business Profile', 'AI Search & Overviews', 'Texas Local SEO', 'B2B Lead Generation', 'TSBR Growth OS (SaaS)']
      },
      'enterprise-texas': {
        title: 'Statewide — Enterprise Texas (Custom / multi-branch)',
        cta: 'Request Enterprise Texas SLA',
        summary: 'Everything in Multi-Metro + Unlimited Texas branch locations, Dedicated tenant Vector Brain, Custom cannibalization audits, and Executive SLA & quarterly roadmap.',
        services: ['All Services Overview', 'Google Business Profile', 'AI Search & Overviews', 'Texas Local SEO', 'B2B Lead Generation', 'TSBR Growth OS (SaaS)']
      }
    };
    try {
      var cp = new URLSearchParams(window.location.search);
      var planKey = cp.get('plan');
      var billingKey = cp.get('billing') || 'monthly';
      var clientKey = cp.get('client');
      var auditTopic = cp.get('audit_topic');
      var billInput = document.getElementById('contact-billing-interval');
      var bizInput = document.getElementById('contact-business');
      var msgInput = document.getElementById('contact-message');
      var subBtn = document.getElementById('contact-submit-btn');

      if (billInput) billInput.value = billingKey;
      if (clientKey && bizInput && !bizInput.value) bizInput.value = clientKey;
      if (auditTopic && msgInput && !msgInput.value) msgInput.value = 'Audit focus: ' + auditTopic;

      if (planKey && PLAN_META[planKey]) {
        var meta = PLAN_META[planKey];
        planSelect.value = planKey;
        var priceTxt = meta[billingKey] ? ' — ' + meta[billingKey] : '';
        planBanner.innerHTML =
          '<strong>Selected Subscription: ' + escHtml(meta.title + priceTxt) + '</strong><br>' +
          '<span style="font-size:0.86rem;opacity:0.9">' + escHtml(meta.summary) + '</span>';
        planBanner.style.display = 'block';
        if (subBtn) subBtn.textContent = meta.cta;
        document.querySelectorAll('input[name="interest"]').forEach(function (cb) {
          if (meta.services.indexOf(cb.value) !== -1) cb.checked = true;
        });
      }
    } catch (e) {}
  }

  /* ── Testimonials Page: Market Quote Filter & Live Visibility Scope Estimator ── */
  var quoteGrid = document.getElementById('ts-quote-grid');
  if (quoteGrid) {
    var filterBtns = document.querySelectorAll('[data-quote-filter]');
    var quoteCards = quoteGrid.querySelectorAll('.quote-card');
    var quoteCountEl = document.getElementById('ts-quote-count');
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-quote-filter') || 'all';
        filterBtns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        var visible = 0;
        quoteCards.forEach(function (card) {
          var metro = card.getAttribute('data-metro') || '';
          var show = target === 'all' || metro === target;
          card.classList.toggle('is-hidden', !show);
          if (show) visible++;
        });
        if (quoteCountEl) {
          quoteCountEl.textContent = 'Showing ' + visible + ' verified ' + (visible === 1 ? 'review' : 'reviews');
        }
      });
    });
  }

  var estService = document.getElementById('est-service');
  var estLocations = document.getElementById('est-locations');
  var estCity = document.getElementById('est-city');
  var estTierEl = document.getElementById('ts-estimate-tier');
  var estSummaryEl = document.getElementById('ts-estimate-summary');
  if (estService && estLocations && estTierEl && estSummaryEl) {
    var updateEstimatePreview = function () {
      var loc = estLocations.value || '1';
      var svc = estService.value || 'GMB Optimization & Map Pack Velocity';
      var market = (estCity && estCity.value) ? estCity.value : 'your primary market';
      var tier = 'Single-Market Velocity Sprint (30–74 Days)';
      var detail = 'Includes 15-point forensic GBP audit, top-3 Map Pack roadmap, entity schema build, and AI Overview citation baseline for ' + market + '.';
      if (loc === '2-5') {
        tier = 'Multi-Branch Regional Authority (60–90 Days)';
        detail = 'Covers 2–5 locations with unified NAP governance, branch-level GBP velocity, anti-cannibalization architecture, and ' + svc + ' across ' + market + '.';
      } else if (loc === '6-15') {
        tier = 'Multi-Metro Dominance Program (90-Day Rollout)';
        detail = 'Deploys dedicated metro silos, 7×7 geo-grid telemetry, executive media placement, and AI citation tracking for 6–15 branches across ' + market + '.';
      } else if (loc === '16+') {
        tier = 'Enterprise Statewide / Global Growth OS';
        detail = 'Full TSBR Growth OS deployment with custom multi-market entity authority, executive PR placement, and automated branch defense across ' + market + '.';
      }
      estTierEl.textContent = tier;
      estSummaryEl.textContent = detail;
    };
    estService.addEventListener('change', updateEstimatePreview);
    estLocations.addEventListener('change', updateEstimatePreview);
    if (estCity) estCity.addEventListener('change', updateEstimatePreview);
    updateEstimatePreview();
  }

  /* ── Form fallback ── */
  document.querySelectorAll('form[data-tsbr-form="fallback"]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.getAttribute('data-tsbr-email') || 'hello@tsbrenterprises.com';
      var data = new FormData(form);
      var lines = [];
      var subject = 'TSBR Website Inquiry';
      data.forEach(function (value, key) {
        if (key === '_subject') subject = value;
        else if (value) lines.push(key + ': ' + value);
      });
      window.location.href =
        'mailto:' + email +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(lines.join('\n'));
    });
  });
})();
