(function () {
  'use strict';

  // 公开只读/带口令写入密钥（受数据库行级安全策略保护，不能删别人留言，也读不到口令列）
  var SB_URL = 'https://flhknftzvtjafroazjya.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZsaGtuZnR6dnRqYWZyb2F6anlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1NDc2MjcsImV4cCI6MjExNDEyMzYyN30.5o9DRUT4bCaNGzwoIHwaL36aEHmEvQOnbt9rFSum9Ds';

  var form = document.getElementById('gb-form');
  if (!form) return;

  var nickEl = document.getElementById('gb-nick');
  var passEl = document.getElementById('gb-pass');
  var contentEl = document.getElementById('gb-content');
  var countEl = document.getElementById('gb-count');
  var btnEl = document.getElementById('gb-submit');
  var statusEl = document.getElementById('gb-status');
  var listEl = document.getElementById('gb-list');
  var totalEl = document.getElementById('gb-total');
  var refreshBtn = document.getElementById('gb-refresh');
  var adminBtn = document.getElementById('gb-admin');

  var adminPw = '';
  try { adminPw = sessionStorage.getItem('zero-gb-admin') || ''; } catch (e) {}

  function headers(extra) {
    var h = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  function setStatus(text, isErr) {
    statusEl.textContent = text || '';
    statusEl.className = isErr ? 'gb-status err' : 'gb-status ok';
  }

  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function renderAdminButtons() {
    adminBtn.textContent = adminPw ? '退出管理' : '管理';
    var items = listEl.querySelectorAll('.gb-item');
    for (var i = 0; i < items.length; i++) {
      var id = items[i].getAttribute('data-id');
      var old = items[i].querySelector('.gb-del');
      if (old) old.parentNode.removeChild(old);
      if (adminPw) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'gb-link gb-del';
        b.textContent = '删除';
        b.setAttribute('data-del', id);
        b.addEventListener('click', onDelete);
        items[i].appendChild(b);
      }
    }
  }

  function loadMessages() {
    totalEl.textContent = '留言加载中…';
    return fetch(SB_URL + '/rest/v1/messages?select=id,nickname,content,created_at&order=created_at.desc&limit=100', {
      headers: headers()
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (rows) {
      listEl.textContent = '';
      totalEl.textContent = '共 ' + rows.length + ' 条留言';
      if (!rows.length) {
        var empty = document.createElement('p');
        empty.className = 'empty';
        empty.textContent = '还没有人留言，来写第一条吧';
        listEl.appendChild(empty);
      }
      rows.forEach(function (row) {
        var item = document.createElement('div');
        item.className = 'gb-item';
        item.setAttribute('data-id', String(row.id));

        var head = document.createElement('div');
        head.className = 'gb-head';
        var nick = document.createElement('b');
        nick.className = 'gb-nick';
        nick.textContent = row.nickname;
        var time = document.createElement('span');
        time.className = 'gb-time';
        time.textContent = fmtTime(row.created_at);
        head.appendChild(nick);
        head.appendChild(time);

        var body = document.createElement('p');
        body.className = 'gb-body';
        body.textContent = row.content;

        item.appendChild(head);
        item.appendChild(body);
        listEl.appendChild(item);
      });
      renderAdminButtons();
    }).catch(function () {
      totalEl.textContent = '留言暂时加载失败';
      listEl.textContent = '';
      var err = document.createElement('p');
      err.className = 'empty';
      err.textContent = '连不上留言服务器，过一会儿点「刷新」再试（休眠恢复大约要等半分钟）';
      listEl.appendChild(err);
    });
  }

  function doDelete(msgId, pw) {
    return fetch(SB_URL + '/rest/v1/rpc/delete_message', {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ msg_id: Number(msgId), admin_pass: pw })
    }).then(function (r) {
      if (!r.ok) return false;
      return r.json();
    });
  }

  function onDelete(ev) {
    var btn = ev.currentTarget;
    var id = btn.getAttribute('data-del');
    if (!adminPw || !id) return;
    btn.disabled = true;
    doDelete(id, adminPw).then(function (ok) {
      if (ok) loadMessages();
      else {
        adminPw = '';
        try { sessionStorage.removeItem('zero-gb-admin'); } catch (e) {}
        renderAdminButtons();
        setStatus('管理密码不对，已退出管理模式', true);
      }
    });
  }

  contentEl.addEventListener('input', function () {
    countEl.textContent = contentEl.value.length + ' / 500';
  });

  refreshBtn.addEventListener('click', function () {
    loadMessages();
  });

  adminBtn.addEventListener('click', function () {
    if (adminPw) {
      adminPw = '';
      try { sessionStorage.removeItem('zero-gb-admin'); } catch (e) {}
      renderAdminButtons();
      setStatus('已退出管理模式', false);
      return;
    }
    var input = window.prompt('输入管理员密码（同学不用点这里）');
    if (!input) return;
    adminPw = input;
    try { sessionStorage.setItem('zero-gb-admin', adminPw); } catch (e) {}
    renderAdminButtons();
    setStatus('管理密码会在删除第一条留言时校验', false);
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var nickname = nickEl.value.trim();
    var pass = passEl.value;
    var content = contentEl.value.trim();

    if (!nickname) { setStatus('先填个昵称', true); nickEl.focus(); return; }
    if (nickname.length > 24) { setStatus('昵称太长了，24 个字以内', true); return; }
    if (!content) { setStatus('留言内容还是空的', true); contentEl.focus(); return; }
    if (content.length > 500) { setStatus('留言太长，500 字以内', true); return; }
    if (!pass) { setStatus('填一下口令', true); passEl.focus(); return; }

    btnEl.disabled = true;
    setStatus('正在发送…', false);

    fetch(SB_URL + '/rest/v1/messages', {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({ nickname: nickname, content: content, pass: pass })
    }).then(function (r) {
      btnEl.disabled = false;
      if (r.status === 201 || r.status === 200) {
        contentEl.value = '';
        passEl.value = '';
        countEl.textContent = '0 / 500';
        setStatus('发上去了！', false);
        loadMessages();
        return;
      }
      return r.text().then(function (txt) {
        if (r.status === 401 || r.status === 403) {
          if (/row-level security/i.test(txt)) setStatus('口令不对，换个口令再试试', true);
          else setStatus('被数据库拦住了，检查字数或口令', true);
        } else if (r.status >= 500 || r.status === 502 || r.status === 503 || r.status === 504) {
          setStatus('服务器正在唤醒，过 30 秒再点一次', true);
        } else {
          setStatus('没发出去（HTTP ' + r.status + '），稍后再试', true);
        }
      });
    }).catch(function () {
      btnEl.disabled = false;
      setStatus('网络没连上留言服务器，检查网络后再试', true);
    });
  });

  loadMessages();
})();
