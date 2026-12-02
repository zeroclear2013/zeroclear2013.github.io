(function () {
  'use strict';

  var root = document.documentElement;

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

  // 首页：列表从 posts.json 读，读不到就用页面里写死的那份
  var list = document.querySelector('.post-list');
  if (list) {
    fetch('posts.json?t=' + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (posts) {
        if (!posts || !posts.length) return;
        list.innerHTML = '';
        posts.forEach(function (p) {
          var li = document.createElement('li');
          var a = document.createElement('a');
          a.href = 'posts/' + p.slug + '.html';
          var span = document.createElement('span');
          span.className = 'title';
          span.textContent = p.title;
          a.appendChild(span);
          li.appendChild(a);
          list.appendChild(li);
        });
        bindFilter();
      })
      .catch(function () {});
  }

  // 首页标题检索
  function bindFilter() {
    var search = document.querySelector('#filter-input');
    if (!search || search.dataset.bound) return;
    search.dataset.bound = '1';
    var items = Array.prototype.slice.call(document.querySelectorAll('.post-list li'));
    var empty = document.querySelector('.empty');
    search.addEventListener('input', function () {
      var q = search.value.trim().toLowerCase();
      var shown = 0;
      items.forEach(function (li) {
        var hit = !q || li.textContent.toLowerCase().indexOf(q) !== -1;
        li.hidden = !hit;
        if (hit) shown++;
      });
      if (empty) empty.hidden = shown !== 0;
    });
  }
  bindFilter();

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
