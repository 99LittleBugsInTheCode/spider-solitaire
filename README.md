# 蜘蛛纸牌 (Spider Solitaire)

一个可直接用浏览器打开游玩的蜘蛛纸牌游戏。

## 来源与修改

本项目基于 GitHub 开源项目 [Hobbytowo/spider-solitaire-game](https://github.com/Hobbytowo/spider-solitaire-game)（MIT 许可证）的游戏逻辑，在保留核心规则（发牌、移牌、同花收牌、计分）的基础上进行了重写与增强：

- 改为**单文件 HTML**，双击即可运行，无需 npm / 构建工具
- 界面改为**中文**，采用绿色绒布赌场风格设计
- 支持**点击选牌**与**拖拽移牌**两种方式
- 新增**撤销**、**提示**、**自动收牌**功能
- 新增**计时器**、**步数**、**得分**、本地最高分记录
- 支持 **1 / 2 / 4 花色**三种难度
- 新增音效开关、规则弹窗、获胜弹窗、键盘快捷键
- 适配手机与窄屏（响应式布局）

原始项目的源代码保存在 `source-original/` 目录中，供对照与署名使用。

## 运行

直接用浏览器打开 `index.html` 即可。

## 操作说明

- 点击牌面选中一组牌，再点击目标牌或空列移动；也可直接拖拽
- 只能移动正面朝上且点数连续递减的牌组（花色不限）
- 可移到点数大 1 的牌上，或移到空列
- 点击右下角牌堆发牌（要求每列都有牌）
- 快捷键：N 新游戏 / U 撤销 / H 提示 / A 自动收牌 / D 发牌 / Esc 取消选择

## 🎮 在线试玩

部署在 Cloudflare Pages 上，打开即玩（建议使用 pages.dev 域名，workers.dev 域名在部分地区有 DNS 污染）。

## 许可证

本项目采用 [MIT 许可证](./LICENSE)。

Copyright (c) 2026 HayesLee (李海旭)

### 第三方署名

本项目的纸牌规则逻辑参考自开源项目：

- **spider-solitaire-game** — https://github.com/Hobbytowo/spider-solitaire-game
- Copyright (c) 2018 Weronika Kędziora
- 采用 MIT 许可证

原项目的完整许可证文本保留于 [source-original/LICENSE](./source-original/LICENSE)。

### 你可以做什么

- ✅ 自由使用、复制、修改、合并、发布、分发
- ✅ 用于商业目的
- ✅ 再授权、销售

### 唯一条件

保留上述版权声明与许可声明。

---

**联系作者**：HayesLee ｜ GitHub [@99LittleBugsInTheCode](https://github.com/99LittleBugsInTheCode) ｜ Gitee [@fourelevne](https://gitee.com/fourelevne)
