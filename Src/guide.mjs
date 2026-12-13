import fs from 'node:fs'
const kit=JSON.parse(fs.readFileSync('Models/catalog.json','utf8'))
const pageNames=['美术基准','全景拆件','建筑部件','地面拼接','植被与道具','港口与渔船']
const files=['00-Cove','01-Kit','02-Architecture','03-Terrain','04-Flora','05-Harbor']
const zh={
 Lighthouse:'红顶灯塔',LightTower:'灯塔塔身',Beacon:'灯室与环廊',Villa:'山墙白屋',Casa:'阳台屋',Cottage:'坡顶平房',Market:'条纹篷商店',
 Window:'蓝色百叶窗',Portal:'拱门入口',Shades:'蓝白遮篷',Urn:'陶盆鲜花',Barrel:'木桶',Crate:'木箱',Bench:'长椅',Fence:'木围栏',Lantern:'街灯',BasketStand:'水果摊',
 Aleppo:'地中海伞松',Olive:'广场橄榄树',Cypress:'柏树',Bush:'矮灌木',Bougainvillea:'三角梅',Daisies:'白色野花',Poppies:'粉色野花',MeadowFlowers:'草叶与花点',Rock0:'礁岩一',Rock1:'礁岩二',Rock2:'礁岩三',
 Steps:'十级石阶',Pier:'木栈桥',PierCap:'末端系船桩',Quay:'石砌驳岸',Parapet:'石栏',Cliff:'岩壁饰面',Straight:'直路',Corner:'直角转弯',Tee:'三岔路',Cross:'十字路',Square:'石板广场',End:'路端平台',Well:'石砌树池',Boat:'蓝白渔船',Meadow:'草地平台',Ledge:'直线台地',Headland:'凸角台地',Cove:'转角台地',Coast:'临海台地'
}
const sub={walls:'立面与门窗',roof:'屋顶与烟囱',blooms:'花藤与盆栽'}
for(let a of kit){
 let [root,suffix]=a.name.split('_')
 a.zh=zh[root]+(suffix?' · '+sub[suffix]:'')
 a.dims=a.bounds.map(([l,h])=>(h-l).toFixed(2)).join(' × ')
 a.page=/^(Lighthouse|LightTower|Beacon|Market|Casa|Cottage|Villa|Portal|Window|Shades)/.test(a.name)?2:/^(Pier|Quay|Crate|Boat|BasketStand|Barrel)/.test(a.name)?5:
 ['Paths','Terrain'].includes(a.group)||['Parapet','Cliff','Well'].includes(a.name)?3:4
 a.rule=a.name==='Steps'?'1×1　南端 0 m，北端 +2 m，可四向旋转':
 a.name==='Lighthouse'?'2×2　地基平整，南门临路，塔身与灯室可拆':
 ['Villa','Market','Casa','Cottage'].includes(a.name)?'2×2　预留门前平台，整体旋转对齐道路':
 a.page===2?'按建筑局部坐标装配，不独立占格':
 a.name==='Pier'?'1×1　南北贯通，可端接追加':
 a.name==='Boat'?'水面自由朝向，预留船体摆动范围':
 a.page===3?'对齐 4 m 网格。道路端口等高、同宽，允许四向旋转':
 a.page===4?'按地表与遮挡选位，允许随机旋转':'贴合地面或栈桥，避开通行净空'
}
const rules=kit.map(a=>[a.zh,a.name,a.dims,a.triangles,a.rule])
const table=rules.map(a=>'| '+a.join(' | ')+' |').join('\n')
fs.writeFileSync('Models/部件索引.md','# 灯塔湾 · '+kit.length+' 个模型条目\n\n尺寸来自生成后网格的实际包围盒，单位为米。排列顺序为宽、高、深。网格尺寸含屋檐、枝叶和崖壁外挑。总数包括整栋建筑和各自的分件。\n\n| 中文名 | Blender 与 GLB 名称 | 宽 × 高 × 深 | 三角形 | 放置规则 |\n|---|---|---|---|---|\n'+table+'\n')
const group=[
 ['看全岛的明暗层次','由海面、村屋到灯塔，注意浅海的青绿与远水的深蓝。实体网格使用顶点色，动态水面、昼夜和叶片摆动由浏览器实时绘制。'],
 ['先看五组核心形状','高处靠灯塔认方向，中段以折返楼梯串起台地，低处用蓝白船和木栈桥定位港口。整岛预设在同一格网上完成道路和入口检查。'],
 ['房屋以 2 × 2 格组合','在模型库里可单选屋顶、立面和花藤，也保留完整建筑。室外民居按门口对齐道路。灯塔与商店保留为关键地标，其余住宅由相邻房型共同决定。'],
 ['落差按每级 2 米处理','石阶在低层与高层各有一个接口，和对应楼层的通行边配对。海岸轮廓在运行时由同一套共享顶点生成，岩壁和步道再按地形拼装。'],
 ['把树冠和花丛分开看','伞松与柏树分担不同高度的轮廓。植被、岩石和小道具使用实例，局部重算时保留锁定格。花藤和百叶窗可从建筑资产里单独取出。'],
 ['从广场走到海面','石砌岸壁衔接两段木栈桥，船只各有独立变换。海面碎光、船体浮动与树木摇摆保留在实时版。']
]
const views=[['01-Harbour','整岛正面'],['02-Hillside','山坡样板'],['03-North','背面岩岸'],['04-Dusk','黄昏'],['05-Night','灯塔夜航'],['06-Inlet','小湾'],['07-Pines','松林'],['08-Sunrise','晚霞集市'],['09-Market','商店近景'],['10-Tower','灯塔近景'],['11-Interface','漫游界面'],['12-Solver','WFC 求解'],['13-Route','路线检查'],['14-Editor','局部编辑']]
const html='<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>灯塔湾 · 设定集与模型索引</title><style>'+
'*{box-sizing:border-box}body{margin:0;background:#f5f3ea;color:#213e48;font:15px/1.7 "Microsoft YaHei UI",sans-serif}main{max-width:1440px;margin:auto;padding:34px 4.5% 55px}header,nav,.bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header{justify-content:space-between;margin-bottom:22px}h1,h2,p{margin:0}h1{font:700 28px SimSun,serif;letter-spacing:1.4px}small{color:#637875;font-size:12px}em{font:12px Georgia,serif;letter-spacing:3px;color:#467876;display:block;margin-bottom:7px}nav{border-block:1px solid #c3d0c9;padding:12px 0}button,a{border:0;background:transparent;font:inherit;font-size:14px;padding:7px 15px;border-radius:8px;text-decoration:none;color:inherit;cursor:pointer}button:hover,a:hover{background:#dde8de}button.on,.main{background:#176d68;color:white}section{display:grid;grid-template-columns:minmax(0,2.3fr) minmax(280px,1fr);align-items:start;gap:3%;margin-top:25px}img,video{display:block;width:100%;border-radius:12px;aspect-ratio:1.5;object-fit:contain;background:#fffaf2}video{background:#132d37;aspect-ratio:1.667}figure{margin:0;cursor:zoom-in}figure.full{position:fixed;inset:0;display:grid;place-items:center;background:#092331ed;z-index:8;cursor:zoom-out;padding:3vw}figure.full img{max-height:90vh;background:none}h2{font:700 22px/1.6 SimSun,serif;margin:6px 0 9px}p{font-size:14px}aside{min-width:0}.list{margin-top:14px;height:min(43vh,465px);overflow:auto}article{padding:9px 0;border-top:1px solid #c6d1cc}b{display:block;font-size:13px}code{font:13px/1.4 Consolas,monospace;color:#166862;overflow-wrap:anywhere}small{display:block}.bar{margin-top:14px}.bar button{padding:5px 11px;font-size:13px}.gallery{margin-top:31px}footer{margin-top:28px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}footer a{padding:0;color:#12746f;text-decoration:underline}a.main:hover{background:#195752}#capt{margin:7px 0;font-size:12px;color:#43716c}@media(max-width:860px){section{grid-template-columns:1fr;gap:15px}.list{height:auto;max-height:440px}main{padding-top:20px}h1{font-size:22px}nav button{padding:4px 7px}h2{font-size:19px}}'+
'</style><main><header><div><em>LIGHTHOUSE BAY  /  ART &amp; ASSETS</em><h1>灯塔湾 · 场景设定集</h1></div><a class="main" href="LighthouseBay.html">进入三维场景 ↗</a></header><nav id="art">'+pageNames.map((s,i)=>'<button data-i="'+i+'">'+s+'</button>').join('')+'</nav>'+
'<section><div><figure id="figure"><img id="painting" alt="灯塔湾拆件图"></figure><div id="capt"></div></div><aside><small id="index"></small><h2 id="title"></h2><p id="words"></p><div id="list" class="list"></div></aside></section>'+
'<div class="gallery"><em>IN ENGINE</em><h2>实机镜头</h2><video controls playsinline id="film" preload="metadata" poster="Gallery/01-Harbour.png" src="Gallery/Tour.mp4"></video><img id="capture" hidden alt="实时画面"><div class="bar"><button id="movie" class="on">25 秒预览</button>'+views.map(([f,n])=>'<button data-f="'+f+'">'+n+'</button>').join('')+'</div></div>'+
'<footer><small>上方为以 A 版为参考生成的美术设定图。下方为真实三维网格渲染。</small><div><a href="Models/BayKit.blend">Blender 部件库</a>　<a href="Models/BayKit.glb">GLB 部件库</a>　<a href="Models/部件索引.md">索引</a></div></footer></main><style>[hidden]{display:none!important}</style><script>'+
'const $=id=>document.getElementById(id),pages='+JSON.stringify(files)+',info='+JSON.stringify(group)+',kit='+JSON.stringify(kit)+';'+
'function tab(i){for(let b of document.querySelectorAll("[data-i]"))b.classList.toggle("on",+b.dataset.i===i);$("painting").src="Art/"+pages[i]+".png";$("index").textContent="ART   /   0"+(i+1)+"     设定原图";$("title").textContent=info[i][0];$("words").textContent=info[i][1];let list=kit.filter(a=>i<2?["Lighthouse","Casa","Market","Aleppo","Steps","Boat","Pier","Cliff"].includes(a.name):a.page===i);$("list").innerHTML=list.map(a=>"<article><b>"+a.zh+"　<code>"+a.name+"</code></b><small>"+a.dims+" m · "+a.triangles+" 三角形</small><small>"+a.rule+"</small></article>").join("");$("list").scrollTop=0;$("capt").textContent="点击放大　·　模型包围盒按宽、高、深排列，单位为米。"}'+
'for(let b of document.querySelectorAll("[data-i]"))b.onclick=()=>tab(+b.dataset.i);$("figure").onclick=()=>$("figure").classList.toggle("full");window.onkeydown=e=>{if(e.key==="Escape")$("figure").classList.remove("full")};tab(1);'+
'for(let b of document.querySelectorAll(".bar button"))b.onclick=()=>{let f=b.dataset.f;for(let a of document.querySelectorAll(".bar button"))a.classList.toggle("on",b===a);$("film").hidden=!!f;$("capture").hidden=!f;if(f){$("film").pause();$("capture").src="Gallery/"+f+".png"}};</script></html>'
fs.writeFileSync('Artbook.html',html)
