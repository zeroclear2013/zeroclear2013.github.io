/* 网页编辑器：直接把页面文字改了，提交回 GitHub */
(function () {
  'use strict';

  var OWNER = 'zeroclear2013';
  var REPO = 'zeroclear2013.github.io';
  var BRANCH = 'main';
  var SITE = 'https://' + OWNER + '.github.io/';
  var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/';

  var $ = function (id) { return document.getElementById(id); };
  var frame = $('edit-frame');
  var statusBox = $('status');
  var pageSel = $('page');
  var tokenInput = $('token');
  var current = '';
  var dirty = false;
  var unlocked = false;
  var scopeWarn = '';

  function say(msg, kind) {
    statusBox.textContent = msg;
    statusBox.dataset.kind = kind || 'info';
  }

  /* 只有我能用：令牌验过才放出编辑区 */
  var privateBox = $('private');

  function unlock() {
    var t = tokenInput.value.trim();
    if (!t) { privateBox.hidden = true; unlocked = false; return; }
    scopeWarn = '';
    fetch('https://api.github.com/repos/' + OWNER + '/' + REPO, {
      headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json' }
    })
      .then(function (r) {
        if (!r.ok) return null;
        var sc = r.headers.get('x-oauth-scopes');
        if (sc !== null && sc.split(',').map(function (s) { return s.trim(); }).indexOf('repo') < 0) {
          scopeWarn = '这把令牌没勾 repo 权限（只勾了空的），进得来存不了';
        }
        return r.json();
      })
      .then(function (repo) {
        var allowed = !!(repo && repo.permissions && repo.permissions.push) && !scopeWarn;
        privateBox.hidden = !allowed;
        unlocked = allowed;
        if (scopeWarn) {
          say(scopeWarn + '。点清除，去 GitHub 新建时把 repo 那个方框打勾', 'err');
        } else if (allowed) {
          if (!current) load(pageSel.value);
          else if (!dirty) say('身份认过了，直接点字改', 'ok');
        } else {
          say('这把令牌不能写这个仓库，编辑区先收着', 'err');
        }
      })
      .catch(function () {
        privateBox.hidden = true;
        unlocked = false;
        say('连不上 GitHub，验不了身份', 'err');
      });
  }

  try { tokenInput.value = localStorage.getItem('zero-gh-token') || ''; } catch (e) {}
  $('save-token').addEventListener('click', function () {
    try { localStorage.setItem('zero-gh-token', tokenInput.value.trim()); } catch (e) {}
    unlock();
  });
  $('clear-token').addEventListener('click', function () {
    tokenInput.value = '';
    try { localStorage.removeItem('zero-gh-token'); } catch (e) {}
    privateBox.hidden = true;
    unlocked = false;
    say('令牌清掉了，重新填一把新的', 'ok');
  });
  tokenInput.addEventListener('change', function () {
    try { localStorage.setItem('zero-gh-token', tokenInput.value.trim()); } catch (e) {}
    unlock();
  });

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
    dirty = false;
    say('正在载入 ' + path + '…');
    return fetch(path + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('读不到这页');
        return r.text();
      })
      .then(function (html) {
        var dir = path.indexOf('/') >= 0 ? path.slice(0, path.lastIndexOf('/') + 1) : '';
        var base = '<base href="' + (dir || '/') + '">';
        html = html.replace(/<head([^>]*)>/i, '<head$1>' + base);
        return new Promise(function (resolve) {
          frame.onload = function () {
            frame.onload = null;
            try {
              var doc = frame.contentDocument;
              doc.designMode = 'on';
              doc.addEventListener('input', function () {
                dirty = true;
                say('有改动还没存，改完点"保存上线"', 'info');
              });
              say('可以直接点文字改了，改完一定点"保存上线"', 'ok');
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
  pageSel.addEventListener('change', function () {
    if (!unlocked) return;
    if (dirty && !window.confirm('这页有改动还没保存，换页会丢掉。直接换？')) {
      pageSel.value = current;
      return;
    }
    load(pageSel.value);
  });
  $('reload').addEventListener('click', function () {
    if (current) load(current);
  });

  function exec(cmd, val) {
    try {
      var doc = frame.contentDocument;
      doc.execCommand(cmd, false, val || null);
      dirty = true;
    } catch (e) { say('这一步没生效，先点一下要改的文字', 'err'); }
  }
  $('bold').addEventListener('click', function () { exec('bold'); });
  $('plain').addEventListener('click', function () { exec('removeFormat'); });
  $('link').addEventListener('click', function () {
    var url = window.prompt('链接地址，例如 posts/prefix-sum.html 或 https://…');
    if (url) exec('createLink', url);
  });

  /* 取出改完的 HTML，去掉编辑器自己加的东西，把本地预览地址改回站内相对路径 */
  function serialize() {
    var doc = frame.contentDocument;
    if (!doc) throw new Error('还没载入页面');
    var clone = doc.documentElement.cloneNode(true);
    clone.querySelectorAll('base').forEach(function (b) { b.remove(); });
    clone.querySelectorAll('[contenteditable]').forEach(function (n) { n.removeAttribute('contenteditable'); });
    clone.querySelectorAll('[_moz_dirty]').forEach(function (n) { n.removeAttribute('_moz_dirty'); });
    clone.querySelectorAll('[href], [src]').forEach(function (el) {
      ['href', 'src'].forEach(function (attr) {
        var v = el.getAttribute(attr);
        if (!v) return;
        var cleaned = v
          .replace(/^http:\/\/127\.0\.0\.1:\d+\//, '/')
          .replace(/^http:\/\/localhost:\d+\//, '/')
          .replace('https://' + OWNER + '.github.io/', '/');
        if (cleaned !== v) el.setAttribute(attr, cleaned);
      });
    });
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
      if (r.status === 404 && method === 'GET') return null;
      return r.json().then(function (d) {
        if (r.status === 401) throw new Error('这把令牌失效了，点清除换一把新的');
        if (r.status === 403) throw new Error('令牌权限不够，要能读写这个仓库的 Contents');
        if (r.status === 404) throw new Error('GitHub 拒绝写入（HTTP 404），令牌没勾 repo 权限');
        if (!r.ok) throw new Error((d.message || '保存出错') + '（HTTP ' + r.status + '）');
        return d;
      });
    });
  }

  function showViewLink(text, url) {
    statusBox.dataset.kind = 'ok';
    statusBox.textContent = text + ' → ';
    var a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = '点这里看新版';
    statusBox.appendChild(a);
  }

  function waitUntilLive(path, marker, tries) {
    var viewUrl = SITE + path + '?v=' + Date.now();
    say('已存进 GitHub，正在发布到网页（一般要 1 分钟左右），好了这里自动变绿，先别急着刷新…');
    function tick(n) {
      return fetch(viewUrl + '&t=' + n, { cache: 'no-store' })
        .then(function (r) { return r.text(); })
        .then(function (txt) {
          if (txt.indexOf(marker) >= 0) {
            showViewLink('新版已经上线了', viewUrl);
            return true;
          }
          if (n >= 30) {
            showViewLink('提交已进 GitHub，但网页还没刷出来（可能打包慢），过会儿再点', viewUrl);
            return false;
          }
          return new Promise(function (res) {
            setTimeout(function () { res(tick(n + 1)); }, 5000);
          });
        })
        .catch(function () {
          if (n >= 30) { showViewLink('提交已进 GitHub，点这里查看线上', viewUrl); return false; }
          return new Promise(function (res) {
            setTimeout(function () { res(tick(n + 1)); }, 5000);
          });
        });
    }
    return tick(1);
  }

  $('save').addEventListener('click', function () {
    if (scopeWarn) { say(scopeWarn + '，先换令牌再存', 'err'); return; }
    if (!current) { say('先载入一页', 'err'); return; }
    if (!tokenInput.value.trim()) { say('先填令牌', 'err'); return; }
    var btn = this;
    var rawHtml;
    try { rawHtml = serialize(); } catch (e) { say(e.message, 'err'); return; }
    btn.disabled = true;
    say('正在保存…');
    var savedPath = current;
    var marker = 'saved-' + Date.now().toString(36);
    var html = rawHtml.replace('</body>', '<!-- ' + marker + ' -->\n</body>');
    req(savedPath, 'GET')
      .then(function (info) {
        var body = { message: '编辑 ' + savedPath, branch: BRANCH, content: b64encode(html) };
        if (info && info.sha) body.sha = info.sha;
        return req(savedPath, 'PUT', body);
      })
      .then(function (res) {
        btn.disabled = false;
        if (!res || !res.commit || !res.commit.sha) {
          throw new Error('GitHub 没返回提交编号，说明没存上，再点一次试试');
        }
        dirty = false;
        say('已存进 GitHub（提交 ' + res.commit.sha.slice(0, 7) + '），正在发布到网页…', 'ok');
        waitUntilLive(savedPath, marker, 1);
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
      var doc = frame.contentDocument;
      var a = doc.querySelector('article a');
      if (a) a.setAttribute('href', 'http://127.0.0.1:8765/posts/test.html');
      var out = serialize();
      var checks = {
        loaded: out.indexOf('关于') >= 0,
        doctype: out.slice(0, 15).toLowerCase().indexOf('<!doctype') === 0,
        noBase: out.indexOf('<base') < 0,
        noEditable: out.indexOf('contenteditable') < 0,
        keepsCss: out.indexOf('style.css') >= 0,
        stripsLocalhost: out.indexOf('127.0.0.1') < 0
      };
      say('自检 ' + JSON.stringify(checks), checks.loaded && checks.noBase && checks.stripsLocalhost ? 'ok' : 'err');
    });
  } else {
    unlock();
  }
})();
