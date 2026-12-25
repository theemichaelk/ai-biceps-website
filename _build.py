#!/usr/bin/env python3
"""Generate all TSBR website pages with unified design and rich content."""

import json
import random
import re
from datetime import date
from html import escape as hescape
from pathlib import Path

from _content import (
    ABOUT_TIMELINE,
    ABOUT_VALUES,
    AI_NEWS_ARTICLES,
    AUDIT_INCLUDES,
    AUDIT_SUMMARY,
    BLOG_ARTICLES,
    BLOG_IMAGE_MAP,
    BLOG_INLINE_IMAGES,
    BLOG_YOUTUBE_VIDEOS,
    CASE_STUDIES,
    FAQ_ITEMS,
    INDUSTRIES,
    LOCATION_RICH,
    PROCESS_STEPS,
    SERVICE_RICH,
    TESTIMONIALS,
    WHY_TSBR,
    case_study_html,
    faq_html,
    testimonials_html,
    quote_cards_html,
    gmb_reviews_html,
    founder_bio_html,
    FOUNDER,
)
from _content_extra import (
    ARLINGTON_PATHWAY,
    COMPARISON_ROWS,
    EEAT_CREDENTIALS,
    ENGAGEMENT_MONTHS,
    EXTRA_FAQ,
    FOUNDER_BIO_HTML,
    GMB_SIGNALS,
    KEYWORD_INTENTS,
    DOMINANCE_SHOWCASE,
    MEDIA_GALLERY,
    VIDEO_ASSETS,
)
from _config import FORMSPREE_ENDPOINT, GA_MEASUREMENT_ID, GOOGLE_MAPS_EMBED, SOCIAL_URLS

HOME_FAQ = FAQ_ITEMS[:6]
FULL_FAQ = FAQ_ITEMS + EXTRA_FAQ

LOCATION_KEYWORD_MARKET = {
    "arlington-tx-seo-marketing-consultant.html": "DFW / Arlington",
    "dallas-tx-seo-marketing-consultant.html": "DFW / Arlington",
    "fort-worth-tx-seo-marketing-consultant.html": "DFW / Arlington",
    "plano-frisco-dfw-north-tx-seo-marketing-consultant.html": "DFW / Arlington",
    "houston-tx-seo-marketing-consultant.html": "Houston",
    "the-woodlands-katy-tx-seo-marketing-consultant.html": "Houston",
    "austin-tx-seo-marketing-consultant.html": "Austin",
    "round-rock-cedar-park-georgetown-tx-seo-marketing-consultant.html": "Austin",
    "san-antonio-tx-seo-marketing-consultant.html": "San Antonio",
    "texas-statewide-seo-marketing-consultant.html": None,
}

ROOT = Path(__file__).parent
PHONE = "(682) 358-3942"
PHONE_TEL = "+16823583942"
EMAIL = "hello@tsbrenterprises.com"
ADDRESS = "518 Brynmawr Ct, Arlington, TX 76014"
DOMAIN = "https://tsbrenterprises.com"
YEAR = "2026"
OG_IMAGE = f"{DOMAIN}/assets/images/v2/hero-executive-red.jpg"
GEO_LAT = 32.7357
GEO_LON = -97.1081
_BUILD_DATE = date.today()
SITEMAP_LASTMOD = _BUILD_DATE.isoformat()
BUILD_VERSION = f"{_BUILD_DATE.strftime('%Y%m%d')}v38"

PORTFOLIO_IMAGES = [
    "assets/images/hero-branded-8.jpg",
    "assets/images/hero-branded-9.jpg",
    "assets/images/hero-branded-aggressive-10.jpg",
]

BLOG_SERVICE_MAP = {
    "GMB": "gmb-optimization.html",
    "Guide": "gmb-optimization.html",
    "Local SEO": "local-seo-texas.html",
    "AI": "ai-search-optimization.html",
    "Citations": "local-seo-texas.html",
    "Technical": "local-seo-texas.html",
    "B2B": "b2b-lead-generation.html",
    "Content": "ai-search-optimization.html",
}

SERVICE_META = {
    "gmb-optimization.html": {
        "title": "GMB Optimization | Texas Map Pack Experts",
        "meta_desc": "Elite Google Business Profile optimization for top-3 Map Pack positions across Texas B2B markets.",
        "eyebrow": "Google Business Profile",
        "h1": "GMB optimization that actually moves the needle",
        "lead": "We engineer every Google signal so your Texas B2B company owns the Map Pack and gets cited in AI Overviews.",
    },
    "ai-search-optimization.html": {
        "title": "AI Search Optimization | Texas AI Overview Experts",
        "meta_desc": "Generative Engine Optimization for Texas B2B — get cited in Google AI Overviews and AI-powered search.",
        "eyebrow": "AI Search",
        "h1": "Get cited when buyers ask AI",
        "lead": "We build entity authority and structured content so generative search recommends your business as the trusted answer.",
    },
    "local-seo-texas.html": {
        "title": "Local SEO Texas | B2B Search Dominance",
        "meta_desc": "Full local SEO services for Texas B2B companies — citations, on-page, content, and technical optimization.",
        "eyebrow": "Local SEO",
        "h1": "Full local SEO built for Texas",
        "lead": "From citations to content silos, we build the complete local search foundation your B2B company needs.",
    },
    "b2b-lead-generation.html": {
        "title": "B2B Lead Generation | Texas Search-Driven Leads",
        "meta_desc": "Search-driven B2B lead systems for Texas companies — qualified commercial inquiries, not vanity traffic.",
        "eyebrow": "B2B Leads",
        "h1": "Leads that close, not clicks that bounce",
        "lead": "We optimize for the keywords and profiles that generate high-value commercial inquiries for Texas B2B companies.",
    },
}

LOCATION_META = {
    "arlington-tx-seo-marketing-consultant.html": {"short": "Arlington / DFW", "city": "Arlington, Texas", "title": "Arlington TX SEO Consultant", "meta_desc": "Expert GMB and local SEO for B2B companies in Arlington and DFW.", "lead": "Our home base. We know DFW search behavior inside and out.", "areas": ["Arlington", "Dallas", "Fort Worth", "Grand Prairie", "Mansfield", "Euless", "Bedford", "Irving"]},
    "dallas-tx-seo-marketing-consultant.html": {"short": "Dallas", "city": "Dallas, Texas", "title": "Dallas TX SEO Consultant", "meta_desc": "GMB optimization and local SEO for Dallas B2B companies.", "lead": "Dominate North Texas commercial search with Map Pack and AI visibility.", "areas": ["Dallas", "Uptown", "Deep Ellum", "Oak Cliff", "Lake Highlands", "Preston Hollow"]},
    "fort-worth-tx-seo-marketing-consultant.html": {"short": "Fort Worth", "city": "Fort Worth, Texas", "title": "Fort Worth TX SEO Consultant", "meta_desc": "Local SEO for Fort Worth industrial and trade B2B companies.", "lead": "West DFW industrial, trade, and professional services ranked in Maps and AI.", "areas": ["Fort Worth", "Stockyards", "West 7th", "Alliance", "Benbrook", "Keller"]},
    "houston-tx-seo-marketing-consultant.html": {"short": "Houston", "city": "Houston, Texas", "title": "Houston TX SEO Consultant", "meta_desc": "Greater Houston B2B local SEO and GMB optimization.", "lead": "Greater Houston B2B visibility from the Energy Corridor to The Woodlands and Katy.", "areas": ["Houston", "The Woodlands", "Katy", "Sugar Land", "Pearland", "Cypress"]},
    "austin-tx-seo-marketing-consultant.html": {"short": "Austin", "city": "Austin, Texas", "title": "Austin TX SEO Consultant", "meta_desc": "Austin metro local SEO for B2B and professional services.", "lead": "Central Texas growth markets — tech, professional services, and commercial B2B search.", "areas": ["Austin", "Round Rock", "Cedar Park", "Georgetown", "Pflugerville", "Leander"]},
    "san-antonio-tx-seo-marketing-consultant.html": {"short": "San Antonio", "city": "San Antonio, Texas", "title": "San Antonio TX SEO Consultant", "meta_desc": "San Antonio B2B local SEO and Google Business Profile experts.", "lead": "South and Central Texas B2B search — Map Pack, organic, and AI visibility.", "areas": ["San Antonio", "New Braunfels", "Boerne", "Schertz", "Seguin", "Universal City"]},
    "plano-frisco-dfw-north-tx-seo-marketing-consultant.html": {"short": "Plano / Frisco", "city": "North DFW", "title": "Plano & Frisco SEO Consultant", "meta_desc": "North DFW corporate corridor local SEO for B2B.", "lead": "Plano, Frisco, McKinney, Allen, and the North DFW growth corridor.", "areas": ["Plano", "Frisco", "McKinney", "Allen", "Prosper", "Richardson"]},
    "round-rock-cedar-park-georgetown-tx-seo-marketing-consultant.html": {"short": "Austin Metro North", "city": "Austin Metro North", "title": "Round Rock & Cedar Park SEO", "meta_desc": "North Austin suburbs local SEO for B2B companies.", "lead": "Round Rock, Cedar Park, Georgetown, and Leander commercial search dominance.", "areas": ["Round Rock", "Cedar Park", "Georgetown", "Leander", "Pflugerville", "Hutto"]},
    "the-woodlands-katy-tx-seo-marketing-consultant.html": {"short": "The Woodlands / Katy", "city": "Greater Houston", "title": "The Woodlands & Katy SEO", "meta_desc": "North and west Houston suburbs local SEO.", "lead": "The Woodlands, Katy, Cypress, and Tomball B2B search visibility.", "areas": ["The Woodlands", "Katy", "Cypress", "Tomball", "Spring", "Conroe"]},
    "texas-statewide-seo-marketing-consultant.html": {"short": "Statewide", "city": "Texas Statewide", "title": "Texas Statewide SEO", "meta_desc": "Multi-market Texas local SEO for statewide B2B operations.", "lead": "Multi-market Texas coverage for B2B companies across every major metro.", "areas": ["DFW", "Houston", "Austin", "San Antonio", "Corpus Christi", "El Paso", "Lubbock", "Tyler"]},
}


def join_text(val):
    if isinstance(val, list):
        return " ".join(val)
    return val


def excerpt_sentence(text, max_len=210):
    """Return clean complete sentence(s) up to max_len without chopping mid-word."""
    clean = " ".join(join_text(text or "").split())
    if len(clean) <= max_len:
        return clean
    sentences = re.split(r"(?<=[.!?])\s+", clean)
    out = ""
    for s in sentences:
        candidate = f"{out} {s}".strip() if out else s
        if len(candidate) <= max_len:
            out = candidate
        else:
            break
    if out:
        return out
    trimmed = clean[:max_len].rsplit(" ", 1)[0].rstrip(",;:-")
    return trimmed + "."


def prefix(depth=0):
    return "../" * depth


def page_url(path=""):
    if not path or path in ("/", "index.html"):
        return DOMAIN + "/"
    return f"{DOMAIN}/{path.lstrip('/')}"


def json_ld_script(data):
    return (
        '    <script type="application/ld+json">\n    '
        + json.dumps(data, ensure_ascii=False)
        + "\n    </script>"
    )


def schema_extra(*nodes):
    if not nodes:
        return ""
    if len(nodes) == 1:
        return "\n" + json_ld_script(nodes[0])
    return "\n" + json_ld_script({"@context": "https://schema.org", "@graph": list(nodes)})


def schema_organization():
    return {
        "@type": ["Organization", "LocalBusiness", "ProfessionalService"],
        "@id": f"{DOMAIN}/#organization",
        "name": "The Stone Builders Rejected",
        "alternateName": ["TSBR Enterprises", "TSBR"],
        "url": DOMAIN,
        "logo": f"{DOMAIN}/assets/icons/logo.png",
        "image": OG_IMAGE,
        "telephone": PHONE,
        "email": EMAIL,
        "description": "Texas B2B local SEO, Google Business Profile optimization, and AI search visibility agency.",
        "foundingDate": "2014",
        "founder": {"@type": "Person", "@id": f"{DOMAIN}/#founder", "name": FOUNDER["short_name"]},
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "518 Brynmawr Ct",
            "addressLocality": "Arlington",
            "addressRegion": "TX",
            "postalCode": "76014",
            "addressCountry": "US",
        },
        "geo": {"@type": "GeoCoordinates", "latitude": GEO_LAT, "longitude": GEO_LON},
        "areaServed": {"@type": "State", "name": "Texas"},
        "priceRange": "$$",
        "knowsAbout": [
            "Local SEO", "Google Business Profile", "AI Search Optimization",
            "Generative Engine Optimization", "B2B Lead Generation", "Citation Building",
        ],
    }


def schema_website():
    return {
        "@type": "WebSite",
        "@id": f"{DOMAIN}/#website",
        "url": DOMAIN,
        "name": "The Stone Builders Rejected",
        "publisher": {"@id": f"{DOMAIN}/#organization"},
        "inLanguage": "en-US",
    }


def schema_breadcrumb(items):
    elements = []
    for i, (name, href) in enumerate(items, 1):
        el = {"@type": "ListItem", "position": i, "name": name}
        if href:
            clean = href.replace("../", "")
            el["item"] = page_url(clean)
        elements.append(el)
    return {"@type": "BreadcrumbList", "itemListElement": elements}


def schema_faq(items):
    return {
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": q,
                "acceptedAnswer": {"@type": "Answer", "text": a},
            }
            for q, a in items
        ],
    }


def schema_service(name, description, url):
    return {
        "@type": "Service",
        "name": name,
        "description": description,
        "url": url,
        "provider": {"@id": f"{DOMAIN}/#organization"},
        "areaServed": {"@type": "State", "name": "Texas"},
        "serviceType": name,
    }


def schema_article(title, description, url, date_published, tag=""):
    return {
        "@type": "BlogPosting",
        "headline": title,
        "description": description,
        "url": url,
        "datePublished": date_published,
        "dateModified": date_published,
        "author": {
            "@type": "Person",
            "@id": f"{DOMAIN}/#founder",
            "name": FOUNDER["short_name"],
        },
        "publisher": {"@id": f"{DOMAIN}/#organization"},
        "image": OG_IMAGE,
        "articleSection": tag,
        "inLanguage": "en-US",
        "about": {"@type": "Thing", "name": "Texas B2B Local SEO"},
    }


def schema_webpage(name, description, url):
    return {
        "@type": "WebPage",
        "@id": url + "#webpage",
        "url": url,
        "name": name,
        "description": description,
        "isPartOf": {"@id": f"{DOMAIN}/#website"},
        "about": {"@id": f"{DOMAIN}/#organization"},
        "inLanguage": "en-US",
        "speakable": {
            "@type": "SpeakableSpecification",
            "cssSelector": [".lead", ".aeo-answer", ".tldr-box", ".faq-body", "h1", ".highlight-box"],
        },
    }


def schema_item_list(name, entries):
    return {
        "@type": "ItemList",
        "name": name,
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": i,
                "name": label,
                "url": page_url(href),
            }
            for i, (label, href) in enumerate(entries, 1)
        ],
    }


def breadcrumb_html(items, depth=0):
    p = prefix(depth)
    parts = ['<nav class="breadcrumb" aria-label="Breadcrumb"><ol>']
    for i, (label, href) in enumerate(items):
        if href:
            parts.append(f'<li><a href="{p}{href}">{label}</a></li>')
        else:
            parts.append(f'<li aria-current="page">{label}</li>')
    parts.append("</ol></nav>")
    return "\n        ".join(parts)


def silo_nav_html(heading, links, depth=0):
    p = prefix(depth)
    items = "".join(
        f'<li><a href="{p}{href}">{label}</a></li>' for label, href in links
    )
    return f"""
        <section class="section section-alt silo-nav" aria-label="{heading}">
            <div class="container">
                <h2 class="silo-nav-title">{heading}</h2>
                <ul class="silo-nav-list">{items}</ul>
            </div>
        </section>"""


def aeo_summary_html(text):
    return f'<p class="aeo-answer" role="doc-abstract">{text}</p>'


def service_silo(filename):
    others = [(SERVICE_META[f]["h1"], f) for f in SERVICE_META if f != filename]
    return {
        "heading": "Explore the TSBR service silo",
        "links": [("All services", "services.html")] + others[:3] + [
            ("Texas service areas", "locations.html"),
            ("Case studies", "case-studies.html"),
            ("Free audit", "contact.html"),
        ],
    }


def location_silo(filename):
    others = [(LOCATION_META[f]["short"], f) for f in LOCATION_META if f != filename]
    return {
        "heading": "Texas location silo",
        "links": [("All locations", "locations.html")] + others[:4] + [
            ("GMB optimization", "gmb-optimization.html"),
            ("Local SEO Texas", "local-seo-texas.html"),
            ("AI search optimization", "ai-search-optimization.html"),
        ],
    }


def blog_silo(article):
    related = [
        (a["title"][:52], f"blog/{a['slug']}.html")
        for a in BLOG_ARTICLES
        if a["slug"] != article["slug"]
    ][:4]
    svc = BLOG_SERVICE_MAP.get(article["tag"], "services.html")
    svc_label = SERVICE_META.get(svc, {}).get("h1", "Services")
    return {
        "heading": "Related in this content silo",
        "links": [("Blog hub", "blog.html"), (svc_label, svc)] + related,
    }


def head(title, description, depth=0, canonical=None, og_type="website", og_image=None, extra=""):
    p = prefix(depth)
    can = canonical or page_url()
    t = hescape(title)
    d = hescape(description)
    img = og_image or OG_IMAGE
    fonts = (
        "https://fonts.googleapis.com/css2?"
        "family=Inter:wght@400;500;600;700"
        "&family=Manrope:wght@500;600;700;800"
        "&family=Playfair+Display:ital,wght@0,600;0,700;0,800;0,900;1,600"
        "&family=Urbanist:wght@600;700;800;900&display=swap"
    )
    return f"""<!DOCTYPE html>
<html lang="en-US">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{t}</title>
    <meta name="description" content="{d}">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <meta name="author" content="Mike Kaswatuka">
    <meta name="geo.region" content="US-TX">
    <meta name="geo.placename" content="Arlington, Texas">
    <meta name="geo.position" content="{GEO_LAT};{GEO_LON}">
    <meta name="ICBM" content="{GEO_LAT}, {GEO_LON}">
    <meta name="theme-color" content="#040406">
    <link rel="canonical" href="{can}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="{fonts}">
    <link rel="stylesheet" href="{p}css/site.css?v={BUILD_VERSION}">
{favicon_links(depth)}
{analytics_snippet()}
    <meta property="og:type" content="{og_type}">
    <meta property="og:site_name" content="The Stone Builders Rejected">
    <meta property="og:locale" content="en_US">
    <meta property="og:title" content="{t}">
    <meta property="og:description" content="{d}">
    <meta property="og:url" content="{can}">
    <meta property="og:image" content="{img}">
    <meta property="og:image:alt" content="The Stone Builders Rejected — Texas B2B Local SEO">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{t}">
    <meta name="twitter:description" content="{d}">
    <meta name="twitter:image" content="{img}">
{extra}
</head>"""


def header(depth=0, active="", body_class=""):
    p = prefix(depth)
    a_cls = lambda k: ' class="nav-active"' if k == active else ""
    body_attr = f' class="{body_class}"' if body_class else ""
    ticker_items = (
        '<span class="ts-ticker-item"><span class="ts-ticker-star">&#10022;</span>WE SCALE TEXAS B2B</span>'
        '<span class="ts-ticker-item"><span class="ts-ticker-star">&#10022;</span>WE OWN GOOGLE MAPS</span>'
        '<span class="ts-ticker-item"><span class="ts-ticker-star">&#10022;</span>WE ENGINEER AI OVERVIEWS</span>'
        '<span class="ts-ticker-item"><span class="ts-ticker-star">&#10022;</span>WE DELIVER COMMERCIAL RFQS</span>'
        f'<span class="ts-ticker-item"><span class="ts-ticker-star">&#10022;</span>FREE 15-POINT TEXAS SEO AUDIT &mdash; <a href="tel:{PHONE_TEL}">{PHONE}</a></span>'
    )
    return f"""<body{body_attr}>
    <a href="#main" class="skip-link">Skip to content</a>

    <div class="ts-ticker" aria-label="TSBR capabilities">
        <div class="ts-ticker-track">{ticker_items}{ticker_items}</div>
    </div>

    <header class="site-header">
        <div class="container">
            <div class="header-bar">
                <a href="{p}index.html" class="header-brand-wing" aria-label="The Stone Builders Rejected — Home">
                    <img src="{p}assets/icons/logo.png" alt="The Stone Builders Rejected — We Are The Chief Cornerstone" class="ts-header-logo" width="188" height="36">
                </a>
                <nav class="nav-desktop" aria-label="Main navigation">
                    <a href="{p}index.html"{a_cls("home")}>Home</a>
                    <a href="{p}about.html"{a_cls("about")}>About Us</a>
                    <div class="nav-drop">
                        <a href="{p}services.html"{a_cls("services")}>Services<span class="nav-arrow">&#8599;</span></a>
                        <div class="nav-drop-menu">
                            <a href="{p}services.html">All Services Overview</a>
                            <a href="{p}gmb-optimization.html">Google Business Profile</a>
                            <a href="{p}ai-search-optimization.html">AI Search &amp; Overviews</a>
                            <a href="{p}local-seo-texas.html">Texas Local SEO</a>
                            <a href="{p}b2b-lead-generation.html">B2B Lead Generation</a>
                            <a href="{p}app/index.html">TSBR Growth OS (SaaS)</a>
                            <a href="{p}app/admin.html">Admin Login &amp; Subscriptions</a>
                        </div>
                    </div>
                    <div class="nav-drop">
                        <a href="{p}locations.html"{a_cls("locations")}>Locations<span class="nav-arrow">&#8599;</span></a>
                        <div class="nav-drop-menu">
                            <a href="{p}locations.html">All 10 Texas Metros</a>
                            <a href="{p}arlington-tx-seo-marketing-consultant.html">Arlington / DFW HQ</a>
                            <a href="{p}dallas-tx-seo-marketing-consultant.html">Dallas Metro</a>
                            <a href="{p}houston-tx-seo-marketing-consultant.html">Houston Metro</a>
                            <a href="{p}austin-tx-seo-marketing-consultant.html">Austin Metro</a>
                            <a href="{p}san-antonio-tx-seo-marketing-consultant.html">San Antonio Metro</a>
                            <a href="{p}texas-statewide-seo-marketing-consultant.html">Statewide Texas</a>
                        </div>
                    </div>
                    <div class="nav-drop">
                        <a href="{p}blog.html"{a_cls("blog")}>Blog<span class="nav-arrow">&#8599;</span></a>
                        <div class="nav-drop-menu">
                            <a href="{p}blog.html">Local SEO Blog &amp; Guides</a>
                            <a href="{p}case-studies.html">B2B Case Studies</a>
                            <a href="{p}testimonials.html">Verified Reviews</a>
                            <a href="{p}ai-news.html">AI Search News</a>
                        </div>
                    </div>
                    <a href="{p}contact.html"{a_cls("contact")}>Contact Us</a>
                </nav>
                <div class="header-actions">
                    <button type="button" class="ts-ai-nav-btn" data-open-tsbr-ai aria-label="Open Ask US Advisor">
                        <span class="ts-ai-nav-dot" aria-hidden="true"></span>Ask US
                    </button>
                    <a href="{p}app/admin.html" class="btn btn-outline-light btn-sm">Portal Login</a>
                    <a href="{p}contact.html?plan=starter-audit&amp;billing=one-time" class="btn btn-primary btn-sm">Free Audit &rarr;</a>
                    <button class="nav-toggle" id="nav-toggle" aria-label="Open menu" aria-expanded="false">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
                    </button>
                </div>
            </div>
            <nav class="nav-mobile" id="nav-mobile" aria-label="Mobile navigation">
                <a href="{p}index.html">Home</a>
                <a href="{p}about.html">About Us</a>
                <a href="{p}services.html">Services</a>
                <a href="{p}case-studies.html">Case Studies</a>
                <a href="{p}testimonials.html">Client Reviews</a>
                <a href="{p}locations.html">Texas Locations</a>
                <a href="{p}blog.html">Blog</a>
                <a href="{p}ai-news.html">AI News</a>
                <a href="{p}app/index.html">Growth OS (SaaS)</a>
                <a href="{p}app/admin.html">Admin Login</a>
                <a href="{p}contact.html">Request Free Audit</a>
                <button type="button" class="nav-mobile-ai-btn" data-open-tsbr-ai>Ask US &rarr;</button>
            </nav>
        </div>
    </header>"""


