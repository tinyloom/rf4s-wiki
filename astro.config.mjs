// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { loadEnv } from 'vite';

// `.env` is not copied into process.env when this config module loads, so read it
// through Vite's loadEnv (empty prefix = all variables). Keeping this at module top
// (instead of a function config) avoids a Starlight 0.43 + Astro 7 docs-loader issue.
const fileEnv = loadEnv(process.env.NODE_ENV || 'development', process.cwd(), '');
const site =
  fileEnv.SITE_URL ??
  process.env.SITE_URL ??
  'https://rf4s-wiki.tinyloom.workers.dev';

// https://astro.build/config
export default defineConfig({
  site,
  integrations: [
    starlight({
      title: 'Rune Factory 4 Special Wiki',
      description:
        'Unofficial fan wiki for Rune Factory 4 Special: items, recipes, monsters, quests, characters, maps, and guides.',
      head: [
        {
          tag: 'link',
          attrs: {
            rel: 'apple-touch-icon',
            href: '/apple-touch-icon.png',
            sizes: '180x180',
          },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'icon',
            type: 'image/png',
            href: '/favicon-32.png',
            sizes: '32x32',
          },
        },
        {
          tag: 'noscript',
          content:
            '<style>[data-home-prefs-toggle],[data-sidebar-toggle]{display:none!important}site-search button[data-open-modal]:disabled{opacity:.55;cursor:not-allowed}</style>',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/tinyloom/rf4s-wiki/blob/main/',
      },
      customCss: ['./src/styles/theme.css'],
      components: {
        EditLink: './src/components/EditLink.astro',
        Footer: './src/components/Footer.astro',
        Header: './src/components/Header.astro',
        Head: './src/components/Head.astro',
        MobileTableOfContents: './src/components/MobileTableOfContents.astro',
        PageTitle: './src/components/PageTitle.astro',
        SiteTitle: './src/components/SiteTitle.astro',
        TableOfContents: './src/components/TableOfContents.astro',
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/tinyloom/rf4s-wiki',
        },
      ],
      sidebar: [
        {
          label: 'About',
          items: [
            { label: 'About & Disclaimer', slug: 'about' },
            { label: 'Takedown & Removal', slug: 'takedown' },
          ],
        },
      ],
    }),
  ],
});
