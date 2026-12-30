// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import rehypeNewTabLinks from './src/utils/rehype-new-tab-links.mjs';

// https://astro.build/config
export default defineConfig({
  // The site property should be your final deployed URL
  site: process.env.SITE || 'https://ivanalbizu.eu',
  // Only use base path for GitHub Pages deployments
  // For Netlify/Vercel, leave this undefined (no base path)
  base: process.env.BASE_PATH || undefined,
  integrations: [mdx(), sitemap()],
  markdown: {
    rehypePlugins: [rehypeNewTabLinks],
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
  devToolbar: {
    enabled: false
  }
});