def footer(depth=0):
    p = prefix(depth)
    return f"""
    <div class="cw-float-social" aria-label="Social links">
        <a href="{hescape(SOCIAL_URLS['facebook'])}" target="_blank" rel="noopener noreferrer" aria-label="Facebook">f</a>
        <a href="{hescape(SOCIAL_URLS['twitter'])}" target="_blank" rel="noopener noreferrer" aria-label="X">X</a>
        <a href="{hescape(SOCIAL_URLS['instagram'])}" target="_blank" rel="noopener noreferrer" aria-label="Instagram">ig</a>
        <a href="{hescape(SOCIAL_URLS['linkedin'])}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">in</a>
        <a href="{hescape(SOCIAL_URLS['google'])}" target="_blank" rel="noopener noreferrer" aria-label="Google Business Profile">G</a>
    </div>
    <a href="{p}contact.html" class="cw-float-cta">Free Audit</a>

    <footer class="site-footer">
        <div class="container">
            <div class="ts-footer-cards">
                <div class="ts-footer-card ts-footer-card--cream">
                    <h4>Quick Links</h4>
                    <ul>
                        <li><a href="{p}index.html">Home</a></li>
                        <li><a href="{p}about.html">About Us</a></li>
                        <li><a href="{p}case-studies.html">Case Studies</a></li>
                        <li><a href="{p}testimonials.html">Client Reviews</a></li>
                        <li><a href="{p}blog.html">Blog &amp; Guides</a></li>
                        <li><a href="{p}ai-news.html">AI Search News</a></li>
                        <li><a href="{p}app/index.html">Growth OS SaaS</a></li>
                        <li><a href="{p}app/admin.html">Admin &amp; Client Login</a></li>
                        <li><a href="{p}app/billing.html">Client Billing</a></li>
                    </ul>
                </div>
                <div class="ts-footer-card ts-footer-card--blush">
                    <h4>Services</h4>
                    <ul>
                        <li><a href="{p}gmb-optimization.html">GMB Optimization</a></li>
                        <li><a href="{p}ai-search-optimization.html">AI Search &amp; Overviews</a></li>
                        <li><a href="{p}local-seo-texas.html">Texas Local SEO</a></li>
                        <li><a href="{p}b2b-lead-generation.html">B2B Lead Generation</a></li>
                        <li><a href="{p}services.html">All Services Overview</a></li>
                        <li><a href="{p}resources.html">SEO Resources</a></li>
                    </ul>
                </div>
                <div class="ts-footer-card ts-footer-card--rose">
                    <h4>Texas Metros</h4>
                    <ul>
                        <li><a href="{p}arlington-tx-seo-marketing-consultant.html">Arlington / DFW HQ</a></li>
                        <li><a href="{p}dallas-tx-seo-marketing-consultant.html">Dallas Metro</a></li>
                        <li><a href="{p}houston-tx-seo-marketing-consultant.html">Houston Metro</a></li>
                        <li><a href="{p}austin-tx-seo-marketing-consultant.html">Austin Metro</a></li>
                        <li><a href="{p}san-antonio-tx-seo-marketing-consultant.html">San Antonio Metro</a></li>
                        <li><a href="{p}privacy.html">Privacy Policy</a></li>
                    </ul>
                </div>
                <div class="ts-footer-card ts-footer-card--slate">
                    <h4>Support</h4>
                    <ul>
                        <li>Email : <a href="mailto:{EMAIL}">{EMAIL}</a></li>
                        <li>Phone : <a href="tel:{PHONE_TEL}">{PHONE}</a></li>
                        <li>Address : {ADDRESS}</li>
                        <li style="margin-top:0.65rem"><a href="{p}contact.html" class="btn btn-primary btn-sm">Request Free Audit &rarr;</a></li>
                    </ul>
                </div>
            </div>
            <div class="ts-footer-logo-wrap">
                <a href="{p}index.html" class="ts-footer-logo-plaque" aria-label="The Stone Builders Rejected — Home">
                    <img src="{p}assets/icons/logo.png" alt="The Stone Builders Rejected — We Are The Chief Cornerstone" class="ts-footer-logo" loading="lazy" width="240" height="46">
                </a>
            </div>
            <div class="ts-footer-wordmark" aria-hidden="true">TSBR ENTERPRISES</div>
        </div>
        <div class="ts-footer-copy">
            The Stone Builders Rejected (TSBR Enterprises) &copy; 2014&ndash;{YEAR} All Rights Reserved. &middot; <a href="{p}locations.html">Texas Service Areas</a> &middot; <a href="{p}privacy.html">Privacy Policy</a>
        </div>
    </footer>
    <script src="{p}js/site.js?v={BUILD_VERSION}" defer></script>
</body>
</html>"""


def write(path, content):
    path.write_text(content, encoding="utf-8")
    try:
        rel = path.relative_to(ROOT)
    except ValueError:
        rel = path.name
    print(f"  wrote {rel}")


def page_template(
    title, description, eyebrow, h1, lead, body,
    active="", canonical=None, depth=0, hero_class="page-hero", extra="",
    breadcrumbs=None, aeo_summary=None, silo_nav=None, og_type="website",
):
    bc = breadcrumb_html(breadcrumbs, depth) if breadcrumbs else ""
    aeo = aeo_summary_html(aeo_summary) if aeo_summary else ""
    silo = silo_nav_html(silo_nav["heading"], silo_nav["links"], depth) if silo_nav else ""
    return (
        head(title, description, depth, canonical, og_type=og_type, extra=extra)
        + header(depth, active)
        + f"""
    <main id="main">
        {bc}
        <section class="{hero_class}">
            <div class="container">
                <div class="eyebrow">{eyebrow}</div>
                <h1>{h1}</h1>
                <p class="lead">{lead}</p>
                {aeo}
            </div>
        </section>
        {body}
        {silo}
    </main>
"""
        + footer(depth)
    )


def industries_html():
    return '<div class="industry-grid">' + "".join(f'<span class="industry-pill">{i}</span>' for i in INDUSTRIES) + "</div>"


def audit_list_html():
    return '<ul class="feature-list">' + "".join(f'<li><span class="check">&#10003;</span><span>{item}</span></li>' for item in AUDIT_INCLUDES) + "</ul>"


def audit_summary_html():
    return '<ul class="feature-list feature-list-compact">' + "".join(
        f'<li><span class="check">&#10003;</span><span>{hescape(item)}</span></li>' for item in AUDIT_SUMMARY
    ) + "</ul>"


def sorted_blog_articles():
    return sorted(BLOG_ARTICLES, key=lambda a: a.get("published", ""), reverse=True)


def blog_image(article):
    return article.get("image") or BLOG_IMAGE_MAP.get(article["slug"], "assets/images/hero-branded-aggressive-10.jpg")


def blog_cards_html(limit=None, depth=0, articles=None):
    p = prefix(depth)
    if articles is None:
        articles = sorted_blog_articles()
    if limit:
        articles = articles[:limit]
    parts = []
    for a in articles:
        img = blog_image(a)
        pub = a.get("published", "")
        date_html = f'<time datetime="{pub}">{pub}</time>' if pub else ""
        read_time = hescape(a.get("read_time", ""))
        parts.append(
            f'<a href="{p}blog/{a["slug"]}.html" class="card card-link blog-card">'
            f'<div class="blog-card-image"><img src="{p}{img}" alt="{hescape(a["title"])}" loading="lazy" width="640" height="360"></div>'
            f'<div class="blog-card-body"><div class="tag">{hescape(a["tag"])}</div>'
            f'<h3>{hescape(a["title"])}</h3><p>{hescape(a["desc"])}</p>'
            f'<div class="blog-card-meta">{date_html}<span>{read_time} read</span></div>'
            f'<span class="link-arrow">Read article &rarr;</span></div></a>'
        )
    return "\n".join(parts)


def section_bg_media_html(video_src=None, image_src=None, poster=None, depth=0):
    p = prefix(depth)
    if video_src:
        poster_attr = f' poster="{p}{poster}"' if poster else ""
        media = (
            f'<video autoplay muted loop playsinline preload="metadata"{poster_attr}>'
            f'<source src="{p}{video_src}" type="video/mp4"></video>'
        )
    elif image_src:
        media = f'<img src="{p}{image_src}" alt="" loading="lazy" width="1920" height="1080">'
    else:
        return ""
    return (
        f'<div class="section-bg-media" aria-hidden="true">{media}</div>'
        f'<div class="section-bg-scrim" aria-hidden="true"></div>'
    )


def blog_hero_banners_html(depth=0):
    p = prefix(depth)
    articles = sorted_blog_articles()
    slides = []
    total = len(articles)
    for i, a in enumerate(articles):
        img = blog_image(a)
        active = " is-active" if i == 0 else ""
        pub = a.get("published", "")
        date_html = f'<time datetime="{pub}">{pub}</time>' if pub else ""
        read_time = hescape(a.get("read_time", ""))
        slides.append(
            f'<a href="{p}blog/{a["slug"]}.html" class="blog-hero-slide{active}" data-slide="{i}">'
            f'<div class="blog-hero-slide-bg"><img src="{p}{img}" alt="{hescape(a["title"])}" loading="{"eager" if i == 0 else "lazy"}" width="1280" height="720"></div>'
            f'<div class="blog-hero-slide-overlay"></div>'

            f'<div class="blog-hero-slide-content">'
            f'<div class="blog-hero-slide-top">'
            f'<span class="blog-hero-label">Signal {i + 1:02d} / {total:02d}</span>'
            f'<span class="blog-hero-meta"><span class="blog-hero-tag">{hescape(a["tag"])}</span>{date_html}'
            f'<span class="blog-hero-read">{read_time} read</span></span>'
            f'</div>'
            f'<h3>{hescape(a["title"])}</h3>'
            f'<p>{hescape(a["desc"])}</p>'
            f'<span class="link-arrow blog-hero-cta">Access intelligence &rarr;</span>'
            f'</div></a>'
        )
    dots = "".join(
        f'<button type="button" class="blog-hero-dot{" is-active" if i == 0 else ""}" data-slide="{i}" aria-label="Show slide {i + 1}"></button>'
        for i in range(len(slides))
    )
    return (
        f'<section class="blog-hero-strip" aria-label="Latest blog insights">'
        f'<div class="blog-hero-strip-bg" aria-hidden="true">'
        f'<video autoplay muted loop playsinline preload="metadata" poster="{p}assets/images/blog-gmb-velocity.jpg">'
        f'<source src="{p}assets/videos/hero-branded-aggressive-3.mp4" type="video/mp4">'
        f'</video></div>'
        f'<div class="blog-hero-strip-scrim" aria-hidden="true"></div>'
        f'<div class="blog-hero-strip-grid" aria-hidden="true"></div>'
        f'<div class="blog-hero-strip-head container">'
        f'<span class="eyebrow">Intelligence Feed</span>'
        f'<h2>Live SEO intelligence from the TSBR lab</h2>'
        f'<p>Every banner links to a full article and refreshes automatically when new posts ship.</p>'
        f'</div>'
        f'<div class="blog-hero-carousel-wrap">'
        f'<div class="blog-hero-carousel hud-frame" id="blog-hero-carousel">{"".join(slides)}</div>'
        f'<div class="blog-hero-controls">'
        f'<div class="blog-hero-progress" aria-hidden="true"><div class="blog-hero-progress-bar" id="blog-hero-progress"></div></div>'
        f'<div class="blog-hero-dots">{dots}</div>'
        f'</div></div></section>'
    )


BLOG_TOPIC_LABELS = {
    "GMB": "GMB & Map Pack",
    "Guide": "SEO Guides",
    "AI": "AI Search",
    "B2B": "B2B Local SEO",
    "Technical": "Technical SEO",
}

BLOG_RELATED_TOPICS = [
    ("GMB Optimization", "gmb-optimization.html"),
    ("AI Search", "ai-search-optimization.html"),
    ("Local SEO Texas", "local-seo-texas.html"),
    ("B2B Lead Generation", "b2b-lead-generation.html"),
    ("Case Studies", "case-studies.html"),
    ("AI News", "ai-news.html"),
]

BLOG_TAG_RELATED = {
    "GMB": ["Guide", "Technical"],
    "Guide": ["GMB", "Technical"],
    "AI": ["Guide", "B2B"],
    "B2B": ["GMB", "AI"],
    "Technical": ["GMB", "Guide"],
}


def blog_tag_anchor(tag):
    return tag.lower().replace(" ", "-")


def blog_tag_counts():
    counts = {}
    for article in BLOG_ARTICLES:
        tag = article["tag"]
        counts[tag] = counts.get(tag, 0) + 1
    return sorted(counts.items(), key=lambda item: (-item[1], item[0]))


def blog_sidebar_tag_posts(article, depth=1, limit=4):
    tag = article["tag"]
    recent = sorted_blog_articles()
    html = ""
    for a in recent:
        if a["tag"] == tag and a["slug"] != article["slug"]:
            html += blog_sidebar_post_link(a, depth, thumb=True)
            if html.count("blog-sidebar-post-thumb") >= limit:
                return html
    if html:
        return html
    for related_tag in BLOG_TAG_RELATED.get(tag, []):
        for a in recent:
            if a["tag"] == related_tag and a["slug"] != article["slug"]:
                html += blog_sidebar_post_link(a, depth, thumb=True)
                if html.count("blog-sidebar-post-thumb") >= limit:
                    return html
    return html


def blog_category_sections_html():
    sections = []
    articles = sorted_blog_articles()
    for tag_key, label in BLOG_TOPIC_LABELS.items():
        posts = [a for a in articles if a["tag"] == tag_key]
        if not posts:
            continue
        cards = blog_cards_html(articles=posts)
        anchor = blog_tag_anchor(tag_key)
        sections.append(
            f'<section class="section blog-category-section" id="{anchor}">'
            f'<div class="container">'
            f'<div class="section-header section-header-left">'
            f'<div class="eyebrow">{hescape(label)}</div>'
            f'<h2>{hescape(label)}</h2>'
            f'<p>{len(posts)} article{"s" if len(posts) != 1 else ""} on {hescape(label.lower())} for Texas B2B companies.</p>'
            f"</div>"
            f'<div class="card-grid card-grid-2 card-grid-3">{cards}</div>'
            f"</div></section>"
        )
    return "\n".join(sections)


def home_audit_form_html():
    return (
        f"{form_open('TSBR Homepage Free Audit Request')}"
        f'<div class="form-group"><label>Your Name</label><input type="text" name="name" required></div>'
        f'<div class="form-group" style="margin-top:0.75rem"><label>Email</label>'
        f'<input type="email" name="email" required></div>'
        f'<div class="form-group" style="margin-top:0.75rem"><label>Phone</label>'
        f'<input type="tel" name="phone" required></div>'
        f'<div class="form-group" style="margin-top:0.75rem"><label>Biggest local search challenge</label>'
        f'<textarea name="message" rows="3" placeholder="Map Pack, AI visibility, citations, leads..." required></textarea></div>'
        f'<button type="submit" class="btn btn-primary" style="width:100%;margin-top:1rem">Request Free Audit</button>'
        f"{form_privacy_note()}</form>"
    )


def blog_sidebar_post_link(article, depth=1, thumb=False):
    p = prefix(depth)
    title = hescape(article["title"])
    slug = article["slug"]
    pub = article.get("published", "")
    search_key = hescape(article["title"].lower())
    if thumb:
        img = blog_image(article)
        date_html = f'<time datetime="{pub}">{pub}</time>' if pub else ""
        return (
            f'<a href="{p}blog/{slug}.html" class="blog-sidebar-post blog-sidebar-post-thumb" '
            f'data-search-title="{search_key}">'
            f'<img src="{p}{img}" alt="{title}" loading="lazy" width="72" height="54">'
            f'<span><strong>{title}</strong>{date_html}</span></a>'
        )
    return (
        f'<li><a href="{p}blog/{slug}.html" data-search-title="{search_key}">{title}</a></li>'
    )


def blog_sidebar_html(article, depth=1):
    p = prefix(depth)
    founder_img = f'{p}{FOUNDER["image"]}'
    founder_name = hescape(FOUNDER["name"])
    founder_short = hescape(FOUNDER["short_name"])
    founder_title = hescape(FOUNDER["title"])
    founder_blurb = hescape(FOUNDER["bio"][0][:220] + "...")
    tag = article["tag"]
    tag_label = BLOG_TOPIC_LABELS.get(tag, tag)

    recent = sorted_blog_articles()

    recent_thumb_html = ""
    thumb_count = 0
    for a in recent:
        if a["slug"] == article["slug"]:
            continue
        recent_thumb_html += blog_sidebar_post_link(a, depth, thumb=True)
        thumb_count += 1
        if thumb_count >= 8:
            break

    tag_posts = blog_sidebar_tag_posts(article, depth)

    breaking = ""
    for item in AI_NEWS_ARTICLES[:4]:
        slug = item.get("slug", "")
        href = f"{p}ai-news.html#{slug}" if slug else f"{p}ai-news.html"
        breaking += f'<li><a href="{href}">{hescape(item["title"])}</a></li>'

    browse_topics = ""
    for key, label in BLOG_TOPIC_LABELS.items():
        browse_topics += f'<li><a href="{p}blog.html#{blog_tag_anchor(key)}">{hescape(label)}</a></li>'

    categories = ""
    for key, count in blog_tag_counts():
        label = BLOG_TOPIC_LABELS.get(key, key)
        categories += (
            f'<li><a href="{p}blog.html#{blog_tag_anchor(key)}">'
            f'{hescape(label)} <span class="blog-sidebar-count">{count}</span></a></li>'
        )

    related_topics = "".join(
        f'<li><a href="{p}{href}">{hescape(label)}</a></li>'
        for label, href in BLOG_RELATED_TOPICS
    )

    return f"""
            <aside class="blog-sidebar" id="blog-sidebar" aria-label="Explore">
                <div class="blog-sidebar-inner">
                    <div class="blog-sidebar-head">
                        <h2>Explore</h2>
                        <button type="button" class="blog-sidebar-close" id="blog-sidebar-close" aria-label="Close sidebar">&times;</button>
                    </div>

                    <div class="blog-sidebar-block">
                        <h3 class="blog-sidebar-title">Search Posts</h3>
                        <label class="visually-hidden" for="blog-sidebar-search">Search posts</label>
                        <input type="search" id="blog-sidebar-search" class="blog-sidebar-search" placeholder="Search posts&hellip;" autocomplete="off" data-blog-search>
                    </div>

                    <div class="blog-sidebar-block blog-sidebar-person-block">
                        <h3 class="blog-sidebar-title">Founder</h3>
                        <div class="blog-sidebar-person">
                            <img src="{founder_img}" alt="{hescape(FOUNDER["image_alt"])}" loading="lazy" width="64" height="64">
                            <div>
                                <strong>{founder_name}</strong>
                                <span>{founder_title}</span>
                            </div>
                        </div>
                        <p>{founder_blurb}</p>
                        <a href="{p}about.html" class="blog-sidebar-link">About our founder</a>
                    </div>

                    <div class="blog-sidebar-block blog-sidebar-person-block">
                        <h3 class="blog-sidebar-title">Author</h3>
                        <div class="blog-sidebar-person">
                            <img src="{founder_img}" alt="{founder_short}" loading="lazy" width="64" height="64">
                            <div>
                                <strong>{founder_short}</strong>
                                <span>Senior Texas SEO Strategist</span>
                            </div>
                        </div>
                        <p>Seasoned strategist with expertise in GMB, AI Overviews, and Texas B2B local search — delivering actionable intelligence for commercial buyers.</p>
                        <div class="blog-sidebar-social">
                            <a href="{hescape(SOCIAL_URLS["facebook"])}" target="_blank" rel="noopener noreferrer" aria-label="Facebook">Facebook</a>
                            <a href="{hescape(SOCIAL_URLS["twitter"])}" target="_blank" rel="noopener noreferrer" aria-label="Twitter">Twitter</a>
                            <a href="{hescape(SOCIAL_URLS["instagram"])}" target="_blank" rel="noopener noreferrer" aria-label="Instagram">Instagram</a>
                            <a href="{hescape(SOCIAL_URLS["linkedin"])}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">Linkedin</a>
                        </div>
                    </div>

                    <div class="blog-sidebar-block">
                        <h3 class="blog-sidebar-title">About The Stone Builders Rejected</h3>
                        <p>Your Texas source for B2B local SEO intelligence — Google Business Profile strategy, Map Pack dominance, AI Overview visibility, and lead systems for commercial markets statewide.</p>
                        <a href="{p}about.html" class="blog-sidebar-link">Learn more</a>
                    </div>

                    <div class="blog-sidebar-block blog-sidebar-searchable">
                        <h3 class="blog-sidebar-title">Breaking News</h3>
                        <ul class="blog-sidebar-list">{breaking}</ul>
                    </div>

                    <div class="blog-sidebar-block blog-sidebar-searchable">
                        <h3 class="blog-sidebar-title">Recent Posts</h3>
                        <div class="blog-sidebar-posts">{recent_thumb_html}</div>
                    </div>

                    <div class="blog-sidebar-block blog-sidebar-searchable">
                        <h3 class="blog-sidebar-title">In {hescape(tag_label)}</h3>
                        <div class="blog-sidebar-posts">{tag_posts if tag_posts else f'<p class="blog-sidebar-empty">Browse related articles below or check <a href="{p}blog.html#{blog_tag_anchor(tag)}">{hescape(tag_label)}</a>.</p>'}</div>
                        <a href="{p}blog.html#{blog_tag_anchor(tag)}" class="blog-sidebar-link">All {hescape(tag_label)} &rarr;</a>
                    </div>

                    <div class="blog-sidebar-block">
                        <h3 class="blog-sidebar-title">Related Topics</h3>
                        <ul class="blog-sidebar-list blog-sidebar-pills">{related_topics}</ul>
                    </div>

                    <div class="blog-sidebar-block">
                        <h3 class="blog-sidebar-title">Subscribe</h3>
                        <p class="blog-sidebar-sub">Texas SEO intelligence delivered to your inbox.</p>
                        {form_open("TSBR Blog Newsletter Signup", "blog-sidebar-subscribe")}
                            <label class="visually-hidden" for="blog-sidebar-email">Newsletter email</label>
                            <input type="email" id="blog-sidebar-email" name="email" placeholder="Enter email" required>
                            <button type="submit" aria-label="Subscribe">&rsaquo;</button>
                        </form>
                    </div>

                    <div class="blog-sidebar-block">
                        <h3 class="blog-sidebar-title">Browse Topics</h3>
                        <ul class="blog-sidebar-list">{browse_topics}</ul>
                    </div>

                    <div class="blog-sidebar-block">
                        <h3 class="blog-sidebar-title">Post Categories</h3>
                        <ul class="blog-sidebar-list blog-sidebar-categories">{categories}</ul>
                    </div>

                    <a href="{p}index.html" class="blog-sidebar-home">&larr; Back to Homepage</a>
                </div>
            </aside>
            <button type="button" class="blog-sidebar-open" id="blog-sidebar-open" aria-controls="blog-sidebar" aria-expanded="false">Explore</button>"""


def dominance_showcase_html(depth=0):
    p = prefix(depth)
    featured = DOMINANCE_SHOWCASE[0]
    rest = DOMINANCE_SHOWCASE[1:]
    feature_html = (
        f'<article class="dominance-feature dominance-feature-hero">'
        f'<div class="dominance-feature-media"><img src="{p}{featured[0]}" alt="{hescape(featured[1])}" loading="lazy" width="900" height="560"></div>'
        f'<div class="dominance-feature-copy"><h3>{hescape(featured[2])}</h3><p>{hescape(featured[3])}</p></div>'
        f'</article>'
    )
    grid_html = "".join(
        f'<article class="dominance-feature">'
        f'<div class="dominance-feature-media"><img src="{p}{src}" alt="{hescape(alt)}" loading="lazy" width="420" height="300"></div>'
        f'<div class="dominance-feature-copy"><h3>{hescape(title)}</h3><p>{hescape(desc)}</p></div>'
        f'</article>'
        for src, alt, title, desc in rest
    )
    return f'<div class="dominance-showcase">{feature_html}<div class="dominance-grid">{grid_html}</div></div>'


def form_open(subject, css_class=""):
    cls = f' class="{css_class}"' if css_class else ""
    if FORMSPREE_ENDPOINT:
        extras = f'<input type="hidden" name="_subject" value="{hescape(subject)}">'
        if "formsubmit.co" in FORMSPREE_ENDPOINT:
            extras += (
                f'<input type="hidden" name="_next" value="{hescape(page_url("contact.html"))}">'
                '<input type="hidden" name="_captcha" value="false">'
                '<input type="hidden" name="_template" value="table">'
            )
        return (
            f'<form action="{hescape(FORMSPREE_ENDPOINT)}" method="POST"{cls}>'
            f'{extras}'
        )
    return (
        f'<form action="#" method="POST"{cls} data-tsbr-form="fallback" data-tsbr-email="{EMAIL}">'
        f'<input type="hidden" name="_subject" value="{hescape(subject)}">'
    )


def form_privacy_note():
    return (
        '<p class="form-privacy-note" style="font-size:0.8125rem;color:var(--text-muted);margin-top:0.75rem">'
        'By submitting you agree to our <a href="privacy.html">privacy policy</a>. '
        'We never sell your information.</p>'
    )


def analytics_snippet():
    if not GA_MEASUREMENT_ID:
        return ""
    gid = hescape(GA_MEASUREMENT_ID)
    return f"""    <script async src="https://www.googletagmanager.com/gtag/js?id={gid}"></script>
    <script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());gtag('config','{gid}');</script>"""


