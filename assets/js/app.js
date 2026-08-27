/* =========================================================================
   ItemBound Compendium — app.js (revisado)
   Depende de: jQuery, Bootstrap 5, DataTables (+bs5, +responsive),
   window.ITEMBOUND_DATA (data.js) e window.IB_TRANSLATIONS (translations.js)
   ========================================================================= */
(function () {
  "use strict";

  /* Shim: evita crash de locale malformado no DataTables */
  var _localeCompare = String.prototype.localeCompare;
  String.prototype.localeCompare = function () {
    try { return _localeCompare.apply(this, arguments); }
    catch (e) { var o = arguments[0]; return this < o ? -1 : this > o ? 1 : 0; }
  };

  var DATA   = window.ITEMBOUND_DATA    || { groups: [], generatedTotal: 0 };
  var TRANS  = window.IB_TRANSLATIONS   || { ui: { en: {}, pt: {} }, groups: { en: {}, pt: {} }, items: { pt: {} }, enchants: { pt: {} } };
  var tableRegistry = {};   // slug → DataTable API instance
  var CYCLE_MS      = 3000;
  var currentLang   = 'pt'; // default

  /* ------------------------------------------------------------------ */
  /* TRANSLATION HELPERS                                                  */
  /* ------------------------------------------------------------------ */
  function t(key) {
    return (TRANS.ui[currentLang] || {})[key] || (TRANS.ui['pt'] || {})[key] || key;
  }

  function groupLabel(slug) {
    return (TRANS.groups[currentLang] || {})[slug]
        || (TRANS.groups['en']        || {})[slug]
        || slug;
  }

  function itemLabel(id) {
    if (!id) return '';
    if (currentLang === 'pt') {
      return (TRANS.items.pt || {})[id] || id.replace(/_/g, ' ');
    }
    return id.replace(/_/g, ' ');
  }

  function enchLabel(id) {
    if (!id) return '';
    if (currentLang === 'pt') {
      return (TRANS.enchants.pt || {})[id]
          || id.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    }
    return id.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  /* ------------------------------------------------------------------ */
  /* THEME                                                                */
  /* ------------------------------------------------------------------ */
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem('ib_theme'); } catch (e) {}
    var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    var theme = saved || (prefersLight ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);

    $('#themeToggleBtn').on('click', function () {
      var cur  = document.documentElement.getAttribute('data-theme');
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('ib_theme', next); } catch (e) {}
    });
  }

  /* ------------------------------------------------------------------ */
  /* LANGUAGE SYSTEM                                                      */
  /* ------------------------------------------------------------------ */
  function initLang() {
    var saved = null;
    try { saved = localStorage.getItem('ib_lang'); } catch (e) {}
    currentLang = saved || 'pt';
    updateLangUI();

    $('#langToggleBtn').on('click', function () {
      currentLang = currentLang === 'pt' ? 'en' : 'pt';
      try { localStorage.setItem('ib_lang', currentLang); } catch (e) {}
      updateLangUI();
      applyTranslations();
      rebuildSidebar();
      rebuildGroups();
    });
  }

  function updateLangUI() {
    var flag = currentLang === 'pt' ? '🇧🇷' : '🇺🇸';
    $('#langFlag').text(flag);
    document.documentElement.setAttribute('lang', currentLang === 'pt' ? 'pt-BR' : 'en-US');
  }

  /** Translate all [data-i18n] and [data-i18n-placeholder] elements */
  function applyTranslations() {
    /* Static text elements */
    $('[data-i18n]').each(function () {
      var key = $(this).data('i18n');
      var val = t(key);
      if (val.indexOf('<') !== -1) {
        $(this).html(val);
      } else {
        $(this).text(val);
      }
    });

    /* Placeholders */
    $('[data-i18n-placeholder]').each(function () {
      $(this).attr('placeholder', t($(this).data('i18n-placeholder')));
    });

    /* sidebar hint (contains HTML) */
    var hintEl = $('.sidebar-footer-hint span[data-i18n="sidebar_hint"]');
    if (hintEl.length) hintEl.html(t('sidebar_hint'));
  }

  /* ------------------------------------------------------------------ */
  /* SIDEBAR                                                              */
  /* ------------------------------------------------------------------ */
  function buildSidebar() {
    var $nav = $('#sbNav');
    $nav.empty();
    var frag = document.createDocumentFragment();

    DATA.groups.forEach(function (g) {
      var hasSubs = g.subgroups && g.subgroups.length > 1;
      var li  = document.createElement('li');
      li.className = 'sb-group';

      var btn = document.createElement('button');
      btn.className = 'sb-group-btn';
      btn.setAttribute('data-target-group', g.slug);
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML =
        '<i data-lucide="' + g.icon + '" class="icon sb-icon"></i>' +
        '<span class="label">' + groupLabel(g.slug) + '</span>' +
        '<span class="count">' + g.count + '</span>' +
        (hasSubs
          ? '<i data-lucide="chevron-right" class="icon chev"></i>'
          : '<span class="chev" style="opacity:0;width:.8rem"></span>');

      li.appendChild(btn);

      if (hasSubs) {
        var ul = document.createElement('ul');
        ul.className = 'sb-sub collapse';
        ul.id = 'sbSub-' + g.slug;
        g.subgroups.forEach(function (sg) {
          var subLi = document.createElement('li');
          var a = document.createElement('a');
          a.href = '#';
          a.setAttribute('data-target-group', g.slug);
          a.setAttribute('data-target-sub', sg.slug);
          a.textContent = sg.label; // subgroup labels stay as-is (en)
          subLi.appendChild(a);
          ul.appendChild(subLi);
        });
        li.appendChild(ul);

        btn.addEventListener('click', function () {
          var isOpen = ul.classList.contains('show');
          $(ul).collapse(isOpen ? 'hide' : 'show');
          btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
        });
      } else {
        btn.addEventListener('click', function () { goToGroup(g.slug, null); });
      }

      frag.appendChild(li);
    });

    $nav.append(frag);

    /* Subitem click delegation */
    $nav.on('click', 'a[data-target-group]', function (e) {
      e.preventDefault();
      var group = $(this).data('target-group');
      var sub   = $(this).data('target-sub');
      goToGroup(group, sub);
      $('.sb-sub a').removeClass('active');
      $(this).addClass('active');
    });

    /* Sidebar quick filter */
    $('#sbFilterInput').off('input.sbfilter').on('input.sbfilter', function () {
      var q = this.value.trim().toLowerCase();
      $('.sb-group').each(function () {
        var label = $(this).find('.sb-group-btn .label').text().toLowerCase();
        var subs  = $(this).find('.sb-sub a').toArray().map(function (a) { return a.textContent.toLowerCase(); });
        var match = !q || label.indexOf(q) !== -1 || subs.some(function (s) { return s.indexOf(q) !== -1; });
        $(this).toggle(match);
      });
    });

    /* Re-init Lucide icons inside sidebar */
    if (typeof lucide !== 'undefined') lucide.createIcons({ nameAttr: 'data-lucide' });
  }

  /** Rebuild sidebar (called on language change) */
  function rebuildSidebar() { buildSidebar(); }

  function goToGroup(slug, subSlug) {
    var $card = $('#group-' + slug);
    if (!$card.length) return;
    var $collapse = $card.find('.group-body');
    if (!$collapse.hasClass('show')) $collapse.collapse('show');
    $('body').removeClass('sidebar-open');
    setTimeout(function () {
      $('html, body').animate({ scrollTop: $card.offset().top - 78 }, 300);
      ensureTableInit(slug);
      if (subSlug) {
        var api = tableRegistry[slug];
        if (api) $card.find('.filter-sub').val(subSlug).trigger('change');
      }
    }, 80);
  }

  /* ------------------------------------------------------------------ */
  /* GROUP CARDS + TABLES (lazy DataTables init)                         */
  /* ------------------------------------------------------------------ */
  function subLabelOf(g, slug) {
    var found = (g.subgroups || []).find(function (s) { return s.slug === slug; });
    return found ? found.label : slug;
  }

  function renderIconCell(row) {
    return '<div class="cell-icon-wrap"><img class="item-icon" loading="lazy" src="' +
      row.icon + '" alt="' + (row.name || '') + '"></div>';
  }

  function renderNameCell(row) {
    var safe = row.name
      ? row.name.replace(/</g, '&lt;').replace(/"/g, '&quot;')
      : '<em>(sem nome definido)</em>';
    var prefix = row.wc ? t('rename_wc_prefix') : t('rename_prefix');
    return '<div class="cell-name">' + safe +
      (row.name ? '<span class="rename-hint">' + prefix + safe + '\u201d</span>' : '') +
      '</div>';
  }

  function renderBaseCell(row, rowIndex, groupSlug) {
    var items = row.base || [];
    if (!items.length) return '<span class="ench-none">' + t('no_base') + '</span>';

    var uid      = groupSlug + '-r' + rowIndex;
    var dataJson = encodeURIComponent(JSON.stringify(items));
    var first    = items[0];
    var extra    = items.length > 1 ? '<span class="bi-count">1/' + items.length + '</span>' : '';
    return '<div class="base-item-cell cycle-wrap" data-cycle="' + dataJson +
      '" data-cycle-idx="0" data-cycle-uid="' + uid + '">' +
      '<img class="item-icon cycle-img" loading="lazy" src="' + first.img + '" alt="' + first.id + '">' +
      '<span class="bi-label cycle-label">' + itemLabel(first.id) + '</span>' +
      extra + '</div>';
  }

  function renderEnchCell(row) {
    if (!row.ench) return '<span class="ench-none">' + t('none_ench') + '</span>';
    return '<span class="ench-badge">&#x2728; ' + enchLabel(row.ench) + '</span>';
  }

  function renderSubCell(g, row) {
    if (!row.sub || row.sub === 'geral') return '<span class="ench-none">\u2014</span>';
    return '<span class="sub-badge">' + subLabelOf(g, row.sub) + '</span>';
  }

  function buildGroupCards() {
    var $wrap = $('#contentGroups');
    $wrap.empty();
    var frag = document.createDocumentFragment();

    DATA.groups.forEach(function (g, gi) {
      var card = document.createElement('div');
      card.className = 'group-card';
      card.id = 'group-' + g.slug;

      var enchCount = g.rows.filter(function (r) { return !!r.ench; }).length;
      var tmpl = t('skins_meta').replace('{n}', g.count);
      var subsTmpl = g.subgroups.length > 1 ? t('subgroups_meta').replace('{n}', g.subgroups.length) : '';
      var enchTmpl = enchCount ? t('ench_meta').replace('{n}', enchCount) : '';

      card.innerHTML =
        '<button class="group-header" type="button"' +
        ' data-bs-toggle="collapse" data-bs-target="#gb-' + g.slug + '"' +
        ' aria-expanded="' + (gi === 0 ? 'true' : 'false') + '"' +
        ' aria-controls="gb-' + g.slug + '">' +
        '<span class="gh-icon"><i data-lucide="' + g.icon + '" class="icon icon-accent"></i></span>' +
        '<span class="gh-text">' +
        '<h2 class="gh-title">' + groupLabel(g.slug) + '</h2>' +
        '<span class="gh-meta">' +
        '<span><i data-lucide="layers" class="icon" style="width:.82em;height:.82em"></i>' + tmpl + '</span>' +
        (subsTmpl ? '<span><i data-lucide="layout-grid" class="icon" style="width:.82em;height:.82em"></i>' + subsTmpl + '</span>' : '') +
        (enchTmpl ? '<span><i data-lucide="sparkles" class="icon icon-gold" style="width:.82em;height:.82em"></i>' + enchTmpl + '</span>' : '') +
        '</span></span>' +
        '<span class="gh-chev"><i data-lucide="chevron-right" class="icon"></i></span>' +
        '</button>' +
        '<div class="collapse group-body' + (gi === 0 ? ' show' : '') + '" id="gb-' + g.slug + '">' +
        '<div class="group-body-inner">' +
        buildToolbar(g) +
        '<table class="table w-100 dt-group" id="dt-' + g.slug + '" style="display:none"></table>' +
        '</div></div>';

      frag.appendChild(card);
    });

    $wrap.append(frag);

    /* Wire collapse events → lazy table init */
    $('.group-body').on('shown.bs.collapse', function () {
      var slug = this.id.replace('gb-', '');
      ensureTableInit(slug);
      var $btn = $('.group-header[data-bs-target="#' + this.id + '"]');
      $btn.attr('aria-expanded', 'true');
    });
    $('.group-body').on('hidden.bs.collapse', function () {
      var $btn = $('.group-header[data-bs-target="#' + this.id + '"]');
      $btn.attr('aria-expanded', 'false');
    });

    /* Init first group immediately (it starts open) */
    if (DATA.groups[0]) ensureTableInit(DATA.groups[0].slug);

    /* Re-init Lucide icons for all the new group card HTML */
    if (typeof lucide !== 'undefined') lucide.createIcons({ nameAttr: 'data-lucide' });
  }

  /** Rebuild all group cards on language change */
  function rebuildGroups() {
    /* Destroy all existing DataTable instances first */
    Object.keys(tableRegistry).forEach(function (slug) {
      try { tableRegistry[slug].destroy(); } catch (e) {}
    });
    tableRegistry = {};
    buildGroupCards();
  }

  function buildToolbar(g) {
    var subOptions = '<option value="">' + t('all_subgroups') + '</option>';
    g.subgroups.forEach(function (s) {
      if (s.slug === 'geral' && g.subgroups.length === 1) return;
      subOptions += '<option value="' + s.slug + '">' + s.label + '</option>';
    });
    var showSub = g.subgroups.length > 1;
    return '<div class="table-toolbar">' +
      (showSub
        ? '<span class="tt-label">' + t('filter_label') + '</span>' +
          '<select class="tt-select filter-sub" data-group="' + g.slug + '">' + subOptions + '</select>'
        : '') +
      '<select class="tt-select filter-ench" data-group="' + g.slug + '">' +
      '<option value="">'    + t('ench_all') + '</option>' +
      '<option value="yes">' + t('ench_yes') + '</option>' +
      '<option value="no">'  + t('ench_no')  + '</option>' +
      '</select></div>';
  }

  function ensureTableInit(slug) {
    if (tableRegistry[slug]) return tableRegistry[slug];
    var g = DATA.groups.find(function (x) { return x.slug === slug; });
    if (!g) return null;

    var $table = $('#dt-' + slug);
    $table.show();

    var showSubCol = g.subgroups.length > 1;

    var columns = [
      {
        title: t('col_icon'), data: null, orderable: false, searchable: false,
        className: 'text-center', width: '52px',
        render: function (row) { return renderIconCell(row); }
      },
      {
        title: t('col_name'), data: null,
        render: {
          _:      function (row) { return renderNameCell(row); },
          sort:   function (row) { return (row.name || '').toLowerCase(); },
          filter: function (row) { return row.name || ''; }
        }
      },
      {
        title: t('col_base'), data: null, orderable: false,
        render: {
          _:      function (row, type, full, meta) { return renderBaseCell(row, meta.row, slug); },
          filter: function (row) { return (row.base || []).map(function (b) { return b.id; }).join(' '); }
        }
      },
      {
        title: t('col_ench'), data: null,
        render: {
          _:      function (row) { return renderEnchCell(row); },
          sort:   function (row) { return row.ench || ''; },
          filter: function (row) { return row.ench ? enchLabel(row.ench) : 'none nenhum'; }
        }
      }
    ];

    if (showSubCol) {
      columns.push({
        title: t('col_sub'), data: null,
        render: {
          _:      function (row) { return renderSubCell(g, row); },
          sort:   function (row) { return row.sub || ''; },
          filter: function (row) { return row.sub || ''; }
        }
      });
    }

    var api = $table.DataTable({
      data: g.rows,
      columns: columns,
      autoWidth: false,
      deferRender: true,
      pageLength: 10,
      lengthMenu: [[10, 25, 50, 100, -1], [10, 25, 50, 100, t('dt_all')]],
      order: [[1, 'asc']],
      dom:
        '<"row g-2 align-items-center mb-2"' +
        '<"col-sm-6 col-md-4"l>' +
        '<"col-sm-6 col-md-8 d-flex justify-content-md-end"f>' +
        '>t' +
        '<"row g-2 align-items-center mt-2"' +
        '<"col-sm-6"i>' +
        '<"col-sm-6 d-flex justify-content-sm-end"p>' +
        '>',
      language: {
        search: '',
        searchPlaceholder: t('dt_search_ph'),
        emptyTable:   t('dt_empty'),
        zeroRecords:  t('dt_zero'),
        info:         t('dt_info'),
        infoEmpty:    t('dt_info_empty'),
        infoFiltered: t('dt_info_filtered'),
        lengthMenu:   t('dt_length'),
        paginate: { first: '\u00ab', previous: '\u2039', next: '\u203a', last: '\u00bb' }
      },
      responsive: true
    });

    tableRegistry[slug] = api;

    /* Per-table filters */
    var $card = $('#group-' + slug);
    $card.find('.filter-sub').on('change', function () {
      var val    = this.value;
      var colIdx = showSubCol ? 4 : -1;
      if (colIdx === -1) return;
      api.column(colIdx)
        .search(val ? '^' + $.fn.dataTable.util.escapeRegex(val) + '$' : '', true, false)
        .draw();
    });
    $card.find('.filter-ench').on('change', function () {
      var val    = this.value;
      var colIdx = 3;
      if (val === 'yes') {
        api.column(colIdx).search('^(?!none$|nenhum$).+$', true, false).draw();
      } else if (val === 'no') {
        api.column(colIdx).search('^(none|nenhum)$', true, false).draw();
      } else {
        api.column(colIdx).search('').draw();
      }
    });

    applyGlobalEnchFilterToTable(slug);
    return api;
  }

  /* ------------------------------------------------------------------ */
  /* IMAGE CYCLING — Base Item column with multiple compatible items     */
  /* ------------------------------------------------------------------ */
  function tickCycle() {
    document.querySelectorAll('.cycle-wrap').forEach(function (el) {
      var raw = el.getAttribute('data-cycle');
      if (!raw) return;
      var items;
      try { items = JSON.parse(decodeURIComponent(raw)); } catch (e) { return; }
      if (!items || items.length < 2) return;
      var idx   = parseInt(el.getAttribute('data-cycle-idx') || '0', 10);
      idx = (idx + 1) % items.length;
      el.setAttribute('data-cycle-idx', idx);
      var img   = el.querySelector('.cycle-img');
      var label = el.querySelector('.cycle-label');
      var count = el.querySelector('.bi-count');
      if (img)   { img.src = items[idx].img; img.alt = items[idx].id; }
      if (label) label.textContent = itemLabel(items[idx].id);
      if (count) count.textContent = (idx + 1) + '/' + items.length;
    });
  }

  /* ------------------------------------------------------------------ */
  /* GLOBAL SEARCH                                                        */
  /* ------------------------------------------------------------------ */
  function initGlobalSearch() {
    var $input = $('#globalSearchInput');
    var $wrap  = $('#globalSearchWrap');
    var timer  = null;

    $input.on('input', function () {
      var val = this.value;
      $wrap.toggleClass('has-value', val.length > 0);
      clearTimeout(timer);
      timer = setTimeout(function () { runGlobalSearch(val); }, 180);
    });

    $('#globalSearchClear').on('click', function () {
      $input.val('').trigger('input').focus();
    });

    $(document).on('keydown', function (e) {
      if (e.key === '/' &&
          document.activeElement !== $input[0] &&
          !/input|textarea/i.test(document.activeElement.tagName)) {
        e.preventDefault();
        $input.trigger('focus');
      }
      if (e.key === 'Escape' && document.activeElement === $input[0]) {
        $input.val('').trigger('input').blur();
      }
    });
  }

  function runGlobalSearch(term) {
    var q = (term || '').trim();
    var anyMatch = [];

    DATA.groups.forEach(function (g) {
      ensureTableInit(g.slug);
      var api = tableRegistry[g.slug];
      if (!api) return;
      api.search(q).draw();
      var visible = api.rows({ search: 'applied' }).count();
      var $card   = $('#group-' + g.slug);
      var $col    = $card.find('.group-body');

      if (q) {
        if (visible > 0) {
          anyMatch.push(g.slug);
          $card.show();
          if (!$col.hasClass('show')) $col.collapse('show');
        } else {
          $card.hide();
        }
      } else {
        $card.show();
      }
    });

    var $noRes = $('#globalNoResults');
    if (q && anyMatch.length === 0) $noRes.removeClass('d-none');
    else $noRes.addClass('d-none');
  }

  /* ------------------------------------------------------------------ */
  /* GLOBAL FILTERS                                                       */
  /* ------------------------------------------------------------------ */
  var globalEnchOnly = false;

  function applyGlobalEnchFilterToTable(slug) {
    var api = tableRegistry[slug];
    if (!api) return;
    if (globalEnchOnly) {
      api.column(3).search('^(?!none$|nenhum$).+$', true, false).draw();
    }
  }

  function initGlobalFilters() {
    $('#gfEnchOnly').on('change', function () {
      globalEnchOnly = this.checked;
      Object.keys(tableRegistry).forEach(function (slug) {
        var api  = tableRegistry[slug];
        var $card = $('#group-' + slug);
        if (globalEnchOnly) {
          api.column(3).search('^(?!none$|nenhum$).+$', true, false).draw();
          $card.find('.filter-ench').val('yes');
        } else {
          api.column(3).search('').draw();
          $card.find('.filter-ench').val('');
        }
      });
    });

    $('#gfExpandAll').on('click', function () {
      DATA.groups.forEach(function (g) { $('#gb-' + g.slug).collapse('show'); });
    });
    $('#gfCollapseAll').on('click', function () {
      DATA.groups.forEach(function (g) { $('#gb-' + g.slug).collapse('hide'); });
    });

    $('#gfReset').on('click', function () {
      $('#globalSearchInput').val('').trigger('input');
      $('#gfEnchOnly').prop('checked', false).trigger('change');
      $('.filter-sub, .filter-ench').val('').trigger('change');
    });
  }

  /* ------------------------------------------------------------------ */
  /* SIDEBAR TOGGLE + MOBILE                                              */
  /* ------------------------------------------------------------------ */
  function initSidebarToggle() {
    $('#sidebarToggleBtn').on('click', function () {
      if (window.innerWidth <= 991.98) {
        $('body').toggleClass('sidebar-open');
      } else {
        $('body').toggleClass('sidebar-collapsed');
        try { localStorage.setItem('ib_sidebar_collapsed', $('body').hasClass('sidebar-collapsed') ? '1' : '0'); }
        catch (e) {}
      }
    });
    $(document).on('click', '.sidebar-scrim', function () {
      $('body').removeClass('sidebar-open');
    });
    try {
      if (localStorage.getItem('ib_sidebar_collapsed') === '1' && window.innerWidth > 991.98) {
        $('body').addClass('sidebar-collapsed');
      }
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /* BACK TO TOP                                                          */
  /* ------------------------------------------------------------------ */
  function initBackToTop() {
    var $btn = $('#backToTop');
    $(window).on('scroll', function () {
      $btn.toggleClass('visible', $(window).scrollTop() > 480);
    });
    $btn.on('click', function () {
      $('html, body').animate({ scrollTop: 0 }, 280);
    });
  }

  /* ------------------------------------------------------------------ */
  /* STATS                                                                */
  /* ------------------------------------------------------------------ */
  function paintStats() {
    $('#statTotalItems').text(DATA.generatedTotal);
    $('#statTotalGroups').text(DATA.groups.length);
  }

  /* ------------------------------------------------------------------ */
  /* INIT                                                                 */
  /* ------------------------------------------------------------------ */
  $(function () {
    initTheme();
    initLang();           // must run before buildSidebar / buildGroupCards
    applyTranslations();  // translate static [data-i18n] elements
    initSidebarToggle();
    paintStats();
    buildSidebar();
    buildGroupCards();
    initGlobalSearch();
    initGlobalFilters();
    initBackToTop();
    setInterval(tickCycle, CYCLE_MS);

    /* Initialize ALL Lucide icons (static HTML + dynamically added) */
    if (typeof lucide !== 'undefined') {
      lucide.createIcons({ nameAttr: 'data-lucide' });
    }

    /* Hide loading screen */
    $('#appLoading').fadeOut(220);
  });
})();
