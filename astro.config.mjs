import { defineConfig } from 'astro/config';

// GitHub 自动提供仓库全名。用户主页部署在根路径，普通仓库部署在 /仓库名/。
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
const root = owner && owner.toLowerCase() + '.github.io';
const base = repo && repo.toLowerCase() !== root ? '/' + repo + '/' : '/';

export default defineConfig({
  site: root ? 'https://' + root : 'http://127.0.0.1:4321',
  base,
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  markdown: { shikiConfig: { theme: 'github-dark' } },
});
