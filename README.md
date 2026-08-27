# ItemBound Compendium

# ItemBound Compendium — Catálogo Offline 1592 Skins Minecraft (Data-Driven + i18n)

    31 de julho de 2026

  O [ItemBound](https://www.curseforge.com/minecraft/texture-packs/itembound) é um resource pack popular (1.20.1) que adiciona **texturas custom via CIT (Custom Item Texture)** — renomeie item na bigorna → ganha skin única. São 1500+ skins. O problema: consultar no wiki/planilha é lento. O **ItemBound Compendium** resolve isso: catálogo offline, busca instantânea, i18n PT/EN, tema dark/light, 100% assets locais. Abre no browser, funciona sem internet.

## Arquitetura: Data-Driven, 4 Arquivos JS

```
ItemBound_Compendium/
├── index.html          # ~600 linhas, estrutura semântica, data-i18n attrs
├── assets/
│   ├── css/
│   │   ├── bootstrap.min.css     # Bootstrap 5.3 local
│   │   ├── styles.css            # Design system CSS Custom Properties
│   │   └── datatables.min.css    # DataTables Bootstrap 5
│   ├── js/
│   │   ├── jquery-3.7.1.min.js
│   │   ├── datatables.min.js
│   │   ├── datatables.responsive.min.js
│   │   ├── datatables.bs5.min.js
│   │   ├── lucide.min.js         # Lucide Icons
│   │   ├── translations.js       # window.IB_TRANSLATIONS (i18n EN/PT)
│   │   ├── data.js               # window.ITEMBOUND_DATA (~100KB, 1592 skins)
│   │   └── app.js                # ~2500 linhas IIFE, lógica completa
│   ├── fonts/pixel-font.woff2    # Fonte pixel custom
│   └── icons-pack/               # 1592+ ícones PNG (16x16) — opcional, lazy
├── splash-loading.html           # Splash screen (embed no index)
└── favicon.ico
```

  Carregamento: `translations.js` → `data.js` → `app.js`. Zero ES Modules, zero bundler — `window` globals compartilham estado.

## Dados: window.ITEMBOUND_DATA (100KB JSON Embutido)

```
// data.js (simplificado)
window.ITEMBOUND_DATA = {
  version: "1.9",
  minecraft: "1.20.1",
  groups: [
    {
      id: "book-covers",
      label: {en: "Book Covers", pt: "Capas de Livro"},
      subgroups: [
        {id: "blue-books", label: {en: "Blue Books", pt: "Livros Azuis"}, items: [...]},
        {id: "green-books", label: {en: "Green Books", pt: "Livros Verdes"}, items: [...]}
        // 8 subgrupos total
      ]
    },
    // 36 grupos total: bows-plus, capes, costumes, custom-elytras...
  ],
  items: [
    // 1592 objetos flat (para busca global)
    {group: "book-covers", subgroup: "blue-books", icon: "icons-pack/book_blue_1.png",
     name: {en: "Blue Book I", pt: "Livro Azul I"},
     wc: "blue_book_1",
     base: {id: "minecraft:written_book", img: "base/written_book.png"},
     ench: null,
     sub: "blue-books"}
  ]
};
```

  Estrutura dual: `groups[]` (hierárquico pra sidebar/tabelas) + `items[]` (flat pra busca global). Cada skin tem: ícone custom, nome display i18n, `wc` (workbench name = nome na bigorna), item base vanilla (ID + imagem), encantamento requerido (ou `null`), subgrupo.

## i18n Completo: PT/EN em Tudo

  `translations.js` expõe `window.IB_TRANSLATIONS`:

```
window.IB_TRANSLATIONS = {
  en: {
    ui: {search: "Search...", groups: "Groups", filterEnch: "Only enchanted", ...},
    groups: {"book-covers": "Book Covers", "bows-plus": "Bows Plus", ...},
    items: {"blue_book_1": "Blue Book I", ...},      // 1592 nomes
    enchantments: {"minecraft:sharpness": "Sharpness", ...},
    footer: "Data from ItemBound v1.9..."
  },
  pt: {
    ui: {search: "Buscar...", groups: "Grupos", filterEnch: "Apenas encantados", ...},
    groups: {"book-covers": "Capas de Livro", "bows-plus": "Arcos Plus", ...},
    items: {"blue_book_1": "Livro Azul I", ...},
    enchantments: {"minecraft:sharpness": "Afiação", ...},
    footer: "Dados do ItemBound v1.9..."
  }
};
```

  Troca de idioma: `localStorage.setItem('itembound-lang', 'pt')` → `app.applyTranslations()` percorre `[data-i18n]` e `[data-i18n-placeholder]` e substitui textos. Detecta `navigator.language` no primeiro load.

## Busca: Global + Por Grupo (DataTables)

    - **Busca global (header):** linear search em `items[]` (nome PT/EN, item base, encantamento). Atalho / foca input. Resultados mostram grupo + subgrupo.

    - **Tabelas por grupo:** DataTables 1.13 server-side-style (mas client-side). Paginação (10/25/50/100/Todos), busca interna, ordenação, coluna Subgrupo responsiva (esconde em mobile).

    - **Filtro global:** checkbox "Apenas itens com encantamento" → filtra `items[]` onde `ench !== null`.

## Tema Dark/Light: CSS Custom Properties System

```
:root {
  --color-bg: #0d1117;
  --color-surface: #161b22;
  --color-border: #30363d;
  --color-text: #e6edf3;
  --color-text-muted: #8b949e;
  --color-primary: #58a6ff;
  --color-primary-hover: #79b8ff;
  --color-danger: #f85149;
  --shadow-sm: 0 1px 2px rgba(0,0,0,.3);
  --shadow-md: 0 4px 8px rgba(0,0,0,.4);
  --space-1: 4px; --space-2: 8px; --space-3: 16px; --space-4: 24px;
  --radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px;
  --font-mono: 'JetBrains Mono', monospace;
  --font-pixel: 'pixel-font', monospace;
}

[data-theme="light"] {
  --color-bg: #ffffff;
  --color-surface: #f6f8fa;
  --color-border: #d0d7de;
  --color-text: #24292f;
  --color-text-muted: #656d76;
  --color-primary: #0969da;
  --color-primary-hover: #0860ca;
}
```

  Toggle no header (ícone Lucide sun/moon) → `document.documentElement.dataset.theme = 'dark'|'light'` → `localStorage` persiste. Respeita `prefers-color-scheme` no primeiro load.

## UX Details

    - **Splash screen:** logo + progress bar até `DOMContentLoaded` + DataTables init

    - **Sidebar colapsável:**

    - **Botão voltar ao topo:** aparece após scroll 200px, `scrollTo({top:0, behavior:'smooth'})`

    - **Pixel font custom:** `assets/fonts/pixel-font.woff2` para ``, contadores, badges

    - **Hero stats dinâmicas:** "1592 skins • 36 grupos" atualizam com filtros globais

    - **Tooltips Bootstrap:** nos ícones header (sidebar, theme, lang)

## Deploy

    1. Servir pasta estática (Apache, Nginx, GitHub Pages, Netlify, Vercel, `python -m http.server`)

    2. Abrir `index.html`

## Limitações Conhecidas

    - Dados read-only — sem edição no UI (favoritos, anotações pessoais)

    - `data.js` ~100KB carrega tudo upfront — sem lazy-load de grupos

    - Busca linear `O(n)` — sem indexação (Fuse.js, MiniSearch, ou inverted index)

    - Sem Service Worker — offline não garantido oficialmente

    - Sem roteamento profundo — não linkável pra grupo/skin específico (`#group/book-covers`)

    - Ícones custom em `icons-pack/` não versionados no repo (peso ~50MB) — reference only

    - Single-page — SEO limitado (meta tags estáticas apenas)

  Para catálogo de referência pessoal, resolve 100%. Para wiki comunitária, precisaria: Service Worker + Cache API, indexação busca (MiniSearch), roteamento (hash/history), favoritos + export/import JSON, modo comparação side-by-side, API de contribuições (PRs pra data.js).

    Autor: Keven Castilho (kevencastilho.github.io). Jul/2026. Vanilla JS IIFE + Bootstrap 5/jQuery/DataTables/Lucide locais, CSS Custom Properties design system, i18n PT/EN completo, localStorage persistence. 100% assets locais, zero CDN, zero build, zero backend.

