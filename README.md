# 灯塔湾 · Lighthouse Bay

**新版试玩**　[立体街区近景](./TideLab/Examples/CliffWalk.html)　·　[12 秒加盖实录](./TideLab/Gallery/Vertical.mp4)　·　[自由搭建与动态海水](./TideLab/TideLab.html)　·　[水面与搭建实机对照](./TideLab/Examples.html)　·　[操作说明](./TideLab/README.md)　·　[四款游戏实机参考](./References.html)

用 Blender 部件与 Three.js 搭建一座可自由扩建的海岛。主岛通过三维波函数坍缩（WFC）生成局部地形和街巷，点击海面可以添加街屋、花园或集市，栈桥自动连回海岸。

![灯塔湾的退台花园、二楼连廊和临海石阶](./TideLab/Gallery/Vertical.png)

## 快速试玩

下载或克隆仓库后，在支持 WebGL 2 的浏览器中打开 TideLab/TideLab.html。点「看示例」观察从海面扩建到逐层加盖。选「街屋」后点击红瓦屋顶可以加盖，点外墙可以换造型。「楼层」提供加层、减层、露台、台地和连廊工具。两个版本都能离线运行，打开试玩无需安装依赖。

根目录保存原版工程。新版代码、实录和样例集中在 TideLab 子目录。早期概念与方案在 Preproduction 中。第三方游戏参考页需要联网，游戏截图由各自的 Steam 商店页面提供。

## 原版三维生成器

先用支持 WebGL 2 的桌面浏览器打开 [LighthouseBay.html](./LighthouseBay.html)。三维模型、着色器和程序已内嵌，单独复制这一个文件也能运行，不依赖网络、服务器或 Blender。

[场景设定集](./Artbook.html) 将 A 版概念、5 张拆件设定图、模型名称、尺寸、放置说明、14 张实机截图与 [25 秒视频](./Gallery/Tour.mp4) 放在一起。请在解压完整项目后打开，保留相邻文件夹。

## 先试这四件事

1. 拖动旋转、滚轮缩放、右键平移。点右侧太阳切换晴昼、黄昏与夜晚。用环绕键看背面，按 R 回到初始机位。
2. 点「路线」查看从木栈桥经广场到塔门的路径。点「搭建回放」观看分层装配。点「WFC 求解」后可逐步播放或拖动时间轴，观察黄色选择格与青色传播格。
3. 点「局部编辑」后选网格替换植被，或点「下一块空地」寻找临路的 2 × 2 地块。可加盖平房、白屋或阳台屋。已有普通民居可换造型。先锁定喜欢的地块，再重算邻域。每次修改都会重新检查通路。
4. 点击右上角导出按钮，保存 PNG、GLB 或 JSON。JSON 记录生成参数、锁定格和按顺序重放的编辑，适合稍后继续。PNG 保存纯场景。GLB 导出完整静态模型，适合导入 Blender。切换种子或重新生成会移除手工编辑，请事先保存。

H 隐藏或显示界面，Esc 关闭面板。触屏用单指旋转、双指缩放或平移。灯塔山坡是两座建筑的紧凑样板，调整岛屿半径和增建房屋请切换至整岛。

## 预设与模型

| 预设 | 种子 | 用途 |
|---|---:|---|
| [Harbour](./Examples/Harbour.json) | 1864 | 默认全岛，7 座建筑，4 段上山石阶 |
| [Hillside](./Examples/Hillside.json) | 1865 | 6 × 6 灯塔山坡，观察楼梯与支撑关系 |
| [Inlet](./Examples/Inlet.json) | 2438 | 缩小岛屿、提高海岸起伏 |
| [Pines](./Examples/Pines.json) | 7387 | 降低建筑密度，增加植被 |
| [Sunrise](./Examples/Sunrise.json) | 1047 | 8 座建筑的暖色黄昏 |

从「导出与保存」选「载入方案」可打开以上文件。精确复现需要同时保留尺寸、密度、植被权重、海岸参数和编辑记录。

| 内容 | 可编辑源文件 | 交换文件 |
|---|---|---|
| 整岛 | [Harbour.blend](./Models/Harbour.blend) | [Harbour.glb](./Models/Harbour.glb) |
| 山坡 | [Hillside.blend](./Models/Hillside.blend) | [Hillside.glb](./Models/Hillside.glb) |
| 59 个模型条目 | [BayKit.blend](./Models/BayKit.blend) | [BayKit.glb](./Models/BayKit.glb) |

模型条目总数包括整栋模型、可替换的立面、屋顶、花藤和其他分件。用 [中文索引](./Models/部件索引.md) 查 Blender 中的英文对象名。Blender 场景按地形、道路、建筑、植被、港口分集合，相同模型共用网格。只改一处时先让该网格成为单用户。实体配色存于 Col 顶点色，工作台可选择「实体模式 → 颜色 → 属性」。整岛的可编辑地形有 130 个格，浏览器和 GLB 将它们合并成一张网格。

