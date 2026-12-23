# 海港灯火 · Harborlight

> 暴风雨之夜，礁石暗藏。扫动灯塔的光束，把迷途的船带回港湾。

《海港灯火》是一款**单文件部署、无运行时外部依赖、离线可玩**的浏览器小游戏。源码按职责拆分在 `src/`（HTML 模板、分区 CSS、ES Modules JS），通过 `npm run build` 打包为单文件 `index.html`：样式压缩内联，SDK 与游戏脚本分别经**混淆 + 加密**后内联，并带浏览器端同步解密加载器。画面全部由 Canvas 2D 实时绘制，声音全部由 Web Audio 实时合成，不加载任何外部图片、音频、字体或第三方库。平台能力（登录、云存档、排行榜）由 `fishpi-play@0.0.6` 提供，构建时已内联进 `index.html`，运行时不访问 CDN。支持桌面与移动端，内置简体中文与英文；未登录或离线时仍可完整游玩并保存本地最佳分。

| 标题（中文） | 对局（中文） |
| --- | --- |
| ![标题界面](docs/screenshots/title-zh.jpg) | ![对局界面](docs/screenshots/gameplay-zh.jpg) |
| ![手机竖屏对局](docs/screenshots/mobile-play-zh.jpg) | ![结算界面](docs/screenshots/gameover-zh.jpg) |

## 立即开始

- **直接打开**：双击 `index.html` 用浏览器打开即可离线/游客游玩（`file://` 可运行；为符合浏览器自动播放策略，首次点击或按键后才会启用声音）。登录、云存档与排行榜需要通过 HTTP(S) 从站点根路径访问。
- **本地服务器**（手机同局域网访问时推荐；联调平台功能请使用 `localhost` 或 `127.0.0.1` 根路径，平台对本地地址免域名白名单）：

  ```bash
  cd /home/hancel/project/game
  python3 -m http.server 8000
  # 电脑访问 http://localhost:8000/
  # 手机访问 http://<电脑局域网 IP>:8000/
  ```

- **运行环境**：任何支持 Canvas 2D 与 Pointer Events 的现代浏览器（Chrome / Edge / Firefox / Safari，桌面与移动端）。推荐桌面全屏；手机横屏、竖屏均可。
- **添加到主屏幕**：页面内置 `apple-touch-icon`、favicon 与移动 Web App 元标签；在 iOS Safari 的分享菜单中选择“添加到主屏幕”，会使用内置灯塔图标并以独立窗口运行（Android 可添加为快捷方式）。未附带 Web App Manifest / Service Worker，以保持单文件零依赖；游戏本身可离线打开。

## 玩法速览

1. 移动鼠标、手指拖动，或用方向键 / WASD 瞄准灯塔光束。
2. 让迷途的船处在光束里，它会自动转向，避开礁石，驶向岛屿前方的金色港湾灯。**光束里的船是安全的。**
3. 船若留在黑暗中，会继续漂流，可能触礁或漂出画面，熄灭一盏火焰并清空连击。三盏火焰全灭，本轮结束。

| 操作 | 鼠标 / 触屏 | 键盘 |
| --- | --- | --- |
| 瞄准光束 | 移动鼠标；手指在水面任意处按住拖动 | 方向键 / WASD |
| 开始 / 继续 / 重新开始 | 点击按钮 | `Enter` / `Space` |
| 暂停 / 恢复 | HUD 暂停按钮、面板按钮 | `P` / `Esc` |
| 静音开关 | HUD 扬声器按钮 | `M` |
| 切换语言 | 标题 / 暂停 / 结算面板右上角 `中文` / `EN` | Tab 聚焦后 `Enter` |
| 返回标题 | 结算面板“返回标题” | 结算时按 `Esc` |

### 计分与连击

| 事件 | 规则 |
| --- | --- |
| 救回小帆船 *skiff* | `100 × 当前连击倍率` |
| 救回大帆船 *galleon*（救回 5 艘后出现，28% 概率） | `250 × 当前连击倍率` |
| 连击倍率 | 连续救回时 `×1 → ×8`；超过连击窗口或失船则清零 |
| 连击窗口 | `max(4.4s, 6.2s − 0.045s × 已救回数)`，随进度略微收紧 |
| 连续救回 6 艘 | 火焰不满则**重燃 1 盏**；已满则 **+1,000 分**（每 6 连触发一次） |
| 最佳纪录 | 结算时自动保存到浏览器本地存储 |

