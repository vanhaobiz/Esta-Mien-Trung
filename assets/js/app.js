/* ==========================================================================
   ESTA LUBRICANT — MIỀN TRUNG | INTERACTIVE APP (Vanilla ES6)
   - Filtering by packaging, segment, category & accent-insensitive Vietnamese search
   - Tabbed official price tables + clickable original sheets
   - Quote cart drawer with exact extra 5% bulk discount (Xô ≥ 5 OR Thùng 4L ≥ 5)
   - One-click Copy & Open Zalo Ms Loan (0901 733 448)
   - Catalogue / Commitment / Price Sheet Lightbox with keyboard arrows
   - Font-size accessibility toggle (A- / A / A+)
   ========================================================================== */

(function () {
  'use strict';

  const D = window.ESTA_DATA;
  const CART_KEY = 'esta_mien_trung_cart_v1';

  const state = {
    packGroup: 'all',     // all | xo | phuy | thung4l | catalogue
    segment: 'all',       // all | xe-tai | o-to | hang-hai | thuy-luc | cong-nghiep
    category: 'all',
    search: '',
    activeSheet: 'xo',
    cart: loadCart(),
    lbItems: [],
    lbIndex: 0
  };

  /* -------------------- HELPERS -------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function formatVND(num) {
    return Number(num || 0).toLocaleString('vi-VN') + 'đ';
  }

  function normalizeVN(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = JSON.parse(raw || '{}');
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch {}
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch {}
      document.body.removeChild(ta);
      return ok;
    }
  }

  /* -------------------- RENDER SEGMENTS -------------------- */
  function renderSegments() {
    const grid = $('#segmentsGrid');
    grid.innerHTML = D.segments.map(s => `
      <button type="button" class="segment-card ${state.segment === s.id ? 'active' : ''}" data-seg="${s.id}">
        <img src="${s.image}" alt="${escapeHtml(s.title)}" loading="lazy" />
        <h3>${escapeHtml(s.title)}</h3>
        <span>${escapeHtml(s.subtitle)}</span>
      </button>
    `).join('');

    $$('.segment-card', grid).forEach(btn => {
      btn.addEventListener('click', () => {
        const seg = btn.dataset.seg;
        state.segment = state.segment === seg ? 'all' : seg;
        renderSegments();
        renderProducts();
        $('#san-pham').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* -------------------- RENDER PACK TABS & CATEGORY CHIPS -------------------- */
  function renderPackTabs() {
    const counts = {
      all: D.products.length,
      xo: D.products.filter(p => p.packGroup === 'xo').length,
      phuy: D.products.filter(p => p.packGroup === 'phuy').length,
      thung4l: D.products.filter(p => p.packGroup === 'thung4l').length,
      catalogue: D.products.filter(p => p.packGroup === 'catalogue').length
    };
    const tabs = [
      { id: 'all', label: 'Tất cả' },
      { id: 'xo', label: 'Xô 18L / 16Kg' },
      { id: 'phuy', label: 'Phuy 200L / 180Kg' },
      { id: 'thung4l', label: 'Ô tô Can 4L' },
      { id: 'catalogue', label: 'Catalogue Kỹ Thuật' }
    ];
    const el = $('#packTabs');
    el.innerHTML = tabs.map(t => `
      <button type="button" class="tab-btn ${state.packGroup === t.id ? 'active' : ''}" data-pack="${t.id}" role="tab" aria-selected="${state.packGroup === t.id}">
        ${t.label}<span class="count">${counts[t.id]}</span>
      </button>
    `).join('');

    $$('.tab-btn', el).forEach(btn => {
      btn.addEventListener('click', () => {
        state.packGroup = btn.dataset.pack;
        renderPackTabs();
        renderProducts();
      });
    });
  }

  function renderCategoryPills() {
    const cats = ['all', ...new Set(D.products.map(p => p.category))];
    const el = $('#categoryPills');
    el.innerHTML = cats.map(c => `
      <button type="button" class="chip ${state.category === c ? 'active' : ''}" data-cat="${escapeHtml(c)}">
        ${c === 'all' ? 'Mọi nhóm' : escapeHtml(c)}
      </button>
    `).join('');

    $$('.chip', el).forEach(btn => {
      btn.addEventListener('click', () => {
        state.category = btn.dataset.cat;
        renderCategoryPills();
        renderProducts();
      });
    });
  }

  /* -------------------- RENDER PRODUCTS GRID -------------------- */
  function getFilteredProducts() {
    const q = normalizeVN(state.search);
    return D.products.filter(p => {
      if (state.packGroup !== 'all' && p.packGroup !== state.packGroup) return false;
      if (state.segment !== 'all' && !p.segments.includes(state.segment)) return false;
      if (state.category !== 'all' && p.category !== state.category) return false;
      if (q) {
        const hay = normalizeVN(`${p.name} ${p.spec} ${p.category} ${p.packLabel} ${p.note} ${p.description}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderProducts() {
    const list = getFilteredProducts();
    const grid = $('#productsGrid');
    $('#catalogCountText').textContent = `Hiển thị ${list.length} / ${D.products.length} mã sản phẩm`;

    const filters = [];
    if (state.segment !== 'all') {
      const segObj = D.segments.find(s => s.id === state.segment);
      if (segObj) filters.push(`Lĩnh vực: ${segObj.title}`);
    }
    if (state.category !== 'all') filters.push(`Nhóm: ${state.category}`);
    if (state.search) filters.push(`Từ khóa: "${state.search}"`);
    $('#activeFilterSummary').textContent = filters.join(' • ');

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3 style="color:var(--navy);margin-bottom:8px;">Không tìm thấy sản phẩm phù hợp</h3>
          <p style="color:var(--text-muted);margin:0 0 14px;">Hãy thử xóa bớt bộ lọc hoặc tìm theo từ khóa khác (VD: CI4, CF4, 5W30, thủy lực).</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyResetBtn">Xem toàn bộ sản phẩm</button>
        </div>
      `;
      $('#emptyResetBtn').addEventListener('click', resetFilters);
      return;
    }

    grid.innerHTML = list.map(p => {
      const hasPrice = typeof p.salePrice === 'number';
      let badgeRight = `<span class="badge-cat">Catalogue</span>`;
      if (hasPrice && p.discountPct) {
        badgeRight = `<span class="badge-discount">-${p.discountPct}%</span>`;
      }

      let priceHtml = `
        <div class="price-contact">Liên hệ báo giá đại lý</div>
        <div class="price-sub">Hotline/Zalo: ${D.company.hotlineDisplay}</div>
      `;

      if (hasPrice) {
        if (p.packGroup === 'thung4l') {
          priceHtml = `
            <div class="price-list-old tabular">Giá lẻ: ${formatVND(p.retailPerCan)} / can</div>
            <div><span class="price-sale tabular">${formatVND(p.wholesalePerCan)}</span> <span class="price-unit">/ can (sỉ)</span></div>
            <div class="price-sub tabular"><strong>${formatVND(p.salePrice)}</strong> / thùng 6 can</div>
          `;
        } else {
          priceHtml = `
            <div class="price-list-old tabular">${formatVND(p.listPrice)}</div>
            <div><span class="price-sale tabular">${formatVND(p.salePrice)}</span> <span class="price-unit">/ ${p.unit}</span></div>
            <div class="price-sub">${p.bulkEligible ? 'Mua ≥ 5 xô: giảm thêm 5%' : 'Đã gồm VAT 8% & BVMT'}</div>
          `;
        }
      }

      const actionBtn = hasPrice
        ? `<button type="button" class="btn btn-primary btn-sm" data-add="${p.id}">+ Thêm báo giá</button>`
        : `<a href="${D.company.zaloUrl}" target="_blank" rel="noopener" class="btn btn-zalo btn-sm">Hỏi giá Zalo</a>`;

      return `
        <article class="product-card">
          <div class="product-media" data-detail="${p.id}">
            <img src="${p.image}" alt="${escapeHtml(p.name)} ${escapeHtml(p.packLabel)}" loading="lazy" />
            <span class="badge-pack">${escapeHtml(p.packLabel)}</span>
            ${badgeRight}
          </div>
          <div class="product-body">
            <div class="product-cat">${escapeHtml(p.category)}</div>
            <h3 class="product-title" data-detail="${p.id}">${escapeHtml(p.name)}</h3>
            <div class="product-spec">${escapeHtml(p.spec)}</div>
            <div class="product-note">${escapeHtml(p.note)}</div>
            <div class="product-price-box">${priceHtml}</div>
            <div class="product-actions">
              ${actionBtn}
              <button type="button" class="btn btn-outline btn-sm" data-detail="${p.id}" style="flex:0 0 auto;">Chi tiết</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    $$('[data-add]', grid).forEach(btn => {
      btn.addEventListener('click', () => addToCart(btn.dataset.add));
    });
    $$('[data-detail]', grid).forEach(el => {
      el.addEventListener('click', () => openProductModal(el.dataset.detail));
    });
  }

  function resetFilters() {
    state.packGroup = 'all';
    state.segment = 'all';
    state.category = 'all';
    state.search = '';
    $('#searchInput').value = '';
    renderSegments();
    renderPackTabs();
    renderCategoryPills();
    renderProducts();
  }

  /* -------------------- OFFICIAL PRICE TABLES -------------------- */
  function renderPriceTable(sheetId) {
    state.activeSheet = sheetId;
    $$('#priceTableTabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.sheet === sheetId));

    const container = $('#priceTableContainer');
    const items = D.products.filter(p =>
      sheetId === 'xo' ? p.packGroup === 'xo' :
      sheetId === 'phuy' ? p.packGroup === 'phuy' :
      p.packGroup === 'thung4l'
    );

    if (sheetId === 'oto') {
      const rows = items.map((p, i) => `
        <tr>
          <td class="center">${i + 1}</td>
          <td><strong>${escapeHtml(p.name)}</strong><div style="font-size:0.78rem;color:var(--text-light);">${escapeHtml(p.spec)}</div></td>
          <td class="center"><img class="td-thumb" src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy" /></td>
          <td class="num tabular td-old">${formatVND(p.retailPerCan)}</td>
          <td class="num tabular td-sale">${formatVND(p.wholesalePerCan)}<div style="font-size:0.74rem;color:var(--text-muted);font-weight:600;">${formatVND(p.salePrice)}/thùng</div></td>
          <td>${escapeHtml(p.note)}</td>
          <td class="center"><button type="button" class="btn btn-primary btn-sm" data-tadd="${p.id}">+ Thùng</button></td>
        </tr>
      `).join('');

      container.innerHTML = `
        <div class="table-scroll">
          <table class="price-table">
            <thead>
              <tr>
                <th class="center">Stt</th>
                <th>Tên sản phẩm</th>
                <th class="center">Hình ảnh</th>
                <th class="num">Giá lẻ / Can 4L</th>
                <th class="num">Giá sỉ / Can 4L</th>
                <th>Ghi chú</th>
                <th class="center">Báo giá</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="table-footer-notes">
          <div class="bulk-banner">★ Đơn hàng 05 thùng trở lên (06 can/thùng), sẽ được chiết khấu thêm 5% / Thùng.</div>
          <div>• Giá sỉ áp dụng cho đơn hàng từ 01 thùng trở lên (06 can / 1 thùng).</div>
          <div>• Đơn giá đã bao gồm VAT 8% và thuế bảo vệ môi trường • Hàng mới 100%, nguyên niêm phong • Thanh toán ngay sau khi nhận hàng.</div>
        </div>
      `;
    } else {
      // Group by category like the original sheet
      const groups = [];
      items.forEach(item => {
        let g = groups.find(x => x.name === item.category);
        if (!g) { g = { name: item.category, items: [] }; groups.push(g); }
        g.items.push(item);
      });

      const roman = ['I', 'II', 'III', 'IV'];
      const bodyHtml = groups.map((g, gi) => {
        const gHead = `<tr class="group-row"><td class="center">${roman[gi] || gi + 1}</td><td colspan="6">${escapeHtml(g.name)}</td></tr>`;
        const gRows = g.items.map((p, i) => `
          <tr>
            <td class="center">${i + 1}</td>
            <td><strong>${escapeHtml(p.name)} (${escapeHtml(p.packLabel)})</strong><div style="font-size:0.78rem;color:var(--text-light);">${escapeHtml(p.spec)}</div></td>
            <td class="center"><img class="td-thumb" src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy" /></td>
            <td class="num tabular td-old">${formatVND(p.listPrice)}</td>
            <td class="num tabular td-sale">${formatVND(p.salePrice)}</td>
            <td>${escapeHtml(p.note)}</td>
            <td class="center"><button type="button" class="btn btn-primary btn-sm" data-tadd="${p.id}">+ ${p.unit}</button></td>
          </tr>
        `).join('');
        return gHead + gRows;
      }).join('');

      const bulkLine = sheetId === 'xo'
        ? `<div class="bulk-banner">★ Đơn hàng 05 xô trở lên, sẽ được chiết khấu thêm 5% / Xô.</div>`
        : `<div class="bulk-banner" style="background:#EFF6FF;border-color:#93C5FD;color:#1E3A8A;">ℹ Báo giá Phuy 200L/180Kg đã áp dụng mức chiết khấu trực tiếp 20%. Liên hệ 0901 733 448 (Ms Loan) cho hợp đồng số lượng lớn.</div>`;

      container.innerHTML = `
        <div class="table-scroll">
          <table class="price-table">
            <thead>
              <tr>
                <th class="center">Stt</th>
                <th>Tên sản phẩm</th>
                <th class="center">Hình ảnh</th>
                <th class="num">Đơn giá gốc</th>
                <th class="num">Giá sau chiết khấu</th>
                <th>Ghi chú</th>
                <th class="center">Báo giá</th>
              </tr>
            </thead>
            <tbody>${bodyHtml}</tbody>
          </table>
        </div>
        <div class="table-footer-notes">
          ${bulkLine}
          <div>• Đơn giá đã bao gồm VAT 8% và thuế bảo vệ môi trường • Hàng mới 100%, nguyên niêm phong của nhà sản xuất • Thanh toán ngay sau khi nhận hàng.</div>
        </div>
      `;
    }

    $$('[data-tadd]', container).forEach(btn => {
      btn.addEventListener('click', () => addToCart(btn.dataset.tadd));
    });
  }

  function renderOriginalSheets() {
    const grid = $('#originalSheetsGrid');
    grid.innerHTML = D.priceSheets.map((s, idx) => `
      <button type="button" class="sheet-card" data-sheet-idx="${idx}">
        <div class="sheet-thumb">
          <img src="${s.image}" alt="${escapeHtml(s.title)}" loading="lazy" />
          <span class="sheet-zoom-hint">Phóng to ảnh gốc</span>
        </div>
        <div class="sheet-info">
          <h4>${escapeHtml(s.title)}</h4>
          <p>${escapeHtml(s.subtitle)}</p>
        </div>
      </button>
    `).join('');

    $$('.sheet-card', grid).forEach(card => {
      card.addEventListener('click', () => openLightbox(D.priceSheets, Number(card.dataset.sheetIdx)));
    });
  }

  /* -------------------- COMMITMENTS & CATALOGUE -------------------- */
  function renderCommitments() {
    $('#commitmentsGrid').innerHTML = D.commitments.map(c => `
      <div class="commit-card">
        <h3>${escapeHtml(c.title)}</h3>
        <div class="commit-spec">${escapeHtml(c.spec)}</div>
        <span class="commit-metric">${escapeHtml(c.metric)}</span>
        <p>${escapeHtml(c.detail)}</p>
      </div>
    `).join('');

    const pagesGrid = $('#commitPagesGrid');
    pagesGrid.innerHTML = D.commitmentPages.map((p, idx) => `
      <button type="button" class="commit-page-thumb" data-ck-idx="${idx}">
        <img src="${p.image}" alt="${escapeHtml(p.title)}" loading="lazy" />
        <span>Trang ${p.page}</span>
      </button>
    `).join('');

    $$('[data-ck-idx]', pagesGrid).forEach(btn => {
      btn.addEventListener('click', () => openLightbox(D.commitmentPages, Number(btn.dataset.ckIdx)));
    });

    $('#viewCommitmentBtn').addEventListener('click', () => openLightbox(D.commitmentPages, 0));
  }

  function renderCatalogue() {
    const grid = $('#catalogueGrid');
    grid.innerHTML = D.cataloguePages.map((p, idx) => `
      <button type="button" class="cat-page-card" data-cat-idx="${idx}">
        <img src="${p.image}" alt="Trang ${p.page} — ${escapeHtml(p.title)}" loading="lazy" />
        <div class="meta">
          <strong>Trang ${p.page} / 12</strong>
          <span title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</span>
        </div>
      </button>
    `).join('');

    $$('.cat-page-card', grid).forEach(btn => {
      btn.addEventListener('click', () => openLightbox(D.cataloguePages, Number(btn.dataset.catIdx)));
    });
  }

  /* -------------------- QUOTE CART WITH EXACT 5% BULK LOGIC -------------------- */
  function calcCart() {
    const entries = [];
    let xoQty = 0;
    let thungQty = 0;
    let subtotal = 0;
    let totalItems = 0;

    Object.entries(state.cart).forEach(([id, qty]) => {
      if (!qty || qty <= 0) return;
      const prod = D.products.find(p => p.id === id);
      if (!prod || typeof prod.salePrice !== 'number') return;
      const lineTotal = prod.salePrice * qty;
      subtotal += lineTotal;
      totalItems += qty;
      if (prod.packGroup === 'xo') xoQty += qty;
      if (prod.packGroup === 'thung4l') thungQty += qty;
      entries.push({ prod, qty, lineTotal });
    });

    let xoSubtotal = 0;
    let thungSubtotal = 0;
    entries.forEach(e => {
      if (e.prod.packGroup === 'xo') xoSubtotal += e.lineTotal;
      if (e.prod.packGroup === 'thung4l') thungSubtotal += e.lineTotal;
    });

    const xoDiscount = xoQty >= 5 ? Math.round(xoSubtotal * 0.05) : 0;
    const thungDiscount = thungQty >= 5 ? Math.round(thungSubtotal * 0.05) : 0;
    const totalDiscount = xoDiscount + thungDiscount;
    const grandTotal = subtotal - totalDiscount;

    return { entries, totalItems, xoQty, thungQty, subtotal, xoDiscount, thungDiscount, totalDiscount, grandTotal };
  }

  function addToCart(id) {
    const prod = D.products.find(p => p.id === id);
    if (!prod || typeof prod.salePrice !== 'number') return;
    state.cart[id] = (state.cart[id] || 0) + 1;
    saveCart();
    renderCart();
    showToast(`Đã thêm ${prod.name} (${prod.unit}) vào báo giá!`);
  }

  function updateCartQty(id, delta) {
    const next = (state.cart[id] || 0) + delta;
    if (next <= 0) delete state.cart[id];
    else state.cart[id] = next;
    saveCart();
    renderCart();
  }

  function renderCart() {
    const c = calcCart();
    $('#headerCartCount').textContent = c.totalItems;
    $('#mobileCartCount').textContent = c.totalItems;

    const body = $('#cartBody');
    const footer = $('#cartFooter');

    if (!c.entries.length) {
      body.innerHTML = `
        <div class="cart-empty">
          <p style="font-size:1.05rem;font-weight:700;color:var(--navy);margin-bottom:6px;">Giỏ báo giá đang trống</p>
          <p style="font-size:0.86rem;margin:0;">Hãy chọn sản phẩm Xô, Phuy hoặc Thùng Can 4L để ước tính chi phí và nhận chiết khấu thêm 5% tự động.</p>
        </div>
      `;
      footer.innerHTML = `
        <a href="${D.company.zaloUrl}" target="_blank" rel="noopener" class="btn btn-zalo" style="width:100%;">
          Tư vấn trực tiếp Zalo Ms Loan
        </a>
      `;
      return;
    }

    const hints = [];
    if (c.xoQty > 0 && c.xoQty < 5) {
      hints.push(`<div class="cart-progress">Thêm <strong>${5 - c.xoQty} xô</strong> nữa để được chiết khấu thêm <strong>5%</strong> toàn bộ nhóm Xô!</div>`);
    } else if (c.xoQty >= 5) {
      hints.push(`<div class="cart-progress unlocked">✓ Đã đạt ${c.xoQty} xô — Tự động giảm thêm 5% (-${formatVND(c.xoDiscount)})</div>`);
    }
    if (c.thungQty > 0 && c.thungQty < 5) {
      hints.push(`<div class="cart-progress">Thêm <strong>${5 - c.thungQty} thùng Can 4L</strong> nữa để được chiết khấu thêm <strong>5%</strong> nhóm Ô tô!</div>`);
    } else if (c.thungQty >= 5) {
      hints.push(`<div class="cart-progress unlocked">✓ Đã đạt ${c.thungQty} thùng 4L — Tự động giảm thêm 5% (-${formatVND(c.thungDiscount)})</div>`);
    }

    const itemsHtml = c.entries.map(({ prod, qty, lineTotal }) => `
      <div class="cart-item">
        <img src="${prod.image}" alt="${escapeHtml(prod.name)}" />
        <div class="cart-item-info">
          <div class="cart-item-title">${escapeHtml(prod.name)}</div>
          <div class="cart-item-meta">${escapeHtml(prod.packLabel)} • ${formatVND(prod.salePrice)} / ${prod.unit}</div>
          <div class="cart-item-bottom">
            <div style="display:flex;align-items:center;gap:4px;">
              <div class="qty-control">
                <button type="button" data-qdec="${prod.id}" aria-label="Giảm số lượng">−</button>
                <span>${qty}</span>
                <button type="button" data-qinc="${prod.id}" aria-label="Tăng số lượng">+</button>
              </div>
              <button type="button" class="cart-remove" data-qdel="${prod.id}">Xóa</button>
            </div>
            <div class="cart-item-price tabular">${formatVND(lineTotal)}</div>
          </div>
        </div>
      </div>
    `).join('');

    body.innerHTML = hints.join('') + itemsHtml;

    $$('[data-qdec]', body).forEach(b => b.addEventListener('click', () => updateCartQty(b.dataset.qdec, -1)));
    $$('[data-qinc]', body).forEach(b => b.addEventListener('click', () => updateCartQty(b.dataset.qinc, 1)));
    $$('[data-qdel]', body).forEach(b => b.addEventListener('click', () => {
      delete state.cart[b.dataset.qdel];
      saveCart(); renderCart();
    }));

    footer.innerHTML = `
      <div class="summary-row"><span>Tạm tính (đã CK bảng giá)</span><span class="tabular">${formatVND(c.subtotal)}</span></div>
      ${c.xoDiscount > 0 ? `<div class="summary-row discount"><span>CK thêm 5% (≥ 5 xô)</span><span class="tabular">−${formatVND(c.xoDiscount)}</span></div>` : ''}
      ${c.thungDiscount > 0 ? `<div class="summary-row discount"><span>CK thêm 5% (≥ 5 thùng 4L)</span><span class="tabular">−${formatVND(c.thungDiscount)}</span></div>` : ''}
      <div class="summary-row total"><span>Tổng thanh toán dự kiến</span><span class="tabular">${formatVND(c.grandTotal)}</span></div>
      <div class="drawer-actions">
        <button type="button" class="btn btn-zalo" id="sendCartZaloBtn">Sao chép &amp; Gửi Zalo Ms Loan</button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-outline btn-sm" id="copyCartBtn">Sao chép đơn</button>
          <button type="button" class="btn btn-outline btn-sm" id="clearCartBtn">Xóa tất cả</button>
        </div>
      </div>
      <div class="drawer-note">Đơn giá đã bao gồm VAT 8% &amp; thuế BVMT. Giao hàng khu vực Miền Trung.</div>
    `;

    $('#copyCartBtn').addEventListener('click', async () => {
      const ok = await copyText(buildOrderText(c));
      showToast(ok ? 'Đã sao chép nội dung báo giá!' : 'Không thể tự động sao chép.');
    });

    $('#sendCartZaloBtn').addEventListener('click', async () => {
      await copyText(buildOrderText(c));
      showToast('Đã sao chép đơn hàng — đang mở Zalo Ms Loan!');
      window.open(D.company.zaloUrl, '_blank', 'noopener');
    });

    $('#clearCartBtn').addEventListener('click', () => {
      state.cart = {};
      saveCart();
      renderCart();
      showToast('Đã làm trống giỏ báo giá.');
    });
  }

  function buildOrderText(c) {
    const lines = [
      'BÁO GIÁ ĐẶT HÀNG DẦU NHỜN ESTA MIỀN TRUNG',
      `(Áp dụng bảng giá ngày ${D.company.priceDate})`,
      '----------------------------------------'
    ];
    c.entries.forEach(({ prod, qty, lineTotal }, i) => {
      lines.push(`${i + 1}. ${prod.name} (${prod.packLabel}): ${qty} ${prod.unit} × ${formatVND(prod.salePrice)} = ${formatVND(lineTotal)}`);
    });
    lines.push('----------------------------------------');
    lines.push(`Tạm tính: ${formatVND(c.subtotal)}`);
    if (c.xoDiscount > 0) lines.push(`CK thêm 5% (≥5 xô): -${formatVND(c.xoDiscount)}`);
    if (c.thungDiscount > 0) lines.push(`CK thêm 5% (≥5 thùng 4L): -${formatVND(c.thungDiscount)}`);
    lines.push(`TỔNG DỰ KIẾN (đã gồm VAT 8% & BVMT): ${formatVND(c.grandTotal)}`);
    lines.push('Vui lòng xác nhận tồn kho & thời gian giao hàng giúp em ạ!');
    return lines.join('\n');
  }

  function openCart() {
    $('#cartBackdrop').classList.add('open');
    $('#cartDrawer').classList.add('open');
    $('#cartDrawer').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeCart() {
    $('#cartBackdrop').classList.remove('open');
    $('#cartDrawer').classList.remove('open');
    $('#cartDrawer').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  /* -------------------- PRODUCT DETAIL MODAL -------------------- */
  function openProductModal(id) {
    const p = D.products.find(x => x.id === id);
    if (!p) return;

    $('#modalProdImg').src = p.image;
    $('#modalProdImg').alt = p.name;

    const hasPrice = typeof p.salePrice === 'number';
    let priceBlock = `<div class="price-contact" style="font-size:1.15rem;">Liên hệ nhận báo giá đại lý: ${D.company.hotlineDisplay} (Ms Loan)</div>`;
    if (hasPrice) {
      if (p.packGroup === 'thung4l') {
        priceBlock = `
          <div>
            <span class="price-list-old tabular">Giá lẻ: ${formatVND(p.retailPerCan)} / can</span><br/>
            <span class="price-sale tabular" style="font-size:1.35rem;">${formatVND(p.wholesalePerCan)}</span> <span class="price-unit">/ can sỉ</span>
            <span style="margin-left:8px;font-size:0.86rem;font-weight:700;color:var(--navy);">(${formatVND(p.salePrice)} / thùng 6 can)</span>
          </div>
        `;
      } else {
        priceBlock = `
          <div>
            <span class="price-list-old tabular">Đơn giá gốc: ${formatVND(p.listPrice)}</span><br/>
            <span class="price-sale tabular" style="font-size:1.35rem;">${formatVND(p.salePrice)}</span> <span class="price-unit">/ ${p.unit}</span>
          </div>
        `;
      }
    }

    $('#modalProdContent').innerHTML = `
      <span class="eyebrow" style="margin:0;">${escapeHtml(p.category)} • ${escapeHtml(p.packLabel)}</span>
      <h3 id="modalProdTitle">${escapeHtml(p.name)}</h3>
      <div style="font-size:0.86rem;font-weight:700;color:var(--text-muted);">${escapeHtml(p.spec)}</div>
      <div class="product-note">${escapeHtml(p.note)}</div>
      <p style="margin:4px 0;font-size:0.9rem;color:var(--text-muted);">${escapeHtml(p.description)}</p>
      <ul class="modal-highlights">
        ${(p.highlights || []).map(h => `<li>${escapeHtml(h)}</li>`).join('')}
      </ul>
      <div style="padding-top:10px;border-top:1px dashed var(--border);">${priceBlock}</div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;">
        ${hasPrice ? `<button type="button" class="btn btn-primary" id="modalAddBtn">+ Thêm vào giỏ báo giá</button>` : ''}
        <a href="${D.company.zaloUrl}" target="_blank" rel="noopener" class="btn btn-zalo">Tư vấn Zalo Ms Loan</a>
      </div>
    `;

    const addBtn = $('#modalAddBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        addToCart(p.id);
        closeProductModal();
        openCart();
      });
    }

    $('#productModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeProductModal() {
    $('#productModal').classList.remove('open');
    document.body.style.overflow = '';
  }

  /* -------------------- LIGHTBOX -------------------- */
  function openLightbox(items, idx) {
    state.lbItems = items;
    state.lbIndex = idx;
    updateLightbox();
    $('#lightboxModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function updateLightbox() {
    const item = state.lbItems[state.lbIndex];
    if (!item) return;
    $('#lbImage').src = item.image;
    $('#lbImage').alt = item.title;
    $('#lbTitle').textContent = item.title;
    $('#lbCounter').textContent = `${state.lbIndex + 1} / ${state.lbItems.length}`;
    const multi = state.lbItems.length > 1;
    $('#lbPrev').style.display = multi ? 'inline-flex' : 'none';
    $('#lbNext').style.display = multi ? 'inline-flex' : 'none';
  }

  function closeLightbox() {
    $('#lightboxModal').classList.remove('open');
    document.body.style.overflow = '';
  }

  function stepLightbox(dir) {
    if (state.lbItems.length <= 1) return;
    state.lbIndex = (state.lbIndex + dir + state.lbItems.length) % state.lbItems.length;
    updateLightbox();
  }

  /* -------------------- FONT SIZE ACCESSIBILITY -------------------- */
  function initFontToggle() {
    const setScale = (scale, activeId) => {
      document.documentElement.style.setProperty('--font-scale', scale);
      ['fontDec', 'fontReset', 'fontInc'].forEach(id => {
        $('#' + id).classList.toggle('active', id === activeId);
      });
    };
    $('#fontDec').addEventListener('click', () => setScale(0.92, 'fontDec'));
    $('#fontReset').addEventListener('click', () => setScale(1.0, 'fontReset'));
    $('#fontInc').addEventListener('click', () => setScale(1.12, 'fontInc'));
  }

  /* -------------------- INQUIRY FORM -------------------- */
  function initInquiryForm() {
    $('#inquiryForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#inqName').value.trim();
      const phone = $('#inqPhone').value.trim();
      const seg = $('#inqSegment').value;
      const note = $('#inqNote').value.trim();

      const msg = [
        'YÊU CẦU BÁO GIÁ DẦU NHỜN ESTA MIỀN TRUNG',
        `Khách hàng / Đơn vị: ${name}`,
        `Số điện thoại: ${phone}`,
        `Nhóm nhu cầu: ${seg}`,
        note ? `Chi tiết: ${note}` : ''
      ].filter(Boolean).join('\n');

      await copyText(msg);
      showToast('Đã sao chép yêu cầu — đang mở Zalo Ms Loan!');
      window.open(D.company.zaloUrl, '_blank', 'noopener');
    });
  }

  /* -------------------- BIND EVENTS & INIT -------------------- */
  function init() {
    renderSegments();
    renderPackTabs();
    renderCategoryPills();
    renderProducts();
    renderPriceTable('xo');
    renderOriginalSheets();
    renderCommitments();
    renderCatalogue();
    renderCart();
    initFontToggle();
    initInquiryForm();

    $('#searchInput').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderProducts();
    });

    $('#resetFiltersBtn').addEventListener('click', resetFilters);

    $$('#priceTableTabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => renderPriceTable(btn.dataset.sheet));
    });

    // Cart drawer
    $('#openCartBtn').addEventListener('click', openCart);
    $('#mobileCartBtn').addEventListener('click', openCart);
    $('#closeCartBtn').addEventListener('click', closeCart);
    $('#cartBackdrop').addEventListener('click', closeCart);

    // Mobile menu
    $('#menuToggle').addEventListener('click', () => {
      $('#mobileNav').classList.toggle('open');
    });
    $$('#mobileNav a').forEach(a => {
      a.addEventListener('click', () => $('#mobileNav').classList.remove('open'));
    });

    // Modals
    $('#closeProductModal').addEventListener('click', closeProductModal);
    $('#productModal').addEventListener('click', (e) => {
      if (e.target === $('#productModal')) closeProductModal();
    });

    $('#closeLightbox').addEventListener('click', closeLightbox);
    $('#lbPrev').addEventListener('click', () => stepLightbox(-1));
    $('#lbNext').addEventListener('click', () => stepLightbox(1));
    $('#lightboxModal').addEventListener('click', (e) => {
      if (e.target === $('#lightboxModal')) closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCart();
        closeProductModal();
        closeLightbox();
      } else if ($('#lightboxModal').classList.contains('open')) {
        if (e.key === 'ArrowLeft') stepLightbox(-1);
        if (e.key === 'ArrowRight') stepLightbox(1);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
