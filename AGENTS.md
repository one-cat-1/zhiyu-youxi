# AGENTS.md

## 这个工作区是什么

《完美人生：一号公寓》：一个非商业同人网页互动游戏，取材自小说《我的治愈系游戏》前一百章。玩家扮演韩非，在两张可第一人称行走的 3D 地图之间往返：**表世界**暮色北街的现实调查线（派出所厉雪、深空科技体验馆黄赢、北街 15 号院片场试镜、21 号院魏有福父亲等），以及**里世界**幸福小区一号公寓十层鬼楼（看电视入室的实时仪式、无面鬼追逐与躲藏、不要回头、镜神的游戏、瞳屋、楼长试炼、七块拼图合魂、三段现实收网与三结局）。

已接入的玩法系统：背包与真实生效的道具、等级（Lv.1–7）特权、可分配属性点、8 个可升级技能（Q/R 主动槽）、444 号聊天室、18 段 Canvas 过场动画、角色语音（本地离线配音优先，未命中才回退 Web Speech → 合成角色音色）、实时的危险事件与死亡回床（不死档、不清进度，**融合版新增永久属性/物品代价**）、4 套玩家形象（其一接入带骨骼与 6 段动作的 GLB）、第一/第三人称切换（V），以及基于 Python 标准库的双人联机（大厅、状态/进度同步、聊天、位置共享、求援实时画面共享、面对面交易、双人看电视与连坐）。**BUILD 4.2 融合版**（见 `docs/玩法与视觉层全清单_融合版.docx`）进一步接入：26 种怪物 + 实时近战（轻/重击、格挡、闪避、偷袭、体力、四梯度武器与耐久）、7 位可强杀的悲剧亡魂 BOSS 及屠戮路线/专属结局、现实经营（演员事业/居所家具/车库/店铺公司/四系研发/手动档案墙/怪物图鉴）、**6000×3000 五片区 3D 城区**（8 条道路、31 处实体体量、30 个门面交互 + 出租屋家门、动态车流行人、昼夜 3D 光照、同一 Three.js 世界内的 3D 驾驶）、**32 个可步行室内 3D 实例与玩法热点**（含玩家出租屋）、常驻生命条与快捷装备栏、全部玩家形象的手持武器/攻击臂动作、19 种造型与攻击动作各异且带姓名/血条的主动怪物、跨层持久追击，以及严格午夜/04:00 黑盒惩罚。

## 形态与关键边界

- **纯静态、无构建、无外链**：`index.html` 可直接 `file://` 打开（`开始游戏.bat` 即此方式），推荐桌面 Edge/Chrome 且需要 WebGL。WebGL 初始化失败时自动回退到保留的旧版 Canvas 2D 俯视世界，逻辑与存档不受影响。
- 渲染用本地打包的 Three.js r128（`game/code/vendor/three.min.js` + `GLTFLoader.js` + `SkeletonUtils.js`，MIT）。场景、贴图、人物、过场基本由代码/CanvasTexture 程序化生成；随仓库落地的二进制资源只有荷花少女模型（`game/assets/models/players/nv2.glb`，另有 file:// 用的嵌入副本 `nv2.embedded.js`）与离线配音 mp3（`game/assets/voice/`），没有任何外链或 CDN 依赖。
- 界面样式分两层：`game/styles/main.css` 负责布局与基础样式，`game/styles/ui-theme.css` 在它之后加载，只做统一视觉的覆盖与增强，不改布局尺寸与脚本钩子（`[data-action]`、`#hud` 内各 id 全部保留）。
- 联机由 `server.py` 提供（Python 3 标准库，自实现 WebSocket 与房间转发，不落盘）；`开始联机.bat` 以 `--host 0.0.0.0 --port 8787` 启动。同一局域网的附近设备自动发现走 UDP（发现端口默认同 `--port`，可用 `--discover-port` / `--no-discover` 调整），客户端由 `multiplayer.js` 调 `/api/discover`（`file://` 下回退请求 `http://127.0.0.1:8787/api/discover`）；传统 4 位房间号联机保留在大厅页面折叠区。`server.py` 的静态服务有意拒绝 `tests/`、`backups/`、`tools/`、`server.py`、`.git`，不要放宽；游戏运行时文件统一放在 `game/` 下（入口 `index.html` 仍在根目录）。客户端在 `game/code/features/multiplayer.js`，依赖 `window.__WMRS__` 与 `GameData.AVATARS`，必须在 `game.js` 之前加载。
- 所有脚本都是 classic script（非 ESM），通过全局对象协作，加载顺序写在 `index.html` 末尾且存在真实依赖：`core/data → assets/voice/index.js（台词→配音文件表，非逻辑脚本）→ assets/models/players/manifest.js（模型清单同步版）→ features/audio → features/voice → features/cinematics → features/multiplayer → features/avatar-preview → render/render-2d-toolkit → render/render-2d-scenes → render/render-2d-fallback → vendor/three.min → vendor/GLTFLoader → vendor/SkeletonUtils → render/render3d → render/render3d-indoors → render/render3d-apartment → core/world → features/neighbors → features/night → core/progression → core/fusion-rules → core/state → features/fusion → features/combat → features/driving → core/game`（脚本在 `game/code/`，配音索引在 `game/assets/voice/`，模型清单在 `game/assets/models/players/`，样式入口是 `game/styles/main.css` → `ui-theme.css` → `fusion.css`）。新增脚本要按依赖插入该序列。融合版全局对象：`GameFusionRules / GameFusion / GameCombat / GameDriving`。
- 历史快照仅保留在 Git 历史（清理前提交 `82f7517`）；`tests/` 是自动化验收脚本，不是游戏运行时。

