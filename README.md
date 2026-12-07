# 偏光图室·交叉偏振选档

偏光图室的 4 位馆藏摄影员在固定架上翻拍釉色样件。此前手记两片偏振轴，翻过样件后容易选错交叉角，而且灰卡曝光代价与反光残余分开登记。摄影助理把各样件两分量线性测值录入，拍摄员据共同取档结果做实际翻拍。

## 业务模块

1. 翻拍台
2. 反光测项
3. 偏振选档
4. 拍样交接
5. 演算对照

核心数据包括 样件测项、偏振方向、选档交接单。

## 浏览器计算

用相对偏振轴差的 cos² 模型加上漏光底，模拟偏振反光的衰减。非偏振漫反射分量按实测滤镜通过率保留。先按最大剩余反光和曝光补偿双门槛筛档，再从通过档中优先选反光最弱的角度。曝光补偿为恢复漫反射灰卡到无镜基准所需的 EV。实际颜色与噪声须拍样复查。

预置方案和演示资料由 `src/domain/` 提供。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数和结果，已有签发记录可随结果导出 JSON。首次打开时装载样例，刷新时保留浏览器状态。

### 签发凭证、测值修订与旧单复核

- **签发即冻结**：复核员每次签发交接单时，会把该演算所选各样件**当时的测值**、方案参数和所选档位（角度、双门槛指标）固化为凭证（`Handoff.voucher`，凭证号 `VCH-<演算 id>`），与实时测项、演算历史分开保存。
- **凭证可复算**：导出的交接 JSON（`format: polarizer-handoff-v2`）包含冻结测值、参数、档位、独立复算结果、样件修订历史和复核结论；用其中数据按同一 cos² 模型重算即可得到同一角度（如六件样件的 90°）。
- **更正保留旧值**：录入员保存测值更正时，系统自动把更正前的完整测值写入该记录的「测值历史」（`Item.revisions`），旧值不会被覆盖；记录页「测值历史」可查看逐项新旧对照与更正前全量快照。
- **旧单复核**：复核员在「拍样交接」打开已签发旧单，可对照各样件最新测值分别复算「凭证冻结旧测值」「最新测值·原档位」「最新测值·重新选档」三种口径，给出 `usable / renew / invalid` 结论与逐条依据（含更正字段、门槛余量、相邻角对照），结论写回同一张交接单并随凭证导出。题述批次中 PX02 漏光底 1.3%→3% 后，原 90° 档复算最大残余反光 11.74%（≤15%）、曝光 1.32 EV（≤1.4 EV），重新选档仍为 90°，结论为旧单仍可用于当天拍样。
- **幂等签发**：同一演算（runId）只允许一张交接凭证；重复点击签发或复核后重试签发都返回既有结果，不会新增重复凭证；重复复核只刷新同一条结论。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18870。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 09:00 录入鸟纹釉片的偏振轴和漫反射灰卡测值。
2. 核对漆盒小样的反光测量比例。
3. 以 15° 角步长扫描一圈无向轴。
4. 将角度选择限制在 60° 左右的夹具工作区。
5. 放宽灰卡补偿预算，复核固定角度的残余反光。
6. 将档位、最大残余比例和曝光补偿写入拍样交接。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  五个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               「反光测项」的录入字段与初始样例
    controls.ts              「偏振选档」的参数与对比方案
    analysis.ts              按偏振角差和漏光底估计反光压制与曝光补偿
  pages/                     路由页面
    Overview.vue             「翻拍台」的示例图与当前进度
    Records.vue              「反光测项」的维护、检索和分组筛选
    Workbench.vue            「偏振选档」的参数调整、选样与复核结果
    Handoff.vue              「拍样交接」的历史、签发与凭证下载
    Compare.vue              「演算对照」对照两次演算的参数、输入、指标和发现
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    RecordEditor.vue         编辑记录与确认删除
    RecordTable.vue          显示业务明细并进入编辑
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
  core/                      共享数据模型与本地工作流
    types.ts                 录入记录、计算结果、快照、凭证、复核和身份类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调记录更新（含旧值修订）、演算、幂等签发与复核
    storage.ts               站点隔离存储、样例装载与读写保护、旧状态归一化
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    voucher.ts               凭证构建、凭证复算、测值差异与旧单复核结论
    exports.ts               创建和下载含冻结测值/复算/复核的交接 JSON
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图、复核、凭证与修订历史样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
.dockerignore                排除依赖、日志和本地构建目录
.gitignore                   排除本地开发产物与环境文件
```

> 跨页面组件还包括 `components/RevisionHistory.vue`（测值修订历史）、`components/VoucherEvidence.vue`（签发凭证测值与复算校验）和 `components/ReviewConclusion.vue`（复核结论与三口径对照）。
