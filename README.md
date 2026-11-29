# dsh-exam-countdown

DeepSeek Harness (DSH) 的考试倒计时胶囊:常驻**窗口右下角**,考前显示「倒计时 考试 19天」,考试期间变「进行中」,考完变「结束 🎉」。名称、日期、颜色、宽度、外观、玻璃质感——全部可自定义。

An exam countdown pill for DeepSeek Harness, parked flush in the viewport's bottom-right corner. Name, dates, accent color, width, skin and glass blur — all customizable.

## 效果预览 / Screenshots

**右下角的倒计时胶囊(玻璃管进度条)/ The pill in the corner with its glass-tube progress bar:**

![倒计时胶囊](pill-corner.png)

**设置面板(点开胶囊即可调整一切)/ The settings panel — click the pill to tune everything:**

![设置面板](settings-panel.png)

## 它在哪里显示 / Where it shows

固定悬浮在**窗口右下角**(贴角,不占会话布局);进入会话后如果输入框卡片到达角落,自动上移避让,从不遮挡发送按钮。所有页面可见——包括新会话首页。

It floats at the **bottom-right corner of the window** on every screen (hero included), and hops above the composer card whenever that card would be covered.

## 可以自定义什么 / What's customizable

| 设置 | 说明 |
|---|---|
| 名称 | 考试、项目、任何倒计时主题 |
| 开始 / 结束日期 | 只选日期不选时刻;结束日期当天整天都算考试中 |
| 强调色 | 圆点、进度条、玻璃染色三处统一;默认道奇蓝,可"跟随状态"自动变色 |
| 外观 | 浅色(白)/ 深色(黑)/ 跟随界面 |
| 玻璃透明 | 磨砂玻璃质感开关(半透明底 + 背景模糊 + 高光描边) |
| 宽度 | 拖住胶囊左端的同心弧把手自由拉伸,右端始终贴角 |

| Setting | Detail |
|---|---|
| Label | Any countdown theme |
| Start / End date | Date-only picking; the end date counts as exam day |
| Accent color | One color across dot, bar and glass tint; custom or state-based |
| Skin | Light / dark / match app |
| Glass blur | Glassmorphism toggle |
| Width | Drag the concentric-arc handle on the left edge |

## 安装 / Install

在 dshmarket 搜索 `dsh-exam-countdown`,或:

```sh
dsh plugin --profile web add dsh-exam-countdown
```

桌面端请在插件市场里点「安装」。

## 使用 / Usage

1. 重启 DSH 后,窗口右下角出现倒计时胶囊;首次使用会自动弹出设置面板;
2. 填写名称与开始/结束日期,保存;
3. 拖住胶囊左端的弧形把手调整宽度;点击胶囊可再次打开设置;
4. 「恢复默认」回到空白配置。

## 兼容性 / Compatibility

- DSH `>=0.2.1-rc.2 <0.4.0-0`(在 0.2.2-rc.5 上开发验证)
- Web 端与桌面端 UI 均可 / Works in the desktop app and the web UI

## 技术说明 / Technical notes

- 纯客户端,零依赖、零网络、零文件访问:能力扫描应为空 / Client-only: the capability scan should come back empty
- 液态玻璃配方:低模糊(8-14px)+ 低透明度底 + 不对称四边高光 + screen 混合扫光层 / Liquid-glass recipe: low blur, low-alpha tint, asymmetric specular rim, screen-blended sheen
- 悬浮层经 `createPortal` 挂到 `document.body`,遵循宿主对 composer 覆盖层的定位要求 / The overlay portals to `document.body` per the host's overlay rules

## License

MIT
# dsh-exam-countdown

DeepSeek Harness (DSH) 的考试倒计时胶囊:常驻**窗口右下角**,考前显示「倒计时 考试 19天」,考试期间变「进行中」,考完变「结束 🎉」。名称、日期、颜色、宽度、外观、玻璃质感——全部可自定义。

An exam countdown pill for DeepSeek Harness, parked flush in the viewport's bottom-right corner. Name, dates, accent color, width, skin and glass blur — all customizable.

## 效果预览 / Screenshots

**右下角的倒计时胶囊(玻璃管进度条)/ The pill in the corner with its glass-tube progress bar:**

![倒计时胶囊](docs/pill-corner.png)

**设置面板(点开胶囊即可调整一切)/ The settings panel — click the pill to tune everything:**

![设置面板](docs/settings-panel.png)

## 它在哪里显示 / Where it shows

固定悬浮在**窗口右下角**(贴角,不占会话布局);进入会话后如果输入框卡片到达角落,自动上移避让,从不遮挡发送按钮。所有页面可见——包括新会话首页。

It floats at the **bottom-right corner of the window** on every screen (hero included), and hops above the composer card whenever that card would be covered.

## 可以自定义什么 / What's customizable

| 设置 | 说明 |
|---|---|
| 名称 | 考试、项目、任何倒计时主题 |
| 开始 / 结束日期 | 只选日期不选时刻;结束日期当天整天都算考试中 |
| 强调色 | 圆点、进度条、玻璃染色三处统一;默认道奇蓝,可"跟随状态"自动变色 |
| 外观 | 浅色(白)/ 深色(黑)/ 跟随界面 |
| 玻璃透明 | 磨砂玻璃质感开关(半透明底 + 背景模糊 + 高光描边) |
| 宽度 | 拖住胶囊左端的同心弧把手自由拉伸,右端始终贴角 |

| Setting | Detail |
|---|---|
| Label | Any countdown theme |
| Start / End date | Date-only picking; the end date counts as exam day |
| Accent color | One color across dot, bar and glass tint; custom or state-based |
| Skin | Light / dark / match app |
| Glass blur | Glassmorphism toggle |
| Width | Drag the concentric-arc handle on the left edge |

## 安装 / Install

在 dshmarket 搜索 `dsh-exam-countdown`,或:

```sh
dsh plugin --profile web add dsh-exam-countdown
```

桌面端请在插件市场里点「安装」。

## 使用 / Usage

1. 重启 DSH 后,窗口右下角出现倒计时胶囊;首次使用会自动弹出设置面板;
2. 填写名称与开始/结束日期,保存;
3. 拖住胶囊左端的弧形把手调整宽度;点击胶囊可再次打开设置;
4. 「恢复默认」回到空白配置。

## 兼容性 / Compatibility

- DSH `>=0.2.1-rc.2 <0.4.0-0`(在 0.2.2-rc.5 上开发验证)
- Web 端与桌面端 UI 均可 / Works in the desktop app and the web UI

## 技术说明 / Technical notes

- 纯客户端,零依赖、零网络、零文件访问:能力扫描应为空 / Client-only: the capability scan should come back empty
- 液态玻璃配方:低模糊(8-14px)+ 低透明度底 + 不对称四边高光 + screen 混合扫光层 / Liquid-glass recipe: low blur, low-alpha tint, asymmetric specular rim, screen-blended sheen
- 悬浮层经 `createPortal` 挂到 `document.body`,遵循宿主对 composer 覆盖层的定位要求 / The overlay portals to `document.body` per the host's overlay rules

## License

MIT