## 长期约定

1. **保持零依赖与离线可玩**：不引入构建步骤、CDN、必须安装的 npm 运行时依赖；新资源本地化。改动不能破坏 `file://` 直接打开。
2. **存档兼容**：进度在 `localStorage['wmrs_save_v2']`，元数据（结局图鉴、玩家形象偏好）在 `wmrs_meta_v2`，另有 `wmrs_view_mode_v1`、`wmrs_voice_v1`、`wmrs_look_v1`（鼠标灵敏度，`{ sens }`）。旧版 v1 存档不兼容且不会被误读。新增/变更存档字段时，要在读取既有 v2 存档时补默认值或迁移（相关逻辑集中在 `game/code/core/state.js` 的状态规范化/迁移路径）。融合版新增 `weapons / weapon / weaponDurability / killedEnemyIds / destroyedEvidence / slaughterPath / realEstate / vehicle / career / company / research / archive / bestiary / fusion / permanentBuff / gameHour / nightWindowActive / blackboxWarnStage / blackboxMissPenaltyTriggered / nightDeathCount`，BUILD 4.2 新增 `indoorId / indoorReturn` 与 `fusion.windowCountdownActive / windowVisited`；旧 v2 档缺省自动补默认值。`attrs` 取消 30 点软上限，死亡最低：体力/脑力/幸运 1、魅力 -20。`fusion.strictCycle` 仅作为旧存档兼容字段保留，不再参与门禁判断；完成看电视返回现实后 `fusion.timeUnlocked=true`，此后无论是否打开过今日待办，白昼都拒绝戴头盔，午夜未赴约/04:00 滞留都会真实惩罚。
3. **联机语义**：服务器不存盘，断线后可继续单人进度。共享剧情进度只通过 `COOP_SHARED_FLAGS` 白名单合并；`tv_done` 及物品/装备所有权各自结算，不共享。物品交换要求同图且距离达标，双方都确认才原子结算。求援查看端只能给出建议，不能替求助方选择。
4. **玩家形象与模型**：形象定义在 `game/code/core/data.js` 的 `AVATARS`，模型清单在 `game/assets/models/players/manifest.json`（浏览器同步副本 `manifest.js`）。只有 manifest 标 `ready` 且 GLB 存在时加载模型（目前仅 `nv2` 荷花少女：8 根骨骼、6 段动作 Idle/Walk/Run/Jump/CrouchIdle/CrouchWalk）；`index.html` 加载 `manifest.js`，`Game3D.loadAvatarGltf()` 在 `file://` 或 `.glb` 加载失败时读取 `<id>.embedded.js`（由 `tools/sync_player_models.py` 从 GLB 生成），保证 file:// 单机/联机房主自己的模型与队友一致。修改模型/清单后必须运行 `python tools/sync_player_models.py`；其余三套回退到 `makePerson('player_<id>')` 内置低模。模型重建用 `tools/build_hehua_glb.py`（需外部 Blender 4.2 LTS，不是项目依赖）；`玩家形象参考/` 下的原始素材与 zip 保持原样不改。`tools/hunyuan3d_generate.py` 仅用于通过混元 3D API 生成并登记新形象，API Key 只从环境变量 `TENCENT_TOKENHUB_API_KEY` 或已被 `.gitignore` 的 `tools/.hunyuan3d_key` 读取，绝不写入仓库、脚本或文档。
5. **内容边界**：非商业同人，对白与短歌为自写/意译，不复制原著原文；剧情与设定以 `game/code/core/data.js` 和 `README.md` 为准，原著本身未定论的问题保持开放，不把推断写成既有情节。原三种结局与关键流程（如楼长试炼不可中途退出、死亡只回床不重开主线进度）是设计约定；融合版新增的屠戮结局「血色黎明」与原三结局并列收录，不替换、不覆盖原结局，死亡永久代价不得清空主线进度或删除拼图/主线文书/剧情信物。**当前范围边界**：表世界 6000×3000 五片区 3D 城区的每栋建筑（含公交总站）与玩家出租屋都有可按 E 进入的可步行 3D 室内（`D.INTERIORS` 32 个独立实例、15 套主题布局，`render3d-indoors.js` 负责几何与碰撞，`state.indoorId / indoorReturn` 存档）。室内热点可直接休息/诊疗/打开对应经营、事业、车库、研发、档案、图鉴、待办面板或回家头盔；但各店仍复用主题布局与楼体标题/配色，未做到每店完全独一无二的几何，经营面板内部也仍以文字/卡片为主。黑盒时间规则在 `timeUnlocked`（完成看电视返回现实）后严格生效，不再依赖 `strictCycle`；怪物为 19 种程序化低模 + 7 种剧情亡魂，各自身体各异并带程序化攻击动作，普通怪物全部主动攻击，友善剧情 BOSS 仅在和平交谈阶段保持可交流、进入屠戮路线或受击后开战；已警觉怪物按房门→走廊→楼梯井寻路跨层追击，换层不重置。驾驶主路径为同一 Three.js 世界内的 3D 车模与追尾/车内相机，仅 WebGL 不可用时回退 Canvas 2D 俯视驾驶。
6. **说明同步**：`README.md` 是玩家与开发者的主说明（操作键位、系统、数据结构、验收结果），游戏内“帮助”界面也列有键位。修改操作键位、玩法规则、脚本或数据形态时同步更新这两处；`README.md` 里各测试的通过数是历史记录，不是需要维持的常量。
7. **角色配音资源**：全量台词（359 条）的 MiMo 离线配音在 `game/assets/voice/`：`index.js`（台词原文 → mp3，`window.GameVoiceIndex`）、`vNNNN_*.mp3`、`samples/`（voicedesign 音色母本）、`script.json`→`lines.json`→`samples.json`（台词快照 → 选角/导演提示 → 生成清单）。`game/code/features/voice.js` 按**台词原文逐字**查表播放（`HTMLAudioElement`，file:// 可播），未命中才回退 Web Speech → blip。重生成：`node tools/voice_cast.mjs` → `python tools/mimo_tts.py --design` → `python tools/mimo_tts.py --jobs 8`（增量；`--force` 重生成全部；`--check N` 用 MiMo ASR 回读抽查）。**改台词文本哪怕一个字，旧配音就对不上**，改了 `startDialog` 的句子要同步重生成；MiMo Key 只从 `MIMO_API_KEY` 或已被 gitignore 的 `tools/.mimo_key` 读取，绝不写入仓库/脚本/文档。

