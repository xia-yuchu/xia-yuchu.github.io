// 修改这里就能更换站名、昵称和个人简介。
export const site = {
  title: '山屿小记',
  name: '夏屿初',
  bio: '喜欢折腾AI与网络的人',
  about: '碰到感兴趣的问题，我喜欢先动手试试，再把过程写下来。这里放着我的折腾记录、学习笔记，还有一些自己用得上的小工具。',
};

export const profileDescription = site.bio.replace(/。?$/, '。') + site.about;

export const categories = ['折腾记录', '学习笔记', '小工具'] as const;

// 在方括号内复制一组 { ... }, 即可增加一个项目。外部链接用完整的 https:// 地址。
export const projects = [
  {
    title: '阅读时间计算器',
    description: '粘贴一段文字，统计字数，估算读完它需要几分钟。内容只在浏览器里处理。',
    href: 'projects/reading-time/',
  },
];

export const url = (path = '') => /^https?:\/\//i.test(path)
  ? path
  : import.meta.env.BASE_URL.replace(/\/?$/, '/') + path.replace(/^\/+/, '');