def favicon_links(depth=0):
    p = prefix(depth)
    v = BUILD_VERSION
    return f"""    <link rel="shortcut icon" href="{p}favicon.ico?v={v}">
    <link rel="icon" href="{p}favicon.ico?v={v}" sizes="any">
    <link rel="icon" type="image/png" sizes="32x32" href="{p}assets/icons/favicon-32x32.png?v={v}">
    <link rel="icon" type="image/png" sizes="16x16" href="{p}assets/icons/favicon-16x16.png?v={v}">
    <link rel="icon" type="image/png" sizes="96x96" href="{p}assets/icons/favicon-96x96.png?v={v}">
    <link rel="icon" type="image/png" sizes="192x192" href="{p}assets/icons/android-icon-192x192.png?v={v}">
    <link rel="apple-touch-icon" sizes="57x57" href="{p}assets/icons/apple-icon-57x57.png?v={v}">
    <link rel="apple-touch-icon" sizes="60x60" href="{p}assets/icons/apple-icon-60x60.png?v={v}">
    <link rel="apple-touch-icon" sizes="72x72" href="{p}assets/icons/apple-icon-72x72.png?v={v}">
    <link rel="apple-touch-icon" sizes="76x76" href="{p}assets/icons/apple-icon-76x76.png?v={v}">
    <link rel="apple-touch-icon" sizes="114x114" href="{p}assets/icons/apple-icon-114x114.png?v={v}">
    <link rel="apple-touch-icon" sizes="120x120" href="{p}assets/icons/apple-icon-120x120.png?v={v}">
    <link rel="apple-touch-icon" sizes="144x144" href="{p}assets/icons/apple-icon-144x144.png?v={v}">
    <link rel="apple-touch-icon" sizes="152x152" href="{p}assets/icons/apple-icon-152x152.png?v={v}">
    <link rel="apple-touch-icon" sizes="180x180" href="{p}assets/icons/apple-icon-180x180.png?v={v}">
    <link rel="apple-touch-icon-precomposed" href="{p}assets/icons/apple-icon-precomposed.png?v={v}">
    <link rel="manifest" href="{p}site.webmanifest?v={v}">
    <meta name="msapplication-TileColor" content="#040406">
    <meta name="msapplication-TileImage" content="{p}assets/icons/ms-icon-144x144.png?v={v}">
    <meta name="msapplication-config" content="{p}browserconfig.xml">"""


def comparison_table_html():
    rows = "".join(
        f"<tr><th>{hescape(feature)}</th><td>{hescape(tsbr)}</td><td>{hescape(other)}</td></tr>"
        for feature, tsbr, other in COMPARISON_ROWS
    )
    return (
        '<div class="comparison-table-wrap"><table class="comparison-table">'
        "<thead><tr><th>Feature</th><th>TSBR</th><th>Typical agency</th></tr></thead>"
        f"<tbody>{rows}</tbody></table></div>"
    )


def gmb_signals_html(limit=None):
    items = GMB_SIGNALS[:limit] if limit else GMB_SIGNALS
    return (
        '<ul class="signal-list">'
        + "".join(f'<li><span class="check">&#10003;</span><span>{hescape(s)}</span></li>' for s in items)
        + "</ul>"
    )


def keyword_intents_html(markets=None, depth=0):
    if markets is None:
        data = KEYWORD_INTENTS
    elif isinstance(markets, str):
        data = {markets: KEYWORD_INTENTS.get(markets, [])}
    else:
        data = markets
    parts = []
    for market, keywords in data.items():
        kws = "".join(f'<span class="keyword-pill">{hescape(k)}</span>' for k in keywords)
        parts.append(f'<div class="keyword-market"><h3>{hescape(market)}</h3><div class="keyword-grid">{kws}</div></div>')
    return '<div class="keyword-intents">' + "".join(parts) + "</div>"


def engagement_timeline_html():
    return (
        '<div class="engagement-timeline">'
        + "".join(
            f'<div class="engagement-phase"><div class="phase-label">{hescape(phase)}</div><p>{hescape(desc)}</p></div>'
            for phase, desc in ENGAGEMENT_MONTHS
        )
        + "</div>"
    )


def media_gallery_html(depth=0, limit=None):
    p = prefix(depth)
    items = MEDIA_GALLERY[:limit] if limit else MEDIA_GALLERY
    cells = "".join(
        f'<figure class="gallery-cell"><img src="{p}{src}" alt="{hescape(alt)}" loading="lazy" width="400" height="300"></figure>'
        for src, alt in items
    )
    return f'<div class="media-gallery">{cells}</div>'


def video_showcase_html(depth=0, limit=None):
    p = prefix(depth)
    items = VIDEO_ASSETS[:limit] if limit else VIDEO_ASSETS
    cards = ""
    for src, poster, caption in items:
        cards += (
            f'<figure class="video-card"><video controls preload="metadata" poster="{p}{poster}" width="640" height="360">'
            f'<source src="{p}{src}" type="video/mp4"></video>'
            f"<figcaption>{hescape(caption)}</figcaption></figure>"
        )
    return f'<div class="video-showcase">{cards}</div>'


def eeat_grid_html():
    return (
        '<div class="eeat-grid">'
        + "".join(
            f'<div class="eeat-item"><strong>{hescape(stat)}</strong><span>{hescape(desc)}</span></div>'
            for stat, desc in EEAT_CREDENTIALS
        )
        + "</div>"
    )


def maps_embed_html():
    return (
        f'<div class="maps-embed"><iframe src="{hescape(GOOGLE_MAPS_EMBED)}" width="100%" height="360" '
        'style="border:0" allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade" '
        'title="TSBR Arlington office on Google Maps"></iframe></div>'
    )


def service_extra_sections(filename):
    if filename == "gmb-optimization.html":
        return f"""
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">20 GMB signals we engineer</h2>
                {gmb_signals_html()}
            </div>
        </section>"""
    if filename == "local-seo-texas.html":
        return f"""
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Buyer-intent keywords by Texas metro</h2>
                <p class="text-center" style="max-width:42rem;margin:0 auto 2rem;color:var(--text-muted)">Commercial searches we optimize for Texas B2B companies.</p>
                {keyword_intents_html()}
            </div>
        </section>"""
    if filename == "b2b-lead-generation.html":
        return f"""
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">90-day engagement roadmap</h2>
                {engagement_timeline_html()}
            </div>
        </section>"""
    if filename == "ai-search-optimization.html":
        ai_faqs = [item for item in EXTRA_FAQ if "AI" in item[0]][:4]
        return f"""
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">AI search FAQ</h2>
                <div class="faq-list">{faq_html(ai_faqs)}</div>
            </div>
        </section>"""
    return ""


