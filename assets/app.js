// IDL 日本語ヘルプ: 目次、バージョン切り替え、検索、404（翻訳作業中）の案内
(() => {
  'use strict';
  const BASE = document.querySelector('meta[name="site-base"]').content; // scripts/lib/site.js の BASE
  const KEY = 'idl-ja-version';
  const root = document.querySelector('meta[name="site-root"]').content;
  const rootUrl = new URL(root, location.href);
  const P = window.PAGE;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const getJSON = async u => { const r = await fetch(new URL(u, rootUrl)); if (!r.ok) throw new Error(u); return r.json(); };

  function chooseVersion(info) {
    const has = v => info.versions.some(x => x.version === v);
    const q = new URLSearchParams(location.search).get('v');
    if (q && has(q)) { localStorage.setItem(KEY, q); return q; }
    const s = localStorage.getItem(KEY);
    return s && has(s) ? s : info.latest;
  }

  function showBanner(html) { const b = $('version-banner'); if (b) { b.innerHTML = html; b.hidden = false; } }

  // このページが選択中のバージョンの内容でなければ、そのバージョンのファイルへ移動するか、案内を出す
  function applyVersionToPage(ver) {
    if (!P || P.versions.includes(ver)) return false;
    const f = P.files[ver];
    if (f && f.published) { location.replace(new URL(f.file, rootUrl).href + location.hash); return true; }
    const shown = `IDL ${esc(P.versions[0])} の内容を表示しています。`;
    showBanner(P.exists.includes(ver)
      ? `このページの IDL ${esc(ver)} 版は、まだ翻訳されていません。${shown}`
      : `このページは IDL ${esc(ver)} には存在しません。${shown}`);
    return false;
  }

  function renderToc(nodes, ver) {
    const here = location.href.split(/[?#]/)[0];
    const build = list => {
      const ul = document.createElement('ul');
      for (const [title, file, pub, children] of list) {
        const li = document.createElement('li');
        let label;
        if (file) {
          label = document.createElement('a');
          label.href = new URL(file, rootUrl).href;
          label.textContent = title;
          if (pub === 0) { label.className = 'untranslated'; label.title = '未翻訳（翻訳作業中）'; }
          if (pub === 2) { label.className = 'external'; label.title = '翻訳の対象外です。英語版の原文を開きます'; }
          if (pub === 3) { label.className = 'external'; label.title = '原典に本文がないページです。英語版の原文を開きます'; }
          if (label.href === here) { label.classList.add('current'); label.setAttribute('aria-current', 'page'); }
        } else {
          label = document.createElement('span');
          label.textContent = title;
        }
        if (children) {
          const d = document.createElement('details');
          const s = document.createElement('summary');
          s.appendChild(label);
          d.appendChild(s);
          d.appendChild(build(children));
          li.appendChild(d);
        } else li.appendChild(label);
        ul.appendChild(li);
      }
      return ul;
    };
    const toc = $('toc');
    toc.innerHTML = `<p class="toc-head">目次（IDL ${esc(ver)}）</p>`;
    toc.appendChild(build(nodes));
    const cur = toc.querySelector('a.current');
    if (cur) {
      for (let d = cur.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
      cur.scrollIntoView({ block: 'center' });
    }
  }

  // 検索（Pagefind）。選択中のバージョンのページだけを結果に出す
  let pagefind;
  async function setupSearch(ver) {
    const input = $('search-input'), box = $('search-results');
    const close = () => { box.hidden = true; };
    input.addEventListener('input', async () => {
      const q = input.value.trim();
      if (!q) return close();
      try {
        if (!pagefind) {
          pagefind = await import(new URL('pagefind/pagefind.js', rootUrl).href);
          await pagefind.options({ baseUrl: BASE });
        }
        const s = await pagefind.debouncedSearch(q, { filters: { version: ver } }, 250);
        if (!s) return;
        const items = await Promise.all(s.results.slice(0, 10).map(r => r.data()));
        box.innerHTML = `<p class="search-count">${s.results.length} 件（IDL ${esc(ver)}）</p>` +
          (items.map(d => `<a class="search-hit" href="${esc(d.url)}"><strong>${esc(d.meta.title || d.url)}</strong><span>${d.excerpt}</span></a>`).join('') ||
            '<p class="search-none">該当するページはありません。翻訳済みのページだけが検索対象です。</p>');
        box.hidden = false;
      } catch (e) {
        box.innerHTML = '<p class="search-none">検索を利用できません。</p>'; box.hidden = false;
      }
    });
    document.addEventListener('click', e => { if (!e.target.closest('.search')) close(); });
    input.addEventListener('keydown', e => { if (e.key === 'Escape') { input.value = ''; close(); } });
  }

  // 404: URL から対象のページを特定し、「翻訳作業中」の案内と英語版の原文へのリンクを出す
  async function notFound() {
    const p = location.pathname;
    const rel = decodeURIComponent(p.startsWith(BASE) ? p.slice(BASE.length) : p.replace(/^\//, ''));
    try {
      const e = (await getJSON('data/pages.json'))[rel];
      if (!e) {
        $('nf-title').textContent = 'ページが見つかりません';
        $('nf-message').textContent = 'お探しのページは存在しないか、移動した可能性があります。';
        return;
      }
      if (e[3] === 2) {
        document.title = `${e[0]}（本文なし） | IDL 日本語ヘルプ`;
        $('nf-title').textContent = `「${e[0]}」は原典に本文がありません`;
        $('nf-message').textContent = 'このページは、英語版の原典でも本文が空のため、日本語版はありません。英語版の原文をご覧ください。';
      } else if (e[3]) {
        document.title = `${e[0]}（翻訳対象外） | IDL 日本語ヘルプ`;
        $('nf-title').textContent = `「${e[0]}」は翻訳の対象外です`;
        $('nf-message').textContent = 'このページ（ライセンス文や過去のリリースノートなど）は翻訳の対象外です。英語版の原文をご覧ください。';
      } else {
        document.title = `${e[0]}（翻訳作業中） | IDL 日本語ヘルプ`;
        $('nf-title').textContent = `「${e[0]}」は翻訳作業中です`;
        $('nf-message').textContent = 'このページはまだ日本語に翻訳されていません。翻訳が完了したページから順次公開しています。';
      }
      $('nf-english').innerHTML = `英語版の原文はこちらをご覧ください: <a href="${esc(e[1])}">${esc(e[1])}</a>`;
    } catch { /* 既定の文言のまま */ }
  }

  async function main() {
    const info = await getJSON('data/versions.json');
    const ver = chooseVersion(info);
    if (applyVersionToPage(ver)) return;
    const sel = $('version-select');
    sel.innerHTML = info.versions.map(v => `<option value="${esc(v.version)}">IDL ${esc(v.version)}${v.version === info.latest ? '（最新）' : ''}</option>`).join('');
    sel.value = ver;
    sel.addEventListener('change', () => {
      localStorage.setItem(KEY, sel.value);
      location.href = location.pathname + location.hash; // ?v= を外して再読み込み
    });
    setupSearch(ver);
    if (window.NOT_FOUND) notFound();
    renderToc(await getJSON(`data/toc-${ver}.json`), ver);
  }
  main().catch(() => { const t = $('toc'); if (t) t.innerHTML = '<p class="toc-loading">目次を読み込めませんでした。</p>'; });
})();
