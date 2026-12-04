(function () {
  'use strict';

  var root = document.documentElement;

  // 彩蛋：连点头像六下，整站回到 2006 年
  try {
    if (localStorage.getItem('zero-retro') === '1') root.setAttribute('data-retro', '1');
    if (new URLSearchParams(location.search).get('retro') === '1') root.setAttribute('data-retro', '1');
  } catch (e) {}

  // 复古模式下评论区也走浅色
  function lightComments() {
    var f = document.querySelector('iframe.giscus-frame');
    if (!f) return false;
    f.contentWindow.postMessage({ giscus: { setConfig: { theme: 'light' } } }, 'https://giscus.app');
    return true;
  }
  if (root.getAttribute('data-retro') === '1') {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (lightComments() || tries > 20) clearInterval(timer);
    }, 500);
  }

  var avatar = document.querySelector('.masthead .avatar');
  if (avatar) {
    var hits = 0;
    var last = 0;
    var link = avatar.closest('a');
    if (link) {
      link.addEventListener('click', function (ev) {
        if (ev.target === avatar) ev.preventDefault();
      });
    }
    avatar.addEventListener('click', function () {
      var now = Date.now();
      hits = now - last < 900 ? hits + 1 : 1;
      last = now;
      if (hits < 6) return;
      hits = 0;
      var on = root.getAttribute('data-retro') === '1';
      if (on) root.removeAttribute('data-retro');
      else root.setAttribute('data-retro', '1');
      try { localStorage.setItem('zero-retro', on ? '0' : '1'); } catch (e) {}
      var frame = document.querySelector('iframe.giscus-frame');
      if (frame) {
        frame.contentWindow.postMessage(
          { giscus: { setConfig: { theme: on ? 'preferred_color_scheme' : 'light' } } },
          'https://giscus.app'
        );
      }
    });
  }

  // 主题：跟随系统，可手动切换并记住
  var saved = null;
  try { saved = localStorage.getItem('zero-theme'); } catch (e) {}
  if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);

  function currentTheme() {
    var attr = root.getAttribute('data-theme');
    if (attr) return attr;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  var toggle = document.querySelector('.theme-toggle');
  if (toggle) {
    var paint = function () {
      var dark = currentTheme() === 'dark';
      toggle.textContent = dark ? '☀' : '☾';
      toggle.setAttribute('aria-label', dark ? '切到浅色' : '切到深色');
    };
    paint();
    toggle.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('zero-theme', next); } catch (e) {}
      paint();
      var frame = document.querySelector('iframe.giscus-frame');
      if (frame) {
        frame.contentWindow.postMessage(
          { giscus: { setConfig: { theme: next === 'dark' ? 'dark' : 'light' } } },
          'https://giscus.app'
        );
      }
    });
  }

  // 文章清单：首页和归档页共用
  var list = document.querySelector('.post-list');
  var archive = document.querySelector('#archive-body');
  var tagBar = document.querySelector('#tag-bar');
  var activeTag = '';
  var manifest = null;

  function chip(text, on) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tag' + (on ? ' on' : '');
    b.textContent = text;
    return b;
  }

  function tagsOf(p) { return p.tags || []; }

  function renderList(posts) {
    list.innerHTML = '';
    posts.forEach(function (p) {
      var li = document.createElement('li');
      li.dataset.slug = p.slug;
      li.dataset.tags = tagsOf(p).join('|');
      var a = document.createElement('a');
      a.href = 'posts/' + p.slug + '.html';
      var span = document.createElement('span');
      span.className = 'title';
      span.textContent = p.title;
      a.appendChild(span);
      li.appendChild(a);
      if (tagsOf(p).length) {
        var box = document.createElement('div');
        box.className = 'tag-row';
        tagsOf(p).forEach(function (t) {
          var s = document.createElement('span');
          s.className = 'tag mini';
          s.textContent = t;
          box.appendChild(s);
        });
        li.appendChild(box);
      }
      var snip = document.createElement('p');
      snip.className = 'snip';
      snip.hidden = true;
      li.appendChild(snip);
      list.appendChild(li);
    });
  }

  function renderArchive(posts) {
    var groups = {};
    posts.forEach(function (p) {
      var ts = tagsOf(p).length ? tagsOf(p) : ['其他'];
      ts.forEach(function (t) {
        (groups[t] = groups[t] || []).push(p);
      });
    });
    archive.innerHTML = '';
    Object.keys(groups).sort().forEach(function (t) {
      if (activeTag && t !== activeTag) return;
      var h = document.createElement('h2');
      h.className = 'section-title';
      h.textContent = t;
      archive.appendChild(h);
      var ol = document.createElement('ol');
      ol.className = 'post-list plain';
      groups[t].forEach(function (p) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = 'posts/' + p.slug + '.html';
        var s = document.createElement('span');
        s.className = 'title';
        s.textContent = p.title;
        a.appendChild(s);
        li.appendChild(a);
        ol.appendChild(li);
      });
      archive.appendChild(ol);
    });
    var empty = document.querySelector('.empty');
    if (empty) empty.hidden = archive.children.length !== 0;
  }

  function renderTagBar(posts) {
    if (!tagBar) return;
    var all = [];
    posts.forEach(function (p) {
      tagsOf(p).forEach(function (t) { if (all.indexOf(t) < 0) all.push(t); });
    });
    tagBar.innerHTML = '';
    var none = chip('全部', !activeTag);
    none.addEventListener('click', function () { activeTag = ''; refresh(); });
    tagBar.appendChild(none);
    all.sort().forEach(function (t) {
      var b = chip(t, activeTag === t);
      b.addEventListener('click', function () {
        activeTag = activeTag === t ? '' : t;
        refresh();
      });
      tagBar.appendChild(b);
    });
  }

  function refresh() {
    if (!manifest) return;
    renderTagBar(manifest);
    if (archive) renderArchive(manifest);
    if (list) {
      renderList(manifest);
      applyFilter();
    }
  }

  if (list || archive) {
    fetch('posts.json?t=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (posts) {
        if (!posts || !posts.length) return;
        manifest = posts;
        refresh();
      })
      .catch(function () {});
  }

  // 搜索：标题和正文一起搜，正文索引按需加载
  var search = document.querySelector('#filter-input');
  var index = null;
  var indexLoading = false;

  function loadIndex() {
    if (index || indexLoading) return;
    indexLoading = true;
    fetch('search.json?t=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) { index = data || []; applyFilter(); })
      .catch(function () { index = []; });
  }

  function applyFilter() {
    if (!list) return;
    var q = search ? search.value.trim().toLowerCase() : '';
    if (q) loadIndex();
    var items = Array.prototype.slice.call(list.querySelectorAll('li'));
    var shown = 0;
    items.forEach(function (li) {
      var slug = li.dataset.slug;
      var tags = (li.dataset.tags || '').split('|');
      var tagHit = !activeTag || tags.indexOf(activeTag) >= 0;
      var entry = index && index.find(function (x) { return x.slug === slug; });
      var title = li.querySelector('.title').textContent.toLowerCase();
      var body = entry ? entry.text.toLowerCase() : '';
      var textHit = !q || title.indexOf(q) >= 0 || body.indexOf(q) >= 0;
      var hit = tagHit && textHit;
      li.hidden = !hit;
      if (hit) shown++;

      var snip = li.querySelector('.snip');
      if (!snip) return;
      var at = q ? body.indexOf(q) : -1;
      if (hit && at >= 0 && title.indexOf(q) < 0) {
        var from = Math.max(0, at - 30);
        snip.textContent = (from > 0 ? '…' : '') + entry.text.slice(from, at + q.length + 60) + '…';
        snip.hidden = false;
      } else {
        snip.hidden = true;
      }
    });
    var empty = document.querySelector('.empty');
    if (empty) empty.hidden = shown !== 0;
  }

  if (search) {
    search.addEventListener('input', applyFilter);
    // 支持 index.html?q=关键词 这样的链接
    try {
      var q0 = new URLSearchParams(location.search).get('q');
      if (q0) search.value = q0;
    } catch (e) {}
  }

  var article = document.querySelector('article');
  if (!article) return;

  // 上一篇下一篇：按 posts.json 的顺序算
  var nav = document.querySelector('.post-nav');
  if (nav) {
    var here = location.pathname.split('/').pop();
    fetch('../posts.json?t=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (posts) {
        if (!posts) return;
        var i = posts.findIndex(function (p) { return p.slug + '.html' === here; });
        if (i < 0) return;
        var newer = posts[i - 1];
        var older = posts[i + 1];
        nav.innerHTML = '';
        var mk = function (p, cls) {
          var a = document.createElement('a');
          a.className = cls;
          a.href = p.slug + '.html';
          a.textContent = p.title;
          return a;
        };
        nav.appendChild(older ? mk(older, 'prev') : document.createElement('span'));
        nav.appendChild(newer ? mk(newer, 'next') : document.createElement('span'));
        nav.hidden = false;
      })
      .catch(function () {});
  }

  // 代码块：包一层容器并加复制按钮
  article.querySelectorAll('pre').forEach(function (pre) {
    if (pre.parentElement && pre.parentElement.classList.contains('code-block')) return;
    var box = document.createElement('div');
    box.className = 'code-block';
    pre.parentNode.insertBefore(box, pre);
    box.appendChild(pre);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy';
    btn.textContent = '复制';
    btn.addEventListener('click', function () {
      var text = pre.innerText;
      var done = function () {
        btn.textContent = '已复制';
        setTimeout(function () { btn.textContent = '复制'; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { btn.textContent = '复制失败'; });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { btn.textContent = '复制失败'; }
        document.body.removeChild(ta);
      }
    });
    box.appendChild(btn);
  });

  // 目录：抓取二级标题，生成锚点与侧栏
  var heads = Array.prototype.slice.call(article.querySelectorAll('h2')).filter(function (h) {
    return !h.closest('.comments');
  });

  if (heads.length > 1) {
    var side = document.querySelector('.toc-side .toc-list');
    var inline = document.querySelector('.toc-inline .toc-list');
    var links = [];

    heads.forEach(function (h, i) {
      if (!h.id) h.id = 'sec-' + (i + 1);
      var a = document.createElement('a');
      a.className = 'anchor';
      a.href = '#' + h.id;
      a.textContent = '#';
      a.setAttribute('aria-label', '链接到这一节');
      h.insertBefore(a, h.firstChild);

      [side, inline].forEach(function (list) {
        if (!list) return;
        var li = document.createElement('li');
        var link = document.createElement('a');
        link.href = '#' + h.id;
        link.textContent = h.textContent.replace(/^#/, '').trim();
        li.appendChild(link);
        list.appendChild(li);
        if (list === side) links.push({ head: h, link: link });
      });
    });

    if (!side) {
      var inlineBox = document.querySelector('.toc-inline');
      if (inlineBox) inlineBox.hidden = false;
    }

    // 阅读位置高亮
    if (links.length) {
      var mark = function () {
        var line = window.scrollY + 120;
        var active = links[0];
        links.forEach(function (item) {
          if (item.head.offsetTop <= line) active = item;
        });
        links.forEach(function (item) {
          item.link.classList.toggle('active', item === active);
        });
      };
      mark();
      window.addEventListener('scroll', mark, { passive: true });
    }
  }

  // 阅读进度条
  var bar = document.querySelector('.progress');
  if (bar) {
    var tick = function () {
      var total = document.body.scrollHeight - window.innerHeight;
      var pct = total > 0 ? Math.min(100, (window.scrollY / total) * 100) : 0;
      bar.style.width = pct + '%';
    };
    tick();
    window.addEventListener('scroll', tick, { passive: true });
    window.addEventListener('resize', tick);
  }

  // 回到顶部
  var top = document.querySelector('.to-top');
  if (top) {
    var showTop = function () {
      top.classList.toggle('show', window.scrollY > 600);
    };
    showTop();
    window.addEventListener('scroll', showTop, { passive: true });
    top.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
})();