def build_index():
    home_url = page_url()
    schema = schema_extra(
        schema_organization(),
        schema_website(),
        schema_webpage(
            "The Stone Builders Rejected | Texas Local SEO & GMB Experts",
            "Mike Kaswatuka helps Texas B2B companies dominate Google Maps, local search, and AI Overviews.",
            home_url,
        ),
        schema_faq(HOME_FAQ + EXTRA_FAQ[:4]),
        schema_item_list("TSBR Services", [(SERVICE_META[f]["h1"], f) for f in SERVICE_META]),
        schema_item_list("Texas Service Areas", [(LOCATION_META[f]["short"], f) for f in LOCATION_META]),
    )

    impact_photos = [
        "assets/images/v2/case-industrial-b2b.jpg",
        "assets/images/v2/luxury-tablet-dashboard.jpg",
        "assets/images/v2/hero-executive-red.jpg",
    ]
    impact_cards_html = ""
    for idx, cs in enumerate(CASE_STUDIES[:3]):
        m0 = cs["metrics"][0] if cs.get("metrics") else {"value": "+620%", "label": "Commercial RFQs"}
        photo = impact_photos[idx % len(impact_photos)]
        quote_txt = cs.get("quote", cs.get("summary", ""))
        impact_cards_html += f"""
                <article class="ts-impact-card">
                    <div class="ts-impact-photo">
                        <img src="{photo}" alt="{hescape(cs['title'])}" loading="lazy" width="320" height="270">
                    </div>
                    <div class="ts-impact-quote">
                        <span class="badge" style="margin-bottom:0.75rem">{hescape(cs['tag'])}</span>
                        <blockquote>&ldquo;{hescape(quote_txt)}&rdquo;</blockquote>
                        <cite><strong>{hescape(cs['title'])}</strong>Verified Texas B2B Client Engagement &middot; Led by Mike Kaswatuka</cite>
                    </div>
                    <div class="ts-impact-stat">
                        <strong>{hescape(m0['value'])}</strong>
                        <span>{hescape(m0['label'])}</span>
                    </div>
                </article>"""

    process_html = "".join(
        f'<article class="ts-process-step">'
        f'<span class="ts-step-num">Step 0{i}</span>'
        f'<h3>{hescape(s["title"])}</h3>'
        f'<p>{hescape(s["paragraph"][:165])}...</p>'
        f'</article>'
        for i, s in enumerate(PROCESS_STEPS, 1)
    )

    faq_items_html = "".join(
        f'<details><summary>{hescape(q)}</summary><div class="ts-faq-body">{hescape(a)}</div></details>'
        for q, a in FAQ_ITEMS[:6]
    )

    blog_v2_imgs = [
        "assets/images/v2/svc-gmb-mappack.jpg",
        "assets/images/v2/svc-ai-overviews.jpg",
        "assets/images/v2/case-industrial-b2b.jpg",
    ]
    latest_blogs = sorted_blog_articles()[:3]
    blogs_html = ""
    for idx, a in enumerate(latest_blogs):
        img = blog_v2_imgs[idx % len(blog_v2_imgs)]
        pub = a.get("published", "2026")
        blogs_html += f"""
                <article class="ts-blog-card">
                    <a href="blog/{a['slug']}.html" class="ts-blog-img">
                        <img src="{img}" alt="{hescape(a['title'])}" loading="lazy" width="640" height="400">
                    </a>
                    <div class="ts-blog-body">
                        <div class="ts-blog-meta">
                            <span>{hescape(pub)}</span>
                            <span>&middot;</span>
                            <span>{hescape(a.get('tag', 'Local SEO'))}</span>
                        </div>
                        <h3><a href="blog/{a['slug']}.html" style="color:var(--text)">{hescape(a['title'])}</a></h3>
                        <p>{hescape(a['desc'])}</p>
                        <div style="margin-top:auto">
                            <a href="blog/{a['slug']}.html" class="btn btn-primary btn-sm">Read More &rarr;</a>
                        </div>
                    </div>
                </article>"""

    contact_form_open = form_open("TSBR Homepage Free Audit Request")

    content = head(
        "The Stone Builders Rejected | Texas Local SEO & GMB Experts",
        "Mike Kaswatuka helps Texas B2B companies dominate Google Maps, local search, and AI Overviews. GMB optimization, local SEO, and lead generation across DFW, Houston, Austin, and statewide.",
        canonical=home_url,
        extra=schema,
    ) + header(active="home") + f"""
    <main id="main">
        <!-- 1. OBSIDIAN ARCHITECTURAL PARTICLE-VORTEX HERO + FADING MARQUEE -->
        <section class="ts-vortex-hero">
            <canvas class="ts-vortex-canvas" id="ts-vortex-canvas" aria-hidden="true"></canvas>
            <div class="ts-vortex-glow" aria-hidden="true"></div>
            <div class="ts-vortex-frame">
                <span class="ts-vortex-pill"><i></i>TSBR Growth OS &middot; Texas B2B Local SEO &amp; AI</span>
                <h1>The local search &amp; AI engine for Texas B2B</h1>
                <p class="ts-vortex-sub">Coordinate Google Business Profile velocity, 10 Texas metro silos, and Google AI Overview citations from one stateful platform. Built by Michael K. Kaswatuka in Arlington, TX.</p>
                <div class="ts-vortex-ctas">
                    <a href="app/index.html" class="btn btn-outline-light">Launch Growth OS &raquo;</a>
                    <a href="contact.html" class="btn btn-primary">Request Free 15-Point Audit</a>
                    <button type="button" class="btn btn-outline-light" data-video-src="assets/videos/v2/tsbr-hero-reel.mp4">&#9654; Watch Strategy Reel</button>
                </div>

                <div class="ts-logo-marquee" aria-label="Texas markets and growth engines">
                    <div class="ts-logo-marquee-track">
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Arlington / DFW HQ</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Houston Energy Corridor</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Austin I-35 Tech Belt</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> San Antonio Industrial</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Google Map Pack Top-3</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Google AI Overviews</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> TSBR Vector Brain</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> 500+ Texas B2B Campaigns</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Arlington / DFW HQ</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Houston Energy Corridor</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Austin I-35 Tech Belt</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> San Antonio Industrial</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Google Map Pack Top-3</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> Google AI Overviews</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> TSBR Vector Brain</span>
                        <span class="ts-logo-marquee-item"><b>&#9670;</b> 500+ Texas B2B Campaigns</span>
                    </div>
                </div>
            </div>
        </section>

        <!-- 1B. STATEFUL EXECUTION & MULTI-AGENT BENTO SHOWCASE -->
        <section class="ts-bento-band" aria-label="TSBR Growth OS Autonomous Platform">
            <div class="container">
                <div class="ts-bento-head">
                    <span class="ts-vortex-pill"><i></i>Stateful Execution &middot; Durable Autonomy</span>
                    <h2>Every local SEO campaign resumes in full context.</h2>
                    <p style="color:#8f8fa3;margin:0">TSBR Growth OS pairs Mike Kaswatuka's 12+ years of Texas Map Pack playbooks with multi-agent pipelines, strict verification guardrails, and isolated client memory.</p>
                </div>

                <div class="ts-bento-2x2">
                    <article class="ts-bento-cell">
                        <div class="ts-bento-panel">
                            <div class="ts-bento-bar">
                                <span class="ts-bento-live">MULTI-AGENT PIPELINE &middot; LIVE</span>
                                <span>4 AGENTS &middot; 0 ERRORS</span>
                            </div>
                            <div class="ts-pipe-nodes">
                                <div class="ts-pipe-node"><span>Trigger</span><strong>Texas Audit</strong><small>intake &middot; webhook</small></div>
                                <div class="ts-pipe-node"><span>Vector Brain</span><strong>SOPs Loaded</strong><small>playbooks + memory</small></div>
                                <div class="ts-pipe-node ts-pipe-node--active"><span>Orchestrator</span><strong>Squad Active</strong><small>parallel handoffs</small></div>
                            </div>
                            <div class="ts-pipe-log">&rsaquo; Pipeline started &middot; Texas Launch Squad assigned (Houston Corridor)</div>
                            <div class="ts-pipe-metrics">
                                <div><span>Map Pack Rate</span><strong>94% Top-3</strong></div>
                                <div><span>Success</span><strong>99.9%</strong></div>
                                <div><span>Runtime</span><strong>TSBR Mesh</strong></div>
                            </div>
                        </div>
                        <div>
                            <h3>Multi-Agent SEO Pipelines</h3>
                            <p>Coordinate specialized keyword, structure, AEO snippet, and GBP velocity agents in one governed run inside <a href="app/teams.html">TSBR Agent Squads &rarr;</a></p>
                        </div>
                    </article>

                    <article class="ts-bento-cell">
                        <div class="ts-bento-panel">
                            <div class="ts-bento-bar">
                                <span>90-DAY VELOCITY SCHEDULE</span>
                                <span>74–90D DOMINANCE</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>Daily Texas Map Pack Intelligence</strong><small>CRON &middot; 08:30 CT &middot; 7x7 Geogrid</small></div>
                                <span class="ts-bento-pill">LIVE</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>Commercial Lead Enrichment</strong><small>WEBHOOK &middot; Instant Proof Match</small></div>
                                <span class="ts-bento-pill">LIVE</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>Vector Memory &amp; Cannibalization Sync</strong><small>ADAPTIVE &middot; 10 Texas Metros</small></div>
                                <span class="ts-bento-pill">LIVE</span>
                            </div>
                        </div>
                        <div>
                            <h3>Stateful 90-Day Scheduling</h3>
                            <p>Turn every 15-point audit into bite-sized weekly GBP posts, citations, and review sprints with explicit pass/fail checks in <a href="app/planner.html">90-Day Planner &rarr;</a></p>
                        </div>
                    </article>

                    <article class="ts-bento-cell">
                        <div class="ts-bento-panel">
                            <div class="ts-bento-bar">
                                <span>BUILT-IN GUARDRAILS</span>
                                <span>VERIFIED</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>Namespace Isolation</strong><small>Public site strictly separated from client memory</small></div>
                                <span class="ts-bento-pill">ENFORCE</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>SSRF &amp; Security Gate</strong><small>Blocks private/metadata URL probes at edge</small></div>
                                <span class="ts-bento-pill">ENFORCE</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>Deliverable Verification</strong><small>Checks HTTP 200, H1, canonical &amp; JSON-LD</small></div>
                                <span class="ts-bento-pill ts-bento-pill--red">REQUIRED</span>
                            </div>
                        </div>
                        <div>
                            <h3>Production Guardrails</h3>
                            <p>Strict verification gates, 4-phase root-cause diagnostics, and isolated tenant memory keep every client rollout clean in <a href="app/debugger.html">Drop Debugger &rarr;</a></p>
                        </div>
                    </article>

                    <article class="ts-bento-cell">
                        <div class="ts-bento-panel">
                            <div class="ts-bento-bar">
                                <span>TSBR AGENT INBOX</span>
                                <span>REAL-TIME</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>15-Point Houston Audit Spec Ready</strong><small>Audit Engine persisted client brief &amp; scorecard</small></div>
                                <span style="font-size:0.72rem;color:#7e7e92">8m</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>Cannibalization Overlap Flagged</strong><small>Semantic Detector isolated DFW metro overlap</small></div>
                                <span style="font-size:0.72rem;color:#7e7e92">1h</span>
                            </div>
                            <div class="ts-bento-row">
                                <div><strong>AI Overview Citation Verified</strong><small>AEO Hunter validated FAQPage &amp; Speakable graph</small></div>
                                <span style="font-size:0.72rem;color:#7e7e92">4h</span>
                            </div>
                        </div>
                        <div>
                            <h3>Unified Growth Inbox</h3>
                            <p>Review completed briefs, vector cannibalization alerts, and live deliverables in one focused workspace inside <a href="app/index.html">TSBR Command Center &rarr;</a></p>
                        </div>
                    </article>
                </div>
            </div>
        </section>

        <!-- 1C. REAL-TIME INSIGHTS DASHBOARD & 4-TIER OBSIDIAN PRICING -->
        <section class="ts-bento-band" id="insights">
            <div class="container">
                <div class="ts-bento-head">
                    <span class="ts-vortex-pill"><i></i>Real-Time Texas Telemetry</span>
                    <h2>Track local search insights in real time.</h2>
                    <p style="color:#8f8fa3;margin:0">Monitor every Map Pack sprint, citation deliverable, and AI Overview citation with transparent agency metrics across all 10 Texas metros.</p>
                </div>

                <div class="ts-insights-panel">
                    <div class="ts-insights-kpis">
                        <div class="ts-insights-kpi"><span>Deliverables Completed</span><strong>3,389</strong></div>
                        <div class="ts-insights-kpi"><span>Active Sprint Tasks</span><strong>1,128</strong></div>
                        <div class="ts-insights-kpi"><span>In Verification Gate</span><strong>729</strong></div>
                        <div class="ts-insights-kpi"><span>Top-3 Map Pack Win Rate</span><strong>94.2%</strong></div>
                    </div>
                    <div class="ts-insights-bars" aria-label="Texas metro campaign velocity chart">
                        <div class="ts-insights-bar" style="height:48%"></div>
                        <div class="ts-insights-bar" style="height:64%"></div>
                        <div class="ts-insights-bar" style="height:56%"></div>
                        <div class="ts-insights-bar" style="height:82%"></div>
                        <div class="ts-insights-bar" style="height:74%"></div>
                        <div class="ts-insights-bar" style="height:95%"></div>
                        <div class="ts-insights-bar" style="height:88%"></div>
                        <div class="ts-insights-bar" style="height:68%"></div>
                        <div class="ts-insights-bar" style="height:91%"></div>
                        <div class="ts-insights-bar" style="height:100%"></div>
                        <div class="ts-insights-bar" style="height:79%"></div>
                        <div class="ts-insights-bar" style="height:86%"></div>
                    </div>
                    <div class="ts-insights-table-wrap">
                        <table class="ts-insights-table">
                            <thead>
                                <tr>
                                    <th>Texas Campaign Stream</th>
                                    <th>Total Tasks</th>
                                    <th>GMB Velocity</th>
                                    <th>Local Citations</th>
                                    <th>AI Overviews</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr><td>Arlington / DFW Commercial</td><td>239</td><td>81</td><td>76</td><td>82</td></tr>
                                <tr><td>Houston Energy Corridor</td><td>181</td><td>65</td><td>71</td><td>45</td></tr>
                                <tr><td>Austin I-35 Tech Belt</td><td>128</td><td>42</td><td>44</td><td>42</td></tr>
                                <tr><td>San Antonio Industrial</td><td>95</td><td>36</td><td>30</td><td>29</td></tr>
                                <tr><td>Plano / Frisco North DFW</td><td>88</td><td>31</td><td>28</td><td>29</td></tr>
                                <tr><td>Texas Statewide Multi-Branch</td><td>74</td><td>26</td><td>24</td><td>24</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </section>

        <section class="ts-bento-band" id="pricing">
            <div class="container">
                <div class="ts-bento-head">
                    <span class="ts-vortex-pill"><i></i>Transparent Texas B2B Plans</span>
                    <h2>Pricing that grows with your Texas footprint.</h2>
                    <p style="color:#8f8fa3;margin:0 0 1.5rem">Start with a complimentary 15-point written audit, then scale Map Pack dominance and AI Overview citations across every corridor you serve.</p>
                    <div class="ts-pricing-toggle" role="group" aria-label="Billing interval">
                        <button type="button" class="is-active" data-billing-mode="monthly">Monthly</button>
                        <button type="button" data-billing-mode="yearly">Annual (Save 20%)</button>
                    </div>
                </div>

                <div class="ts-pricing-grid">
                    <article class="ts-price-card">
                        <span class="ts-bento-pill">Starter Audit</span>
                        <h3>15-Point Audit</h3>
                        <div class="ts-price-amt">$0 <span>/ one-time</span></div>
                        <p style="font-size:0.84rem;margin:0">Benchmark your GBP, 7x7 Map Pack grid, NAP citations, and AI Overview gaps.</p>
                        <a href="contact.html?plan=starter-audit&amp;billing=one-time" data-plan-cta="starter-audit" class="btn btn-outline-light" style="width:100%">Request Free Audit</a>
                        <ul class="ts-price-list">
                            <li>Written 15-point Texas SEO audit</li>
                            <li>Top-3 local competitor breakdown</li>
                            <li>AI Overview citation snapshot</li>
                            <li>Direct review by Mike Kaswatuka</li>
                        </ul>
                    </article>

                    <article class="ts-price-card">
                        <span class="ts-bento-pill">Single Metro</span>
                        <h3>Local Velocity</h3>
                        <div class="ts-price-amt"><b data-price-monthly="$795" data-price-yearly="$635">$795</b> <span>/ month</span></div>
                        <p style="font-size:0.84rem;margin:0">For single-location Texas B2B firms climbing into the Top-3 Google Map Pack.</p>
                        <a href="contact.html?plan=local-velocity&amp;billing=monthly" data-plan-cta="local-velocity" class="btn btn-outline-light" style="width:100%">Get Started &raquo;</a>
                        <ul class="ts-price-list">
                            <li>Full GMB Velocity System setup</li>
                            <li>Weekly geo-relevant GBP posts</li>
                            <li>70+ Tier-1 &amp; B2B NAP citations</li>
                            <li>B2B verified review workflow</li>
                            <li>Monthly Map Pack grid report</li>
                        </ul>
                    </article>

                    <article class="ts-price-card ts-price-card--featured">
                        <span class="ts-bento-pill ts-bento-pill--red">Most Popular</span>
                        <h3>Multi-Metro Growth</h3>
                        <div class="ts-price-amt"><b data-price-monthly="$1,495" data-price-yearly="$1,195">$1,495</b> <span>/ month</span></div>
                        <p style="font-size:0.84rem;margin:0">For commercial leaders dominating Google Maps &amp; AI Overviews across Texas corridors.</p>
                        <a href="contact.html?plan=multi-metro-growth&amp;billing=monthly" data-plan-cta="multi-metro-growth" class="btn btn-primary" style="width:100%">Book Strategy Call</a>
                        <ul class="ts-price-list">
                            <li>Everything in Local Velocity +</li>
                            <li>AI Overview &amp; GEO schema engine</li>
                            <li>Multi-corridor location silos</li>
                            <li>Competitor Map Pack spam defense</li>
                            <li>TSBR Growth OS client access</li>
                            <li>Direct line to Mike Kaswatuka</li>
                        </ul>
                    </article>

                    <article class="ts-price-card">
                        <span class="ts-bento-pill">Statewide</span>
                        <h3>Enterprise Texas</h3>
                        <div class="ts-price-amt">Custom <span>/ multi-branch</span></div>
                        <p style="font-size:0.84rem;margin:0">For regional industrial &amp; commercial operators spanning 3–50+ Texas locations.</p>
                        <a href="contact.html?plan=enterprise-texas&amp;billing=custom" data-plan-cta="enterprise-texas" class="btn btn-outline-light" style="width:100%">Contact Sales &raquo;</a>
                        <ul class="ts-price-list">
                            <li>Everything in Multi-Metro +</li>
                            <li>Unlimited Texas branch locations</li>
                            <li>Dedicated tenant Vector Brain</li>
                            <li>Custom cannibalization audits</li>
                            <li>Executive SLA &amp; quarterly roadmap</li>
                        </ul>
                    </article>
                </div>
                <p class="text-center" style="margin-top:1.5rem;font-size:0.86rem;color:#8f8fa3">
                    Existing subscriber or agency strategist? <a href="app/admin.html" style="color:#ffffff;font-weight:700;text-decoration:underline">Sign in to TSBR Admin &amp; Subscriptions Portal &rarr;</a>
                </p>
            </div>
        </section>

        <!-- 2. BLUSH-RED TRUSTED INDUSTRIES BANNER (bdbuilderplus inspired) -->
        <section class="ts-trust-banner" aria-label="Texas B2B Industries Served">
            <div class="container">
                <div class="ts-trust-shell">
                    <div>
                        <span class="ts-pill-tag" style="margin-bottom:0.5rem">Texas B2B Specialists</span>
                        <h3>Trusted By <span class="ts-red-text">High-Growth</span> Texas Commercial Industries</h3>
                    </div>
                    <div class="ts-trust-pills">
                        <span class="ts-trust-pill">Industrial Equipment</span>
                        <span class="ts-trust-pill">Commercial Construction</span>
                        <span class="ts-trust-pill">Manufacturing</span>
                        <span class="ts-trust-pill">Civil Engineering</span>
                        <span class="ts-trust-pill">HVAC &amp; Mechanical</span>
                        <span class="ts-trust-pill">Logistics &amp; Freight</span>
                    </div>
                </div>
            </div>
        </section>

        <!-- 3. OVERSIZED DISPLAY + INTERACTIVE METRO SEARCH + ROTATING SEAL (SMM inspired) -->
        <section class="ts-command-band" id="explore-texas">
            <div class="container">
                <div class="ts-giant-word" aria-hidden="true">LOCAL SEARCH</div>
                <div class="ts-command-grid">
                    <div>
                        <form class="ts-search-bar" id="ts-quick-search-form" role="search">
                            <label for="ts-quick-search-input" class="visually-hidden">Search Texas metros or SEO services</label>
                            <input type="search" id="ts-quick-search-input" placeholder="Search your Texas metro or service (e.g., Houston, GMB, AI Overview, Austin)..." autocomplete="off">
                            <button type="submit">Search &rarr;</button>
                        </form>
                        <div class="ts-search-results" id="ts-quick-search-results" aria-live="polite"></div>

                        <div class="ts-platform-row">
                            <span class="ts-platform-label">Channels &amp; Metros</span>
                            <a href="gmb-optimization.html" class="ts-platform-chip">Google Maps</a>
                            <a href="ai-search-optimization.html" class="ts-platform-chip">AI Overviews</a>
                            <a href="arlington-tx-seo-marketing-consultant.html" class="ts-platform-chip">Arlington / DFW</a>
                            <a href="houston-tx-seo-marketing-consultant.html" class="ts-platform-chip">Houston</a>
                            <a href="austin-tx-seo-marketing-consultant.html" class="ts-platform-chip">Austin</a>
                            <a href="san-antonio-tx-seo-marketing-consultant.html" class="ts-platform-chip">San Antonio</a>
                        </div>
                        <p style="max-width:34rem;margin-bottom:1.25rem">We help serious Texas B2B businesses become the #1 choice across Google Maps, organic local search, and AI-generated recommendations.</p>
                        <div class="ts-check-inline">
                            <span><span class="ts-check-sq">&#10003;</span>500+ Campaigns Managed</span>
                            <span><span class="ts-check-sq">&#10003;</span>10 Major Texas Metros</span>
                            <span><span class="ts-check-sq">&#10003;</span>Direct Access to Mike Kaswatuka</span>
                        </div>
                    </div>

                    <div class="ts-seal-card">
                        <div class="ts-seal-ring" aria-hidden="true">
                            <svg class="ts-seal-svg" viewBox="0 0 120 120">
                                <defs>
                                    <path id="tsSealPath" d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"/>
                                </defs>
                                <circle cx="60" cy="60" r="56" fill="#d91e2a"/>
                                <text fill="#ffffff" font-size="9.2" font-weight="800" letter-spacing="2.2">
                                    <textPath href="#tsSealPath">TEXAS B2B SEO AGENCY &bull; ARLINGTON HQ &bull; </textPath>
                                </text>
                            </svg>
                            <div class="ts-seal-center">&#8599;</div>
                        </div>
                        <div>
                            <div class="ts-avatar-stack">
                                <img src="assets/images/michael-kaswatuka-founder.png" alt="Mike Kaswatuka" width="44" height="44">
                                <img src="assets/images/avatars/link-building-expert-man.webp" alt="Client" width="44" height="44">
                                <img src="assets/images/avatars/google-my-business-expert-woman.webp" alt="Client" width="44" height="44">
                                <img src="assets/images/avatars/liam-caldwell-seo-expert.webp" alt="Client" width="44" height="44">
                            </div>
                            <strong style="font-family:var(--font-display);font-size:1.45rem;color:var(--red);display:block;line-height:1.1">94% Top-3 Rate</strong>
                            <span style="font-size:0.86rem;color:var(--text-muted)">5.0 &#9733; Verified Texas B2B Google Reviews</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- 4. RIVA "WHO WE ARE" SPLIT WITH ANIMATED PROGRESS RING -->
        <section class="section section-soft" id="about">
            <div class="container">
                <div class="ts-riva-about">
                    <div class="ts-about-photo-box">
                        <img src="assets/images/v2/hero-executive-red.jpg" alt="The Stone Builders Rejected executive Texas B2B strategy team" loading="lazy" width="700" height="520">
                        <div class="ts-progress-ring-badge" aria-label="94% Top-3 Map Pack Success Rate">
                            <svg viewBox="0 0 120 120">
                                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="6"/>
                                <circle cx="60" cy="60" r="52" fill="none" stroke="#ef4444" stroke-width="6" stroke-linecap="round" stroke-dasharray="326.7" stroke-dashoffset="20"/>
                            </svg>
                            <div><strong>94%</strong><span>Top-3 Maps</span></div>
                        </div>
                    </div>
                    <div class="ts-about-card">
                        <div>
                            <span class="eyebrow">Who We Are</span>
                            <h2>Strategic Local SEO.<br><span class="ts-muted-line">Designed for Revenue Growth.</span></h2>
                            <p style="font-size:1.05rem;margin-top:1rem">Named from Psalm 118:22, <strong>The Stone Builders Rejected</strong> turns overlooked Texas B2B companies into the cornerstone market leader. You work directly with founder <strong>Michael K. Kaswatuka</strong> in Arlington &mdash; never a rotating junior account manager.</p>
                            <div style="display:flex;flex-wrap:wrap;gap:0.85rem;margin-top:1.5rem">
                                <a href="about.html" class="btn btn-primary btn-pill">Explore Our Story &rarr;</a>
                                <button type="button" class="btn btn-secondary btn-pill" data-video-src="assets/videos/v2/tsbr-ai-overviews-reel.mp4">&#9654; Watch Overview Video</button>
                            </div>
                        </div>
                        <div class="ts-about-stats">
                            <div><strong>12+</strong><span>Years Texas SEO</span></div>
                            <div><strong>500+</strong><span>B2B Clients</span></div>
                            <div><strong>4.3&times;</strong><span>Avg. Lead Lift</span></div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- 5. RIVA DRAMATIC JET-BLACK LUXURY SHOWCASE BAND -->
        <section class="ts-dark-luxury" id="showcase">
            <div class="container">
                <div class="ts-luxury-grid">
                    <div>
                        <span class="ts-dark-kicker">Creative &bull; Strategy &bull; Performance</span>
                        <h2 style="font-size:clamp(2.1rem,4.2vw,3.35rem);margin-bottom:1.15rem">Solutions That Drive Real Commercial Growth.</h2>
                        <p style="font-size:1.05rem;max-width:34rem;margin-bottom:1.75rem">Google Business Profile is the highest-ROI asset for Texas B2B companies, and Google AI Overviews are how modern procurement teams shortlist vendors. We engineer both into one measurable revenue system.</p>
                        <div class="ts-luxury-media" style="aspect-ratio:16/10">
                            <img src="assets/images/v2/luxury-tablet-dashboard.jpg" alt="TSBR #1 Map Pack and B2B growth analytics dashboard" loading="lazy" width="680" height="425">
                        </div>
                    </div>
                    <div style="display:grid;gap:1.5rem">
                        <div class="ts-luxury-media" style="aspect-ratio:16/9">
                            <video autoplay muted loop playsinline preload="metadata" poster="assets/images/v2/case-industrial-b2b.jpg">
                                <source src="assets/videos/v2/tsbr-mappack-blueprint.mp4" type="video/mp4">
                            </video>
                        </div>
                        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;padding:1.25rem 1.5rem;border-radius:18px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12)">
                            <div>
                                <strong style="display:block;font-family:var(--font-display);font-size:1.15rem;color:#ffffff">The GMB Velocity System</strong>
                                <span style="font-size:0.88rem;color:var(--text-muted-dark)">Built exclusively for high-value Texas B2B markets</span>
                            </div>
                            <a href="gmb-optimization.html" class="btn btn-primary btn-sm">Explore System &rarr;</a>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- 6. 4-COLUMN SERVICE CARDS (bdbuilderplus) + 3D VISUAL SPOTLIGHT -->
        <section class="section section-soft" id="services">
            <div class="container">
                <div class="section-head">
                    <div>
                        <span class="eyebrow">Our Services</span>
                        <h2>Local Search Systems Built For<br><span class="ts-red-text">Texas B2B Growth</span></h2>
                    </div>
                    <a href="services.html" class="btn btn-primary btn-pill">View All Services &rarr;</a>
                </div>
                <div class="ts-svc-grid">
                    <article class="ts-svc-card">
                        <div class="ts-svc-icon">G</div>
                        <h3>Google Business Profile</h3>
                        <p>50+ geo-tagged photos, weekly Google Posts, category engineering, and review velocity to lock in Top-3 Map Pack spots.</p>
                        <div style="margin-top:auto"><a href="gmb-optimization.html" class="btn btn-primary btn-sm">View More &rarr;</a></div>
                    </article>
                    <article class="ts-svc-card">
                        <div class="ts-svc-icon">AI</div>
                        <h3>AI Overview Optimization</h3>
                        <p>Entity authority, structured FAQ/Speakable schema, and corroborating Texas citations so AI recommends you first.</p>
                        <div style="margin-top:auto"><a href="ai-search-optimization.html" class="btn btn-primary btn-sm">View More &rarr;</a></div>
                    </article>
                    <article class="ts-svc-card">
                        <div class="ts-svc-icon">TX</div>
                        <h3>Texas Local SEO</h3>
                        <p>70+ verified citations, strict NAP governance, metro location pages, and technical SEO across all 10 major metros.</p>
                        <div style="margin-top:auto"><a href="local-seo-texas.html" class="btn btn-primary btn-sm">View More &rarr;</a></div>
                    </article>
                    <article class="ts-svc-card">
                        <div class="ts-svc-icon">B2B</div>
                        <h3>B2B Lead Generation</h3>
                        <p>Commercial-intent search pipelines, call tracking, and CRM attribution built for industrial and commercial deal values.</p>
                        <div style="margin-top:auto"><a href="b2b-lead-generation.html" class="btn btn-primary btn-sm">View More &rarr;</a></div>
                    </article>
                </div>

                <div class="ts-3d-spotlight">
                    <a href="gmb-optimization.html" class="ts-3d-card">
                        <img src="assets/images/v2/svc-gmb-mappack.jpg" alt="3D Texas Google Map Pack Engineering" loading="lazy" width="640" height="400">
                        <div class="ts-3d-caption">
                            <h3>Texas Map Pack Engineering</h3>
                            <p>Multi-metro Google Maps precision across DFW, Houston, Austin &amp; San Antonio &rarr;</p>
                        </div>
                    </a>
                    <a href="ai-search-optimization.html" class="ts-3d-card">
                        <img src="assets/images/v2/svc-ai-overviews.jpg" alt="3D AI Overviews and Generative Engine Optimization" loading="lazy" width="640" height="400">
                        <div class="ts-3d-caption">
                            <h3>AI Overviews &amp; Entity Architecture</h3>
                            <p>Structured authority signals engineered for Google AI Overviews &amp; generative search &rarr;</p>
                        </div>
                    </a>
                </div>
            </div>
        </section>

        <!-- 7. BESPOKE STRATEGY VIDEO REELS -->
        <section class="section" id="reels">
            <div class="container">
                <div class="section-head section-head--center">
                    <span class="eyebrow">Strategy In Motion</span>
                    <h2>TSBR Texas B2B <span class="ts-red-text">Strategy Reels</span></h2>
                    <p style="color:var(--text-muted);margin:0">Click any briefing reel to watch how we engineer Map Pack dominance and AI Overview citations across Texas.</p>
                </div>
                <div class="ts-reels-grid">
                    <article class="ts-reel-card" data-video-src="assets/videos/v2/tsbr-hero-reel.mp4" role="button" tabindex="0">
                        <div class="ts-reel-stage">
                            <img src="assets/images/v2/hero-executive-red.jpg" alt="TSBR Texas B2B Search Dominance Overview" loading="lazy" width="480" height="300">
                            <span class="ts-play-circle" aria-hidden="true">&#9654;</span>
                        </div>
                        <div class="ts-reel-body">
                            <span class="badge" style="margin-bottom:0.5rem">Agency Overview</span>
                            <h3>Texas B2B Search Dominance</h3>
                            <p>How TSBR combines GBP, local SEO silos, and AI Overviews for commercial growth.</p>
                        </div>
                    </article>
                    <article class="ts-reel-card" data-video-src="assets/videos/v2/tsbr-mappack-blueprint.mp4" role="button" tabindex="0">
                        <div class="ts-reel-stage">
                            <img src="assets/images/v2/svc-gmb-mappack.jpg" alt="90-Day Map Pack Blueprint Video" loading="lazy" width="480" height="300">
                            <span class="ts-play-circle" aria-hidden="true">&#9654;</span>
                        </div>
                        <div class="ts-reel-body">
                            <span class="badge" style="margin-bottom:0.5rem">GMB Velocity</span>
                            <h3>90-Day Map Pack Blueprint</h3>
                            <p>From page 9 to 17 Top-3 Map Pack positions and +620% commercial quote calls.</p>
                        </div>
                    </article>
                    <article class="ts-reel-card" data-video-src="assets/videos/v2/tsbr-ai-overviews-reel.mp4" role="button" tabindex="0">
                        <div class="ts-reel-stage">
                            <img src="assets/images/v2/svc-ai-overviews.jpg" alt="AI Overviews & Generative Search Video" loading="lazy" width="480" height="300">
                            <span class="ts-play-circle" aria-hidden="true">&#9654;</span>
                        </div>
                        <div class="ts-reel-body">
                            <span class="badge" style="margin-bottom:0.5rem">AI Search / GEO</span>
                            <h3>Winning Google AI Overviews</h3>
                            <p>Entity authority, citations, and structured schema that get Texas B2B cited first.</p>
                        </div>
                    </article>
                </div>
            </div>
        </section>

        <!-- 8. SMM "WHY CHOOSE US" 2x2 FEATURE GRID -->
        <section class="section section-soft" id="why-us">
            <div class="container">
                <div class="ts-why-layout">
                    <div>
                        <span class="eyebrow">Feature</span>
                        <h2>Why Leading Texas Brands <span class="ts-red-text">Choose TSBR?</span></h2>
                        <p style="margin-bottom:1.5rem">We combine deep Texas B2B market intelligence, ruthless GMB engineering, and AI Overview authority so commercial buyers find your company before your competitors.</p>
                        <a href="contact.html" class="btn btn-primary btn-pill">Book Free Audit &rarr;</a>
                    </div>
                    <div class="ts-why-grid">
                        <div class="ts-why-item">
                            <div class="ts-why-glyph">01</div>
                            <div>
                                <h3>Texas-Only B2B Focus</h3>
                                <p>Built specifically for plant managers, estimators, and commercial buyers across Texas metros.</p>
                            </div>
                        </div>
                        <div class="ts-why-item">
                            <div class="ts-why-glyph">02</div>
                            <div>
                                <h3>GMB Velocity Engineering</h3>
                                <p>We treat Google Business Profile as a precision revenue engine &mdash; never a one-time checklist.</p>
                            </div>
                        </div>
                        <div class="ts-why-item">
                            <div class="ts-why-glyph">03</div>
                            <div>
                                <h3>Data-Driven AI &amp; Map ROI</h3>
                                <p>Every month is tracked by Top-3 grid heatmaps, qualified commercial calls, and AI citations.</p>
                            </div>
                        </div>
                        <div class="ts-why-item">
                            <div class="ts-why-glyph">04</div>
                            <div>
                                <h3>Direct Founder Access</h3>
                                <p>You strategize directly with founder Mike Kaswatuka in Arlington &mdash; zero agency handoffs.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- 9. RIVA "CLIENT RESULTS" IMPACT SPLIT CARDS -->
        <section class="section" id="results">
            <div class="container">
                <div class="section-head">
                    <div>
                        <span class="eyebrow">Client Results</span>
                        <h2>We don&rsquo;t just rank pages.<br><span class="ts-muted-line">We create visibility that generates B2B revenue.</span></h2>
                    </div>
                    <a href="case-studies.html" class="btn btn-secondary btn-pill">See All Case Studies &rarr;</a>
                </div>
                <div class="ts-impact-stack">
                    {impact_cards_html}
                </div>
            </div>
        </section>

        <!-- 10. 5-PHASE PROCESS -->
        <section class="section section-soft" id="process">
            <div class="container">
                <div class="section-head section-head--center">
                    <span class="eyebrow">Our Process</span>
                    <h2>A Simple 5-Phase System For <span class="ts-red-text">Exceptional Results</span></h2>
                </div>
                <div class="ts-process-grid">
                    {process_html}
                </div>
            </div>
        </section>

        <!-- 11. FAQs & CONTACT CONSULTATION SPLIT -->
        <section class="section" id="contact">
            <div class="container">
                <div class="ts-split-2">
                    <div id="faq">
                        <span class="eyebrow">FAQs</span>
                        <h2>Common <span class="ts-red-text">Questions</span></h2>
                        <div class="ts-faq" style="margin-top:1.25rem">
                            {faq_items_html}
                        </div>
                    </div>
                    <div class="form-card">
                        <span class="eyebrow">Free 15-Point Audit</span>
                        <h2 style="font-size:1.85rem;margin-bottom:0.5rem">Request Your <span class="ts-red-text">Texas SEO Audit</span></h2>
                        <p style="font-size:0.92rem;color:var(--text-muted);margin-bottom:1.25rem">Mike Kaswatuka personally reviews your GBP, Map Pack, citations &amp; AI visibility and delivers a written 90-day plan within 24 weekday hours.</p>
                        {contact_form_open}
                            <div class="form-grid form-grid-2">
                                <div class="form-group">
                                    <label for="cw-name">Full Name *</label>
                                    <input type="text" id="cw-name" name="name" placeholder="Your full name" required>
                                </div>
                                <div class="form-group">
                                    <label for="cw-email">Email Address *</label>
                                    <input type="email" id="cw-email" name="email" placeholder="you@company.com" required>
                                </div>
                                <div class="form-group">
                                    <label for="cw-phone">Phone Number *</label>
                                    <input type="tel" id="cw-phone" name="phone" placeholder="(682) 555-0199" required>
                                </div>
                                <div class="form-group">
                                    <label for="cw-metro">Texas Metro</label>
                                    <select id="cw-metro" name="metro">
                                        <option value="Arlington / DFW">Arlington / DFW</option>
                                        <option value="Dallas">Dallas</option>
                                        <option value="Fort Worth">Fort Worth</option>
                                        <option value="Houston">Houston</option>
                                        <option value="Austin">Austin</option>
                                        <option value="San Antonio">San Antonio</option>
                                        <option value="Plano / Frisco">Plano / Frisco</option>
                                        <option value="Texas Statewide">Texas Statewide</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-group" style="margin-top:1rem">
                                <label for="cw-msg">Your Market &amp; Goals *</label>
                                <textarea id="cw-msg" name="message" rows="3" placeholder="Tell us about your Texas markets, GBP profile, and B2B lead goals..." required></textarea>
                            </div>
                            <div style="margin-top:1.15rem;display:flex;align-items:center;gap:1rem;flex-wrap:wrap">
                                <button type="submit" class="btn btn-primary">Request Free Audit &rarr;</button>
                                <span style="font-size:0.86rem;color:var(--text-muted)">Or call <a href="tel:{PHONE_TEL}" style="font-weight:700">{PHONE}</a></span>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </section>

        <!-- 12. LATEST NEWS & ARTICLES (bdbuilderplus inspired) -->
        <section class="section section-soft" id="blogs">
            <div class="container">
                <div class="section-head section-head--center">
                    <span class="eyebrow">Our Blog</span>
                    <h2>Latest Texas SEO <span class="ts-red-text">News &amp; Playbooks</span></h2>
                </div>
                <div class="ts-blog-grid">
                    {blogs_html}
                </div>
                <p class="text-center" style="margin-top:2rem"><a href="blog.html" class="btn btn-secondary btn-pill">View All Articles &rarr;</a></p>
            </div>
        </section>
    </main>
""" + footer()
    write(ROOT / "index.html", content)


def build_about():
    timeline = "".join(f'<div class="timeline-item"><h3>{y}</h3><p>{e}</p></div>' for y, e in ABOUT_TIMELINE)
    values = "".join(f'<div class="card"><h3>{v["title"]}</h3><p>{v["description"]}</p></div>' for v in ABOUT_VALUES)
    body = f"""
        <section class="section">
            <div class="container two-col two-col-wide">
                <div class="prose-wide">
                    <h2>Founded on Texas grit &amp; biblical truth</h2>
                    <p>The name &ldquo;The Stone Builders Rejected&rdquo; comes from Psalm 118:22 and Matthew 21:42 &mdash; the stone tossed aside that became the cornerstone of the building.</p>
                    <p>That is exactly what we see every day in Texas business. Great companies with incredible expertise, hard-working owners, and real value for other businesses are completely overlooked by Google because their online presence is weak, outdated, or managed by agencies that do not understand B2B local search.</p>
                    <p>Since 2012, we have specialized in turning those rejected stones into dominant players in their local markets &mdash; particularly in the high-stakes B2B space where commercial leads are worth thousands of dollars each.</p>
                    <p>We are not a generalist marketing agency. We do one thing exceptionally well: make Texas B2B companies the most visible, trusted, and cited business in their market across Google Maps, organic search, and AI Overviews.</p>
                </div>
                <div class="card">
                    <div class="eyebrow" style="font-size:0.75rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--accent)">Founder &amp; Principal</div>
                    <h2 style="margin-top:0.5rem">Mike Kaswatuka</h2>
                    <p style="color:var(--text-muted);margin-bottom:1rem">Arlington, Texas</p>
                    <p>Mike has spent over a decade studying and executing local search strategy exclusively for Texas businesses. He has personally guided hundreds of B2B companies to the top of Google Maps and into AI-generated answers.</p>
                    <p>Clients work directly with Mike &mdash; not a junior account manager. That direct access is a core part of how we deliver results faster than traditional agencies.</p>
                    <div style="margin-top:1.25rem;display:flex;flex-wrap:wrap;gap:0.5rem">
                        <span class="badge">Google Business Profile Strategy</span>
                        <span class="badge">Entity &amp; AI Optimization</span>
                        <span class="badge">B2B Local Lead Systems</span>
                        <span class="badge">Multi-Market Texas SEO</span>
                    </div>
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Our timeline</h2>
                <div class="timeline" style="max-width:40rem;margin:0 auto">
                    {timeline}
                </div>
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">Our values</h2>
                <div class="card-grid card-grid-2">
                    {values}
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Our approach</h2>
                <div class="card-grid card-grid-3">
                    <div class="card"><h3>Deep Texas market intelligence</h3><p>We do not use generic national playbooks. Every strategy is built around how buyers actually search in DFW, Houston, Austin, San Antonio, and secondary Texas markets.</p></div>
                    <div class="card"><h3>Google Business Profile as the foundation</h3><p>GMB is the single highest-ROI asset for most Texas B2B companies. We obsess over every signal: photos, posts, products, services, Q&amp;A, reviews, and categories.</p></div>
                    <div class="card"><h3>Future-proof for AI</h3><p>We build content, citations, and entity strength so your business becomes the source Google AI Overviews and other models trust and cite.</p></div>
                </div>
            </div>
        </section>
        <section class="section">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Founder</div>
                    <h2>Meet Michael K. Kaswatuka</h2>
                </div>
                {founder_bio_html()}
                <div class="prose-wide" style="margin-top:2rem">
                    {FOUNDER_BIO_HTML}
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">E-E-A-T credentials</h2>
                {eeat_grid_html()}
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">TSBR vs. typical agencies</h2>
                <p class="text-center" style="max-width:42rem;margin:0 auto 2rem;color:var(--text-muted)">Why Texas B2B companies choose a specialist over a generalist marketing firm.</p>
                {comparison_table_html()}
            </div>
        </section>
        <section class="cta-band">
            <div class="container">
                <h2>We are builders of cornerstones.</h2>
                <p>If you are a serious Texas B2B company ready to stop being overlooked and start owning your market, we would like to talk.</p>
                <a href="contact.html" class="btn btn-primary">Get in Touch</a>
            </div>
        </section>"""
    about_url = page_url("about.html")
    about_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "About The Stone Builders Rejected",
            "Learn the story behind TSBR Enterprises founded by Mike Kaswatuka in Arlington, Texas.",
            about_url,
        ),
        {
            "@type": "Person",
            "@id": f"{DOMAIN}/#founder",
            "name": FOUNDER["name"],
            "jobTitle": FOUNDER["title"],
            "worksFor": {"@id": f"{DOMAIN}/#organization"},
            "image": page_url(FOUNDER["image"]),
            "description": "Founder of TSBR Enterprises. Texas local SEO and Google Business Profile expert.",
            "knowsAbout": ["Local SEO", "Google Business Profile", "AI Search Optimization"],
        },
        schema_breadcrumb([("Home", "index.html"), ("About", None)]),
    )
    write(ROOT / "about.html", page_template(
        "About The Stone Builders Rejected | Mike Kaswatuka | Texas Local SEO",
        "Learn the story behind TSBR Enterprises. Founded by Mike Kaswatuka in Arlington, Texas. 12+ years helping Texas B2B companies dominate Google Maps and AI Overviews.",
        "Our Story", "The stone the builders rejected has become the cornerstone.",
        "We started in Arlington with one mission: help the good local businesses that big agencies ignore become the most visible and trusted companies in their Texas markets.",
        body, active="about", canonical=about_url,
        breadcrumbs=[("Home", "index.html"), ("About", None)],
        aeo_summary="The Stone Builders Rejected is a Texas B2B local SEO agency founded by Mike Kaswatuka in Arlington. Since 2012, TSBR helps overlooked industrial and commercial companies dominate Google Maps, organic search, and AI Overviews statewide.",
        silo_nav={
            "heading": "Explore TSBR",
            "links": [
                ("Services", "services.html"), ("Case studies", "case-studies.html"),
                ("Client reviews", "testimonials.html"), ("Contact", "contact.html"),
            ],
        },
        extra=about_schema,
    ))


