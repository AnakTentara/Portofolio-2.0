(function () {
  const loginView = document.getElementById('login-view');
  const dashView = document.getElementById('dash-view');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const passcodeInput = document.getElementById('passcode-input');
  const toastEl = document.getElementById('toast');

  let favoriteApps = [];
  let deviceAppsCatalog = [];

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Error ${res.status}`);
    }
    return data;
  }

  function formatRupiah(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 MB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function renderFavoriteChips() {
    const container = document.getElementById('fav-apps-list');
    container.innerHTML = '';
    const nameMap = {};
    for (const app of deviceAppsCatalog) {
      nameMap[app.packageName] = app.appName;
    }

    for (const pkg of favoriteApps) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'app-chip';
      chip.textContent = `${nameMap[pkg] || pkg} ×`;
      chip.title = pkg;
      chip.addEventListener('click', () => {
        favoriteApps = favoriteApps.filter((p) => p !== pkg);
        renderFavoriteChips();
        renderDeviceApps();
      });
      container.appendChild(chip);
    }
  }

  function renderDeviceApps() {
    const box = document.getElementById('device-apps-list');
    box.innerHTML = '';
    if (!deviceAppsCatalog.length) {
      const p = document.createElement('span');
      p.className = 'muted small';
      p.textContent = 'Buka aplikasi E-Haikal\'s! di HP sekali untuk mengirim daftar app terpasang ke sini.';
      box.appendChild(p);
      return;
    }
    for (const app of deviceAppsCatalog) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = favoriteApps.includes(app.packageName);
      btn.className = 'device-app-item' + (active ? ' active' : '');
      btn.textContent = `${active ? '✓ ' : '+ '}${app.appName}`;
      btn.title = app.packageName;
      btn.addEventListener('click', () => {
        if (favoriteApps.includes(app.packageName)) {
          favoriteApps = favoriteApps.filter((p) => p !== app.packageName);
        } else {
          favoriteApps = [...favoriteApps, app.packageName];
        }
        renderFavoriteChips();
        renderDeviceApps();
      });
      box.appendChild(btn);
    }
  }

  function renderOverview(data) {
    const cfg = data.config || {};
    document.getElementById('weather-city').value = cfg.weatherCity || 'Muara Enim';
    document.getElementById('weather-lat').value = cfg.weatherLat ?? -3.6667;
    document.getElementById('weather-lon').value = cfg.weatherLon ?? 103.75;
    document.getElementById('app-theme-dark').checked = cfg.appThemeDark !== false;
    document.getElementById('spotify-client-id').value = cfg.spotifyClientId || '';

    favoriteApps = Array.isArray(cfg.favoriteApps) ? cfg.favoriteApps : [];
    deviceAppsCatalog = Array.isArray(data.deviceAppsCatalog) ? data.deviceAppsCatalog : [];
    renderFavoriteChips();
    renderDeviceApps();

    const socialByPlat = {};
    for (const s of data.social || []) socialByPlat[s.platform] = s;
    document.getElementById('tt-handle').value = socialByPlat.tiktok?.handle || cfg.socialTiktok || '@shakaru25';
    document.getElementById('tt-count').value = socialByPlat.tiktok?.followers ?? 0;
    document.getElementById('ig-handle').value = socialByPlat.instagram?.handle || cfg.socialInstagram || '@haikal_mabrur';
    document.getElementById('ig-count').value = socialByPlat.instagram?.followers ?? 0;
    document.getElementById('yt-handle').value = socialByPlat.youtube?.handle || cfg.socialYoutube || '@AnakTentaraIDN';
    document.getElementById('yt-count').value = socialByPlat.youtube?.followers ?? 0;

    // Monitor
    const mon = data.monitor || {};
    const pill = document.getElementById('web-status-pill');
    pill.textContent = mon.isUp ? `ONLINE • ${mon.statusCode || 200}` : 'OFFLINE';
    pill.className = 'pill ' + (mon.isUp ? 'pill-emerald' : 'pill-rose');
    document.getElementById('web-latency').textContent = `${mon.latencyMs || 0} ms`;
    document.getElementById('web-views').textContent = String(mon.totalViews || 0);

    // APK info
    const apk = data.apk || {};
    const dlBtn = document.getElementById('apk-download-btn');
    if (apk.available) {
      document.getElementById('apk-sub').textContent =
        `Versi ${apk.versionName} (build ${apk.versionCode}) • ${formatBytes(apk.sizeBytes)} • Siap install langsung di Android`;
      document.getElementById('apk-hash').textContent = `SHA-256: ${apk.sha256}`;
      dlBtn.classList.remove('hidden');
      dlBtn.setAttribute('download', apk.fileName || 'E-Haikals.apk');
    } else {
      document.getElementById('apk-sub').textContent = 'Belum ada file APK yang dipublish di backend/releases.';
      document.getElementById('apk-hash').textContent = '';
      dlBtn.classList.add('hidden');
    }

    // Goals
    const goalsList = document.getElementById('goals-list');
    goalsList.innerHTML = '';
    for (const g of data.goals || []) {
      const row = document.createElement('div');
      row.className = 'mini-row';
      const label = document.createElement('span');
      label.textContent = `${g.title} — ${formatRupiah(g.current_amount)} / ${formatRupiah(g.target_amount)}`;
      const del = document.createElement('button');
      del.className = 'mini-del';
      del.textContent = 'Hapus';
      del.addEventListener('click', async () => {
        await api(`/api/dash/finance/goal/${encodeURIComponent(g.id)}`, { method: 'DELETE' });
        await loadDashboard();
        showToast('Target tabungan dihapus.');
      });
      row.append(label, del);
      goalsList.appendChild(row);
    }

    // Debts
    const debtsList = document.getElementById('debts-list');
    debtsList.innerHTML = '';
    for (const d of data.debts || []) {
      const row = document.createElement('div');
      row.className = 'mini-row';
      const dir = d.direction === 'i_owe' ? 'Self Minjem' : 'Orang Minjem';
      const label = document.createElement('span');
      label.textContent = `[${dir}] ${d.person_name} — ${formatRupiah(d.amount - d.paid_amount)}${d.settled ? ' (Lunas)' : ''}`;
      const del = document.createElement('button');
      del.className = 'mini-del';
      del.textContent = 'Hapus';
      del.addEventListener('click', async () => {
        await api(`/api/dash/finance/debt/${encodeURIComponent(d.id)}`, { method: 'DELETE' });
        await loadDashboard();
        showToast('Catatan hutang/piutang dihapus.');
      });
      row.append(label, del);
      debtsList.appendChild(row);
    }
  }


  function renderHaikaruGateway(data) {
    const pill = document.getElementById('haikaru-status-pill');
    const statusText = document.getElementById('haikaru-status-text');
    const pairingText = document.getElementById('haikaru-pairing-text');
    const pairingBox = document.getElementById('haikaru-pairing-box');
    const code = document.getElementById('haikaru-pairing-code');
    const connected = data?.connected === true;
    pill.textContent = connected ? 'CONNECTED' : (data?.status || 'OFFLINE').toUpperCase();
    pill.className = `pill ${connected ? 'pill-emerald' : 'pill-rose'}`;
    statusText.textContent = connected ? 'WhatsApp siap' : (data?.message || 'Belum terhubung');
    pairingText.textContent = connected ? 'Tersembunyi' : (data?.pairingCode || 'Menunggu pairing');
    pairingBox.classList.toggle('hidden', connected);
    code.textContent = data?.pairingCode || '-';
  }

  async function loadHaikaruGateway() {
    try {
      const data = await api('/api/dash/haikaru/status');
      renderHaikaruGateway(data);
    } catch (err) {
      renderHaikaruGateway({ connected: false, status: 'offline', message: err.message });
    }
  }

  function fmtWib(iso) {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB';
    } catch {
      return iso;
    }
  }

  function renderAiPool(pool, rust) {
    const rustPill = document.getElementById('rust-status-pill');
    if (rustPill) {
      const ok = rust && rust.ok;
      rustPill.textContent = ok ? `Rust Engine: ONLINE (${rust.ptDate})` : 'Rust Engine: FALLBACK';
      rustPill.className = 'pill ' + (ok ? 'pill-emerald' : 'pill-amber');
    }
    if (!pool) return;
    document.getElementById('ai-active-keys').textContent = `${pool.activeKeys} / ${pool.totalKeys}`;
    document.getElementById('ai-rpd-remaining').textContent = `${pool.totalRpdRemaining} / ${pool.totalRpdLimit}`;
    document.getElementById('ai-reset-time').textContent = fmtWib(pool.nextResetIso);

    const tbody = document.getElementById('ai-keys-tbody');
    tbody.innerHTML = '';
    if (!pool.keys || !pool.keys.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.className = 'muted small';
      td.textContent = 'Belum ada API Key Gemini Helium. Tambahkan 1 atau bulk import di atas.';
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      for (const k of pool.keys) {
        const tr = document.createElement('tr');

        const tdLabel = document.createElement('td');
        tdLabel.innerHTML = '';
        const strong = document.createElement('strong');
        strong.textContent = k.label;
        const br = document.createElement('br');
        const code = document.createElement('code');
        code.className = 'muted small';
        code.textContent = k.maskedKey;
        tdLabel.append(strong, br, code);
        if (k.lastError) {
          const errDiv = document.createElement('div');
          errDiv.className = 'error-text';
          errDiv.style.fontSize = '10px';
          errDiv.style.maxWidth = '200px';
          errDiv.style.overflow = 'hidden';
          errDiv.style.textOverflow = 'ellipsis';
          errDiv.textContent = k.lastError;
          tdLabel.appendChild(errDiv);
        }

        const tdStatus = document.createElement('td');
        const pill = document.createElement('span');
        pill.textContent = k.status;
        pill.className = 'pill ' + (
          k.status === 'ACTIVE' ? 'pill-emerald' :
          k.status === 'EXHAUSTED_RPD' || k.status === 'INVALID_AUTH' ? 'pill-rose' :
          k.status === 'DISABLED' ? '' : 'pill-amber'
        );
        tdStatus.appendChild(pill);

        const mkGauge = (used, limit, labelText) => {
          const td = document.createElement('td');
          const txt = document.createElement('div');
          txt.style.fontFamily = "'JetBrains Mono', monospace";
          txt.style.fontSize = '11px';
          txt.textContent = labelText;
          const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
          const bar = document.createElement('div');
          bar.className = 'ai-gauge' + (pct >= 100 ? ' full' : pct >= 70 ? ' warn' : '');
          const fill = document.createElement('span');
          fill.style.width = `${pct}%`;
          bar.appendChild(fill);
          td.append(txt, bar);
          return td;
        };

        const tdRpm = mkGauge(k.rpmUsed, k.rpmLimit, `${k.rpmUsed}/${k.rpmLimit}`);
        const tdTpm = mkGauge(k.tpmUsed, k.tpmLimit, `${Math.round(k.tpmUsed / 1000)}k/${Math.round(k.tpmLimit / 1000)}k`);
        const tdRpd = mkGauge(k.rpdUsed, k.rpdLimit, `${k.rpdUsed}/${k.rpdLimit}`);

        const tdAct = document.createElement('td');
        const wrap = document.createElement('div');
        wrap.className = 'topbar-actions';

        const btnTest = document.createElement('button');
        btnTest.type = 'button';
        btnTest.className = 'btn btn-ghost btn-sm';
        btnTest.textContent = 'Test';
        btnTest.addEventListener('click', async () => {
          btnTest.disabled = true;
          btnTest.textContent = '...';
          try {
            const res = await api(`/api/dash/ai-keys/${encodeURIComponent(k.id)}/test`, { method: 'POST' });
            showToast(`OK (${res.latencyMs}ms): ${res.reply || 'pong'}`);
          } catch (e) {
            showToast(`Gagal: ${e.message}`);
          } finally {
            await loadAiPool();
          }
        });

        const btnToggle = document.createElement('button');
        btnToggle.type = 'button';
        btnToggle.className = 'btn btn-ghost btn-sm';
        btnToggle.textContent = k.enabled ? 'Jeda' : 'Aktifkan';
        btnToggle.addEventListener('click', async () => {
          await api(`/api/dash/ai-keys/${encodeURIComponent(k.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ enabled: !k.enabled, resetError: !k.enabled }),
          });
          await loadAiPool();
          showToast(k.enabled ? 'Key dijeda.' : 'Key diaktifkan kembali.');
        });

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'btn btn-danger-ghost btn-sm';
        btnDel.textContent = 'Hapus';
        btnDel.addEventListener('click', async () => {
          await api(`/api/dash/ai-keys/${encodeURIComponent(k.id)}`, { method: 'DELETE' });
          await loadAiPool();
          showToast('Key dihapus.');
        });

        wrap.append(btnTest, btnToggle, btnDel);
        tdAct.appendChild(wrap);
        tr.append(tdLabel, tdStatus, tdRpm, tdTpm, tdRpd, tdAct);
        tbody.appendChild(tr);
      }
    }

    const ledgerBox = document.getElementById('ai-ledger-list');
    ledgerBox.innerHTML = '';
    if (!pool.ledger || !pool.ledger.length) {
      const span = document.createElement('span');
      span.className = 'muted small';
      span.textContent = 'Belum ada log panggilan Gemini Helium.';
      ledgerBox.appendChild(span);
    } else {
      for (const l of pool.ledger) {
        const row = document.createElement('div');
        row.className = 'mini-row';
        const left = document.createElement('span');
        left.textContent = `[${l.task_type}] ${l.key_label || l.masked_key || 'key'} • ${l.total_tokens} tok • ${l.latency_ms}ms`;
        const right = document.createElement('span');
        right.className = 'pill ' + (l.http_status === 200 ? 'pill-emerald' : 'pill-rose');
        right.textContent = l.http_status === 200 ? '200' : (l.error_code || String(l.http_status));
        row.append(left, right);
        ledgerBox.appendChild(row);
      }
    }
  }

  async function loadAiPool() {
    try {
      const res = await api('/api/dash/ai-keys');
      renderAiPool(res.data, res.rustEngine);
    } catch (e) {
      console.warn('loadAiPool:', e.message);
    }
  }

  async function loadDashboard() {
    const res = await api('/api/dash/overview');
    renderOverview(res.data);
    await loadAiPool();
    await loadHaikaruGateway();
  }

  async function initSession() {
    try {
      const session = await api('/api/dash/session');
      if (session.authenticated) {
        loginView.classList.add('hidden');
        dashView.classList.remove('hidden');
        await loadDashboard();
      } else {
        dashView.classList.add('hidden');
        loginView.classList.remove('hidden');
      }
    } catch {
      dashView.classList.add('hidden');
      loginView.classList.remove('hidden');
    }
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    try {
      await api('/api/dash/login', {
        method: 'POST',
        body: JSON.stringify({ passcode: passcodeInput.value }),
      });
      passcodeInput.value = '';
      await initSession();
    } catch (err) {
      loginError.textContent = err.message;
      loginError.classList.remove('hidden');
    }
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await api('/api/dash/logout', { method: 'POST' });
    await initSession();
  });

  document.getElementById('refresh-btn').addEventListener('click', async () => {
    await loadDashboard();
    showToast('Dashboard diperbarui.');
  });

  document.getElementById('weather-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api('/api/dash/config', {
      method: 'POST',
      body: JSON.stringify({
        weatherCity: document.getElementById('weather-city').value,
        weatherLat: Number(document.getElementById('weather-lat').value),
        weatherLon: Number(document.getElementById('weather-lon').value),
        autoGeocode: document.getElementById('auto-geocode').checked,
        appThemeDark: document.getElementById('app-theme-dark').checked,
      }),
    });
    await loadDashboard();
    showToast('Pengaturan cuaca & tema disimpan!');
  });

  document.getElementById('social-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api('/api/dash/social', {
      method: 'POST',
      body: JSON.stringify({
        items: [
          {
            platform: 'tiktok',
            handle: document.getElementById('tt-handle').value,
            followers: Number(document.getElementById('tt-count').value || 0),
          },
          {
            platform: 'instagram',
            handle: document.getElementById('ig-handle').value,
            followers: Number(document.getElementById('ig-count').value || 0),
          },
          {
            platform: 'youtube',
            handle: document.getElementById('yt-handle').value,
            followers: Number(document.getElementById('yt-count').value || 0),
          },
        ],
      }),
    });
    await loadDashboard();
    showToast('Data sosmed tersimpan!');
  });

  document.getElementById('social-lookup-btn').addEventListener('click', async () => {
    const tt = encodeURIComponent(document.getElementById('tt-handle').value);
    const ig = encodeURIComponent(document.getElementById('ig-handle').value);
    const yt = encodeURIComponent(document.getElementById('yt-handle').value);
    await api(`/api/social/stats?refresh=1&tiktok=${tt}&instagram=${ig}&youtube=${yt}`);
    await loadDashboard();
    showToast('Lookup sosmed live selesai!');
  });

  document.getElementById('spotify-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api('/api/dash/config', {
      method: 'POST',
      body: JSON.stringify({
        spotifyClientId: document.getElementById('spotify-client-id').value,
      }),
    });
    showToast('Spotify Client ID disimpan!');
  });

  document.getElementById('add-pkg-btn').addEventListener('click', () => {
    const input = document.getElementById('custom-pkg-input');
    const pkg = input.value.trim();
    if (!pkg || favoriteApps.includes(pkg)) return;
    favoriteApps = [...favoriteApps, pkg];
    input.value = '';
    renderFavoriteChips();
    renderDeviceApps();
  });

  document.getElementById('save-apps-btn').addEventListener('click', async () => {
    await api('/api/dash/config', {
      method: 'POST',
      body: JSON.stringify({ favoriteApps }),
    });
    showToast('Shortcut apps favorit disimpan!');
  });

  document.getElementById('goal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api('/api/dash/finance/goal', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('goal-title').value,
        targetAmount: Number(document.getElementById('goal-target').value),
      }),
    });
    document.getElementById('goal-title').value = '';
    document.getElementById('goal-target').value = '';
    await loadDashboard();
    showToast('Target tabungan ditambahkan!');
  });

  document.getElementById('debt-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api('/api/dash/finance/debt', {
      method: 'POST',
      body: JSON.stringify({
        personName: document.getElementById('debt-person').value,
        direction: document.getElementById('debt-dir').value,
        amount: Number(document.getElementById('debt-amount').value),
      }),
    });
    document.getElementById('debt-person').value = '';
    document.getElementById('debt-amount').value = '';
    await loadDashboard();
    showToast('Catatan hutang/piutang ditambahkan!');
  });

  document.getElementById('haikaru-refresh-btn')?.addEventListener('click', loadHaikaruGateway);
  document.getElementById('haikaru-pair-btn')?.addEventListener('click', async () => {
    try {
      const number = document.getElementById('haikaru-phone-input').value.trim();
      const data = await api('/api/dash/haikaru/pairing-code', { method: 'POST', body: JSON.stringify({ number }) });
      renderHaikaruGateway({ connected: false, status: 'pairing', pairingCode: data.code || data.pairingCode || '' });
      showToast('Kode pairing diminta dari gateway.');
    } catch (err) { showToast(err.message); }
  });

  document.getElementById('ai-refresh-btn')?.addEventListener('click', async () => {
    await loadAiPool();
    showToast('Status pool AI diperbarui.');
  });

  document.getElementById('ai-key-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const labelEl = document.getElementById('ai-key-label');
    const secEl = document.getElementById('ai-key-secret');
    try {
      await api('/api/dash/ai-keys', {
        method: 'POST',
        body: JSON.stringify({ label: labelEl.value.trim(), apiKey: secEl.value.trim() }),
      });
      labelEl.value = '';
      secEl.value = '';
      await loadAiPool();
      showToast('API Key terenkripsi & masuk ke pool!');
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById('ai-bulk-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bulkEl = document.getElementById('ai-bulk-text');
    try {
      const res = await api('/api/dash/ai-keys/bulk', {
        method: 'POST',
        body: JSON.stringify({ keysText: bulkEl.value }),
      });
      bulkEl.value = '';
      await loadAiPool();
      showToast(`${res.added} API Key berhasil diimport!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  initSession();
})();