## 验证方式

- 静态与数据：`node tests/validate-data.mjs`（数据、可达性、闸门、3D 资源与脚本加载顺序）。`node tests/core-rules.mjs` 用 Node 直接 import `data/world/progression/state`，不起浏览器即可验证存档规范化、成长上限与视线规则；改这四个模块时优先跑它。
- 融合版专项：`node tests/fusion-rules.mjs`（纯规则 94 项：迁移、时间门禁、武器/伤害、掉落与屠戮后果、事业/置业/车库/公司/研发/档案、死亡与抹杀、结算）、`node tests/fusion.mjs`（浏览器 37 项：经营 UI、战斗动作与击杀、损失清单、昼夜门禁/黑盒抹杀、3D 驾驶、屠戮结局与图鉴）、`node tests/city3d.mjs`（浏览器 21 项：6000×3000 五片区 3D 建模、真实碰撞、门牌进入室内、步行进入四新区、动态车流行人、昼夜光照、3D 追尾/车内驾驶）与 `node tests/overhaul.mjs`（浏览器 32 项：常驻血条、装备栏、手持物、四套形象手部攻击动作、32 个室内、怪物主动攻击/移速/不同造型/名字血条/跨层追击、午夜未赴约与 04:00 滞留惩罚）；改 `data / world / state / render3d / render3d-indoors / render3d-apartment / render-2d-fallback / progression / fusion-rules / fusion / combat / driving / fusion.css` 时必跑。
- 浏览器验收：`tests/*.mjs` 通过零依赖 CDP 工具（`tests/cdp.mjs`，用 Node 内置 WebSocket 驱动无头 Edge，Edge 路径写死为默认安装位置）跑真实键鼠流程。`playthrough`、`mechanics`、`firstperson`、`systems`、`thirdperson`、`hehua-avatar`、`danger-coop`、`nearby-lan`、`voice`、`file-open` 各有专项；`hehua-avatar`、`danger-coop`、`nearby-lan` 会自行启动 `server.py`（分别用 8799、8795 以及 8811/8812 + UDP 8893 等端口），跑前确认端口未被占用，跑完确认没有残留无头浏览器。失败时查看对应的 `tests/*-last.log` 与 `tests/shots/`。`tests/capture*.mjs` 只是在 `docs/screenshots/` 下重生成展示图，不属于功能验收。
- 手动复核最简单的方式是直接打开 `index.html`；测联机时同一浏览器双开需用一个普通窗口加一个 InPrivate 窗口，避免共用同一份 `wmrs_save_v2`。
- 不要为核实功能去执行发布、清空存档或删除备份等破坏性操作；改完只需跑与改动相关的测试并对关键路径作说明。

## 用户要求

- 每次任务完成之后，需要拉取和推送git