> 精确公式、出生规则、碰撞半径与完整数值表见 [docs/DESIGN.md](docs/DESIGN.md)。

## 功能特性

- **单文件部署**：构建产物 `index.html` 包含全部 HTML、压缩 CSS、加密混淆后的游戏脚本与 SDK、SVG 图标、内联 PNG 主屏幕图标，以及内联打包的 `fishpi-play@0.0.6`；断网可玩，运行时无外部依赖。源码结构见[文件结构](#文件结构)。
- **平台账号（可选）**：通过 `fishpi-play@0.0.6` 接入 `https://play.adventext.fun`（游戏 key `lighthouse`）；标题面板支持登录/退出并显示头像与昵称，已有 token 自动校验，网络或平台故障只做轻提示，不影响游戏。
- **云存档**：登录后读写云端存档 `{ v: 1, best }`，与本地最佳分取较大值合并；本地更高或云端无有效存档时回写，云端更高时同步回本地，退出登录保留本地最佳。
- **分设备排行榜**：按设备分为 **PC 榜 `pc`** 与 **手机榜 `mobile`**（页面加载时按 `(pointer: coarse)` 与移动端 UA 判定，平板/触屏设备归入手机榜），每台设备只向对应榜单提交；排行榜面板提供 `PC 榜` / `手机榜` 标签页，默认显示当前设备榜单，可切换查看另一榜（前 20 名、头像/昵称/分数/救回与连击副行、我的名次、本人高亮、刷新与失败重试，401 自动失效退出）。结算时已登录且得分 > 0 自动提交到当前设备榜（附 `metadata: { rescued, combo }`，仅更高分刷新纪录），刚登录时若历史最佳 > 0 自动补交。
- **游客与离线降级**：未登录可完整游玩，本地最佳照常保存；结算面板与排行榜会提示登录，所有平台请求失败均不阻塞游戏。
- **实时画面**：风暴夜海、三层叠加的体积光束、条纹灯塔与礁石岛、金色港湾码头、船只与尾迹、雨丝、云影、闪电、爆炸碎片、回港粒子、镜头震动与红闪。
- **合成声音**：海浪（带通噪声 + 慢速 LFO）、雨声嘶鸣、低频和声铺底；启航三音、随连击叠加音程的救回和弦、回火琶音、奖励琶音、失船下行二音、触礁低鸣、远雷。静音设置持久化。
- **双语界面**：简体中文 / English。自动检测浏览器语言，面板角落一键切换并记忆，支持 `?lang=zh` / `?lang=en`。
- **节奏起伏**：2 艘船起步，随救回数提升同时在场上限（最多 6 艘）、缩短刷新间隔、小幅加速；5 艘后出现大帆船；6 连奖励提供“回火”翻盘机会。
- **可访问性**：完整键盘流程、清晰焦点环、`aria-label` 状态播报、`prefers-reduced-motion` 下关闭震动与弹入动画、系统字体栈（含思源宋体 / 黑体等 CJK 回退）。
- **移动端完整适配**：详见下一节。

## 平台接入（fishpi-play 0.0.6）

### 平台配置

| 项 | 值 |
| --- | --- |
| SDK | `fishpi-play@0.0.6`（依赖 `reconnecting-websocket`，构建时由 esbuild 打包为浏览器 IIFE 内联进 `index.html`） |
| 游戏 Key | `lighthouse` |
| 后端地址 | `https://play.adventext.fun`（`PLATFORM_BASE`） |
| 登录回调路径 | `/`（平台按 `当前页面 origin + 回调路径` 拼接，因此生产环境必须把游戏部署在站点**根路径** `/`） |
| 域名白名单 | 需在平台管理后台的 `domainWhitelist` 填入游戏生产域名（仅主机名，如 `game.example.com`，不带协议/路径）；`localhost` / `127.*` 免白名单 |
| 签名密钥 | 内嵌于 `index.html` 的 `SIGN_SECRET`（见下方安全提示） |

部署时只需把 `index.html` 放到已加入白名单的域名根路径即可；`https://<域名>/?...` 会由同一个 `index.html` 处理 OAuth 回调。不要把回调路径改成子路径，除非同步调整平台配置并确保游戏页面位于该路径。

### 登录与回调流程

1. 点击标题面板的「登录」（或排行榜内的「登录」）会调用 `sdk.login()`，请求 `/api/auth/login-url?gameKey=lighthouse&redirect=...`，回跳地址附带 `?auth=1`（从排行榜登录时额外带 `&board=1`），并保留 `?lang=`。
2. 平台跳转摸鱼派登录后回到 `/?openid...&redirect=...`；`index.html` 启动时调用 `sdk.initAuth()`，向 `/api/auth/verify` 换取 token 并存入 `localStorage['token_lighthouse']`，随后跳回不含登录参数的干净地址（`?lang=...&auth=1[&board=1]`），并清理标记参数。
3. 页面加载时若存在 token，会静默调用 `getUserProfile()` 校验：有效则调用 `connectRealtime()` 建立实时 WebSocket 连接（平台据此识别用户在线状态），并拉取云存档合并最佳分；普通刷新不会重复补交排行榜，只有刚登录（带 `auth=1`）且历史最佳 > 0 时补交一次；若从排行榜入口登录则自动重新打开排行榜。
4. 401 / `Invalid Token` 会清除 token、关闭实时连接并回到游客界面；主动退出登录同样关闭实时连接；其他网络错误不强制登出（保留 token，下次加载重试），游戏仍可离线游玩。

### 云存档与排行榜语义

- 云存档内容固定为 `JSON.stringify({ v: 1, best })`（上限 2MB，单槽位覆盖）。登录同步时读取云端与本地 `harborlight.best.v1` 取 `max`；云端更高同步回本地；本地更高或云端无有效存档则回写；`getArchive()` 失败时不会写入，避免误覆盖更高云端纪录。退出登录保留本地最佳分。
- 排行榜按设备分为 `board: 'pc'` 与 `board: 'mobile'` 两个独立榜单、`pageSize: 20`；设备分类在页面加载时确定：`matchMedia('(pointer: coarse)')` 为真或 UA 匹配移动设备（Android / iPhone / iPad / iPod / Mobile / HarmonyOS）进入手机榜，否则进入 PC 榜；当前设备只向自己的榜单提交，面板默认打开自己的榜单并支持切换查看另一榜。结算提交 `metadata: { rescued, combo }`（`combo` 为当局最高连击倍率 `×N`），副行显示「救回 N 艘 · 最高连击 ×M」；登录补交历史最佳时不带元数据（避免伪造历史场次数据）。服务端仅保留更高分；低分结算显示「云端最佳」。此前的 `default` 榜不再在界面展示。
- 提交结果会用于兜底更新本地最佳与云存档（例如其他设备已有更高分时），所有失败场景本地最佳都会保留并显示轻量状态。

### 构建与脚本保护

仓库已提交构建好的 `index.html`，直接部署/打开即可，无需在部署环境安装依赖。修改 `src/` 或升级依赖后重新构建：

```bash
npm install          # 安装 fishpi-play@0.0.6、esbuild 与 javascript-obfuscator
npm run build        # 生产构建：压缩 CSS/JS、脚本混淆 + 加密、内联 SDK，生成根目录 index.html
npm run build:dev    # 开发构建：不压缩、不混淆/加密，便于断点调试
npm run build:sdk    # 仅重新打包 fishpi-play 并替换 index.html 中的 SDK 块
```

构建管线（`scripts/build.mjs`）分四步：

1. 按文件名顺序拼接 `src/styles/*.css` 并用 esbuild 压缩，注入模板 `<style>`。
2. `scripts/build-sdk.mjs` 校验 `node_modules/fishpi-play` 版本必须为 `0.0.6`，用 esbuild 打包为设置全局 `window.FishpiPlay = { GameSDK }` 的 IIFE。
3. `src/js/main.js` 经 esbuild 打包为单文件 IIFE，再用 `javascript-obfuscator`（控制流平坦化、死代码注入、字符串数组 RC4 编码、十六进制标识符）混淆。
4. `scripts/lib/protect.mjs` 对混淆后的脚本再做 RC4 流加密 + Base64，只把密文与一个同步解密加载器写入 `index.html`；加载器在运行时解密并用间接 `eval` 在全局作用域执行，兼容 `file://` 与没有 `crypto.subtle` 的局域网 HTTP 场景。SDK 与游戏脚本分别保护，生成块带 `fishpi-play:start/end` / `harborlight-game:start/end` 标记与 `fishpi-play 0.0.6 (MIT)` 署名。

加固参数集中在 `scripts/lib/protect.mjs`（`OBFUSCATOR_OPTIONS` 与 RC4 加载器）；固定随机种子与由内容派生的密钥使重复构建结果可复现。`--no-protect` 跳过混淆加密但仍压缩，`--dev` 完全保留可读源码。

### GitHub Pages 部署

仓库内置 `.github/workflows/deploy-pages.yml`：推送到 `main` / `master` 或手动触发 `workflow_dispatch` 时，`build` 任务会校验 `index.html`、仅把 `index.html`（以及可选的根目录 `CNAME`、`404.html`）打包为 Pages artifact，再由独立的 `deploy` 任务发布到 GitHub Pages（`actions/configure-pages` + `upload-pages-artifact` + `deploy-pages`）。拆分构建与部署任务可避免重跑失败任务时再次上传同名 artifact 导致 `Multiple artifacts named "github-pages"`。

使用方法：

1. 在 GitHub 仓库 Settings → Pages → Build and deployment 中把 Source 设为 **GitHub Actions**。
2. 把仓库默认分支设为 `main` 或 `master`（或直接手动运行 workflow）。
3. **回调路径注意事项**：平台配置的登录回调为 `/`，必须部署在站点**根路径**。因此请使用自定义域名（在仓库根目录放 `CNAME` 并在 Pages 设置中绑定，如 `maze.net.time-pack.com`），或使用 `<user>.github.io` 根仓库；如果部署为 `https://<user>.github.io/<repo>/` 项目子路径，需要把平台后台的 `loginCallbackPath` 改成 `/<repo>/` 并同步调整本地部署路径。

### 安全提示

按 SDK 0.0.6 的设计，`submitScore` 的 HMAC 签名在浏览器内完成，因此 `SIGN_SECRET` 对任何玩家可见，**纯前端无法防止伪造分数**（签名只防传输篡改与重放）。构建时的脚本混淆与加密用于提高随手查看、复制或篡改脚本的门槛（浏览器必须能解密执行，无法做到真正保密，密钥与签名密钥在运行时仍可被提取）；如需降低影响，可在平台管理后台为 `lighthouse` 配置合理的 `minScore` / `maxScore`；要真正防作弊需要自建后端代理代签，超出静态单文件游戏范围。

## 移动端兼容

游戏从输入、布局到音频都为触屏设备做了专门处理，并通过移动仿真测试验证：

- **视口与安全区**：`viewport-fit=cover` 加 `env(safe-area-inset-*)` 适配刘海屏、灵动岛与底部横条；`#app` 使用 `position: fixed; inset: 0` 锁定全屏，不随地址栏伸缩出现页面滚动。
- **触控瞄准**：基于 Pointer Events；手指在画布任意位置按下即瞄准，按住滑动即可连续引航；画布 `touch-action: none` 防止拖动时页面滚动或缩放；检测到触摸 / 触控笔后，提示文案自动切换为“在水面上拖动光束……”。
- **防误触**：按钮 `touch-action: manipulation` 消除双击缩放延迟；画布与按钮关闭点击高亮与长按呼出菜单（`-webkit-tap-highlight-color`、`-webkit-touch-callout`），并禁用文本选择。
- **屏幕与旋转自适应**：
  - `resize`、`visualViewport.resize / scroll`、`orientationchange` 统一合并为每帧一次重排；尺寸与 DPR 未变化时直接跳过，避免重建波纹导致画面闪烁。
  - 旋转屏幕时按比例缩放正在进行的对局（船只、礁石、粒子、尾迹、飘字、瞄准点），不会重置本轮。
  - 横屏矮屏（高度 ≤ 620px）时，提示与奖励气泡移到顶部，避免遮挡港口；宽度 ≤ 360px 时收窄连击条并压缩标题面板，320px 宽也不溢出、不裁切。
  - 面板内容高于视口时可在面板内触控滚动（`-webkit-overflow-scrolling: touch; overscroll-behavior: contain`）。
- **触控目标与 HUD**：窄屏下暂停 / 静音按钮保持 42px 圆形点击区；HUD 左右两组在 320px 宽下仍不重叠（连击条在超窄屏自动收窄到 108px）。
- **高清屏与性能**：Canvas 以 `min(2, devicePixelRatio)` 渲染（例如 390×844 的 3x 屏输出 780×1688 画布），兼顾清晰度与填充率；`text-size-adjust: 100%` 防止横屏时系统放大文字；暂停时不再空转渲染。
- **移动音频**：首次触摸解锁 Web Audio；应用切到后台自动暂停；返回后若音频上下文处于 `suspended` / `interrupted` 等非 `running` 状态，触摸时自动 `resume()`。
- **标题 / 全屏元数据**：`mobile-web-app-capable`、`apple-mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style=black-translucent`、`apple-mobile-web-app-title=海港灯火`、`format-detection=telephone=no`，并内联 180×180 PNG `apple-touch-icon`。
- **已验证的移动场景**：Chrome 触屏仿真（DPR 3）下 390×844 竖屏、844×390 横屏、320×568、360×640、412×915、768×1024 布局；触摸开始、单指连续拖动引航得分、暂停/恢复点按、旋转与缩放重排；详见 [docs/TESTING.md](docs/TESTING.md)。可运行 `node tests/cdp-mobile-smoke.mjs` 一键复验。

### 在手机上打开

1. 电脑与手机连接同一 Wi-Fi，在项目目录执行 `python3 -m http.server 8000`，手机浏览器访问 `http://<电脑 IP>:8000/`。
2. 或把 `index.html` 发送到手机，用系统浏览器直接打开。
3. iPhone / iPad 可在 Safari 分享菜单中选择“添加到主屏幕”，带着灯塔图标以独立窗口游玩；Android 可添加为快捷方式。游戏本身可离线运行。

## 语言与本地化

- **默认语言判定顺序**：本地存储 `harborlight.lang.v1` → URL 参数 `?lang=zh` / `?lang=en` → 浏览器语言（`navigator.languages[0]`，以 `zh` 开头即中文）→ 英文。
- **切换**：标题、暂停、结算面板右上角的小圆角按钮显示目标语言（中文界面显示 `EN`，英文界面显示 `中文`），点击立即生效并写入本地存储。
- **翻译范围**：全部界面文案、动态提示、Canvas 飘字（触礁 / 漂失 / `WRECKED` / `LOST`）、按钮 `aria-label` 与 `title`、`<html lang>`、`document.title`、画布无障碍描述。
- **中文字体**：字体栈覆盖 macOS（宋体-简 / 苹方）、Windows（宋体 / 微软雅黑）、Linux（Noto Serif / Sans CJK SC）等系统字体，不依赖外部字体文件；针对中文调整了行高、字距与标题行盒，避免大字裁切。
- **新增语言**：在 `src/js/core/i18n.js` 的 `I18N` 中增加一份同键字典，扩展 `lang` 判定与切换按钮逻辑即可；`src/index.html` 中静态文案通过 `data-i18n` / `data-i18n-html` 驱动。修改后运行 `npm run build` 重新生成 `index.html`。

## 文件结构

```text
game/
├── index.html                         # 构建产物：单文件离线游戏（内联压缩 CSS、加密混淆脚本、内联 SDK）
├── src/
│   ├── index.html                     # HTML 模板（@inject:styles / @inject:sdk / @inject:game 占位）
│   ├── styles/
│   │   ├── 01-tokens.css              # 设计变量、基础重置、画布与光标
│   │   ├── 02-hud.css                 # HUD、连击条、火焰、暂停/静音按钮、提示与气泡
│   │   ├── 03-panels.css              # 遮罩与标题 / 结算 / 暂停面板
│   │   ├── 04-platform.css            # 面板栏、账号胶囊、云状态、排行榜
│   │   └── 05-responsive.css          # 语言按钮、CJK 排版、响应式媒体查询与减少动效
│   └── js/
│       ├── main.js                    # 入口：装配 UI 刷新、绑定输入、调试钩子、启动与平台初始化
│       ├── core/
│       │   ├── constants.js           # 平台配置、存储键、光束/连击常量、设备分榜判定
│       │   ├── math.js                # 数学、格式化、roundRect、减少动效检测
│       │   ├── storage.js             # 安全 localStorage 读写
│       │   ├── dom.js                 # DOM 元素引用缓存
│       │   ├── state.js               # 共享可变状态（world / runtime / game / platform / input）
│       │   └── i18n.js                # I18N 字典、语言判定、文案应用与切换
│       ├── audio/
│       │   └── sound-engine.js        # Web Audio 合成环境音与全部音效
│       ├── game/
│       │   ├── layout.js              # 视口重排、装饰层生成、光束缓存
│       │   ├── rocks.js               # 礁石随机生成
│       │   ├── beam.js                # 瞄准点约束与光束判定
│       │   ├── ships.js               # 船只生成、引导/迷航运动、碰撞与到港事件
│       │   ├── effects.js             # 环、飘字与粒子更新
│       │   ├── flow.js                # title/playing/paused/dying/gameover 状态机与重置
│       │   ├── scoring.js             # 连击计分、回火/奖励、失船反馈
│       │   ├── simulation.js          # 各模式逐帧模拟更新
│       │   ├── loop.js                # requestAnimationFrame 驱动与暂停节流
│       │   └── render/
│       │       ├── environment.js     # 海面、云、波浪、礁石、尾迹、雨、闪电/红闪/暗角
│       │       ├── ships.js           # 船只与进港前景层级
│       │       ├── structures.js      # 光束、码头、岛屿与灯塔
│       │       ├── effects.js         # 环、粒子、飘字
│       │       └── scene.js           # 单帧渲染顺序
│       ├── platform/
│       │   ├── url.js                 # OAuth 临时参数清理与回跳地址构造
│       │   ├── ui.js                  # 账号胶囊、云状态、排行榜 DOM 渲染
│       │   └── actions.js             # 登录/退出、云存档同步、提交、榜单请求与平台初始化
│       ├── ui/
│       │   ├── hud.js                 # HUD、静音按钮、提示、气泡
│       │   ├── panels.js              # 面板与遮罩显隐
│       │   └── input.js               # 指针/键盘/按钮事件与视口重排调度
│       └── debug/
│           └── hooks.js               # window.__harborlight 调试与测试钩子
├── scripts/
│   ├── build.mjs                      # 完整构建管线：样式 + SDK + 游戏打包、混淆、加密、输出 index.html
│   ├── build-sdk.mjs                  # 校验并打包 fishpi-play@0.0.6；可单独更新 SDK 块
│   └── lib/protect.mjs                # javascript-obfuscator 混淆 + RC4 加密 + 浏览器同步解密加载器
├── .github/workflows/deploy-pages.yml # GitHub Actions Pages 部署（仅发布 index.html）
├── package.json / package-lock.json   # 构建依赖（fishpi-play@0.0.6 + esbuild + javascript-obfuscator）
├── README.md                          # 本文件：上手、玩法、特性、平台接入、移动端、调试
├── docs/
│   ├── DESIGN.md                      # 设计文档：规则数值、状态机、平台接入、视觉 / 音频 / 移动端设计
│   ├── TESTING.md                     # 测试文档：环境、自动化、验收清单、已知限制
│   └── screenshots/                   # 文档截图（标题 / 对局 / 结算 / 手机竖屏）
├── tests/
│   ├── cdp-mobile-smoke.mjs           # 零依赖移动端 CDP 冒烟测试（Node ≥ 22 + Chrome）
│   └── platform-smoke.mjs             # 平台登录/云存档/排行榜模拟联调与多尺寸面板测试
├── node_modules/                      # 仅构建用，不参与部署（可忽略）
└── .gitignore
```

### 源码结构与构建产物

| 位置 | 内容 |
| --- | --- |
| `src/index.html` | 视口、深色配色、移动 Web App 元标签、SVG favicon、内联 PNG `apple-touch-icon`；画布 `#game`、HUD、提示、气泡与四个遮罩面板 DOM；三个构建注入标记 |
| `src/styles/` | 见上方文件树的五段 CSS：设计变量、HUD 与提示、面板、平台账号/排行榜、CJK 排版与响应式媒体查询 |
| `src/js/core/` | 常量、数学/绘图助手、安全存储、DOM 缓存、共享可变状态（`world` / `runtime` / `game` / `platform` 等）与 i18n |
| `src/js/game/` | 布局重排、礁石、光束、船只与物理、特效、模式状态机、计分/奖励、模拟更新、主循环；`render/` 按层拆分绘制并由 `scene.js` 合成 |
| `src/js/platform/` | URL 参数处理、平台 UI 渲染、登录/云存档/排行榜/提交与初始化；通过 `platform/ui.js` 与 `ui/hud.js` 解耦 |
| `src/js/ui/` | HUD/提示/气泡、面板显隐、事件与输入绑定、视口重排调度 |
| `src/js/debug/hooks.js` | `window.__harborlight` 只读快照与流程控制钩子 |
| `index.html`（构建产物） | 内联压缩 `<style>`、`<!-- fishpi-play:start -->` / `<!-- fishpi-play:end -->` 之间的加密混淆 SDK、`<!-- harborlight-game:start -->` / `<!-- harborlight-game:end -->` 之间的加密混淆游戏脚本 |

## 开发与调试

### 常用调参入口

- 光束：`src/js/core/constants.js` 的 `BEAM_HALF`（判定半角，0.172 rad）、`BEAM_EASE`（跟随速率 26）、`COMBO_BASE`（连击基准窗口 6.2s）。
- 布局：`src/js/game/layout.js` 的 `resize()` 中 `lantern.y = H * 0.60`、`dock.y = H * 0.895`、`islandHalf`、`beamRange`、`DPR` 上限 2。
- 船只与刷新：`src/js/game/ships.js` 的 `spawnShip()`（船型、速度、转向、28% 大帆船概率）；`src/js/game/simulation.js` 的 `updatePlaying()`（上限 `min(6, 2 + floor(rescued / 3))` 与刷新间隔）；`src/js/game/rocks.js` 的 `makeRocks()`（礁石数量与走廊）。
- 连击与奖励：`src/js/game/scoring.js` 的 `onSaved()`（窗口公式、倍率 `min(8, streak)`、每 6 连的回火 / +1,000 分支）。
- 文案与语言：`src/js/core/i18n.js` 的 `I18N` 字典。
- 平台配置：`src/js/core/constants.js` 的 `GAME_KEY`、`PLATFORM_BASE`、`SIGN_SECRET`。
- 调试钩子：`src/js/debug/hooks.js` 的 `window.__harborlight`。

### 调试钩子 `window.__harborlight`

| 成员 | 说明 |
| --- | --- |
| `state` | 只读快照：`mode`、`clock`、`W/H`、`score`、`best`、`rescued`、`lives`、`streak`、`mult`、`comboTimer`、`maxMult`、`lantern`、`dock`、`beamAngle`、`aim`、`beamRange`、`beamHalf`、`rocks`、`ships`、`audio`、`lang`、`events`（最近 24 条 `saved / wreck / lost / heal / bonus`）、`hintOn` |
| `platform` | 只读平台快照：`loggedIn`、`user`、`busy`、`authChecking`、`boardOpen`、`board`（`loading / error / total / myRank / items`）、`cloudStatus`、`cloudStatusText` |
| `startRun()` / `pause()` / `resume()` / `toTitle()` | 与界面按钮一致的流程控制（`startRun` 在 `playing / dying` 时忽略） |
| `setLanguage('zh' \| 'en')` / `toggleLanguage()` | 切换语言并持久化 |
| `openLeaderboard()` / `closeLeaderboard()` / `refreshLeaderboard()` | 打开（仅标题 / 结算态）、关闭、刷新排行榜 |
| `login()` / `logout()` | 与界面按钮一致的平台登录跳转 / 退出登录 |
| `debugGameOver(score, rescued, maxMult)` | 测试用：直接以指定成绩进入结算并走本地存档 / 平台提交路径（不用于正常游玩） |
| `setAim(x, y)` | 把瞄准点直接移到世界坐标 `(x, y)`（键盘瞄准模式，便于脚本化测试） |

### 本地存储键

| 键 | 值 | 说明 |
| --- | --- | --- |
| `harborlight.best.v1` | 整数字符串 | 本地最佳分；结算刷新、云端合并（取 max）或提交兜底更新时写入 |
| `harborlight.muted.v1` | `1` / `0` | 静音状态 |
| `harborlight.lang.v1` | `zh` / `en` | 用户手动选择的语言 |
| `token_lighthouse` | JWT 字符串 | 由 `fishpi-play` 管理的登录 token（key 为 `lighthouse`）；退出 / 401 时移除 |

云端（登录后）额外使用平台存档 `{ v: 1, best }` 与排行榜 `pc` / `mobile` 两个设备榜单。本地读写都包在 `try/catch` 中，隐私模式或 `file://` 禁用存储时自动降级，不影响游戏；此时平台 SDK 不可用会退化为纯本地模式。URL 中的登录临时参数（`openid.*`、`redirect`、`auth`、`board`）会在处理后用 `history.replaceState` 清理，保留 `lang` 等正常参数。

### 其他行为

- **自动暂停**：窗口失焦（`blur`）或页面隐藏（`visibilitychange`）时暂停并清空按键。
- **暂停节流**：暂停期间只重绘一帧（或在窗口尺寸变化后重绘一帧），不推进时钟。
- **键盘焦点**：`Enter / Space` 在 `playing` 时不会误触聚焦按钮；结算与标题的“返回标题”保留原生行为；标题界面 HUD 设为 `inert`，Tab 顺序干净。
- **调试参数**：`?lang=en` / `?lang=zh` 可强制界面语言（本地已有语言选择时以本地存储优先）。

## 测试与兼容性

- 已在 Linux + Chrome 158（headless）中，通过基于 Node 22 原生 `WebSocket` / `fetch` 的 CDP 脚本驱动**真实鼠标、键盘与触摸事件**完成桌面与移动仿真测试；无控制台报错。详见 [docs/TESTING.md](docs/TESTING.md)。
- 两套测试均直接读取构建产物根目录 `index.html`，修改 `src/` 后先重新构建再测试：

  ```bash
  npm run build
  npm test
  ```

- 一键移动端冒烟测试：

  ```bash
  node tests/cdp-mobile-smoke.mjs
  # 如需指定浏览器：CHROME_BIN=/path/to/chrome node tests/cdp-mobile-smoke.mjs
  ```

- 平台接入模拟联调测试（零第三方依赖，本地静态服务器 + 注入模拟 `fetch`，覆盖游客、token 恢复、云存档合并、`auth=1` 补交、结算提交与 HMAC 签名校验、排行榜、错误重试、401 失效、OAuth 回调自动登录、登录地址请求与多尺寸面板适配）：

  ```bash
  node tests/platform-smoke.mjs
  # 或一次运行两套测试：
  npm test
  ```

- **未覆盖**：真实摸鱼派账号的完整 OAuth 登录与线上真实排行榜读写需在部署域名下手动验收（自动化用模拟平台响应并校验了 HMAC 签名）；真实 iOS / Android 硬件上的音频听感、振动与长时间运行发热未人工验证；Firefox / Safari 未逐项实测（实现只使用标准 Canvas 2D、Pointer Events、Web Audio 与 ES2020 语法，并带 `webkit` 前缀与 `try/catch` 回退）。

> 生产构建的脚本经过混淆与加密，测试通过 `window.__harborlight` 钩子与真实 DOM/输入事件验证行为，不依赖源码文本；需要阅读源码调试时使用 `npm run build:dev` 生成未保护的 `index.html`（调试完记得再运行 `npm run build`）。

## 文档索引

- [docs/DESIGN.md](docs/DESIGN.md) — 设计文档：体验目标、核心循环、全部规则与数值、状态机、视觉 / 音频 / 移动端设计与关键决策。
- [docs/TESTING.md](docs/TESTING.md) — 测试文档：测试环境、已执行用例与结果、桌面 / 移动验收清单、已知限制。

## 素材与许可

游戏设计、代码、画面与声音均为本项目原创：画面由 Canvas 2D 代码实时绘制，音效由 Web Audio 实时合成，图标为内联 data URI，不包含第三方素材或外部字体文件。项目暂未附带正式开源许可证；如需公开分发，请先补充合适的许可证。
