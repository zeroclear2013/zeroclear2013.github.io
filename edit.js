/* 网页编辑器：直接把页面文字改了，提交回 GitHub */
(function () {
  'use strict';

  var OWNER = 'zeroclear2013';
  var REPO = 'zeroclear2013.github.io';
  var BRANCH = 'main';
  var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/';

  var $ = function (id) { return document.getElementById(id); };
  var frame = $('edit-frame');
  var statusBox = $('status');
  var pageSel = $('page');
  var tokenInput = $('token');
  var current = '';

  function say(msg, kind) {
    statusBox.textContent = msg;
    statusBox.dataset.kind = kind || 'info';
  }

  /* 只有我能用：令牌验过才放出编辑区 */
  var privateBox = $('private');

  function unlock() {
    var t = tokenInput.value.trim();
    if (!t) { privateBox.hidden = true; return; }
    fetch('https://api.github.com/repos/' + OWNER + '/' + REPO, {
      headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json' }
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (repo) {
        var allowed = !!(repo && repo.permissions && repo.permissions.push);
        privateBox.hidden = !allowed;
        if (allowed) say('身份认过了，选一页开始改', 'ok');
        else say('这把令牌不能写这个仓库，编辑区先收着', 'err');
      })
      .catch(function () {
        privateBox.hidden = true;
        say('连不上 GitHub，验不了身份', 'err');
      });
  }

  try { tokenInput.value = localStorage.getItem('zero-gh-token') || ''; } catch (e) {}
  $('save-token').addEventListener('click', function () {
    try { localStorage.setItem('zero-gh-token', tokenInput.value.trim()); } catch (e) {}
    say('令牌记住了', 'ok');
    unlock();
  });
  $('clear-token').addEventListener('click', function () {
    tokenInput.value = '';
    try { localStorage.removeItem('zero-gh-token'); } catch (e) {}
    privateBox.hidden = true;
    say('令牌清掉了，重新填一把新的', 'ok');
  });
  tokenInput.addEventListener('change', function () {
    try { localStorage.setItem('zero-gh-token', tokenInput.value.trim()); } catch (e) {}
    unlock();
  });
  unlock();

  /* 页面清单 */
  var fixed = [
    ['index.html', '首页'],
    ['about.html', '关于'],
    ['slubrunner.html', '作品 SlubRunner'],
    ['archive.html', '归档'],
    ['guestbook.html', '留言板'],
    ['404.html', '404 页']
  ];

  function fillPages(posts) {
    pageSel.innerHTML = '';
    fixed.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p[0];
      o.textContent = p[1];
      pageSel.appendChild(o);
    });
    (posts || []).forEach(function (p) {
      var o = document.createElement('option');
      o.value = 'posts/' + p.slug + '.html';
      o.textContent = '文章：' + p.title;
      pageSel.appendChild(o);
    });
  }
  fillPages([]);
  fetch('posts.json?t=' + Date.now())
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(fillPages)
    .catch(function () {});

  /* 载入：脚本不执行，样式照常，整篇可编辑 */
  function load(path) {
    current = path;
    say('正在载入 ' + path + '…');
    return fetch(path + '?t=' + Date.now())
      .then(function (r) {
        if (!r.ok) throw new Error('读不到这页');
        return r.text();
      })
      .then(function (html) {
        var dir = path.indexOf('/') >= 0 ? path.slice(0, path.lastIndexOf('/') + 1) : '';
        var base = dir ? '<base href="' + dir + '">' : '';
        html = html.replace(/<head([^>]*)>/i, '<head$1>' + base);
        return new Promise(function (resolve) {
          frame.onload = function () {
            frame.onload = null;
            try {
              var doc = frame.contentDocument;
              doc.designMode = 'on';
              say('可以直接点进去改了，改完点保存', 'ok');
            } catch (e) {
              say('编辑区打不开：' + e.message, 'err');
            }
            resolve(true);
          };
          frame.srcdoc = html;
        });
      })
      .catch(function (e) { say(e.message, 'err'); return false; });
  }

  $('load').addEventListener('click', function () { load(pageSel.value); });
  $('reload').addEventListener('click', function () {
    if (current) load(current);
  });

  function exec(cmd, val) {
    try {
      var doc = frame.contentDocument;
      doc.execCommand(cmd, false, val || null);
    } catch (e) { say('这一步没生效，先点一下要改的文字', 'err'); }
  }
  $('bold').addEventListener('click', function () { exec('bold'); });
  $('plain').addEventListener('click', function () { exec('removeFormat'); });
  $('link').addEventListener('click', function () {
    var url = window.prompt('链接地址，例如 posts/prefix-sum.html 或 https://…');
    if (url) exec('createLink', url);
  });

  /* 取出改完的 HTML，去掉编辑器自己加的东西 */
  function serialize() {
    var doc = frame.contentDocument;
    if (!doc) throw new Error('还没载入页面');
    var clone = doc.documentElement.cloneNode(true);
    clone.querySelectorAll('base').forEach(function (b) { b.remove(); });
    clone.querySelectorAll('[contenteditable]').forEach(function (n) { n.removeAttribute('contenteditable'); });
    clone.querySelectorAll('[_moz_dirty]').forEach(function (n) { n.removeAttribute('_moz_dirty'); });
    return '<!doctype html>\n' + clone.outerHTML + '\n';
  }

  function b64encode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i += 8192) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    }
    return btoa(bin);
  }

  function req(path, method, body) {
    return fetch(API + path + (method === 'GET' ? '?ref=' + BRANCH : ''), {
      method: method,
      headers: {
        Authorization: 'Bearer ' + tokenInput.value.trim(),
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 404) return null;
      return r.json().then(function (d) {
        if (r.status === 401) throw new Error('这把令牌失效了，点清除换一把新的');
        if (r.status === 403) throw new Error('令牌权限不够，要能读写这个仓库的 Contents');
        if (!r.ok) throw new Error(d.message || ('HTTP ' + r.status));
        return d;
      });
    });
  }

  $('save').addEventListener('click', function () {
    if (!current) { say('先载入一页', 'err'); return; }
    if (!tokenInput.value.trim()) { say('先填令牌', 'err'); return; }
    var btn = this;
    var html;
    try { html = serialize(); } catch (e) { say(e.message, 'err'); return; }
    btn.disabled = true;
    say('正在保存…');
    req(current, 'GET')
      .then(function (info) {
        var body = { message: '编辑 ' + current, branch: BRANCH, content: b64encode(html) };
        if (info && info.sha) body.sha = info.sha;
        return req(current, 'PUT', body);
      })
      .then(function () {
        say('保存好了，半分钟后刷新 https://' + OWNER + '.github.io/' + current, 'ok');
        btn.disabled = false;
      })
      .catch(function (e) {
        say('保存失败：' + e.message, 'err');
        btn.disabled = false;
      });
  });

  /* 自检：edit.html?selftest=1 走一遍载入和取出，不动线上 */
  if (new URLSearchParams(location.search).get('selftest') === '1') {
    load('about.html').then(function (ok) {
      if (!ok) return;
      var out = serialize();
      var checks = {
        loaded: out.indexOf('关于') >= 0,
        doctype: out.slice(0, 15).toLowerCase().indexOf('<!doctype') === 0,
        noBase: out.indexOf('<base') < 0,
        noEditable: out.indexOf('contenteditable') < 0,
        keepsCss: out.indexOf('style.css') >= 0,
        length: out.length
      };
      say('自检 ' + JSON.stringify(checks), checks.loaded && checks.doctype && checks.noBase ? 'ok' : 'err');
    });
  }
})();