/* 发帖台：填标题和正文，直接提交到 GitHub，不用改代码。 */
(function () {
  'use strict';

  var OWNER = 'zeroclear2013';
  var REPO = 'zeroclear2013.github.io';
  var BRANCH = 'main';
  var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/';

  var $ = function (id) { return document.getElementById(id); };
  var statusBox = $('status');

  function say(msg, kind) {
    statusBox.textContent = msg;
    statusBox.dataset.kind = kind || 'info';
  }

  /* ---------- 令牌 ---------- */
  var tokenInput = $('token');
  try { tokenInput.value = localStorage.getItem('zero-gh-token') || ''; } catch (e) {}

  $('save-token').addEventListener('click', function () {
    try { localStorage.setItem('zero-gh-token', tokenInput.value.trim()); } catch (e) {}
    say('令牌已存在这台电脑的浏览器里', 'ok');
    unlock();
  });

  $('clear-token').addEventListener('click', function () {
    tokenInput.value = '';
    try { localStorage.removeItem('zero-gh-token'); } catch (e) {}
    var box = document.getElementById('private');
    if (box) box.hidden = true;
    say('令牌已清除', 'ok');
  });

  function token() {
    var t = tokenInput.value.trim();
    if (!t) { say('先填令牌。上面有申请入口。', 'err'); return null; }
    return t;
  }

  /* ---------- Markdown ---------- */
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function inline(s) {
    var out = esc(s);
    out = out.replace(/`([^`]+)`/g, function (_, c) { return '<code>' + c + '</code>'; });
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, text, href) {
      if (/^(https?:|\/|#|\.{1,2}\/)/i.test(href)) {
        return '<a href="' + href + '">' + text + '</a>';
      }
      return text;
    });
    return out;
  }

  function mdToHtml(md) {
    var lines = md.replace(/\r\n/g, '\n').split('\n');
    var html = [];
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];

      if (/^```/.test(line)) {
        var buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        html.push('<pre>' + esc(buf.join('\n')) + '</pre>');
        continue;
      }

      var h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        var level = Math.min(4, Math.max(2, h[1].length));
        html.push('<h' + level + '>' + inline(h[2].trim()) + '</h' + level + '>');
        i++;
        continue;
      }

      if (/^\s*[-*]\s+/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          items.push('<li>' + inline(lines[i].replace(/^\s*[-*]\s+/, '')) + '</li>');
          i++;
        }
        html.push('<ul>' + items.join('') + '</ul>');
        continue;
      }

      if (/^\s*\d+\.\s+/.test(line)) {
        var nums = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          nums.push('<li>' + inline(lines[i].replace(/^\s*\d+\.\s+/, '')) + '</li>');
          i++;
        }
        html.push('<ol>' + nums.join('') + '</ol>');
        continue;
      }

      if (/^>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quote.push(inline(lines[i].replace(/^>\s?/, '')));
          i++;
        }
        html.push('<blockquote>' + quote.join('<br>') + '</blockquote>');
        continue;
      }

      if (!line.trim()) { i++; continue; }

      var para = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|\s*[-*]\s|\s*\d+\.\s|>)/.test(lines[i])) {
        para.push(lines[i]);
        i++;
      }
      html.push('<p>' + inline(para.join(' ')) + '</p>');
    }

    return html.join('\n\n    ');
  }

  /* ---------- 页面模板 ---------- */
  function buildPage(title, bodyHtml) {
    return '<!doctype html>\n' +
'<html lang="zh-CN">\n' +
'<head>\n' +
'<meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
'<title>' + esc(title) + ' · ZERO</title>\n' +
'<link rel="icon" href="../assets/avatar.png">\n' +
'<link rel="stylesheet" href="../style.css">\n' +
'</head>\n' +
'<body>\n\n' +
'<div class="progress" aria-hidden="true"></div>\n\n' +
'<header class="masthead">\n' +
'  <div class="masthead-inner">\n' +
'    <a class="mark" href="../index.html"><img class="avatar" src="../assets/avatar.png" alt="ZERO">ZERO</a>\n' +
'    <nav>\n' +
'      <a href="../index.html">首页</a>\n' +
'      <a href="../slubrunner.html">作品</a>\n' +
'      <a href="../archive.html">归档</a>\n' +
'      <a href="../guestbook.html">留言</a>\n' +
'      <a href="../about.html">关于</a>\n' +
'      <button class="theme-toggle" type="button" aria-label="切换深浅色">☾</button>\n' +
'    </nav>\n' +
'  </div>\n' +
'</header>\n\n' +
'<div class="layout">\n' +
'  <article>\n' +
'    <header>\n' +
'      <h1>' + esc(title) + '</h1>\n' +
'    </header>\n\n' +
'    <details class="toc-inline">\n' +
'      <summary>目录</summary>\n' +
'      <ul class="toc-list"></ul>\n' +
'    </details>\n\n' +
'    ' + bodyHtml + '\n\n' +
'    <nav class="post-nav" hidden></nav>\n\n' +
'    <section class="comments">\n' +
'      <h2>讨论</h2>\n' +
'      <script src="https://giscus.app/client.js"\n' +
'        data-repo="' + OWNER + '/' + REPO + '"\n' +
'        data-repo-id="R_kgDOPyydsg"\n' +
'        data-category="Announcements"\n' +
'        data-category-id="DIC_kwDOPyydss4DMc5c"\n' +
'        data-mapping="pathname"\n' +
'        data-strict="0"\n' +
'        data-reactions-enabled="1"\n' +
'        data-emit-metadata="0"\n' +
'        data-input-position="top"\n' +
'        data-theme="preferred_color_scheme"\n' +
'        data-lang="zh-CN"\n' +
'        data-loading="lazy"\n' +
'        crossorigin="anonymous"\n' +
'        async><\/script>\n' +
'    </section>\n\n' +
'    <div class="back"><a href="../index.html">← 回首页</a></div>\n' +
'  </article>\n\n' +
'  <aside class="toc-side">\n' +
'    <div class="toc-sticky">\n' +
'      <p class="toc-title">目 录</p>\n' +
'      <ul class="toc-list"></ul>\n' +
'    </div>\n' +
'  </aside>\n' +
'</div>\n\n' +
'<div class="wrap">\n' +
'  <footer>\n' +
'    <span>© 2026 ZERO</span>\n' +
'  </footer>\n' +
'</div>\n\n' +
'<button class="to-top" type="button" aria-label="回到顶部">↑</button>\n' +
'<script src="../site.js"><\/script>\n' +
'</body>\n' +
'</html>\n';
  }

  /* ---------- GitHub 接口 ---------- */
  function b64encode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i += 8192) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    }
    return btoa(bin);
  }

  function b64decode(b64) {
    var bin = atob(b64.replace(/\n/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function req(path, opts) {
    opts = opts || {};
    return fetch(API + path + (opts.get ? '?ref=' + BRANCH : ''), {
      method: opts.method || 'GET',
      headers: {
        Authorization: 'Bearer ' + token(),
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      if (r.status === 404) return null;
      return r.json().then(function (data) {
        if (r.status === 401) throw new Error('这把令牌失效了，点清除换一把新的');
        if (r.status === 403) throw new Error('令牌权限不够，要能读写这个仓库的 Contents');
        if (!r.ok) throw new Error(data.message || ('HTTP ' + r.status));
        return data;
      });
    });
  }

  function readFile(path) { return req(path, { get: true }); }

  function writeFile(path, text, sha, message) {
    var body = { message: message, content: b64encode(text), branch: BRANCH };
    if (sha) body.sha = sha;
    return req(path, { method: 'PUT', body: body });
  }

  function removeFile(path, sha, message) {
    return req(path, { method: 'DELETE', body: { message: message, sha: sha, branch: BRANCH } });
  }

  function readManifest() {
    return readFile('posts.json').then(function (file) {
      if (!file) return { sha: null, list: [] };
      return { sha: file.sha, list: JSON.parse(b64decode(file.content)) };
    });
  }

  /* ---------- 搜索索引与 RSS ---------- */
  function plainText(md) {
    return md
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/[`>*_]/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^\s*[-+]\s+/gm, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildFeed(list, index) {
    var site = 'https://' + OWNER + '.github.io';
    var now = new Date().toUTCString();
    var items = list.map(function (p) {
      var url = site + '/posts/' + p.slug + '.html';
      var hit = index.find(function (x) { return x.slug === p.slug; });
      var desc = hit ? hit.text.slice(0, 160) : p.title;
      var cats = (p.tags || []).map(function (t) { return '<category>' + esc(t) + '</category>'; }).join('');
      return '    <item>\n' +
        '      <title>' + esc(p.title) + '</title>\n' +
        '      <link>' + url + '</link>\n' +
        '      <guid isPermaLink="true">' + url + '</guid>\n' +
        '      <description>' + esc(desc) + '</description>\n' +
        '      ' + cats + '\n' +
        '    </item>';
    }).join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<rss version="2.0">\n  <channel>\n' +
      '    <title>ZERO · 写点东西</title>\n' +
      '    <link>' + site + '/</link>\n' +
      '    <description>C++、CSP-J、ESP32 和 Godot 的笔记。</description>\n' +
      '    <language>zh-CN</language>\n' +
      '    <lastBuildDate>' + now + '</lastBuildDate>\n' +
      items + '\n  </channel>\n</rss>\n';
  }

  // 发完或删除完，把搜索索引和 RSS 一起刷新
  function syncIndexes(list, entry) {
    var searchSha = null, feedSha = null, index = [];
    return readFile('search.json')
      .then(function (file) {
        if (file) { searchSha = file.sha; index = JSON.parse(b64decode(file.content)); }
        index = index.filter(function (x) { return x.slug !== entry.slug; });
        if (entry.text !== null) {
          index.unshift({ slug: entry.slug, title: entry.title, tags: entry.tags, text: entry.text });
        }
        var order = {};
        list.forEach(function (p, i) { order[p.slug] = i; });
        index.sort(function (a, b) {
          return (order[a.slug] === undefined ? 999 : order[a.slug]) - (order[b.slug] === undefined ? 999 : order[b.slug]);
        });
        return writeFile('search.json', JSON.stringify(index), searchSha, '更新搜索索引：' + entry.slug);
      })
      .then(function () { return readFile('feed.xml'); })
      .then(function (file) {
        if (file) feedSha = file.sha;
        return writeFile('feed.xml', buildFeed(list, index), feedSha, '更新 RSS：' + entry.slug);
      });
  }

  /* ---------- 只有我能用：验过令牌才放出功能区 ---------- */
  var privateBox = $('private');

  function unlock() {
    var t = tokenInput.value.trim();
    if (!t) { if (privateBox) privateBox.hidden = true; return; }
    fetch('https://api.github.com/repos/' + OWNER + '/' + REPO, {
      headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json' }
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (repo) {
        var allowed = !!(repo && repo.permissions && repo.permissions.push);
        if (privateBox) privateBox.hidden = !allowed;
        if (allowed) say('身份认过了，可以发帖', 'ok');
        else say('这把令牌不能写这个仓库，功能区先收着', 'err');
      })
      .catch(function () {
        if (privateBox) privateBox.hidden = true;
        say('连不上 GitHub，验不了身份', 'err');
      });
  }

  /* ---------- 表单 ---------- */
  var titleInput = $('title');
  var slugInput = $('slug');
  var bodyInput = $('body');
  var tagsInput = $('tags');
  var picker = $('picker');

  function parseTags() {
    if (!tagsInput) return [];
    return tagsInput.value.split(/[,，、\s]+/).map(function (t) { return t.trim(); })
      .filter(function (t, i, arr) { return t && arr.indexOf(t) === i; });
  }

  var lastList = [];

  titleInput.addEventListener('blur', function () {
    if (!slugInput.value.trim()) {
      var guess = titleInput.value.trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (guess) slugInput.value = guess;
    }
  });

  function refreshPicker() {
    return fetch('posts.json?t=' + Date.now())
      .then(function (r) { return r.json(); })
      .then(function (list) {
        lastList = list;
        picker.innerHTML = '<option value="">载入已有文章…</option>';
        list.forEach(function (p) {
          var o = document.createElement('option');
          o.value = p.slug;
          o.textContent = p.title;
          picker.appendChild(o);
        });
      })
      .catch(function () { say('读不到文章列表', 'err'); });
  }
  refreshPicker();
  unlock();

  picker.addEventListener('change', function () {
    var slug = picker.value;
    if (!slug) return;
    if (!token()) return;
    say('正在取回 ' + slug + '…');
    readFile('posts/' + slug + '.md').then(function (file) {
      if (!file) { say('这篇没有留底稿，只能改标题后重新发。', 'err'); return; }
      return readFile('posts/' + slug + '.html').then(function (page) {
        var m = page && b64decode(page.content).match(/<h1>([\s\S]*?)<\/h1>/);
        titleInput.value = m ? m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>') : '';
        slugInput.value = slug;
        bodyInput.value = b64decode(file.content);
        var meta = lastList.find(function (p) { return p.slug === slug; });
        if (tagsInput) tagsInput.value = meta && meta.tags ? meta.tags.join('、') : '';
        say('已载入，可以直接改。', 'ok');
      });
    }).catch(function (e) { say('取回失败：' + e.message, 'err'); });
  });

  $('preview').addEventListener('click', function () {
    var title = titleInput.value.trim() || '未命名';
    var html = buildPage(title, mdToHtml(bodyInput.value));
    var frame = $('preview-frame');
    frame.srcdoc = html;
    frame.hidden = false;
    say('下面是预览，还没有提交。');
  });

  $('publish').addEventListener('click', function () {
    if (!token()) return;
    var title = titleInput.value.trim();
    var slug = slugInput.value.trim();
    var md = bodyInput.value;

    if (!title) { say('标题不能空。', 'err'); return; }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) { say('文件名只能用英文小写、数字和短横线。', 'err'); return; }
    if (!md.trim()) { say('正文不能空。', 'err'); return; }

    var btn = this;
    btn.disabled = true;
    say('正在提交…');

    var pageHtml = buildPage(title, mdToHtml(md));
    var manifest;

    readManifest()
      .then(function (m) {
        manifest = m;
        return readFile('posts/' + slug + '.html');
      })
      .then(function (existing) {
        return writeFile('posts/' + slug + '.html', pageHtml, existing && existing.sha, '发布：' + title);
      })
      .then(function () { return readFile('posts/' + slug + '.md'); })
      .then(function (existingMd) {
        return writeFile('posts/' + slug + '.md', md, existingMd && existingMd.sha, '底稿：' + title);
      })
      .then(function () {
        var list = manifest.list.filter(function (p) { return p.slug !== slug; });
        var tags = parseTags();
        list.unshift({ slug: slug, title: title, tags: tags });
        return writeFile('posts.json', JSON.stringify(list, null, 2) + '\n', manifest.sha, '更新列表：' + title)
          .then(function () { return syncIndexes(list, { slug: slug, title: title, tags: tags, text: plainText(md) }); });
      })
      .then(function () {
        say('发布成功。GitHub 大约半分钟后刷新，届时打开 https://' + OWNER + '.github.io/posts/' + slug + '.html', 'ok');
        btn.disabled = false;
        refreshPicker();
      })
      .catch(function (e) {
        say('提交失败：' + e.message, 'err');
        btn.disabled = false;
      });
  });

  $('remove').addEventListener('click', function () {
    if (!token()) return;
    var slug = slugInput.value.trim();
    if (!slug) { say('先填要删的文件名。', 'err'); return; }
    if (!window.confirm('确定删掉 ' + slug + ' 这篇？删了就没了。')) return;

    var btn = this;
    btn.disabled = true;
    say('正在删除…');

    var manifest;
    readManifest()
      .then(function (m) { manifest = m; return readFile('posts/' + slug + '.html'); })
      .then(function (file) { return file ? removeFile('posts/' + slug + '.html', file.sha, '删除：' + slug) : null; })
      .then(function () { return readFile('posts/' + slug + '.md'); })
      .then(function (file) { return file ? removeFile('posts/' + slug + '.md', file.sha, '删除底稿：' + slug) : null; })
      .then(function () {
        var list = manifest.list.filter(function (p) { return p.slug !== slug; });
        return writeFile('posts.json', JSON.stringify(list, null, 2) + '\n', manifest.sha, '更新列表：删除 ' + slug)
          .then(function () { return syncIndexes(list, { slug: slug, title: '', tags: [], text: null }); });
      })
      .then(function () {
        say('已删除。', 'ok');
        btn.disabled = false;
        titleInput.value = ''; slugInput.value = ''; bodyInput.value = '';
        if (tagsInput) tagsInput.value = '';
        refreshPicker();
      })
      .catch(function (e) { say('删除失败：' + e.message, 'err'); btn.disabled = false; });
  });
})();