def build_services():
    cards = ""
    for fn, svc in SERVICE_RICH.items():
        meta = SERVICE_META[fn]
        cards += f"""
                    <a href="{fn}" class="card card-link">
                        <h3>{meta["h1"]}</h3>
                        <p>{join_text(svc["intro"])[:220]}...</p>
                        <span class="link-arrow">View full service &rarr;</span>
                    </a>"""
    deliverables_sample = "".join(f"<li>{d}</li>" for d in SERVICE_RICH["gmb-optimization.html"]["deliverables"][:6])
    body = f"""
        <section class="section">
            <div class="container">
                <div class="prose-wide" style="max-width:48rem;margin:0 auto 3rem;text-align:center">
                    <p>Four integrated services. One outcome: your company becomes the obvious choice when Texas B2B buyers search on Google, Maps, or AI.</p>
                </div>
                <div class="card-grid card-grid-2">
                    {cards}
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container two-col two-col-wide">
                <div>
                    <h2>What every engagement includes</h2>
                    <ul>{deliverables_sample}</ul>
                    <p>Plus competitive analysis, custom strategy, direct founder access, monthly reporting, and ongoing optimization.</p>
                </div>
                <div class="stat-band">
                    <div><strong>28&ndash;67</strong><span>Days to first Map Pack movement</span></div>
                    <div><strong>45&ndash;75</strong><span>Days to AI Overview visibility</span></div>
                    <div><strong>4.3&times;</strong><span>Avg. qualified lead increase</span></div>
                    <div><strong>90</strong><span>Days to dominant positions</span></div>
                </div>
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">Our five-phase process</h2>
                <div class="steps">
                    {"".join(f'<div class="step"><div class="step-num">{i}</div><h3>{s["title"]}</h3><p>{s["paragraph"]}</p></div>' for i, s in enumerate(PROCESS_STEPS, 1))}
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">90-day engagement roadmap</h2>
                {engagement_timeline_html()}
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">TSBR vs. typical agencies</h2>
                {comparison_table_html()}
            </div>
        </section>
        <section class="cta-band">
            <div class="container">
                <h2>Not sure which service you need?</h2>
                <p>We will audit your current visibility and recommend the highest-impact starting point for your Texas markets.</p>
                <a href="contact.html" class="btn btn-primary">Request Free Audit</a>
            </div>
        </section>"""
    services_url = page_url("services.html")
    services_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "TSBR Services — Texas GMB, AI Search & Local SEO",
            "Google Business Profile optimization, AI Overview engineering, local SEO, and B2B lead systems for Texas companies.",
            services_url,
        ),
        schema_item_list("TSBR Services", [(SERVICE_META[f]["h1"], f) for f in SERVICE_META]),
        schema_breadcrumb([("Home", "index.html"), ("Services", None)]),
    )
    write(ROOT / "services.html", page_template(
        "Services | Texas GMB, AI Search & Local SEO | TSBR",
        "Google Business Profile optimization, AI Overview engineering, local SEO, and B2B lead systems for Texas companies. Full deliverables and timelines.",
        "Services", "Everything you need to own local search in Texas",
        "Four core services, one goal: make your company the obvious choice when buyers search.",
        body, active="services", canonical=services_url,
        breadcrumbs=[("Home", "index.html"), ("Services", None)],
        aeo_summary="TSBR offers four integrated Texas B2B services: Google Business Profile optimization, AI search and generative engine optimization, full local SEO, and B2B lead generation — engineered to win Map Pack, organic, and AI Overview visibility.",
        silo_nav={
            "heading": "Service silo — dive deeper",
            "links": [(SERVICE_META[f]["h1"], f) for f in SERVICE_META] + [
                ("Texas locations", "locations.html"),
                ("Case studies", "case-studies.html"),
                ("Client reviews", "testimonials.html"),
                ("Blog hub", "blog.html"),
                ("Free audit", "contact.html"),
            ],
        },
        extra=services_schema,
    ))


def build_contact():
    body = f"""
        <section class="section">
            <div class="container two-col two-col-wide">
                <div>
                    <h2>Let&rsquo;s make your company the obvious choice in Texas.</h2>
                    <p>Fill out the form or call us directly. We will perform a complete audit of your current Google Business Profile, website authority, citations, review velocity, AI visibility, and competitor landscape across your Texas service areas.</p>
                    <h3>Your free audit includes:</h3>
                    {audit_list_html()}
                    <dl class="contact-info" style="margin-top:2rem">
                        <dt>Phone</dt><dd><a href="tel:{PHONE_TEL}">{PHONE}</a></dd>
                        <dt>Email</dt><dd><a href="mailto:{EMAIL}">{EMAIL}</a></dd>
                        <dt>Office</dt><dd>{ADDRESS}</dd>
                    </dl>
                    <p style="font-size:0.875rem;color:var(--text-muted)">We typically respond to audit requests within 4 business hours on weekdays. Custom detailed estimate within 24 hours.</p>
                </div>
                <div class="form-card">
                    <div id="ts-plan-banner" class="alert-box" role="status" aria-live="polite" style="display:none;margin-bottom:1.1rem"></div>
                    {form_open("TSBR Free Audit & Subscription Request")}
                        <input type="hidden" name="billing_interval" id="contact-billing-interval" value="monthly">
                        <div class="form-grid form-grid-2">
                            <div class="form-group"><label for="contact-name">Your Name *</label><input type="text" name="name" id="contact-name" autocomplete="name" required></div>
                            <div class="form-group"><label for="contact-business">Business Name *</label><input type="text" name="business" id="contact-business" autocomplete="organization" required></div>
                            <div class="form-group"><label for="contact-email">Work Email *</label><input type="email" name="email" id="contact-email" autocomplete="email" required placeholder="you@company.com"></div>
                            <div class="form-group"><label for="contact-phone">Phone *</label><input type="tel" name="phone" id="contact-phone" autocomplete="tel" inputmode="tel" required></div>
                        </div>
                        <div class="form-grid form-grid-2" style="margin-top:1rem">
                            <div class="form-group"><label for="contact-website">Website</label><input type="url" name="website" id="contact-website" autocomplete="url" placeholder="https://"></div>
                            <div class="form-group">
                                <label for="contact-subscription-tier">Subscription Plan / Offer</label>
                                <select name="subscription_tier" id="contact-subscription-tier">
                                    <option value="starter-audit">Starter Audit — 15-Point Audit ($0 / one-time)</option>
                                    <option value="local-velocity">Single Metro — Local Velocity ($795 / month)</option>
                                    <option value="multi-metro-growth">Most Popular — Multi-Metro Growth ($1,495 / month)</option>
                                    <option value="enterprise-texas">Statewide — Enterprise Texas (Custom / multi-branch)</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-group" style="margin-top:1rem">
                            <label for="contact-city">Primary City / Metro in Texas *</label>
                            <select name="city" id="contact-city" required>
                                <option value="">Select...</option>
                                <option>Arlington / DFW</option><option>Dallas</option><option>Fort Worth</option>
                                <option>Plano / Frisco</option><option>Houston</option><option>The Woodlands / Katy</option>
                                <option>Austin</option><option>Round Rock / Cedar Park</option>
                                <option>San Antonio</option><option>Other Texas market</option><option>Statewide / Multi-market</option>
                            </select>
                        </div>
                        <div class="form-grid form-grid-2" style="margin-top:1rem">
                            <div class="form-group">
                                <label for="contact-industry">Industry</label>
                                <input type="text" name="industry" id="contact-industry" placeholder="e.g. Industrial equipment, commercial contracting">
                            </div>
                            <div class="form-group">
                                <label for="contact-branches">Texas Branch Locations</label>
                                <input type="number" name="branches" id="contact-branches" inputmode="numeric" min="1" max="100" value="1">
                            </div>
                        </div>
                        <fieldset class="form-fieldset">
                            <legend>Active Services of Interest</legend>
                            <div class="checkbox-grid">
                                <label><input type="checkbox" name="interest" value="Google Business Profile"> Google Business Profile</label>
                                <label><input type="checkbox" name="interest" value="AI Search & Overviews"> AI Search &amp; Overviews</label>
                                <label><input type="checkbox" name="interest" value="Texas Local SEO"> Texas Local SEO</label>
                                <label><input type="checkbox" name="interest" value="B2B Lead Generation"> B2B Lead Generation</label>
                                <label><input type="checkbox" name="interest" value="TSBR Growth OS (SaaS)"> TSBR Growth OS (SaaS)</label>
                                <label><input type="checkbox" name="interest" value="All Services Overview"> All Services Overview</label>
                            </div>
                        </fieldset>
                        <div class="form-group" style="margin-top:1rem">
                            <label for="contact-message">What is your biggest local search challenge?</label>
                            <textarea name="message" id="contact-message" rows="5" placeholder="Tell us about your business, target markets, and goals..."></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary" id="contact-submit-btn" style="width:100%;margin-top:1.25rem">Request Free Audit</button>
                        {form_privacy_note()}
                    </form>
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container two-col two-col-wide">
                <div>
                    <h2>Visit our Arlington headquarters</h2>
                    <p>On-site consultations available for DFW B2B companies. Schedule through the form or call directly.</p>
                    <dl class="contact-info">
                        <dt>Address</dt><dd>{ADDRESS}</dd>
                        <dt>Phone</dt><dd><a href="tel:{PHONE_TEL}">{PHONE}</a></dd>
                    </dl>
                </div>
                <div>{maps_embed_html()}</div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">What happens after you submit</h2>
                <div class="steps">
                    <div class="step"><div class="step-num">1</div><h3>Within 4 business hours</h3><p>We acknowledge your request and schedule a strategy call with Mike Kaswatuka or a senior strategist.</p></div>
                    <div class="step"><div class="step-num">2</div><h3>Within 24 hours</h3><p>You receive a written audit summary covering GMB health, Map Pack snapshot, citations, competitors, and AI visibility.</p></div>
                    <div class="step"><div class="step-num">3</div><h3>Within 48 hours</h3><p>Custom scope recommendation with 90-day roadmap, deliverables, timeline, and investment range — no obligation.</p></div>
                </div>
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">Questions before you reach out?</h2>
                <div class="faq-list">{faq_html(FULL_FAQ[:10])}</div>
                <p class="text-center" style="margin-top:1.5rem"><a href="index.html#faq">More FAQs on homepage</a></p>
            </div>
        </section>"""
    contact_url = page_url("contact.html")
    contact_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "Contact TSBR — Free Texas GMB & Local SEO Audit",
            f"Contact TSBR Enterprises in Arlington, Texas. Request your free Google Business Profile audit. Call {PHONE}.",
            contact_url,
        ),
        schema_faq(FULL_FAQ[:10]),
        schema_breadcrumb([("Home", "index.html"), ("Contact", None)]),
    )
    write(ROOT / "contact.html", page_template(
        "Contact | Free Texas GMB & Local SEO Audit",
        f"Contact TSBR Enterprises in Arlington, Texas. Request your free Google Business Profile audit. Call {PHONE}.",
        "Contact", "Request your free local search audit",
        "No obligation. We review your GMB profile, rankings, citations, competitors, and AI visibility &mdash; then tell you exactly what to fix.",
        body, canonical=contact_url, extra=contact_schema,
        breadcrumbs=[("Home", "index.html"), ("Contact", None)],
        aeo_summary=f"Contact The Stone Builders Rejected at {PHONE} or hello@tsbrenterprises.com for a free Texas B2B local SEO audit covering Google Business Profile health, Map Pack rankings, citations, competitors, and AI Overview visibility.",
        silo_nav={
            "heading": "Before you contact us",
            "links": [
                ("Services overview", "services.html"), ("Case studies", "case-studies.html"),
                ("Client reviews", "testimonials.html"), ("FAQ on homepage", "/#faq"),
            ],
        },
    ))


def estimation_form_html(default_city="", subject="TSBR Estimation Request — Testimonials Page"):
    city_opts = [
        ("Arlington / DFW", "Arlington / DFW"),
        ("Houston", "Houston Metro"),
        ("Austin", "Austin Metro"),
        ("San Antonio", "San Antonio Metro"),
        ("Statewide Texas", "Statewide Multi-Metro (TX)"),
        ("National / Global B2B", "National / Global B2B Authority"),
    ]
    city_options_html = '<option value="">Select market...</option>\n' + "\n".join(
        f'                                    <option value="{v}"{" selected" if v == default_city else ""}>{lbl}</option>'
        for v, lbl in city_opts
    )
    return f"""
                    {form_open(subject, "estimation-form")}
                        <div class="form-grid form-grid-2">
                            <div class="form-group">
                                <label for="est-name">Your Name <span aria-hidden="true">*</span></label>
                                <input id="est-name" type="text" name="name" autocomplete="name" placeholder="Jane Doe" required>
                            </div>
                            <div class="form-group">
                                <label for="est-business">Company / Brand <span aria-hidden="true">*</span></label>
                                <input id="est-business" type="text" name="business" autocomplete="organization" placeholder="Apex Industrial Group" required>
                            </div>
                            <div class="form-group">
                                <label for="est-phone">Phone <span aria-hidden="true">*</span></label>
                                <input id="est-phone" type="tel" name="phone" autocomplete="tel" placeholder="(682) 555-0194" required>
                            </div>
                            <div class="form-group">
                                <label for="est-email">Work Email <span aria-hidden="true">*</span></label>
                                <input id="est-email" type="email" name="email" autocomplete="email" placeholder="you@company.com" required>
                            </div>
                        </div>
                        <div class="form-grid form-grid-2 form-row-gap">
                            <div class="form-group">
                                <label for="est-city">Primary Market <span aria-hidden="true">*</span></label>
                                <select id="est-city" name="city" required>
                                    {city_options_html}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="est-service">Growth Focus <span aria-hidden="true">*</span></label>
                                <select id="est-service" name="service" required>
                                    <option value="GMB Optimization & Map Pack Velocity">GMB Optimization &amp; Map Pack Velocity</option>
                                    <option value="AI Search (AEO / GEO) & Media Placement">AI Search (AEO / GEO) &amp; Media Placement</option>
                                    <option value="Full Local SEO & Authority Silos">Full Local SEO &amp; Authority Silos</option>
                                    <option value="Enterprise Multi-Location B2B Growth OS">Enterprise Multi-Location B2B Growth OS</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-group form-row-gap">
                            <label for="est-locations">Locations / Branches Covered</label>
                            <select id="est-locations" name="locations">
                                <option value="1">1 Primary Location</option>
                                <option value="2-5">2&ndash;5 Regional Branches</option>
                                <option value="6-15">6&ndash;15 Multi-Metro Locations</option>
                                <option value="16+">16+ Statewide / Global Footprint</option>
                            </select>
                        </div>
                        <div class="estimate-preview-box" id="ts-estimate-preview" aria-live="polite">
                            <div class="estimate-preview-head">
                                <span class="estimate-preview-label">Projected 90-Day Authority Scope</span>
                                <strong id="ts-estimate-tier">Single-Market Velocity Sprint</strong>
                            </div>
                            <p id="ts-estimate-summary">Includes 15-point forensic GBP audit, top-3 Map Pack roadmap, entity schema build, and AI Overview citation baseline.</p>
                        </div>
                        <div class="form-group form-row-gap">
                            <label for="est-message">Project Scope &amp; Revenue Goals <span aria-hidden="true">*</span></label>
                            <textarea id="est-message" name="message" rows="4" placeholder="Share your website URL, target markets, current rankings, and lead goals..." required></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary btn-crimson btn-block form-submit-btn">Request Custom Visibility Estimate &rarr;</button>
                        {form_privacy_note()}
                    </form>"""


def contact_form_html(subject="TSBR Contact — Testimonials Page"):
    return f"""
                    {form_open(subject, "testimonials-contact-form")}
                        <div class="form-group">
                            <label for="tcf-name">Your Name <span aria-hidden="true">*</span></label>
                            <input id="tcf-name" type="text" name="name" autocomplete="name" placeholder="Michael Reynolds" required>
                        </div>
                        <div class="form-grid form-grid-2 form-row-gap">
                            <div class="form-group">
                                <label for="tcf-email">Work Email <span aria-hidden="true">*</span></label>
                                <input id="tcf-email" type="email" name="email" autocomplete="email" placeholder="michael@company.com" required>
                            </div>
                            <div class="form-group">
                                <label for="tcf-phone">Phone</label>
                                <input id="tcf-phone" type="tel" name="phone" autocomplete="tel" placeholder="(682) 555-0140">
                            </div>
                        </div>
                        <div class="form-group form-row-gap">
                            <label for="tcf-message">How Can TSBR Help? <span aria-hidden="true">*</span></label>
                            <textarea id="tcf-message" name="message" rows="4" placeholder="Tell us about your SEO, GMB, AI search, or media placement goals..." required></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary btn-crimson btn-block form-submit-btn">Send Direct Message &rarr;</button>
                        {form_privacy_note()}
                    </form>"""


