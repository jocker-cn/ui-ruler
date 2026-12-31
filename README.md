# UI Ruler

Measure a web page without opening DevTools. UI Ruler draws dimensions, gaps and optional CSS layout guides over the page. It runs as a Chrome or Edge extension or as a bookmarklet.

[Download the extension](https://github.com/jocker-cn/ui-ruler/releases/latest) · [中文说明](#中文说明)

![Dimensions and spacing in the demo dashboard](docs/colors.png)

## Install

1. Download **ui-ruler.zip** from Releases and extract it to a permanent folder.
2. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked** and select the folder containing `manifest.json`.
3. On a regular website, press **Alt + Shift + U** or click the extension icon. If the shortcut is unavailable, assign it at `chrome://extensions/shortcuts` or `edge://extensions/shortcuts`.

For a quick demo, open [index.html](index.html) locally and click **Try it here**. Drag **UI Ruler** to your bookmarks bar for the bookmarklet. Only the extension supports starting with a browser shortcut. Some sites block bookmarklets.

## Controls

Drag the dotted handle to move the toolbar. Use − and + to resize it from 70% to 150%, or click the percentage to restore the original size and position. The chevron collapses the toolbar to a movable handle. The extension remembers size and position locally.

The toolbar starts hidden for screenshots. Press **H** to show it. Press **E** to switch between English and Chinese. The extension remembers the language locally.

| Key | Action |
| --- | --- |
| D | Toggle element sizes in CSS pixels |
| S | Toggle gaps between neighboring siblings |
| L | Toggle Flexbox and Grid outlines |
| A | Switch between the whole page and inspection |
| U / G | Select the parent or show up to 100 visible direct children |
| H | Show or hide controls and freeze the selection in inspection mode |
| C / P | Clear selection or pause and resume |
| Esc | Remove the overlay |

Click an element to inspect its computed styles. Click a second element to pin a comparison. Padding and margin values run clockwise from the top.

Slate labels mark boxes, plum marks text, teal marks controls and blue marks media. Rust and amber show horizontal and vertical distances between border boxes. These can differ from the CSS gap.

## Layout only

Press **L**, then **D** and **S** from the default view. Purple dashed lines show Flex direction and wrapping. Blue dashed lines show Grid columns × rows. Labels include the computed gap when specified.

![Flex and Grid layout guides](docs/layout.png)

## Scope and development

Measurements use DOM bounding boxes. Identical boxes are merged, dense pages may still crowd labels, and grid counts are estimates for complex track definitions. Browser-internal pages, content inside frames, closed shadow roots and individual canvas shapes are outside the overlay. To use the extension on local HTML files, enable file URL access in its settings.

The extension uses activeTab and scripting for on-demand injection and storage for the language setting. It sends no page data to a server.

Load the repository root as an unpacked extension. Edit `ruler.js` or `demo.template.html`, then run `node build.mjs` to rebuild the standalone demo. No package installation is required.

## Package the extension

Run `npm install` to install the ZIP utility from your configured npm registry. Then run `npm run package` to check the scripts, rebuild the demo and create a verified `ui-ruler.zip` in the project root. The extension itself has no runtime dependencies.

### Signed CRX

Run `npm run package:crx` to build both ZIP and CRX3 files using Chrome. Set `CHROME_PATH` if Chrome is installed in a custom location. Keep a secure backup of `~/.ui-ruler/ui-ruler.pem`. The packer reuses this private key to keep the extension ID stable. Never distribute the key.

[Chrome distribution rules](https://developer.chrome.com/docs/extensions/how-to/distribute) restrict self-hosted extensions on Windows and macOS to managed installations. For public one-click installs, submit the ZIP to the Chrome Web Store.

## 中文说明

执行 `npm run package:crx` 可以同时生成 ZIP 和 CRX。请妥善备份用户目录下的 `.ui-ruler/ui-ruler.pem`，后续打包会自动复用它。请勿分享私钥。普通 Windows 和 macOS 用户无法在 Chrome 中直接拖入安装自签名 CRX。

首次打包先运行 `npm install`，npm 会使用本机配置的公共或私有仓库。之后运行 `npm run package` 即可生成并校验项目根目录的 `ui-ruler.zip`。直接加载本地扩展无需安装依赖。

拖动左侧点阵手柄移动工具栏，点击 − 和 + 缩放，点击百分比恢复默认大小和位置。点击箭头可折叠或展开工具栏。扩展会在本地记住大小和位置。

下载并解压发布页中的 **ui-ruler.zip**。在 Chrome 或 Edge 的扩展管理页面开启开发者模式，加载包含 manifest.json 的文件夹。打开普通网页，按 **Alt + Shift + U** 启用或关闭。

默认隐藏工具栏，按 **H** 显示，按 **E** 切换语言。**D** 控制尺寸，**S** 控制相邻元素间距，**L** 控制 Flex 和 Grid 布局。按 **A** 进入单选模式，依次点选两个元素即可对比。**H** 固定标注截图，**Esc** 退出。

本地打开 index.html 可试用或拖入书签栏。书签版需点击启动。更新扩展后请在扩展管理页面重新加载。
