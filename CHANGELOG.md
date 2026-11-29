# Changelog

## 0.1.2

- 定稿发布版。胶囊固定于窗口右下角贴角悬浮,进入会话时自动避让输入框卡片,不遮挡任何按键。
- 左端同心弧拖拽把手:自由拉伸胶囊宽度,右端始终对齐;压缩下限为"进度条归零、文字完整"。
- 玻璃管进度条:轨道为透明玻璃管(内壁高光),填充为顶部高光的液体渐变;压到最窄自动完全隐藏。
- 强调色三处统一(圆点/进度条/玻璃染色),默认道奇蓝 #1e90ff,可在设置中自定义,支持"跟随状态"自动变色。
- 深色/浅色/跟随界面三种外观,玻璃拟态可开关(不对称高光、低模糊液态玻璃配方)。
- 设置面板重设计:标题栏、对齐表单、iOS 式开关、标签页式外观选择、聚焦光晕、入场动画。
- 撤除全部调试诊断代码。

## 0.1.1

- 新增「每年自动」模式:按考研惯例(12 月第 3 个周六 08:30 – 次日 17:00)每年自动推算,无需手动改日期;编辑器可切换固定日期模式,想设哪天设哪天。
- 显示位置改为输入框卡片右下角外侧、底边与卡片平齐(经 createPortal 挂到 document.body,遵循宿主对 composer 覆盖层的定位要求)。
- Add a yearly-auto mode (third Saturday of December, 08:30 through next-day 17:00, recomputed every year) alongside the fixed-date mode; the pill now floats just outside the composer card's bottom-right corner, bottom-aligned with it, portaled to document.body per the host's overlay rules.

## 0.1.0

- 首个版本:输入框停靠区倒计时胶囊,内联编辑器,localStorage 配置。
- First release: composer-dock countdown pill, inline editor, localStorage config.