def build_testimonials():
    meta_title = "Client Success & Reviews | TSBR Enterprises Authority"
    meta_desc = (
        "Read verified 5.0-star client reviews and proven case studies from TSBR Enterprises "
        "(The Stone Builders Rejected). Trusted by Texas and global B2B leaders for expert SEO, "
        "Google Business Profile dominance, AI search (AEO/GEO), and strategic media placement."
    )
    h1 = "Proven Results, Trusted by Global Leaders"
    tldr = (
        "See how we&rsquo;ve transformed digital presences through expert SEO and strategic media "
        "placement &mdash; turning overlooked organizations into 5.0-star Map Pack leaders, "
        "AI Overview authorities, and predictable B2B lead engines."
    )

    reviews_url = page_url("testimonials.html")
    review_dates = [
        "2026-11-18", "2026-10-29", "2026-10-04", "2026-09-15",
        "2026-08-22", "2026-07-30", "2026-07-08", "2026-06-19", "2026-05-27",
    ]
    review_nodes = [
        {
            "@type": "Review",
            "datePublished": review_dates[idx % len(review_dates)],
            "reviewRating": {"@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1"},
            "author": {"@type": "Person", "name": f'{t["author"]} — {t["company"]}'},
            "itemReviewed": {"@id": f"{DOMAIN}/#organization"},
            "publisher": {"@type": "Organization", "name": "Google Business Profile"},
            "reviewBody": t["quote"],
        }
        for idx, t in enumerate(TESTIMONIALS)
    ]
    biz_with_reviews = schema_organization()
    biz_with_reviews["aggregateRating"] = {
        "@type": "AggregateRating",
        "ratingValue": "5.0",
        "reviewCount": str(len(TESTIMONIALS)),
        "bestRating": "5",
        "worstRating": "1",
    }
    biz_with_reviews["review"] = review_nodes

    service_schema_nodes = [
        schema_service(
            SERVICE_META[fn]["h1"],
            excerpt_sentence(svc["intro"], 220),
            page_url(fn),
        )
        for fn, svc in SERVICE_RICH.items()
    ]

    schema = schema_extra(
        biz_with_reviews,
        {
            "@type": "Person",
            "@id": f"{DOMAIN}/#founder",
            "name": FOUNDER["name"],
            "jobTitle": FOUNDER["title"],
            "worksFor": {"@id": f"{DOMAIN}/#organization"},
            "image": page_url(FOUNDER["image"]),
            "description": "Founder of TSBR Enterprises (The Stone Builders Rejected). Authority in B2B local SEO, Google Business Profile velocity, AI search (AEO/GEO), and strategic media placement.",
        },
        schema_webpage(meta_title, meta_desc, reviews_url),
        schema_faq(HOME_FAQ),
        schema_item_list(
            "TSBR Digital Marketing, SEO & Media Authority Services",
            [(SERVICE_META[fn]["h1"], fn) for fn in SERVICE_RICH],
        ),
        *service_schema_nodes,
        schema_breadcrumb([("Home", "index.html"), ("Client Success & Reviews", None)]),
    )

    service_cards = ""
    for fn, svc in SERVICE_RICH.items():
        meta = SERVICE_META[fn]
        clean_desc = excerpt_sentence(svc["intro"], 210)
        service_cards += f"""
                    <a href="{fn}" class="card card-link service-authority-card">
                        <span class="card-kicker">{meta["title"].split("|")[0].strip()}</span>
                        <h3>{meta["h1"]}</h3>
                        <p>{clean_desc}</p>
                        <span class="link-arrow">Explore service &rarr;</span>
                    </a>"""

    extra_benefits = [
        {
            "title": "Strategic media placement &amp; entity PR",
            "paragraph": (
                "We pair technical local SEO with authoritative brand mentions, structured citations, "
                "and high-trust media placements so both procurement executives and generative AI "
                "engines recognize your brand as the category standard."
            ),
        },
        {
            "title": "Pipeline &amp; ROI attribution",
            "paragraph": (
                "Every campaign tracks qualified RFQs, inbound calls, Map Pack direction requests, "
                "and AI Overview share of voice — tying search authority directly to commercial revenue."
            ),
        },
    ]
    all_benefits = list(WHY_TSBR[:4]) + extra_benefits
    benefits = "".join(
        f'<div class="benefit-item"><span class="benefit-icon" aria-hidden="true">&#10003;</span>'
        f'<div><h3>{w["title"]}</h3><p>{excerpt_sentence(w["paragraph"], 220)}</p></div></div>'
        for w in all_benefits
    )

    loc_cards = "".join(
        f'<a href="{fn}" class="card card-link area-card">'
        f'<h3>{LOCATION_META[fn]["short"]}</h3>'
        f'<p>{excerpt_sentence(LOCATION_RICH[fn]["local_intro"], 145)}</p>'
        f'<span class="link-arrow">View market &rarr;</span></a>'
        for fn in LOCATION_RICH
    )

    portfolio = ""
    for i in range(min(3, len(CASE_STUDIES))):
        cs = CASE_STUDIES[i]
        top_metrics = "".join(
            f'<span class="portfolio-metric-pill"><strong>{m["value"]}</strong> {m["label"]}</span>'
            for m in cs.get("metrics", [])[:2]
        )
        portfolio += (
            f'<article class="portfolio-card">'
            f'<div class="portfolio-img"><img src="{PORTFOLIO_IMAGES[i]}" alt="{hescape(cs["title"])}" loading="lazy" width="640" height="360"></div>'
            f'<div class="portfolio-body"><span class="tag">{cs["tag"]}</span>'
            f'<h3>{cs["title"]}</h3>'
            f'<div class="portfolio-metrics">{top_metrics}</div>'
            f'<p>{excerpt_sentence(cs["challenge"], 175)}</p>'
            f'<a href="case-studies.html" class="link-arrow">Read full case study &rarr;</a></div></article>'
        )

    process_html = "".join(
        f'<div class="step"><div class="step-num" aria-hidden="true">0{i}</div><h3>{s["title"]}</h3>'
        f'<p>{excerpt_sentence(s["paragraph"], 220)}</p></div>'
        for i, s in enumerate(PROCESS_STEPS, 1)
    )

    body = f"""
        <section class="section tldr-section" id="tldr">
            <div class="container">
                <div class="tldr-box" role="region" aria-label="Executive TL;DR Summary">
                    <div class="tldr-head">
                        <span class="tldr-badge">Executive TL;DR</span>
                        <span class="tldr-meta">SEO &middot; AEO &middot; GEO &middot; Strategic Media</span>
                    </div>
                    <p class="tldr-text">{tldr}</p>
                    <nav class="tldr-jump-links" aria-label="Jump to section">
                        <a href="#gmb-reviews">Google Reviews (5.0&#9733;)</a>
                        <a href="#client-quotes">Client Testimonials</a>
                        <a href="#services">Services</a>
                        <a href="#portfolio">Recent Projects</a>
                        <a href="#process">Our Process</a>
                        <a href="#faq">FAQs</a>
                        <a href="#estimate">Instant Estimate</a>
                        <a href="#contact-form">Contact</a>
                    </nav>
                </div>
            </div>
        </section>

        <div class="trust-bar" aria-label="TSBR verified business statistics">
            <div class="container trust-items">
                <div class="trust-stat"><strong>12+</strong><span>Years SEO &amp; Media Authority</span></div>
                <div class="trust-stat"><strong>500+</strong><span>B2B &amp; Enterprise Leaders Served</span></div>
                <div class="trust-stat"><strong>10+</strong><span>Texas &amp; National Markets</span></div>
                <div class="trust-stat"><strong>4.3&times;</strong><span>Avg. Qualified Lead Lift</span></div>
                <div class="trust-stat"><strong>5.0&#9733;</strong><span>Verified Google Rating</span></div>
            </div>
        </div>

        <section class="section section-alt" id="gmb-reviews">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Google Business Profile Reviews</div>
                    <h2>Verified Google My Business Reviews</h2>
                    <p>Direct five-star ratings from executives, founders, and operations leaders who partnered with The Stone Builders Rejected.</p>
                </div>
                <div class="gmb-widget">
                    <div class="gmb-widget-header">
                        <div class="gmb-brand-cluster">
                            <span class="gmb-logo" aria-hidden="true">G</span>
                            <div>
                                <strong class="gmb-biz-name">The Stone Builders Rejected (TSBR Enterprises)</strong>
                                <div class="gmb-rating-line">
                                    <span class="gmb-score">5.0</span>
                                    <span class="gmb-stars" aria-label="5.0 out of 5 stars">★★★★★</span>
                                    <span class="gmb-rating">Verified Google Business Profile &middot; {len(TESTIMONIALS)}+ 5-Star Client Reviews</span>
                                </div>
                            </div>
                        </div>
                        <div class="gmb-widget-actions">
                            <a href="https://www.google.com/maps/search/?api=1&amp;query=The+Stone+Builders+Rejected+Arlington+TX" class="btn btn-secondary btn-gold-outline btn-sm" target="_blank" rel="noopener noreferrer">View on Google &rarr;</a>
                            <a href="#estimate" class="btn btn-primary btn-crimson btn-sm">Request Free Audit</a>
                        </div>
                    </div>
                    <div class="gmb-rating-summary" aria-label="Rating breakdown">
                        <div class="gmb-bar-row"><span>5 Stars</span><div class="gmb-bar-track"><div class="gmb-bar-fill" style="width:100%"></div></div><strong>100%</strong></div>
                        <div class="gmb-trust-pills">
                            <span class="badge badge-gold">Verified GBP Entity</span>
                            <span class="badge badge-gold">Arlington HQ &middot; Statewide &amp; Global B2B</span>
                            <span class="badge badge-gold">Zero Paid or Synthetic Reviews</span>
                        </div>
                    </div>
                    <div class="gmb-reviews-grid">
                        {gmb_reviews_html(TESTIMONIALS, 6)}
                    </div>
                </div>
            </div>
        </section>

        <section class="section" id="client-quotes">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Client Testimonials</div>
                    <h2>What Industry &amp; Global Leaders Say</h2>
                    <p>Large-format verified testimonials highlighting Map Pack takeovers, AI Overview citations, strategic media placement, and commercial pipeline growth.</p>
                </div>
                <div class="quote-filter-bar" role="group" aria-label="Filter client testimonials by market">
                    <button type="button" class="quote-filter-btn is-active" data-quote-filter="all" aria-pressed="true">All Verified ({len(TESTIMONIALS)})</button>
                    <button type="button" class="quote-filter-btn" data-quote-filter="dfw" aria-pressed="false">DFW / Arlington</button>
                    <button type="button" class="quote-filter-btn" data-quote-filter="houston" aria-pressed="false">Houston</button>
                    <button type="button" class="quote-filter-btn" data-quote-filter="austin" aria-pressed="false">Austin</button>
                    <button type="button" class="quote-filter-btn" data-quote-filter="san-antonio" aria-pressed="false">San Antonio</button>
                    <span class="quote-filter-status" id="ts-quote-count" aria-live="polite">Showing {len(TESTIMONIALS)} verified reviews</span>
                </div>
                <div class="quote-cards-grid" id="ts-quote-grid">
                    {quote_cards_html(TESTIMONIALS)}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="services">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Core Services</div>
                    <h2>Digital Marketing, SEO &amp; Strategic Media Authority</h2>
                    <p>Four integrated revenue engines built for ambitious brands competing to own Google Maps, organic search, and AI-generated buyer recommendations.</p>
                </div>
                <div class="card-grid card-grid-2">
                    {service_cards}
                </div>
            </div>
        </section>

        <section class="section" id="benefits">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Service Features &amp; Benefits</div>
                    <h2>Why Market Leaders Partner With TSBR</h2>
                    <p>Engineered for decision-makers who demand documented rankings, executive media credibility, and measurable deal flow.</p>
                </div>
                <div class="benefits-grid">
                    {benefits}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="areas">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Service Areas</div>
                    <h2>Texas Markets &amp; National Reach We Dominate</h2>
                    <p>Headquartered in Arlington, TX — commanding local Map Packs across all 10 major Texas corridors while scaling digital authority for multi-state and global B2B organizations.</p>
                </div>
                <div class="card-grid card-grid-3">
                    {loc_cards}
                </div>
                <p class="text-center section-cta-row"><a href="locations.html" class="btn btn-secondary btn-gold-outline">Explore All Service Areas &rarr;</a></p>
            </div>
        </section>

        <section class="section" id="about">
            <div class="container two-col two-col-wide">
                <div class="prose-wide">
                    <div class="eyebrow">Company Overview</div>
                    <h2>The Stone Builders Rejected</h2>
                    <p>TSBR Enterprises is a high-velocity digital marketing, SEO, and strategic media authority headquartered in Arlington, Texas. We specialize in Google Business Profile optimization, Answer Engine &amp; Generative Engine Optimization (AEO/GEO), and B2B lead systems for commercial, industrial, and enterprise organizations.</p>
                    <p>Our name comes from Psalm 118:22 &mdash; the stone the builders rejected became the chief cornerstone. That principle drives every client engagement: transforming overlooked market leaders into the most visible, authoritative, and cited brands in their industry.</p>
                    <p>Founded by {FOUNDER["short_name"]}, TSBR fuses forensic technical SEO, strategic media placement, weekly GMB velocity, and entity authority architecture into one transparent, revenue-accountable growth system.</p>
                </div>
                <div class="card authority-trust-card">
                    <h3>Authority &amp; Trust Standards</h3>
                    <ul class="feature-list">
                        <li><span class="check">&#10003;</span><span>Direct founder strategy &amp; execution oversight</span></li>
                        <li><span class="check">&#10003;</span><span>Transparent Map Pack, SEO &amp; AI citation scorecards</span></li>
                        <li><span class="check">&#10003;</span><span>Qualified RFQ &amp; pipeline attribution — zero vanity fluff</span></li>
                        <li><span class="check">&#10003;</span><span>High-authority media &amp; entity corroboration frameworks</span></li>
                        <li><span class="check">&#10003;</span><span>12+ years specializing in competitive B2B search</span></li>
                    </ul>
                    <a href="about.html" class="btn btn-secondary btn-gold-outline btn-block card-action-btn">Read Full Company Story &rarr;</a>
                </div>
            </div>
        </section>

        <section class="section section-alt" id="founder">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Leadership &amp; E-E-A-T Authority</div>
                    <h2>Meet the Founder Behind the Results</h2>
                </div>
                {founder_bio_html()}
            </div>
        </section>

        <section class="section" id="portfolio">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Recent Projects &amp; Portfolio</div>
                    <h2>Documented B2B Transformations</h2>
                    <p>Real engagements demonstrating how forensic SEO, Map Pack velocity, and AI search engineering compound commercial revenue.</p>
                </div>
                <div class="portfolio-grid">
                    {portfolio}
                </div>
                <p class="text-center section-cta-row"><a href="case-studies.html" class="btn btn-primary btn-crimson">View All Case Studies &rarr;</a></p>
            </div>
        </section>

        <section class="section section-alt" id="media">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">High-Velocity Media Showcase</div>
                    <h2>Results in Motion</h2>
                    <p>Inside the TSBR authority engine: branded media production, Map Pack telemetry, and generative search command visuals.</p>
                </div>
                {video_showcase_html(limit=2)}
                {media_gallery_html(limit=6)}
            </div>
        </section>

        <section class="section" id="process">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Our Process</div>
                    <h2>From Forensic Audit to Market Dominance</h2>
                    <p>A disciplined five-phase operating system built to earn rankings quickly and defend your cornerstone position long-term.</p>
                </div>
                <div class="steps">
                    {process_html}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="faq">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Frequently Asked Questions</div>
                    <h2>Answers for Growth-Focused Leaders</h2>
                    <p>Clear, direct answers on timelines, AI Overview optimization, multi-location SEO, and how TSBR measures ROI.</p>
                </div>
                <div class="faq-list">
                    {faq_html(HOME_FAQ)}
                </div>
            </div>
        </section>

        <section class="section" id="estimate">
            <div class="container two-col two-col-wide">
                <div>
                    <div class="eyebrow">Custom Visibility Estimation</div>
                    <h2>Request Your Free 15-Point Estimate &amp; Roadmap</h2>
                    <p>Every estimation request includes a complete forensic GMB scan, Map Pack heat-grid snapshot, AI citation baseline, and written 90-day priority roadmap.</p>
                    {audit_list_html()}
                </div>
                <div class="form-card form-card-premium">
                    <span class="form-card-kicker">Conversion-Driven Scope Builder</span>
                    <h3 class="form-card-title">Project Estimation Form</h3>
                    {estimation_form_html()}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="contact-form">
            <div class="container two-col two-col-wide">
                <div class="form-card form-card-premium">
                    <span class="form-card-kicker">Direct Executive Desk</span>
                    <h3 class="form-card-title">Contact TSBR Enterprises</h3>
                    <p class="form-card-sub">Have a specific question about SEO, GBP recovery, or strategic media placement? Our team responds within 4 business hours.</p>
                    {contact_form_html()}
                </div>
                <div class="contact-hq-panel">
                    <div class="eyebrow">Get in Touch</div>
                    <h2>Arlington Headquarters</h2>
                    <p>Speak directly with our leadership team in the heart of the Dallas&ndash;Fort Worth Metroplex, serving clients across Texas and nationwide.</p>
                    <dl class="contact-info">
                        <dt>Direct Phone</dt><dd><a href="tel:{PHONE_TEL}">{PHONE}</a></dd>
                        <dt>Executive Email</dt><dd><a href="mailto:{EMAIL}">{EMAIL}</a></dd>
                        <dt>Headquarters</dt><dd>{ADDRESS}</dd>
                        <dt>Response SLA</dt><dd>Under 4 Business Hours (Mon&ndash;Fri)</dd>
                    </dl>
                    <div class="contact-hq-actions">
                        <a href="tel:{PHONE_TEL}" class="btn btn-primary btn-crimson">Call {PHONE}</a>
                        <a href="contact.html" class="btn btn-secondary btn-gold-outline">Full Audit Page &rarr;</a>
                    </div>
                </div>
            </div>
        </section>

        <section class="cta-band cta-authority" id="cta">
            <div class="container">
                <div class="cta-emblem" aria-hidden="true">TSBR</div>
                <div class="eyebrow cta-eyebrow">Chief Cornerstone Authority</div>
                <h2>The Stone Builders Rejected</h2>
                <p>Become the undisputed cornerstone your market was overlooking. Partner with TSBR Enterprises for executive SEO, Google Business Profile dominance, AI search citations, and strategic media placement.</p>
                <div class="hero-actions cta-actions-center">
                    <a href="#estimate" class="btn btn-primary btn-crimson">Request Free 15-Point Audit &rarr;</a>
                    <a href="tel:{PHONE_TEL}" class="btn btn-secondary btn-gold-outline">Call {PHONE}</a>
                </div>
            </div>
        </section>"""

    content = (
        head(meta_title, meta_desc, canonical=reviews_url, extra=schema)
        + header(active="testimonials", body_class="testimonials-page")
        + f"""
    <main id="main">
        {breadcrumb_html([("Home", "index.html"), ("Client Success &amp; Reviews", None)])}
        <section class="page-hero testimonials-hero">
            <div class="container">
                <div class="hero-authority-pill"><span class="gmb-stars" aria-hidden="true">★★★★★</span> 5.0 Verified Google Authority &middot; TSBR Enterprises</div>
                <h1>{h1}</h1>
                <p class="lead">See how we&rsquo;ve transformed digital presences through expert SEO, Google Business Profile dominance, AI search engineering, and strategic media placement.</p>
                {aeo_summary_html("TSBR Enterprises (The Stone Builders Rejected) holds a verified 5.0-star Google rating across Texas and B2B clients, delivering top-3 Map Pack takeovers in as little as 60–74 days, 4.3x average lead volume lift, and verified AI Overview &amp; generative search citations.")}
                <div class="hero-actions testimonials-hero-actions">
                    <a href="#estimate" class="btn btn-primary btn-crimson">Get Your Custom Estimate &rarr;</a>
                    <a href="#gmb-reviews" class="btn btn-secondary btn-gold-outline">Read 5.0&#9733; Google Reviews</a>
                </div>
                <div class="hero-media-signals" aria-label="Authority channels">
                    <span>Google Business Profile <strong>5.0&#9733;</strong></span>
                    <span>Google AI Overviews <strong>Cited</strong></span>
                    <span>ChatGPT &amp; Perplexity <strong>Verified</strong></span>
                    <span>B2B Search Authority <strong>Since 2014</strong></span>
                </div>
            </div>
        </section>
        {body}
        {silo_nav_html("Reviews silo — explore proof", [
            ("Case studies", "case-studies.html"),
            ("Services", "services.html"),
            ("GMB optimization", "gmb-optimization.html"),
            ("AI search optimization", "ai-search-optimization.html"),
            ("Request free audit", "contact.html"),
        ])}
    </main>
"""
        + footer()
    )
    write(ROOT / "testimonials.html", content)


def build_case_studies():
    studies = "".join(case_study_html(c, full=True) for c in CASE_STUDIES)
    body = f"""
        <section class="section section-alt">
            <div class="container prose-wide">
                <h2>Our measurement methodology</h2>
                <p>Every case study below tracks four dimensions: Map Pack position movement for agreed commercial keyword clusters, qualified lead volume (calls and forms attributed to Maps/organic/AI), review velocity, and AI Overview citation appearances. We do not report vanity traffic. B2B pipeline impact is the standard.</p>
                <p>Timelines reflect full GMB Velocity System implementation with client cooperation on review requests and photo deployment. Partial implementation produces slower results — we document both in audits.</p>
            </div>
        </section>
        <section class="section">
            <div class="container">
                <p style="max-width:42rem;margin:0 auto 2.5rem;text-align:center;color:var(--text-muted)">Actual outcomes from Texas B2B companies. Names anonymized where requested; metrics verified.</p>
                {studies}
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Client testimonials</h2>
                <div class="card-grid card-grid-3">{testimonials_html(TESTIMONIALS[:3])}</div>
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">Typical 90-day engagement</h2>
                {engagement_timeline_html()}
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">TSBR vs. typical agencies</h2>
                {comparison_table_html()}
            </div>
        </section>
        <section class="cta-band">
            <div class="container">
                <h2>Ready for results like these?</h2>
                <p>Request a free audit and we will map your path to Map Pack dominance and AI visibility in your Texas markets.</p>
                <a href="contact.html" class="btn btn-primary">Get Your Free Audit</a>
            </div>
        </section>"""
    cases_url = page_url("case-studies.html")
    cases_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "Texas B2B Local SEO Case Studies",
            "Real Map Pack, AI Overview, and lead generation results for Texas B2B companies.",
            cases_url,
        ),
        schema_breadcrumb([("Home", "index.html"), ("Case Studies", None)]),
    )
    write(ROOT / "case-studies.html", page_template(
        "Case Studies | Texas B2B Local SEO Results",
        "Real results for Texas B2B companies. Map Pack dominance, AI Overview citations, and measurable lead growth across DFW, Houston, Austin, and San Antonio.",
        "Results", "Real Texas B2B outcomes",
        "Four detailed case studies with challenge, solution, metrics, and client quotes.",
        body, active="results", canonical=cases_url,
        breadcrumbs=[("Home", "index.html"), ("Case Studies", None)],
        aeo_summary="TSBR case studies document verified Texas B2B outcomes: Map Pack dominance in 74 days, 4.3x lead volume lifts, AI Overview citations, and measurable commercial pipeline growth across DFW, Houston, Austin, and San Antonio.",
        silo_nav={
            "heading": "See how we deliver these results",
            "links": [
                ("GMB optimization", "gmb-optimization.html"),
                ("AI search optimization", "ai-search-optimization.html"),
                ("Client reviews", "testimonials.html"),
                ("Request free audit", "contact.html"),
            ],
        },
        extra=cases_schema,
    ))


def build_locations():
    loc_links = "".join(
        f'<a href="{fn}" class="card card-link"><h3>{LOCATION_META[fn]["short"]}</h3>'
        f'<p>{join_text(LOCATION_RICH[fn]["local_intro"])[:160]}...</p><span class="link-arrow">View &rarr;</span></a>'
        for fn in LOCATION_RICH
    )
    body = f"""
        <section class="section">
            <div class="container">
                <div class="card-grid card-grid-2">
                    <div class="card">
                        <h3>Dallas&ndash;Fort Worth Metroplex</h3>
                        <span class="badge" style="margin-bottom:0.75rem;display:inline-block">Primary Market &middot; Arlington HQ</span>
                        <p>Arlington, Dallas, Fort Worth, Plano, Frisco, Irving, Carrollton, Richardson, Grapevine, Southlake, Grand Prairie, Mansfield, Euless, Bedford</p>
                    </div>
                    <div class="card">
                        <h3>Greater Houston</h3>
                        <p>Houston, The Woodlands, Katy, Sugar Land, Cypress, Pearland, League City, Pasadena, Conroe, Tomball, Spring</p>
                    </div>
                    <div class="card">
                        <h3>Austin Metro</h3>
                        <p>Austin, Round Rock, Cedar Park, Leander, Georgetown, Pflugerville, Buda, Kyle, Hutto</p>
                    </div>
                    <div class="card">
                        <h3>San Antonio &amp; Central/South Texas</h3>
                        <p>San Antonio, New Braunfels, Boerne, Schertz, Seguin, Universal City</p>
                    </div>
                </div>
                <div class="alert-box" style="margin-top:2rem">
                    <strong>Statewide capability:</strong> We also serve Corpus Christi, El Paso, Lubbock, Amarillo, Tyler, Longview, Waco, College Station, Beaumont, and smaller Texas markets. If you do business in Texas, we can help you own the local search landscape.
                </div>
                <div class="card-grid card-grid-3" style="margin-top:2.5rem">
                    {loc_links}
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Industries we serve statewide</h2>
                {industries_html()}
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">Buyer-intent keywords by metro</h2>
                <p class="text-center" style="max-width:42rem;margin:0 auto 2rem;color:var(--text-muted)">How Texas B2B buyers search in your market — and how we optimize for those terms.</p>
                {keyword_intents_html()}
            </div>
        </section>
        <section class="cta-band">
            <div class="container">
                <h2>Request a strategy for your specific Texas city</h2>
                <a href="contact.html" class="btn btn-primary">Get Free Audit</a>
            </div>
        </section>"""
    loc_hub_url = page_url("locations.html")
    loc_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "Texas Service Areas — TSBR Local SEO",
            "TSBR serves DFW, Houston, Austin, San Antonio, and statewide B2B local SEO markets.",
            loc_hub_url,
        ),
        schema_item_list("Texas Service Areas", [(LOCATION_META[f]["short"], f) for f in LOCATION_META]),
        schema_breadcrumb([("Home", "index.html"), ("Locations", None)]),
    )
    write(ROOT / "locations.html", page_template(
        "Texas Service Areas | Local SEO Agency",
        "TSBR serves DFW, Houston, Austin, San Antonio, and statewide. Google Business Profile and local SEO for Texas B2B.",
        "Locations", "Local SEO experts serving every major Texas market",
        "We live in Texas. We study Texas search behavior. We deliver results for B2B companies across the Lone Star State.",
        body, active="locations", canonical=loc_hub_url,
        breadcrumbs=[("Home", "index.html"), ("Locations", None)],
        aeo_summary="The Stone Builders Rejected serves every major Texas B2B market from Arlington HQ — DFW, Houston, Austin, San Antonio, and statewide multi-location accounts — with localized GMB, citation, and AI search silos per metro.",
        silo_nav={
            "heading": "Location silo — select your market",
            "links": [(LOCATION_META[f]["short"], f) for f in LOCATION_META] + [
                ("All services", "services.html"),
                ("Case studies", "case-studies.html"),
                ("Client reviews", "testimonials.html"),
                ("Blog hub", "blog.html"),
                ("Free audit", "contact.html"),
            ],
        },
        extra=loc_schema,
    ))


def build_blog_index():
    category_nav = "".join(
        f'<a href="#{blog_tag_anchor(key)}" class="blog-topic-pill">{hescape(label)}</a>'
        for key, label in BLOG_TOPIC_LABELS.items()
    )
    body = f"""
        {blog_hero_banners_html()}
        <section class="section">
            <div class="container">
                <div class="prose-wide" style="margin-bottom:1.5rem">
                    <p>In-depth articles on Google Business Profile optimization, AI Overviews, local SEO, citations, and B2B lead generation &mdash; written specifically for Texas commercial and industrial companies. Every article is authored by Mike Kaswatuka based on real client work across DFW, Houston, Austin, San Antonio, and statewide markets.</p>
                </div>
                <nav class="blog-topic-nav" aria-label="Browse by topic">{category_nav}</nav>
            </div>
        </section>
        {blog_category_sections_html()}
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Written by Texas local search authority</h2>
                {eeat_grid_html()}
            </div>
        </section>
        <section class="cta-band">
            <div class="container">
                <h2>Want a custom strategy for your business?</h2>
                <a href="contact.html" class="btn btn-primary">Request Free Audit</a>
            </div>
        </section>"""
    blog_url = page_url("blog.html")
    blog_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "TSBR Blog — Texas Local SEO & GMB Insights",
            "Expert insights on Texas B2B SEO, Google Business Profile optimization, and AI Overview strategies.",
            blog_url,
        ),
        schema_item_list("Blog Articles", [(a["title"], f"blog/{a['slug']}.html") for a in BLOG_ARTICLES]),
        schema_breadcrumb([("Home", "index.html"), ("Blog", None)]),
    )
    write(ROOT / "blog.html", page_template(
        "Blog | Texas Local SEO & GMB Insights",
        "Expert insights on Texas B2B SEO, Google Business Profile optimization, and AI Overview strategies.",
        "Blog", "Insights for Texas B2B growth",
        "Actionable strategies for dominating local search, Maps, and AI Overviews in Texas.",
        body, active="blog", canonical=blog_url,
        breadcrumbs=[("Home", "index.html"), ("Blog", None)],
        aeo_summary="The TSBR blog publishes Texas B2B local SEO playbooks on Google Business Profile optimization, citation building, AI Overview visibility, and search-driven lead generation — authored by Mike Kaswatuka from real client work.",
        silo_nav={
            "heading": "Blog content silo",
            "links": [(a["title"][:52], f"blog/{a['slug']}.html") for a in BLOG_ARTICLES] + [
                ("AI News", "ai-news.html"), ("Resources", "resources.html"),
            ],
        },
        extra=blog_schema,
    ))


def build_resources():
    cards = "".join(
        f'<a href="blog/{a["slug"]}.html" class="card card-link blog-card"><div class="tag">{a["tag"]}</div>'
        f'<h3 style="margin-top:0.75rem">{a["title"]}</h3><p>{a["desc"]}</p><span class="link-arrow">Read guide &rarr;</span></a>'
        for a in BLOG_ARTICLES
    )
    body = f"""
        <section class="section">
            <div class="container">
                <div class="prose-wide" style="margin-bottom:2rem">
                    <p>Our resource hub collects every in-depth guide, playbook, and framework we publish for Texas B2B companies. Use these alongside a <a href="contact.html">free audit</a> to understand exactly where your local search gaps are.</p>
                </div>
                <div class="card-grid card-grid-2">
                    {cards}
                </div>
                <div class="alert-box" style="margin-top:2.5rem">
                    <strong>Also explore:</strong> <a href="ai-news.html">AI News</a> for generative search updates &middot; <a href="services.html">Services overview</a> &middot; <a href="case-studies.html">Case studies</a> with real Texas B2B metrics
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">90-day engagement roadmap</h2>
                {engagement_timeline_html()}
            </div>
        </section>"""
    res_url = page_url("resources.html")
    res_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "Texas Local SEO Resources",
            "In-depth guides for Texas B2B companies on GMB, AI Overviews, local SEO, and citations.",
            res_url,
        ),
        schema_item_list("Resource Guides", [(a["title"], f"blog/{a['slug']}.html") for a in BLOG_ARTICLES]),
        schema_breadcrumb([("Home", "index.html"), ("Resources", None)]),
    )
    write(ROOT / "resources.html", page_template(
        "Resources | Texas Local SEO Guides",
        "In-depth guides for Texas businesses on GMB optimization, AI Overviews, local SEO, citation building, and B2B lead generation.",
        "Resources", "Texas local SEO &amp; AI resources",
        "Actionable guides written specifically for B2B companies operating in the Lone Star State.",
        body, canonical=res_url,
        breadcrumbs=[("Home", "index.html"), ("Resources", None)],
        aeo_summary="TSBR resources collect every in-depth Texas B2B local SEO guide — GMB Velocity, citation building, AI-first content architecture, and generative search optimization — as a structured knowledge silo for commercial buyers.",
        silo_nav={
            "heading": "Resource silo navigation",
            "links": [(a["title"][:52], f"blog/{a['slug']}.html") for a in BLOG_ARTICLES] + [
                ("Blog hub", "blog.html"), ("AI News", "ai-news.html"), ("Services", "services.html"),
            ],
        },
        extra=res_schema,
    ))


