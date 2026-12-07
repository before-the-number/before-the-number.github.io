#!/usr/bin/env python3
"""Builds the static pages for Before the Number from tools/content.json.

Usage (from the site folder):  python3 tools/build.py
Writes: index.html, <figure>/index.html for each page, 404.html.
"""
import json
from html import escape
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
DOMAIN = "https://beforethenumber.com"
NAME = "Jude Tan"
SITE_NAME = "Before the Number"

# Long arrows for moving between pages (distinct from the carousel's chevrons)
ARROW_LEFT = '<svg class="long-arrow" viewBox="0 0 44 14" aria-hidden="true"><path d="M43 7H2M8 1L2 7l6 6"/></svg>'
ARROW_RIGHT = '<svg class="long-arrow" viewBox="0 0 44 14" aria-hidden="true"><path d="M1 7h41M36 1l6 6-6 6"/></svg>'

content = json.loads((SITE / "tools" / "content.json").read_text(encoding="utf-8"))
order = content["order"]
pages = content["pages"]


def head(title, description, path, extra=""):
    url = f"{DOMAIN}{path}"
    return f"""<!DOCTYPE html>
<html lang="en-SG">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{escape(title)}</title>
<meta name="description" content="{escape(description)}">
<meta name="theme-color" content="#A99453">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{SITE_NAME}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{DOMAIN}/assets/share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="3, 7.38, 2, 145, 62, 1, 0">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{DOMAIN}/assets/share.jpg">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/manrope-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<script>document.documentElement.className += " js";</script>{extra}
</head>
"""


def build_home():
    items = []
    for i, fig in enumerate(order):
        if i:
            items.append('    <li class="rule" aria-hidden="true"></li>')
        items.append(f'    <li><a class="figure" href="/{fig}/">{fig}</a></li>')
    html = head(f"{SITE_NAME} · {NAME}",
                "Jude Tan, creative leader and copywriter in Singapore. Eighteen years in. Six results, the thinking that came before each, and one zero.",
                "/")
    html += f"""<body class="home">
<main>
  <h1 class="visually-hidden">{SITE_NAME}: the portfolio of {NAME}</h1>
  <ol class="figures">
{chr(10).join(items)}
  </ol>
</main>
</body>
</html>
"""
    (SITE / "index.html").write_text(html, encoding="utf-8")


SENTENCE_END = (".", "?", "!", ".”", "?”", "!”", ".’", "?’", "!’")
BEAT_END = SENTENCE_END + (":",)
STEP, HOLD, FIRST_DELAY, LATER_DELAY = 0.33, 1.35, 0.1, 0.4  # HOLD: fade (0.7s) + a ~2/3s pause


def render_text(text, is_first=False):
    """Turns card copy into lines and beats (fade-in units).

    In content.json: a newline is a line break; a blank line adds space too.
    A new beat starts on any line that follows a line ending a sentence or a colon.
    "|" inside a line starts a beat in place (it fades in where it sits, after a longer pause).

    On a first card every beat fades in. On other cards the first beat arrives with
    the card and only the later beats fade in.
    Returns (html, fades, unlock_ms).
    """
    lines, beat, gap, prev_end, delay, fades = [], -1, False, True, None, False
    out = []
    for raw in text.split("\n"):
        t = raw.strip()
        if not t:
            gap = True
            continue
        parts = t.split("|")
        segs = []
        for k, part in enumerate(parts):
            new_beat = (k == 0 and prev_end) or k > 0
            if new_beat:
                beat += 1
                if beat == 0:
                    delay = FIRST_DELAY if is_first else None
                else:
                    base = delay if delay is not None else (LATER_DELAY - STEP)
                    delay = base + (HOLD if k > 0 else STEP)
            if delay is None:
                segs.append(f'<span class="s">{escape(part)}</span>')
            else:
                fades = True
                segs.append(f'<span class="s" data-fade style="--d: {delay:.2f}s">{escape(part)}</span>')
        cls = "l gap" if gap else "l"
        out.append(f'<span class="{cls}">{"".join(segs)}</span>')
        gap = False
        prev_end = t.endswith(BEAT_END)
    unlock = int(((delay or 0) + 0.75) * 1000) if is_first else 0
    return " ".join(out), fades, unlock  # the spaces keep words apart when read as plain text


