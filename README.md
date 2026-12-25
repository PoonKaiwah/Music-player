# Sonora — Apple Music 风格跨平台全音源音乐播放器

**Sonora** 是一款参考 **macOS 原生 Apple Music 浅色通透美学**打造的跨平台桌面音乐播放器（React 19 + TypeScript + Vite 6 + Electron 35）。内置多音源适配器架构，开箱即可在线播放完整曲目与全球音乐电台，并原生支持连接 Navidrome/Jellyfin 私人无损曲库、自建网易云 API 扩展以及本地无损文件夹扫描。

## 核心亮点

- **Apple Music 浅色通透极简设计**：纯白画布、毛玻璃侧边栏、顶部一体胶囊播控窗、苹果红 `#FA243C` 强调色、一键深浅色切换。
- **全屏动态流光歌词页**：通过离屏 Canvas 提取当前专辑封面 4 组主色调，驱动液态流光渐变背景，配合 LRCLIB / 本地 `.lrc` / 网易云双语同步歌词、景深模糊与点击跳转进度。
- **多源在线曲库与高可扩展性**：
  - **Audius 开放流媒体（开箱即播，免密钥）**：320kbps 完整音轨、每周热门榜、按流派探索与全站搜索。
  - **Radio Browser 全球在线广播（开箱即播，免密钥）**：数万个全球直播电台，支持华语、日韩、Lo-Fi、爵士、古典等标签筛选。
  - **Apple / iTunes 全球曲库目录**：主流华语/欧美/日韩歌手检索、600px 高清封面与 30 秒试听。
  - **Navidrome / OpenSubsonic & Jellyfin**：标准 MD5 加盐鉴权，直连私有无损 FLAC/ALAC 云曲库。
  - **自部署网易云 API & Jamendo CC 曲库**：在「数据源与设置」中填入自建 `NeteaseCloudMusicApi` 地址或 Jamendo `client_id` 即可无缝融合进全源搜索。
  - **本地无损音乐库**：支持 MP3 / FLAC / WAV / M4A / ALAC / OGG，自动提取 ID3 标签、内嵌封面、Hi-Res/Lossless 标识与同目录 `.lrc` 歌词。
- **专业 Web Audio 音频引擎**：双通道淡入淡出（Crossfade 0–12s）、10 段图形均衡器（9 套预设 + 自定义）、实时 FFT 频谱可视化、倍速播放、睡眠定时器与系统 MediaSession 联动。
- **Electron 桌面端增强**：macOS 隐式标题栏、自定义 `sonora-media://` Range 分片本地音频协议、悬浮置顶透明桌面歌词窗、迷你播放器模式与全局媒体快捷键。

## 快速开始

```bash
# 安装依赖
pnpm install

# 以 Electron 桌面客户端启动（推荐本机使用）
pnpm run dev:desktop

# 或以 Web 预览模式启动（内置 Vite 代理，浏览器直接访问）
pnpm run dev:web

# 运行单元测试与类型检查
pnpm test
pnpm run typecheck

# 打包桌面安装包
pnpm run build:mac    # macOS DMG / ZIP
pnpm run build:win    # Windows NSIS
pnpm run build:linux  # Linux AppImage
```