def build_ai_news():
    articles = ""
    for a in AI_NEWS_ARTICLES:
        slug = a.get("slug", "")
        anchor = f' id="{hescape(slug)}"' if slug else ""
        articles += f"""
                <article class="case-study ai-news-article"{anchor}>
                    <div class="tag">{a['date']}</div>
                    <h2>{a['title']}</h2>
                    <p style="color:var(--text-muted)">{a['summary']}</p>
                    <div class="prose-wide" style="margin-top:1rem">{a['body_html']}</div>
                </article>"""
    body = f"""
        <section class="section">
            <div class="container">
                <div class="prose-wide" style="margin-bottom:2.5rem">
                    <p>AI News from The Stone Builders Rejected tracks how generative search, Google AI Overviews, and entity-based ranking are changing local visibility for Texas B2B companies. Updated analysis from Mike Kaswatuka based on live client data and search behavior across Arlington, DFW, Houston, Austin, and statewide markets.</p>
                </div>
                {articles}
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">AI search FAQ</h2>
                <div class="faq-list">{faq_html([item for item in EXTRA_FAQ if "AI" in item[0]])}</div>
            </div>
        </section>
        <section class="cta-band">
            <div class="container">
                <h2>Want AI visibility for your Texas business?</h2>
                <a href="ai-search-optimization.html" class="btn btn-primary">AI Search Optimization</a>
                <a href="contact.html" class="btn btn-secondary" style="margin-left:0.5rem">Free Audit</a>
            </div>
        </section>"""
    ain_url = page_url("ai-news.html")
    ain_schema = schema_extra(
        schema_organization(),
        schema_webpage(
            "AI News — Generative Search for Texas B2B",
            "Latest AI search news and generative engine optimization analysis for Texas B2B companies.",
            ain_url,
        ),
        schema_breadcrumb([("Home", "index.html"), ("AI News", None)]),
    )
    write(ROOT / "ai-news.html", page_template(
        "AI News | Generative Search & AI Overviews for Texas B2B",
        "Latest AI search news and analysis for Texas B2B companies. Google AI Overviews, generative engine optimization, and local entity strategy.",
        "AI News", "Generative search intelligence for Texas B2B",
        "How AI Overviews and generative search are reshaping local visibility for Texas commercial businesses.",
        body, active="ainews", canonical=ain_url,
        breadcrumbs=[("Home", "index.html"), ("AI News", None)],
        aeo_summary="TSBR AI News tracks how Google AI Overviews and generative search change local B2B visibility in Texas — with actionable GEO and AEO guidance on entity signals, FAQ schema, GMB alignment, and citation consistency.",
        silo_nav={
            "heading": "AI & GEO silo",
            "links": [
                ("AI search optimization service", "ai-search-optimization.html"),
                ("AI-first content guide", "blog/ai-first-content-architecture-texas.html"),
                ("AI Overviews guide", "blog/optimizing-for-ai-overviews-texas-businesses.html"),
                ("Blog hub", "blog.html"), ("Free audit", "contact.html"),
            ],
        },
        extra=ain_schema,
    ))


HEADING_RE = re.compile(r"<h([1-4])([^>]*)>(.*?)</h\1>", re.IGNORECASE | re.DOTALL)


def _strip_html_tags(fragment):
    return re.sub(r"<[^>]+>", "", fragment).strip()


def blog_inline_figure_html(image, depth=1):
    prefix = "../" * depth
    return (
        f'<figure class="blog-inline-figure">'
        f'<img src="{prefix}{image["src"]}" alt="{hescape(image["alt"])}" '
        f'loading="lazy" width="1280" height="720">'
        f'<figcaption>{hescape(image["caption"])}</figcaption>'
        f"</figure>"
    )


def blog_youtube_embed_html(video, depth=1):
    video_id = hescape(video["id"])
    title = hescape(video["title"])
    caption = hescape(video.get("caption", video["title"]))
    return (
        f'<div class="blog-youtube-embed">'
        f'<div class="blog-youtube-embed__inner">'
        f'<iframe src="https://www.youtube-nocookie.com/embed/{video_id}" '
        f'title="{title}" loading="lazy" '
        f'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" '
        f'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>'
        f"</div>"
        f'<p class="blog-youtube-embed__caption">{caption}</p>'
        f"</div>"
    )


def enrich_blog_body_html(article, depth=1):
    body = article["body_html"]
    slug = article["slug"]
    headings = list(HEADING_RE.finditer(body))
    if not headings:
        return body

    insertions = []
    inline_images = BLOG_INLINE_IMAGES.get(slug, [])
    if inline_images:
        rng = random.Random(slug)
        eligible = list(range(len(headings)))
        pick_count = min(len(inline_images), len(eligible))
        chosen = sorted(rng.sample(eligible, pick_count))
        for idx, heading_idx in enumerate(chosen):
            heading_text = _strip_html_tags(headings[heading_idx].group(3))
            figure = blog_inline_figure_html(inline_images[idx], depth=depth)
            insertions.append((headings[heading_idx].end(), figure))

    video = BLOG_YOUTUBE_VIDEOS.get(slug)
    if video:
        h2_headings = [match for match in headings if match.group(1) == "2"]
        if h2_headings:
            midpoint = len(h2_headings) // 2
            target = h2_headings[midpoint]
            embed = blog_youtube_embed_html(video, depth=depth)
            insertions.append((target.end(), embed))

    for position, fragment in sorted(insertions, key=lambda item: item[0], reverse=True):
        body = f"{body[:position]}\n{fragment}\n{body[position:]}"
    return body


def build_blog_posts():
    blog_dir = ROOT / "blog"
    blog_dir.mkdir(exist_ok=True)
    for a in BLOG_ARTICLES:
        toc = "".join(
            f'<li><a href="#{tid}">{label}</a></li>'
            for tid, label in a["toc"]
        )
        related = "".join(
            f'<a href="{o["slug"]}.html">{o["title"][:48]}</a>'
            for o in [x for x in BLOG_ARTICLES if x["slug"] != a["slug"]][:5]
        )
        body = f"""
        <section class="section blog-post-section">
            <div class="container blog-post-layout">
                <article class="blog-post-main prose-wide">
                    <div class="blog-meta">
                        <span class="badge">{a['tag']}</span>
                        <span>By Mike Kaswatuka</span>
                        <span>The Stone Builders Rejected</span>
                        <span>Arlington, TX</span>
                        <span>{a['read_time']} read</span>
                    </div>
                    <div class="toc">
                        <h4>In this article</h4>
                        <ol>{toc}</ol>
                    </div>
                    {enrich_blog_body_html(a, depth=1)}
                    <div class="highlight-box">
                        <strong>Ready to implement this for your Texas business?</strong>
                        <p style="margin:0.5rem 0 0"><a href="../contact.html">Request a free GMB and local visibility audit &rarr;</a></p>
                    </div>
                    <div class="related-links">
                        <span style="font-weight:600;color:var(--gold-bright);margin-right:0.5rem">Related:</span>
                        {related}
                    </div>
                </article>
                {blog_sidebar_html(a, depth=1)}
            </div>
        </section>"""
        post_path = f"blog/{a['slug']}.html"
        post_url = page_url(post_path)
        pub_date = a.get("published", "2026-01-15")
        post_schema = schema_extra(
            schema_organization(),
            schema_article(a["title"], a["desc"], post_url, pub_date, a["tag"]),
            schema_webpage(a["title"], a["desc"], post_url),
            schema_breadcrumb([("Home", "index.html"), ("Blog", "blog.html"), (a["title"], None)]),
        )
        write(blog_dir / f"{a['slug']}.html", page_template(
            f"{a['title']} | TSBR",
            a["desc"],
            "Blog", a["title"], a["desc"], body, active="blog", depth=1,
            canonical=post_url, og_type="article",
            breadcrumbs=[("Home", "index.html"), ("Blog", "blog.html"), (a["title"], None)],
            aeo_summary=a["desc"],
            silo_nav=blog_silo(a),
            extra=post_schema,
        ))


def build_service_pages():
    for filename, svc in SERVICE_RICH.items():
        meta = SERVICE_META[filename]
        intro = join_text(svc["intro"])
        deliverables = "".join(f'<div class="deliverable-item"><span class="icon">&#10003;</span><span>{d}</span></div>' for d in svc["deliverables"])
        faqs = faq_html(svc["faqs"][:4])
        body = f"""
        <section class="section">
            <div class="container two-col two-col-wide">
                <div class="prose-wide">
                    <p>{intro}</p>
                    <h2>What you get</h2>
                    <div class="deliverables-grid">{deliverables}</div>
                    <div class="alert-box" style="margin-top:1.5rem"><strong>Timeline:</strong> {svc["timeline"]}</div>
                    <p style="margin-top:1rem"><em>{svc["note"]}</em></p>
                </div>
                <div class="card">
                    <h3>Why this wins in Texas</h3>
                    <p>Most commercial buyers in Texas still start with a Google search. The businesses that own the Map Pack, organic local results, and AI Overviews capture the vast majority of high-intent B2B leads.</p>
                    <p>We control every signal &mdash; photos, posts, reviews, citations, content, and entity data &mdash; for our clients.</p>
                    <a href="contact.html" class="btn btn-primary" style="margin-top:1rem;width:100%">Request Free Audit</a>
                    <a href="case-studies.html" class="btn btn-secondary" style="margin-top:0.75rem;width:100%">See case studies</a>
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Related case study</h2>
                {case_study_html(CASE_STUDIES[0], full=False)}
            </div>
        </section>
        {service_extra_sections(filename)}
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">Frequently asked questions</h2>
                <div class="faq-list">{faqs}</div>
            </div>
        </section>
        <section class="cta-band">
            <div class="container">
                <h2>Let&rsquo;s build your local search dominance</h2>
                <a href="contact.html" class="btn btn-primary">Get Started</a>
            </div>
        </section>"""
        svc_url = page_url(filename)
        svc_schema = schema_extra(
            schema_organization(),
            schema_service(meta["h1"], meta["meta_desc"], svc_url),
            schema_webpage(meta["title"], meta["meta_desc"], svc_url),
            schema_faq(svc["faqs"][:4]),
            schema_breadcrumb([("Home", "index.html"), ("Services", "services.html"), (meta["h1"], None)]),
        )
        write(ROOT / filename, page_template(
            f"{meta['title']} | TSBR",
            meta["meta_desc"],
            meta["eyebrow"], meta["h1"], meta["lead"], body,
            canonical=svc_url,
            breadcrumbs=[("Home", "index.html"), ("Services", "services.html"), (meta["h1"], None)],
            aeo_summary=intro[:280] + ("..." if len(intro) > 280 else ""),
            silo_nav=service_silo(filename),
            extra=svc_schema,
        ))


def build_arlington_consultant_page(filename, loc, meta):
    """Flagship Arlington TX SEO Marketing Consultant authority page (/arlington-tx-seo-marketing-consultant)."""
    clean_url = f"{DOMAIN}/arlington-tx-seo-marketing-consultant"
    meta_title = "Arlington TX SEO Marketing Consultant | TSBR Enterprises Authority"
    meta_desc = (
        "Partner with Arlington's top B2B SEO & marketing consultant. The Stone Builders Rejected (TSBR) "
        "delivers 5.0-star Google Business Profile dominance, AI search (AEO/GEO), and DFW lead growth."
    )
    h1 = "Arlington TX SEO &amp; Marketing Consultant"
    tldr = (
        "Headquartered at 518 Brynmawr Ct in Arlington, The Stone Builders Rejected (TSBR Enterprises) "
        "helps Arlington, Mid-Cities, and DFW B2B organizations win top-3 Google Map Pack rankings, "
        "AI Overview citations, and strategic media authority &mdash; with verified results in 60 to 74 days."
    )

    dfw_testimonials = [t for t in TESTIMONIALS if t.get("metro") == "dfw"] or TESTIMONIALS[:5]
    arlington_faqs = list(loc["local_faq"]) + [
        (
            "Do you optimize Arlington businesses for Google AI Overviews and ChatGPT?",
            "Yes. Every Arlington SEO engagement includes Answer Engine Optimization (AEO) and Generative Engine Optimization (GEO): entity schema, corridor-specific service silos, structured FAQs, and third-party media citations so Google AI Overviews, ChatGPT, and Perplexity cite your business for DFW commercial queries.",
        ),
        (
            "Which Arlington and Mid-Cities corridors do you serve?",
            "From our Arlington headquarters we serve Arlington, Grand Prairie, Irving, Mansfield, Euless, Bedford, Hurst, Kennedale, Dallas, Fort Worth, and multi-location North Texas operations — tailoring keywords to industrial corridors around I-20, I-30, SH-360, and DFW Airport.",
        ),
        (
            "What is included in the free 15-point Arlington SEO & GMB audit?",
            "Mike Kaswatuka personally delivers a forensic Google Business Profile health scan, 7x7 Arlington/DFW Map Pack ranking snapshot, duplicate and suppression check, citation consistency report, top-5 local competitor teardown, AI Overview visibility check, and a written 90-day priority roadmap.",
        ),
    ]

    review_dates = ["2026-11-18", "2026-08-22", "2026-07-30", "2026-07-08", "2026-05-27"]
    dfw_review_nodes = [
        {
            "@type": "Review",
            "datePublished": review_dates[idx % len(review_dates)],
            "reviewRating": {"@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1"},
            "author": {"@type": "Person", "name": f'{t["author"]} — {t["company"]}'},
            "itemReviewed": {"@id": f"{DOMAIN}/#organization"},
            "publisher": {"@type": "Organization", "name": "Google Business Profile"},
            "reviewBody": t["quote"],
        }
        for idx, t in enumerate(dfw_testimonials)
    ]

    biz_arlington = schema_organization()
    biz_arlington["areaServed"] = [
        {"@type": "City", "name": city_name, "containedInPlace": {"@type": "State", "name": "Texas"}}
        for city_name in meta["areas"]
    ]
    biz_arlington["aggregateRating"] = {
        "@type": "AggregateRating",
        "ratingValue": "5.0",
        "reviewCount": str(len(TESTIMONIALS)),
        "bestRating": "5",
        "worstRating": "1",
    }
    biz_arlington["review"] = dfw_review_nodes

    service_schema_nodes = [
        schema_service(
            f"Arlington {SERVICE_META[fn]['title'].split('|')[0].strip()}",
            excerpt_sentence(svc["intro"], 220),
            page_url(fn),
        )
        for fn, svc in SERVICE_RICH.items()
    ]

    schema = schema_extra(
        biz_arlington,
        {
            "@type": "Person",
            "@id": f"{DOMAIN}/#founder",
            "name": FOUNDER["name"],
            "jobTitle": FOUNDER["title"],
            "worksFor": {"@id": f"{DOMAIN}/#organization"},
            "image": page_url(FOUNDER["image"]),
            "description": "Founder of TSBR Enterprises in Arlington, TX. Specialist in DFW local SEO, Google Business Profile velocity, AI search (AEO/GEO), and B2B lead generation.",
        },
        schema_webpage(meta_title, meta_desc, clean_url),
        schema_faq(arlington_faqs),
        schema_item_list(
            "Arlington TX SEO & Marketing Consultant Services",
            [(SERVICE_META[fn]["h1"], fn) for fn in SERVICE_RICH],
        ),
        *service_schema_nodes,
        schema_breadcrumb([
            ("Home", "index.html"),
            ("Locations", "locations.html"),
            ("Arlington TX SEO Marketing Consultant", None),
        ]),
    )

    service_cards = ""
    for fn, svc in SERVICE_RICH.items():
        smeta = SERVICE_META[fn]
        service_cards += f"""
                    <a href="{fn}" class="card card-link service-authority-card">
                        <span class="card-kicker">{smeta["title"].split("|")[0].strip()}</span>
                        <h3>{smeta["h1"]}</h3>
                        <p>{excerpt_sentence(svc["intro"], 210)}</p>
                        <span class="link-arrow">Explore service &rarr;</span>
                    </a>"""

    arlington_benefits = [
        {
            "title": "True Arlington headquarters &amp; on-site audits",
            "paragraph": (
                "Unlike out-of-state agencies pitching generic templates, we operate from 518 Brynmawr Ct "
                "in Arlington and conduct on-site facility walkthroughs, photo shoots, and corridor audits across DFW."
            ),
        },
        {
            "title": "GMB Velocity engineered for Mid-Cities &amp; DFW",
            "paragraph": (
                "We eliminate listing suppression, align primary and secondary GBP categories, deploy geo-verified "
                "media, and build review velocity tuned to competitive Tarrant and Dallas County Map Packs."
            ),
        },
        {
            "title": "AI Overview &amp; generative search citations (AEO/GEO)",
            "paragraph": (
                "We architect structured entities, schema graphs, and corroborating media mentions so procurement "
                "buyers asking Google AI Overviews, ChatGPT, or Perplexity get recommended your Arlington business."
            ),
        },
        {
            "title": "Direct access to founder Mike Kaswatuka",
            "paragraph": (
                "Every Arlington and DFW engagement is led directly by Mike Kaswatuka — zero junior handoffs, "
                "transparent monthly Map Pack telemetry, and direct commercial RFQ attribution."
            ),
        },
        {
            "title": "Multi-branch DFW cannibalization protection",
            "paragraph": (
                "Operating across Arlington, Irving, Grand Prairie, Dallas, and Fort Worth? We structure distinct "
                "service-area silos and GBP governance so every branch ranks top-3 without competing against itself."
            ),
        },
        {
            "title": "Strategic media placement &amp; local authority PR",
            "paragraph": (
                "Pair technical local SEO with authoritative industry citations and high-trust media placements "
                "that elevate your brand above national aggregators and low-tier directories."
            ),
        },
    ]
    benefits_html = "".join(
        f'<div class="benefit-item"><span class="benefit-icon" aria-hidden="true">&#10003;</span>'
        f'<div><h3>{b["title"]}</h3><p>{b["paragraph"]}</p></div></div>'
        for b in arlington_benefits
    )

    industries_html = '<div class="industry-grid">' + "".join(
        f'<span class="industry-pill">{i}</span>' for i in loc["industries"]
    ) + "</div>"

    pathway_steps = "".join(
        f'<div class="step"><div class="step-num" aria-hidden="true">0{idx}</div>'
        f'<h3>{st_title}</h3><p>{st_desc}</p></div>'
        for idx, (st_title, st_desc) in enumerate(ARLINGTON_PATHWAY["steps"], 1)
    )

    portfolio = ""
    for i in range(min(3, len(CASE_STUDIES))):
        cs = CASE_STUDIES[i]
        top_metrics = "".join(
            f'<span class="portfolio-metric-pill"><strong>{m["value"]}</strong> {m["label"]}</span>'
            for m in cs.get("metrics", [])[:2]
        )
        portfolio += (
            f'<article class="portfolio-card">'
            f'<div class="portfolio-img"><img src="{PORTFOLIO_IMAGES[i]}" alt="{hescape(cs["title"])}" loading="lazy" width="640" height="360"></div>'
            f'<div class="portfolio-body"><span class="tag">{cs["tag"]}</span>'
            f'<h3>{cs["title"]}</h3>'
            f'<div class="portfolio-metrics">{top_metrics}</div>'
            f'<p>{excerpt_sentence(cs["challenge"], 175)}</p>'
            f'<a href="case-studies.html" class="link-arrow">Read full case study &rarr;</a></div></article>'
        )

    nearby_metros = [
        ("dallas-tx-seo-marketing-consultant.html", "Dallas Metro"),
        ("fort-worth-tx-seo-marketing-consultant.html", "Fort Worth Metro"),
        ("plano-frisco-dfw-north-tx-seo-marketing-consultant.html", "Plano / Frisco / North DFW"),
        ("houston-tx-seo-marketing-consultant.html", "Houston Metro"),
        ("austin-tx-seo-marketing-consultant.html", "Austin Metro"),
        ("texas-statewide-seo-marketing-consultant.html", "Texas Statewide B2B"),
    ]
    nearby_cards = "".join(
        f'<a href="{fn}" class="card card-link area-card">'
        f'<h3>{lbl}</h3>'
        f'<p>{excerpt_sentence(LOCATION_RICH[fn]["local_intro"], 145)}</p>'
        f'<span class="link-arrow">Explore market &rarr;</span></a>'
        for fn, lbl in nearby_metros if fn in LOCATION_RICH
    )

    body = f"""
        <section class="section tldr-section" id="tldr">
            <div class="container">
                <div class="tldr-box" role="region" aria-label="Arlington SEO Consultant TL;DR Summary">
                    <div class="tldr-head">
                        <span class="tldr-badge">Arlington HQ TL;DR</span>
                        <span class="tldr-meta">Local SEO &middot; GBP Velocity &middot; AEO &middot; GEO</span>
                    </div>
                    <p class="tldr-text">{tldr}</p>
                    <nav class="tldr-jump-links" aria-label="Jump to section">
                        <a href="#gmb-reviews">Google Reviews (5.0&#9733;)</a>
                        <a href="#client-quotes">DFW Testimonials</a>
                        <a href="#services">Arlington Services</a>
                        <a href="#areas">Mid-Cities &amp; Keywords</a>
                        <a href="#process">Arlington Pathway</a>
                        <a href="#about">Arlington HQ Map</a>
                        <a href="#faq">Arlington FAQs</a>
                        <a href="#estimate">Instant Estimate</a>
                    </nav>
                </div>
            </div>
        </section>

        <div class="trust-bar" aria-label="Arlington and DFW authority statistics">
            <div class="container trust-items">
                <div class="trust-stat"><strong>12+</strong><span>Years in Arlington &amp; DFW</span></div>
                <div class="trust-stat"><strong>500+</strong><span>Texas B2B Clients Served</span></div>
                <div class="trust-stat"><strong>17</strong><span>#1 DFW Map Pack Positions</span></div>
                <div class="trust-stat"><strong>4.3&times;</strong><span>Avg. Commercial Lead Lift</span></div>
                <div class="trust-stat"><strong>5.0&#9733;</strong><span>Arlington Google Rating</span></div>
            </div>
        </div>

        <section class="section section-alt" id="gmb-reviews">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Verified Arlington Google Reviews</div>
                    <h2>5.0-Star Google Business Profile Proof</h2>
                    <p>Verified ratings from Arlington, Irving, Dallas, Fort Worth, and Texas B2B leaders who trust The Stone Builders Rejected.</p>
                </div>
                <div class="gmb-widget">
                    <div class="gmb-widget-header">
                        <div class="gmb-brand-cluster">
                            <span class="gmb-logo" aria-hidden="true">G</span>
                            <div>
                                <strong class="gmb-biz-name">The Stone Builders Rejected &mdash; Arlington HQ</strong>
                                <div class="gmb-rating-line">
                                    <span class="gmb-score">5.0</span>
                                    <span class="gmb-stars" aria-label="5.0 out of 5 stars">★★★★★</span>
                                    <span class="gmb-rating">518 Brynmawr Ct, Arlington, TX 76014 &middot; {len(TESTIMONIALS)}+ Verified Reviews</span>
                                </div>
                            </div>
                        </div>
                        <div class="gmb-widget-actions">
                            <a href="https://www.google.com/maps/search/?api=1&amp;query=The+Stone+Builders+Rejected+Arlington+TX" class="btn btn-secondary btn-gold-outline btn-sm" target="_blank" rel="noopener noreferrer">View on Google &rarr;</a>
                            <a href="#estimate" class="btn btn-primary btn-crimson btn-sm">Free Arlington Audit</a>
                        </div>
                    </div>
                    <div class="gmb-rating-summary" aria-label="Rating breakdown">
                        <div class="gmb-bar-row"><span>5 Stars</span><div class="gmb-bar-track"><div class="gmb-bar-fill" style="width:100%"></div></div><strong>100%</strong></div>
                        <div class="gmb-trust-pills">
                            <span class="badge badge-gold">Arlington TX HQ</span>
                            <span class="badge badge-gold">On-Site DFW Audits Available</span>
                            <span class="badge badge-gold">Verified 5.0&#9733; GBP Entity</span>
                        </div>
                    </div>
                    <div class="gmb-reviews-grid">
                        {gmb_reviews_html(dfw_testimonials + TESTIMONIALS[:1], 6)}
                    </div>
                </div>
            </div>
        </section>

        <section class="section" id="client-quotes">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">DFW Client Success</div>
                    <h2>Trusted Across Arlington &amp; the DFW Metroplex</h2>
                    <p>Large-format verified testimonials from Arlington, Irving, Dallas, Fort Worth, and Plano commercial and industrial executives.</p>
                </div>
                <div class="quote-cards-grid">
                    {quote_cards_html(dfw_testimonials)}
                </div>
                <p class="text-center section-cta-row"><a href="testimonials.html" class="btn btn-secondary btn-gold-outline">Read All Texas &amp; Global Reviews &rarr;</a></p>
            </div>
        </section>

        <section class="section section-alt" id="services">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Arlington SEO Consulting Services</div>
                    <h2>Full-Stack Search, Maps &amp; Media Dominance</h2>
                    <p>Four revenue-engineered services tailored to how Arlington, Mid-Cities, and DFW commercial buyers discover and vet vendors.</p>
                </div>
                <div class="card-grid card-grid-2">
                    {service_cards}
                </div>
            </div>
        </section>

        <section class="section" id="benefits">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Why Arlington Leaders Choose TSBR</div>
                    <h2>Service Features &amp; Competitive Advantages</h2>
                    <p>Block-by-block DFW search intelligence combined with high-velocity technical SEO and direct executive strategy.</p>
                </div>
                <div class="benefits-grid">
                    {benefits_html}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="areas">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Arlington &amp; Mid-Cities Coverage</div>
                    <h2>Local Corridors, Industries &amp; High-Intent Keywords</h2>
                    <p>Serving {", ".join(meta["areas"])} and surrounding Tarrant &amp; Dallas County industrial parks.</p>
                </div>
                <div class="two-col two-col-wide arlington-corridor-grid">
                    <div class="prose-wide">
                        <h3>How Arlington &amp; DFW Commercial Buyers Search</h3>
                        <p>{join_text(loc["local_intro"])}</p>
                        <p>{loc["search_behavior"]}</p>
                        <h3>Core Arlington &amp; DFW Industries</h3>
                        {industries_html}
                    </div>
                    <div class="card authority-trust-card">
                        <h3>High-Intent Arlington / DFW Keywords</h3>
                        {keyword_intents_html("DFW / Arlington")}
                        <p class="arlington-kw-note">We map 7&times;7 geo-grids across Arlington, Grand Prairie, Irving, Mansfield, and DFW Airport corridors to capture urgent commercial RFQ searches.</p>
                        <a href="#estimate" class="btn btn-primary btn-crimson btn-block card-action-btn">Get Your Arlington Keyword Map &rarr;</a>
                    </div>
                </div>
                <div class="section-header arlington-sub-header">
                    <div class="eyebrow">Connected Texas Markets</div>
                    <h3>Multi-Metro Expansion Across Texas</h3>
                </div>
                <div class="card-grid card-grid-3">
                    {nearby_cards}
                </div>
            </div>
        </section>

        <section class="section" id="process">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">The Arlington Pathway</div>
                    <h2>Four-Phase Execution From Audit to DFW Dominance</h2>
                    <p>{ARLINGTON_PATHWAY["proof"]}</p>
                </div>
                <div class="steps steps-4">
                    {pathway_steps}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="portfolio">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Recent Projects &amp; DFW Proof</div>
                    <h2>Documented B2B Case Highlights</h2>
                    <p>Real Map Pack takeovers, commercial RFQ multipliers, and AI citation wins delivered for industrial and contracting firms.</p>
                </div>
                <div class="portfolio-grid">
                    {portfolio}
                </div>
                <p class="text-center section-cta-row"><a href="case-studies.html" class="btn btn-primary btn-crimson">Explore Full Case Studies &rarr;</a></p>
            </div>
        </section>

        <section class="section" id="about">
            <div class="container two-col two-col-wide">
                <div class="prose-wide">
                    <div class="eyebrow">Arlington Headquarters</div>
                    <h2>The Stone Builders Rejected &mdash; Local Authority</h2>
                    {ARLINGTON_PATHWAY["intro"]}
                    <p>Named after Psalm 118:22 &mdash; the stone the builders rejected became the chief cornerstone &mdash; TSBR Enterprises exists to elevate overlooked Arlington and Texas B2B leaders into undeniable category cornerstones.</p>
                    <div class="contact-hq-actions">
                        <a href="about.html" class="btn btn-secondary btn-gold-outline">Full Company Story &rarr;</a>
                        <a href="tel:{PHONE_TEL}" class="btn btn-primary btn-crimson">Call {PHONE}</a>
                    </div>
                </div>
                <div class="card authority-trust-card">
                    <h3>Visit or Audit From Arlington HQ</h3>
                    <p class="arlington-hq-addr"><strong>518 Brynmawr Ct, Arlington, TX 76014</strong> &middot; <a href="tel:{PHONE_TEL}">{PHONE}</a></p>
                    {maps_embed_html()}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="founder">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Leadership &amp; E-E-A-T Authority</div>
                    <h2>Work Directly With Founder Mike Kaswatuka</h2>
                </div>
                {founder_bio_html()}
            </div>
        </section>

        <section class="section" id="faq">
            <div class="container">
                <div class="section-header">
                    <div class="eyebrow">Arlington SEO Consultant FAQ</div>
                    <h2>Questions From Arlington &amp; DFW Business Leaders</h2>
                    <p>Direct answers on on-site Arlington consultations, Map Pack timelines, AI Overviews, and multi-location DFW growth.</p>
                </div>
                <div class="faq-list">
                    {faq_html(arlington_faqs)}
                </div>
            </div>
        </section>

        <section class="section section-alt" id="estimate">
            <div class="container two-col two-col-wide">
                <div>
                    <div class="eyebrow">Free Arlington SEO Estimation</div>
                    <h2>Request Your 15-Point Arlington &amp; DFW Audit</h2>
                    <p>Every Arlington visibility estimate includes a forensic GBP scan, Mid-Cities Map Pack heat-grid, AI citation check, and written 90-day roadmap.</p>
                    {audit_list_html()}
                </div>
                <div class="form-card form-card-premium">
                    <span class="form-card-kicker">Arlington / DFW Scope Builder</span>
                    <h3 class="form-card-title">Custom Visibility Estimation Form</h3>
                    {estimation_form_html(default_city="Arlington / DFW", subject="TSBR Estimation Request — Arlington TX SEO Consultant")}
                </div>
            </div>
        </section>

        <section class="section" id="contact-form">
            <div class="container two-col two-col-wide">
                <div class="form-card form-card-premium">
                    <span class="form-card-kicker">Direct Arlington Executive Desk</span>
                    <h3 class="form-card-title">Contact Your Arlington SEO Consultant</h3>
                    <p class="form-card-sub">Need on-site GBP photography, listing recovery, or a DFW SEO roadmap? Expect a response within 4 business hours.</p>
                    {contact_form_html(subject="TSBR Contact — Arlington TX SEO Consultant Page")}
                </div>
                <div class="contact-hq-panel">
                    <div class="eyebrow">Arlington Office</div>
                    <h2>Speak With TSBR Today</h2>
                    <p>Local consultations available across Arlington, Grand Prairie, Irving, Mansfield, Dallas, and Fort Worth.</p>
                    <dl class="contact-info">
                        <dt>Direct Phone</dt><dd><a href="tel:{PHONE_TEL}">{PHONE}</a></dd>
                        <dt>Executive Email</dt><dd><a href="mailto:{EMAIL}">{EMAIL}</a></dd>
                        <dt>Headquarters</dt><dd>{ADDRESS}</dd>
                        <dt>Service Area</dt><dd>Arlington, Mid-Cities, DFW &amp; Statewide TX</dd>
                    </dl>
                    <div class="contact-hq-actions">
                        <a href="tel:{PHONE_TEL}" class="btn btn-primary btn-crimson">Call {PHONE}</a>
                        <a href="testimonials.html" class="btn btn-secondary btn-gold-outline">Verified Client Reviews &rarr;</a>
                    </div>
                </div>
            </div>
        </section>

        <section class="cta-band cta-authority" id="cta">
            <div class="container">
                <div class="cta-emblem" aria-hidden="true">TSBR</div>
                <div class="eyebrow cta-eyebrow">Arlington HQ &middot; Chief Cornerstone Authority</div>
                <h2>The Stone Builders Rejected</h2>
                <p>Ready to own Arlington and DFW local search? Partner with TSBR Enterprises for executive SEO, Google Business Profile dominance, AI Overviews, and strategic media placement.</p>
                <div class="hero-actions cta-actions-center">
                    <a href="#estimate" class="btn btn-primary btn-crimson">Claim Free 15-Point Arlington Audit &rarr;</a>
                    <a href="tel:{PHONE_TEL}" class="btn btn-secondary btn-gold-outline">Call {PHONE}</a>
                </div>
            </div>
        </section>"""

    content = (
        head(meta_title, meta_desc, canonical=clean_url, extra=schema)
        + header(active="locations", body_class="testimonials-page arlington-page")
        + f"""
    <main id="main">
        {breadcrumb_html([("Home", "index.html"), ("Locations", "locations.html"), ("Arlington TX SEO Marketing Consultant", None)])}
        <section class="page-hero testimonials-hero">
            <div class="container">
                <div class="hero-authority-pill"><span class="gmb-stars" aria-hidden="true">★★★★★</span> Arlington TX Headquarters &middot; 5.0 Verified Google Authority</div>
                <h1>{h1}</h1>
                <p class="lead">Proven local SEO, Google Business Profile velocity, AI search optimization (AEO/GEO), and strategic media placement &mdash; engineered right here in Arlington for DFW B2B market leaders.</p>
                {aeo_summary_html("The Stone Builders Rejected (TSBR Enterprises), headquartered at 518 Brynmawr Ct in Arlington, TX, is a 5.0-star B2B SEO and marketing consultancy delivering top-3 DFW Map Pack dominance in 60–74 days, +620% commercial quote growth, and verified Google AI Overview citations.")}
                <div class="hero-actions testimonials-hero-actions">
                    <a href="#estimate" class="btn btn-primary btn-crimson">Request Free Arlington Audit &rarr;</a>
                    <a href="#gmb-reviews" class="btn btn-secondary btn-gold-outline">Read 5.0&#9733; DFW Reviews</a>
                </div>
                <div class="hero-media-signals" aria-label="Arlington authority highlights">
                    <span>Arlington HQ <strong>518 Brynmawr Ct</strong></span>
                    <span>Google Business Profile <strong>5.0&#9733;</strong></span>
                    <span>On-Site DFW Audits <strong>Available</strong></span>
                    <span>AI Search (AEO/GEO) <strong>Engineered</strong></span>
                </div>
            </div>
        </section>
        {body}
        {silo_nav_html("Arlington & Texas location silo", [
            ("All Texas locations", "locations.html"),
            ("Dallas Metro", "dallas-tx-seo-marketing-consultant.html"),
            ("Fort Worth Metro", "fort-worth-tx-seo-marketing-consultant.html"),
            ("Plano & Frisco", "plano-frisco-dfw-north-tx-seo-marketing-consultant.html"),
            ("Verified client reviews", "testimonials.html"),
            ("GMB optimization", "gmb-optimization.html"),
            ("AI search optimization", "ai-search-optimization.html"),
            ("Request free audit", "contact.html"),
        ])}
    </main>
"""
        + footer()
    )
    write(ROOT / filename, content)