def card_html(card, fig, is_first, nxt):
    if "video" in card:
        v = card["video"]
        yt = escape(v.get("youtube", ""))
        thumb = f"/assets/thumbs/{escape(v['thumb'])}"
        label = escape(v["label"])
        state = "" if yt else " is-pending"
        w, h = (float(x) for x in v.get("ratio", "16 / 9").split("/"))
        return f"""      <li class="card card--video">
        <div class="film{state}" style="--r: {w / h:.4f}" data-youtube="{yt}" data-title="{label}">
          <img src="{thumb}" alt="" loading="lazy" decoding="async" onerror="this.remove()">
          <span class="film__fallback" aria-hidden="true">{escape(fig)}</span>
          <button class="film__play" type="button" aria-label="Play: {label}"{' disabled' if not yt else ''}>
            <span class="film__icon" aria-hidden="true"></span>
            <span class="film__note">{'Play' if yt else 'Film coming soon'}</span>
          </button>
        </div>
      </li>"""
    if "ps" in card:
        html, fades, _ = render_text(card["ps"])
        return f"""      <li class="card card--ps{' card--beats' if fades else ''}">
        <p class="line"><span class="ps">P.S.</span>{html}</p>
      </li>"""
    cls = "card card--title" if is_first else "card"
    contact = ""
    if "contact" in card:
        c = card["contact"]
        contact = f'\n        <a class="contact" href="{escape(c["url"])}" rel="me noopener" target="_blank">{escape(c["label"])}</a>'
    tag = "h1" if is_first else "p"
    html, fades, unlock = render_text(card["text"], is_first)
    if fades:
        cls += " card--beats"
    data = f' data-unlock="{unlock}"' if is_first else ""
    return f"""      <li class="{cls}"{data}>
        <{tag} class="line">{html}</{tag}>{contact}
      </li>"""


def build_page(fig):
    page = pages[fig]
    cards = [c for c in page["cards"] if c.get("show", True)]
    idx = order.index(fig)
    nxt = order[(idx + 1) % len(order)]
    body = "\n".join(card_html(c, fig, i == 0, nxt) for i, c in enumerate(cards))
    title = f"{fig} · {page['title']} · {SITE_NAME}"
    onward = "" if fig == "0" else f'  <a class="onward" href="/{nxt}/" aria-label="Next project: {nxt}" tabindex="-1">{ARROW_RIGHT}</a>\n'
    html = head(title, page["description"], f"/{fig}/")
    html += f"""<body class="project">
<header class="bar">
  <a class="bar__back" href="/" aria-label="Back to all numbers">{ARROW_LEFT}</a>
  <span class="bar__count" aria-hidden="true"><span data-current>1</span> / {len(cards)}</span>
</header>
<main class="carousel is-locked" aria-roledescription="carousel" aria-label="{escape(page['title'])}">
  <ol class="track" tabindex="0">
{body}
  </ol>
  <button class="arrow arrow--prev" type="button" aria-label="Previous card" disabled></button>
  <button class="arrow arrow--next" type="button" aria-label="Next card"></button>
{onward}  <div class="dots" aria-hidden="true">{''.join('<span></span>' for _ in cards)}</div>
</main>
<script src="/assets/carousel.js" defer></script>
</body>
</html>
"""
    out = SITE / fig
    out.mkdir(exist_ok=True)
    (out / "index.html").write_text(html, encoding="utf-8")


def build_404():
    html = head(f"Not found · {SITE_NAME}", "This page doesn't exist.", "/404.html",
                '\n<meta name="robots" content="noindex">')
    html += """<body class="notfound">
<main>
  <h1 class="line">No number here.</h1>
  <a class="contact" href="/">Back to the numbers</a>
</main>
</body>
</html>
"""
    (SITE / "404.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    build_home()
    for f in order:
        build_page(f)
    build_404()
    print("Built:", ", ".join(["index.html"] + [f"{f}/index.html" for f in order] + ["404.html"]))