## 生成分工

- **布局**。整岛为 16 × 16 × 6，山坡为 6 × 6 × 4。横向一格 4 米，层差 2 米。海岸形状来自带种子的轮廓扰动。港口、灯塔、关键建筑用地和主通路由布局规则预先安排，保留从海面到高地的构图。
- **三维 WFC**。每个体素维护 31 种模块的位集合，六向兼容表见 [Rules.json](./Models/Rules.json)。楼梯以相邻两层的上下口配对。求解器按加权香农熵选格，传播规则，发生局部矛盾时恢复候选并换选。地表种类、部分高度与支路参与求解。
- **住宅**。把一栋住宅的 2 × 2 地基作为整体。对邻近地块建立稀疏约束图，限制相邻同款立面和屋顶。塔、商店和玩家手动指定的建筑保留原型。花草和部分道具根据已求出的地块布置。
- **检查**。按生成完成后的道路接口重新建图，检查楼梯两端、建筑占地、门前道路和从起点出发的连通性。出现孤立支路就换一组求解选择。蓝色候选格及数字来自实际日志，场景底图用于指示空间位置。搭建演示按视效需要分层播放。
- **画面**。Blender 的几何和顶点色由脚本构建。Three.js 实例化复用模型，着色器叠加冷暖分层、纸感细纹、近岸碎光和泡沫。GLB 和 Blender 文件提供静态模型与水面，动态海水、灯塔光束、树木摇动、海鸥和渔船动画由网页版处理。设定图由内置 ImageGen 按 [提示词](./Art/prompts.txt) 生成，没有用作三维场景贴片。

## 验证与边界

- [批量记录](./Tests/generation.json) 覆盖 512 个种子，每个种子各跑整岛和山坡。共 1,024 组通过邻接、标高、门前通路和同参数复现检查，16 次因孤立支路重新求解。该批次未触发局部回溯。
- [浏览器检查](./Tests/browser-results.json) 覆盖操作、回放、建房、撤销、锁定、存档复现、导出、预设载入和窄屏布局。[模型往返检查](./Tests/model-results.json) 记录重新导入 GLB 后的网格、顶点色和三角形数量。
- [桌面离线测试](./Tests/offline-results.json) 在 RTX 3060 笔记本、1600 × 1000 的 Chrome 窗口中进行。一次实测从导航到检测到场景可操作为 2.24 秒，120 帧的帧间隔中位数为 7.0 毫秒，页面使用约 34.3 MiB 的 JavaScript 堆。该内存值不含显存和浏览器进程，结果会随设备和刷新率变化。测试期间无网络请求。
- 通行检查按格子接口与可达图进行。演示提供自由相机，没有角色控制器、物理碰撞体或室内地图。局部编辑以单格与 3 × 3 邻域为主，主路和塔址受保护。
- 当前版本使用固定类型的港湾与高地布局。换种子会改变岸线、楼梯转向、支路、局部高度、住宅组合与植被。少量地标位置刻意保持稳定。

## 修改与重建

验证环境为 Windows、Blender 5.3.1、Node.js 24、Three.js 0.180.0 和 Chrome。运行成品无需安装开发依赖。在项目根目录执行 npm ci 安装锁定版本，之后按需使用下列命令。重建脚本会覆盖相应生成文件，手工修改的 Blender 文件请另存。

~~~powershell
npm.cmd ci
$blender = (Get-Command blender.exe).Source  # 也可填写本地可执行文件的完整路径
& $blender --background --factory-startup --python-exit-code 1 --python Src\kit.py
npm.cmd run build
& $blender --background --factory-startup --python-exit-code 1 --python Src\assemble.py
npm.cmd test
npm.cmd run check:ui
node Tests/offline.mjs
& $blender --background --factory-startup --python-exit-code 1 --python Tests\check_models.py
~~~

修改浏览器代码后只需运行 node build.mjs。若改了布局规则，需要同步运行 node Src/bake.mjs 再重建整岛源文件。浏览器检查会自动重新导出两个场景 GLB。脚本默认使用本机 Chrome，可通过 CHROME 环境变量指定其他兼容的 Chromium 程序路径。

使用 npm.cmd run gallery 重新导出实机截图，npm.cmd run film 生成高码率无声片源 Gallery/LighthouseBay.mp4。设定集内置的 Gallery/Tour.mp4 是其轻量播放版，1600 × 960，30 帧每秒。视频使用真实三维相机和场景帧录制。依赖许可见 [Three.js](./THREE-LICENSE.txt) 和 [fflate](./FFLATE-LICENSE.txt)。

## 开源许可

项目原创内容按 [MIT 许可](./LICENSE) 发布。Three.js 与 fflate 保留各自的许可声明。外部链接中的游戏、商标和图片归相应权利人所有，不包含在本项目许可范围内。