def build_location_pages():
    for filename, loc in LOCATION_RICH.items():
        meta = LOCATION_META[filename]
        if filename == "arlington-tx-seo-marketing-consultant.html":
            build_arlington_consultant_page(filename, loc, meta)
            continue
        industries = '<div class="industry-grid">' + "".join(f'<span class="industry-pill">{i}</span>' for i in loc["industries"]) + "</div>"
        local_faq = faq_html(loc["local_faq"][:4])
        kw_market = LOCATION_KEYWORD_MARKET.get(filename)
        if kw_market:
            keyword_section = f"""
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">High-intent keywords in {meta["short"]}</h2>
                {keyword_intents_html(kw_market)}
            </div>
        </section>"""
        else:
            keyword_section = f"""
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">Buyer-intent keywords across Texas</h2>
                {keyword_intents_html()}
            </div>
        </section>"""
        arlington_extra = ""
        if filename == "arlington-tx-seo-marketing-consultant.html":
            arlington_extra = f"""
        <section class="section section-alt">
            <div class="container two-col two-col-wide">
                <div class="prose-wide">
                    <h2>Arlington Pathway</h2>
                    {ARLINGTON_PATHWAY["intro"]}
                    <p><strong>{ARLINGTON_PATHWAY["proof"]}</strong></p>
                </div>
                <div class="card">
                    <h3>Pathway steps</h3>
                    <ol>
                        {"".join(f"<li><strong>{t}</strong> — {d}</li>" for t, d in ARLINGTON_PATHWAY["steps"])}
                    </ol>
                </div>
            </div>
        </section>"""
        body = f"""
        <section class="section">
            <div class="container two-col two-col-wide">
                <div class="prose-wide">
                    <p>{join_text(loc["local_intro"])}</p>
                    <p>{loc["search_behavior"]}</p>
                    <h2>Industries we dominate in {meta["short"]}</h2>
                    {industries}
                    <h2>Areas we serve</h2>
                    <p>{", ".join(meta["areas"])}</p>
                </div>
                <div class="card">
                    <h3>What you get</h3>
                    <ul class="feature-list">
                        <li><span class="check">&#10003;</span><span>Complete GMB audit and optimization</span></li>
                        <li><span class="check">&#10003;</span><span>Competitor mapping in your market</span></li>
                        <li><span class="check">&#10003;</span><span>Citation and NAP consistency fixes</span></li>
                        <li><span class="check">&#10003;</span><span>AI Overview visibility strategy</span></li>
                        <li><span class="check">&#10003;</span><span>Location-specific content silos</span></li>
                        <li><span class="check">&#10003;</span><span>Monthly reporting and optimization</span></li>
                        <li><span class="check">&#10003;</span><span>Direct access to Mike Kaswatuka</span></li>
                    </ul>
                    <a href="contact.html" class="btn btn-primary" style="margin-top:1rem;width:100%">Free {meta["short"]} Audit</a>
                </div>
            </div>
        </section>
        <section class="section section-alt">
            <div class="container">
                <h2 class="text-center mb-lg">{meta["short"]} local SEO FAQ</h2>
                <div class="faq-list">{local_faq}</div>
            </div>
        </section>
        <section class="section">
            <div class="container">
                <h2 class="text-center mb-lg">Results in {meta["short"]}</h2>
                {testimonials_html([t for t in TESTIMONIALS if meta["short"].split("/")[0].strip() in t["city"] or meta["short"] in t["city"]][:2] or TESTIMONIALS[:2])}
            </div>
        </section>
        {keyword_section}
        {arlington_extra}
        <section class="cta-band">
            <div class="container">
                <h2>Own {meta["short"]} local search</h2>
                <p>Request a free audit tailored to your market.</p>
                <a href="contact.html" class="btn btn-primary">Request Free Audit</a>
            </div>
        </section>"""
        loc_url = page_url(filename)
        loc_intro = join_text(loc["local_intro"])
        loc_schema = schema_extra(
            schema_organization(),
            schema_webpage(f"{meta['short']} SEO & GMB", meta["meta_desc"], loc_url),
            schema_faq(loc["local_faq"][:4]),
            schema_breadcrumb([
                ("Home", "index.html"), ("Locations", "locations.html"), (meta["short"], None),
            ]),
        )
        write(ROOT / filename, page_template(
            f"{meta['title']} | GMB & Local SEO",
            meta["meta_desc"],
            meta["city"], f"{meta['short']} SEO &amp; GMB experts",
            meta["lead"], body, hero_class="location-hero",
            canonical=loc_url,
            breadcrumbs=[("Home", "index.html"), ("Locations", "locations.html"), (meta["short"], None)],
            aeo_summary=loc_intro[:300] + ("..." if len(loc_intro) > 300 else ""),
            silo_nav=location_silo(filename),
            extra=loc_schema,
        ))


def build_privacy():
    body = f"""
        <section class="section">
            <div class="container prose-wide">
                <p><strong>Effective date:</strong> June 19, 2026</p>
                <p>The Stone Builders Rejected (TSBR Enterprises) respects your privacy. This policy explains how we collect, use, and protect information submitted through our website at {DOMAIN}.</p>
                <h2>Information we collect</h2>
                <p>When you submit a contact form, estimation request, or audit request, we collect the information you provide: name, business name, phone, email, website, city or metro, industry, service interests, and message content.</p>
                <h2>How we use your information</h2>
                <ul>
                    <li>Respond to your inquiry and deliver your free audit or estimate</li>
                    <li>Schedule strategy calls with Mike Kaswatuka or our team</li>
                    <li>Improve our services and website experience</li>
                </ul>
                <p>We do not sell, rent, or trade your personal information to third parties.</p>
                <h2>Form processing</h2>
                <p>Form submissions may be processed through Formspree or a comparable secure form service when configured. If no form backend is configured, submissions open your email client with a pre-filled message to {EMAIL}.</p>
                <h2>Analytics</h2>
                <p>We may use Google Analytics or similar tools to understand aggregate website traffic. You can opt out via browser extensions or Google's opt-out tools.</p>
                <h2>Cookies</h2>
                <p>Our site uses minimal cookies primarily from analytics providers when enabled. The site functions without accepting cookies.</p>
                <h2>Data retention</h2>
                <p>We retain inquiry data as long as needed to serve your request and maintain business records, typically up to three years unless you request deletion sooner.</p>
                <h2>Your rights</h2>
                <p>You may request access, correction, or deletion of your data by emailing <a href="mailto:{EMAIL}">{EMAIL}</a> or calling <a href="tel:{PHONE_TEL}">{PHONE}</a>.</p>
                <h2>Contact</h2>
                <p>The Stone Builders Rejected<br>{ADDRESS}<br><a href="mailto:{EMAIL}">{EMAIL}</a></p>
            </div>
        </section>"""
    privacy_url = page_url("privacy.html")
    privacy_schema = schema_extra(
        schema_organization(),
        schema_webpage("Privacy Policy", "TSBR Enterprises privacy policy for website visitors and form submissions.", privacy_url),
        schema_breadcrumb([("Home", "index.html"), ("Privacy Policy", None)]),
    )
    write(ROOT / "privacy.html", page_template(
        "Privacy Policy | TSBR Enterprises",
        "Privacy policy for The Stone Builders Rejected website. How we handle contact form data and analytics.",
        "Legal", "Privacy policy",
        "How TSBR collects, uses, and protects information you submit through our website.",
        body, canonical=privacy_url,
        breadcrumbs=[("Home", "index.html"), ("Privacy Policy", None)],
        extra=privacy_schema,
    ))


def build_404():
    body = """
        <section class="section">
            <div class="container text-center">
                <div class="eyebrow">404</div>
                <h2 style="font-size:2.5rem;margin:1rem 0">Page not found</h2>
                <p style="max-width:32rem;margin:0 auto 2rem;color:var(--text-muted)">This page may have moved or no longer exists. Explore our services, Texas locations, or request a free local SEO audit.</p>
                <div class="hero-actions" style="justify-content:center">
                    <a href="index.html" class="btn btn-primary">Home</a>
                    <a href="services.html" class="btn btn-secondary">Services</a>
                    <a href="contact.html" class="btn btn-secondary">Free Audit</a>
                </div>
            </div>
        </section>"""
    write(ROOT / "404.html", page_template(
        "Page Not Found | TSBR",
        "The page you requested was not found. Return to The Stone Builders Rejected Texas local SEO website.",
        "404", "Page not found",
        "We could not find the page you were looking for.",
        body, canonical=page_url("404.html"),
        breadcrumbs=[("Home", "index.html"), ("404", None)],
    ))


def build_error():
    body = """
        <section class="section">
            <div class="container text-center">
                <div class="eyebrow">Error</div>
                <h2 style="font-size:2.5rem;margin:1rem 0">Something went wrong</h2>
                <p style="max-width:34rem;margin:0 auto 2rem;color:var(--text-muted)">We could not load the page you requested. Return home, browse our Texas B2B services, or contact Mike Kaswatuka directly.</p>
                <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap">
                    <a href="index.html" class="btn btn-primary">Return Home</a>
                    <a href="services.html" class="btn btn-secondary">Services</a>
                    <a href="contact.html" class="btn btn-secondary">Contact Us</a>
                </div>
            </div>
        </section>"""
    write(ROOT / "error.html", page_template(
        "Error | The Stone Builders Rejected",
        "An unexpected error occurred. Return to The Stone Builders Rejected Texas local SEO website.",
        "Error", "We hit a snag",
        "Let us get you back to the right page.",
        body, canonical=page_url("error.html"),
        breadcrumbs=[("Home", "index.html"), ("Error", None)],
    ))


def build_sitemap():
    pages = [
        ("index.html", "daily", "1.0"),
        ("about.html", "monthly", "0.8"),
        ("services.html", "weekly", "0.9"),
        ("contact.html", "monthly", "0.9"),
        ("privacy.html", "yearly", "0.3"),
        ("testimonials.html", "weekly", "0.85"),
        ("case-studies.html", "weekly", "0.85"),
        ("locations.html", "weekly", "0.9"),
        ("blog.html", "weekly", "0.85"),
        ("resources.html", "weekly", "0.8"),
        ("ai-news.html", "weekly", "0.8"),
    ]
    pages += [(f, "weekly", "0.88") for f in SERVICE_META]
    pages += [
        ("arlington-tx-seo-marketing-consultant", "weekly", "0.95")
        if f == "arlington-tx-seo-marketing-consultant.html"
        else (f, "weekly", "0.88")
        for f in LOCATION_META
    ]
    pages += [(f"blog/{a['slug']}.html", "monthly", "0.8") for a in BLOG_ARTICLES]

    entries = []
    for path, freq, priority in pages:
        loc = page_url(path)
        entries.append(
            f"""  <url>
    <loc>{loc}</loc>
    <lastmod>{SITEMAP_LASTMOD}</lastmod>
    <changefreq>{freq}</changefreq>
    <priority>{priority}</priority>
  </url>"""
        )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>\n"
    )
    write(ROOT / "sitemap.xml", xml)


def build_robots():
    robots = f"""User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: PerplexityBot
Allow: /

Sitemap: {page_url("sitemap.xml")}
"""
    write(ROOT / "robots.txt", robots)


def update_readme():
    readme = f"""# The Stone Builders Rejected (TSBR Enterprises)

Texas B2B local SEO & Google Business Profile agency website.

### Build
```bash
python _build.py
```
Regenerates all HTML from `_content.py` (rich content), `_content_extra.py` (supplementary blocks), and `_build.py` (templates).

### Preview
```bash
python -m http.server 8080
```
Open http://localhost:8080

### Configuration
Copy `.env.example` to `.env` and fill in values. `_config.py` loads `.env` automatically.

| Variable | Purpose |
|----------|---------|
| `TSBR_FORMSPREE_ENDPOINT` | Formspree form URL (e.g. `https://formspree.io/f/xxxxx`) |
| `FORMSPREE_DEPLOY_KEY` | Formspree CLI deploy key (alternative to pasting endpoint) |
| `TSBR_GA_MEASUREMENT_ID` | Google Analytics 4 ID (e.g. `G-XXXXXXXXXX`) |
| `TSBR_SAAS_ACCESS_CODE` | Agency access code protecting `/api/saas/*` endpoints |
| `STRIPE_SECRET_KEY` | Optional live Stripe secret key for `/api/saas/billing` &amp; `/api/billing-checkout` |

### TSBR Knowledge Brain & Growth OS SaaS
```bash
# Refresh local public fallback index
python scripts/sync-knowledge.py --dry-run

# Sync public-site, internal-sops, project-memory & agent-personas to TSBR Vector Brain
python scripts/compile-agents.py --upsert
python scripts/sync-knowledge.py --upsert --sync-memory

# Test semantic retrieval locally
python scripts/sync-knowledge.py --query "Houston commercial Map Pack" --top-k 3

# Run full Dev/Ops health doctor (local gates + Playwright + live Cloudflare checks)
.\scripts\ops-doctor.ps1 -IncludePlaywright
```
Cloudflare Pages Functions in `functions/api/`:
- `/api/search` — TSBR Semantic Search (`public-site` namespace with `/assets/data/search-index.json` fallback)
- `/api/ask` — Grounded **Ask US** advisor with clickable page citations
- `/api/subscribe` — Audit/newsletter lead capture with automatic case-study & guide matching
- `/api/signup-subscription` — Live self-serve client subscription provisioning (`agency-subscriptions` + `agency-billing` + `tenant-*`)
- `/api/billing-checkout` — Hosted client invoice lookup & live payment checkout (`/app/billing.html`)
- `/api/saas/*` — Authenticated **TSBR Growth OS** endpoints (`auth-login`, `subscriptions`, `billing`, `service-execute`, `audit-run`, `plan-generate`, `worker-dispatch`, `debug-trace`, `verify-deliverable`, `team-run`, `cannibalization-scan`, `content-audit`, `knowledge-search`)

### Formspree setup
```powershell
.\scripts\setup-formspree.ps1 -Endpoint "https://formspree.io/f/YOUR_ID"
# OR with CLI deploy key in .env:
.\scripts\setup-formspree.ps1 -Deploy
```

### Deploy
```powershell
.\scripts\setup-production.ps1            # test-gated staged Cloudflare Pages deploy
.\scripts\deploy.ps1 -Method preview      # local preview on http://localhost:8080
```

### Visual audit
```powershell
.\scripts\ops-doctor.ps1 -IncludePlaywright
```

### Business Info
- **Founder:** Mike Kaswatuka
- **Address:** {ADDRESS}
- **Phone:** {PHONE}
- **Email:** {EMAIL}

Rebuilt {YEAR} — TSBR Obsidian Architectural Kinetic Morph Theme, TSBR Growth OS SaaS, Live Subscriptions & Billing, and full Texas B2B content silo.
"""
    write(ROOT / "README.md", readme)


def main():
    print("Building TSBR website (Obsidian Architectural Kinetic Morph Theme)...")
    build_index()
    build_about()
    build_services()
    build_contact()
    build_testimonials()
    build_case_studies()
    build_locations()
    build_blog_index()
    build_resources()
    build_ai_news()
    build_blog_posts()
    build_service_pages()
    build_location_pages()
    build_privacy()
    build_404()
    build_error()
    build_sitemap()
    build_robots()
    update_readme()
    print("Done.")


if __name__ == "__main__":
    main()