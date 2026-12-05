import json,re,html
carta=json.load(open('datos/carta.json',encoding='utf8'))
imgs={str(pid) for pid,_ in json.load(open('datos/product-images.json'))}

SMALL={'de','y','con','a','la','el','en','del','al','i'}
FIX={'Hamb.':'Hamburguesa','200gr':'200 g','D.o.':'D.O.','Mahón-menorca':'Mahón-Menorca','Mahon':'Mahón','Chédar':'cheddar','Cesar':'César','Tiramisu':'Tiramisú','Azucar':'Azúcar','Limon':'Limón','Salmon':'Salmón','Jamon':'Jamón','Roicher':'Rocher','Mallorquin':'Mallorquín','Cocacola':'Coca-Cola','Coca-cola':'Coca-Cola','Tonica':'Tónica','Cafe':'Café','Es Tomatic':'Es Tomàtic','G.':'Granizado de','Cza':'Crianza','Honey Comb':'Honeycomb','Bombon':'Bombón'}
def nice(name):
    words=re.sub(r'\s+',' ',name.strip()).lower().split(' ')
    out=[]
    for i,w in enumerate(words):
        if (w in SMALL and i>0) or '/' in w or w.isdigit(): out.append(w); continue
        out.append(w[:1].upper()+w[1:])
    s=' '.join(out)
    for a,b in FIX.items(): s=s.replace(a,b)
    s=re.sub(r'\b(\d+) ?Gr\b',r'\1 g',s)
    return s.replace('Hamburguesa Especial Queso','Hamburguesa Especial con Queso')
def desc(d):
    d=d.strip()
    if not d: return ''
    d=d[0].upper()+d[1:]
    d=d.replace('undiades','unidades').replace('PIzza','Pizza')
    if d.lower().startswith('copia de '): d=d[9:]
    if not d.endswith(('.', '!',')')): d+='.'
    return d
def price(p):
    return '' if p is None else f"{p:.2f}".replace('.',',')+' €'
HIDE={'DOMICILIO','57','VASO LECHE','COPA JARRA','MENU HAMBURGUESA','1 SALSA EXTRA','FOCACCIA VERMELLA','CROQUETAS SERRANAS','AGUA FIESTA','CAÑA FIESTA','POMADA FIESTA','POMADA PETITA','1 L POMADA','LATA REFRESCO','HELADO 1 BOLA','HELADO 2 BOLAS','1/5 CERVEZA'}
def keep(it):
    n=it['name'].upper()
    return n not in HIDE and 'LLEVAR' not in n

GROUPS=[
 ('pizzas','Pizzas artesanas',['PIZZAS']),
 ('pizzas-gourmet','Pizzas gourmet',['PIZZAS ARTESANAS GOURMET']),
 ('hamburguesas','Hamburguesas',['HAMBURGUESAS']),
 ('smash','Smash burgers',['SMASHED BURGERS']),
 ('para-compartir','Para compartir',['PARA COMPARTIR','PATATAS FRITAS']),
 ('ensaladas','Ensaladas',['ENSALADAS']),
 ('a-bocados','Kebabs y focaccias',['A BOCADOS']),
 ('postres','Postres y crepes',['POSTRES ARTESANOS','CREPES DULCES']),
 ('helados','Helados',['HELADOS LA MENORQUINA']),
 ('bebidas','Bebidas',['PRINCIPAL','LATAS']),
 ('vinos','Vinos y cava',['VINO TINTO','VINO ROSADO','VINO BLANCO','CAVA']),
]
byname={c['name'].upper():c for c in carta}
SUBS={'VINO TINTO':'Tintos','VINO ROSADO':'Rosados','VINO BLANCO':'Blancos','CAVA':'Cava','LATAS':'Latas','CREPES DULCES':'Crepes dulces','POSTRES ARTESANOS':'Postres artesanos','PATATAS FRITAS':'Patatas'}
# catálogo completo para el pedido (id → nombre, precio)
catalog={}
def render_group(gid,title,cats):
    intro=next((byname[c]['desc'] for c in cats if c in byname and byname[c]['desc']),'')
    items=[]
    for cn in cats:
        c=byname.get(cn)
        if not c: continue
        if len(cats)>1 and cn in SUBS: items.append(f'<h4 class="menu-sub">{SUBS[cn]}</h4>')
        for it in c['items']:
            if not keep(it): continue
            catalog[it['id']]={'n':nice(it['name']),'p':it['price'] or 0}
            gl='<span class="gl" title="Contiene gluten">✱</span>' if 'Gluten' in (it['allergens'] or []) else ''
            img=''
            d=desc(it['desc'])
            items.append(f'<li class="menu-item">{img}<div class="menu-body"><div class="menu-row"><span class="menu-name">{html.escape(nice(it["name"]))}{gl}</span><span class="dots"></span><span class="menu-price">{price(it["price"])}</span><button class="add" data-id="{it["id"]}" aria-label="Añadir">+</button></div>{f"<p class=menu-desc>{html.escape(d)}</p>" if d else ""}</div></li>')
    intro_html=f'<p class="menu-intro">{html.escape(intro)}</p>' if intro else ''
    return f'<section class="menu-group" id="{gid}"{"" if gid=="pizzas" else " hidden"}><div class="menu-head"><h3>{title}</h3>{intro_html}</div><ul class="menu-list">{"".join(items)}</ul></section>'
menu_html=''.join(render_group(*g) for g in GROUPS)
tabs='<a href="#carta" data-g="all">Todo</a>'+''.join(f'<a href="#carta" data-g="{gid}"{" class=on" if gid=="pizzas" else ""}>{title}</a>' for gid,title,_ in GROUPS)

# Pizzas de la tabla giratoria
WHEEL=[79,78,76]
WHEEL_IMG={79:'menorquina',78:'tresquesos',76:'romana'}
pizza_items={it['id']:it for c in carta for it in c['items']}
wheel=[]
for pid in WHEEL:
    it=pizza_items[pid]
    ings=[x.strip().rstrip('.') for x in re.split(r',| y ',desc(it['desc']))]
    ings=[i[0].upper()+i[1:] for i in ings if i]
    wheel.append({'id':pid,'name':nice(it['name']),'price':price(it['price']),'p':it['price'],'ings':ings,'desc':desc(it['desc']),'gluten':'Gluten' in (it['allergens'] or [])})
wheel_json=json.dumps(wheel,ensure_ascii=False)
catalog_json=json.dumps(catalog,ensure_ascii=False)
slots=''.join(f'<div class="pz" data-k="{k}"><img src="img/pz-{WHEEL_IMG[wheel[k%3]["id"]]}.webp" alt="{html.escape(wheel[k%3]["name"])}" draggable="false"></div>' for k in range(6))

page=f'''<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Es Tomàtic</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Pizzería y street food en Es Mercadal, Menorca. Gira la pizza, mira qué lleva y pídela a tu mesa.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=JetBrains+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* Es Tomàtic · oscuro y cálido: madera de la tabla, rojo tomate, tipografía grande. Diseño de una sola tonalidad, por elección. */
:root {{
  --bg:#120e0b; --bg-2:#1a1410; --panel:#211913; --line:rgba(255,236,214,.12); --ink:#f6efe6; --muted:#b9ab9a; --dim:#7d7064;
  --tomato:#e3452f; --tomato-deep:#b8321f; --wood-1:#a8683b; --wood-2:#7a4a26; --wood-3:#4a2a13; --cream:#ffe3d6;
  --display:'Bricolage Grotesque','Inter',system-ui,sans-serif; --body:'Inter',system-ui,sans-serif; --mono:'JetBrains Mono',ui-monospace,monospace;
  color-scheme: dark;
}}
* {{ box-sizing:border-box; }}
html {{ scroll-behavior:smooth; scroll-padding-top:100px; overflow-x:hidden; }}
body {{ margin:0; background:var(--bg); color:var(--ink); font-family:var(--body); font-size:16px; line-height:1.55; -webkit-font-smoothing:antialiased; overflow-x:hidden; }}
body::before {{ content:""; position:fixed; inset:0 0 auto; height:env(safe-area-inset-top,0px); z-index:70; background:var(--bg); }}
img {{ max-width:100%; display:block; }}
a {{ color:inherit; text-decoration:none; }}
button {{ font:inherit; color:inherit; }}
h1,h2,h3,h4 {{ font-family:var(--display); letter-spacing:-0.02em; text-wrap:balance; margin:0; line-height:1.02; }}
.wrap {{ width:100%; max-width:1280px; margin:0 auto; padding-left:max(22px, env(safe-area-inset-left,0px)); padding-right:max(22px, env(safe-area-inset-right,0px)); }}
.mono {{ font-family:var(--mono); font-size:11.5px; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); }}
.btn {{ display:inline-flex; align-items:center; gap:.5rem; padding:.85rem 1.3rem; border-radius:999px; font-weight:600; font-size:14.5px; border:1px solid transparent; cursor:pointer; transition:transform .15s, background .15s, border-color .15s; }}
.btn:hover {{ transform:translateY(-1px); }}
.btn-tomato {{ background:var(--tomato); color:#fff; }} .btn-tomato:hover {{ background:var(--tomato-deep); }}
.btn-ghost {{ border-color:var(--line); background:rgba(255,255,255,.04); }} .btn-ghost:hover {{ border-color:rgba(255,236,214,.35); }}
.btn-sm {{ padding:.55rem .95rem; font-size:13px; }}
/* Nav */
.nav {{ position:sticky; top:env(safe-area-inset-top,0px); z-index:60; background:rgba(18,14,11,.78); backdrop-filter:blur(14px); border-bottom:1px solid var(--line); }}
.nav .wrap {{ display:flex; align-items:center; gap:28px; height:72px; }}
.brand {{ display:flex; align-items:center; gap:12px; }}
.brand img {{ width:44px; height:44px; }}
.brand b {{ font-family:var(--display); font-weight:800; font-size:19px; letter-spacing:-.02em; display:block; line-height:1; }}
.brand small {{ display:block; font-family:var(--mono); font-size:9.5px; letter-spacing:.2em; color:var(--muted); margin-top:5px; }}
.nav-links {{ display:flex; gap:22px; font-family:var(--mono); font-size:11.5px; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); margin-left:auto; }}
.nav-links a:hover {{ color:var(--ink); }}
.nav-cta {{ display:flex; gap:10px; align-items:center; }}
#cart-btn b {{ background:var(--tomato); color:#fff; border-radius:999px; min-width:20px; height:20px; display:inline-grid; place-items:center; font-size:11px; padding:0 6px; }}
@media (max-width:900px) {{ .nav-links {{ display:none; }} .nav .wrap {{ height:64px; }} .brand small {{ display:none; }} }}
/* Hero con tabla giratoria */
.hero {{ position:relative; overflow:hidden; background:radial-gradient(1200px 700px at 85% 50%, #2a1b12 0%, var(--bg) 60%); }}
.hero-grid {{ display:grid; grid-template-columns:minmax(300px,480px) 1fr; min-height:min(88vh,860px); align-items:center; gap:0; }}
.hero-copy {{ position:relative; z-index:3; padding:56px 0; }}
.idx {{ font-family:var(--mono); font-size:12px; letter-spacing:.2em; color:var(--tomato); display:flex; align-items:center; gap:10px; }}
.idx i {{ display:inline-block; width:36px; height:1px; background:var(--tomato); }}
.hero h1 {{ font-size:clamp(40px,5.4vw,74px); font-weight:800; margin-top:14px; transition:opacity .35s, transform .35s; }}
.hero .lead {{ color:var(--muted); font-size:16px; max-width:40ch; margin:16px 0 18px; min-height:3.2em; }}
.chips {{ display:flex; flex-wrap:wrap; gap:6px; }}
.chips span {{ font-family:var(--mono); font-size:10.5px; letter-spacing:.12em; text-transform:uppercase; padding:7px 10px; border-radius:6px; background:rgba(255,236,214,.08); border:1px solid var(--line); color:var(--ink); }}
.chips span.al {{ border-color:rgba(227,69,47,.5); color:#ffb4a6; }}
.price-row {{ display:flex; align-items:center; gap:18px; margin-top:24px; }}
.price {{ font-family:var(--display); font-weight:800; font-size:34px; letter-spacing:-.02em; }} .price small {{ font-size:16px; color:var(--muted); font-weight:500; margin-left:2px; }}
.hero-foot {{ margin-top:40px; display:flex; gap:22px; align-items:center; flex-wrap:wrap; }}
.hint {{ font-family:var(--mono); font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:var(--dim); display:flex; align-items:center; gap:10px; }}
.hint em {{ font-style:normal; display:inline-block; width:34px; height:18px; border:1px solid var(--dim); border-radius:999px; position:relative; }}
.hint em::after {{ content:""; position:absolute; left:4px; top:4px; width:8px; height:8px; border-radius:50%; background:var(--tomato); animation:slide 1.6s ease-in-out infinite; }}
@keyframes slide {{ 0%,100% {{ transform:translateX(0) }} 50% {{ transform:translateX(16px) }} }}
.dots {{ display:flex; gap:7px; }} .dots i {{ width:7px; height:7px; border-radius:50%; background:rgba(255,236,214,.25); transition:all .3s; }} .dots i.on {{ background:var(--tomato); width:22px; border-radius:999px; }}
.stage {{ position:relative; height:min(88vh,860px); touch-action:none; cursor:grab; user-select:none; overflow:hidden; }}
.stage:active {{ cursor:grabbing; }}
.board {{ position:absolute; border-radius:50%; will-change:transform;
  background: radial-gradient(circle at 42% 38%, var(--wood-1) 0%, var(--wood-2) 38%, var(--wood-3) 78%, #2b170a 100%);
  box-shadow: inset 0 0 0 3px rgba(0,0,0,.35), inset 0 0 0 26px rgba(255,220,180,.06), inset 0 0 120px rgba(0,0,0,.55), 0 40px 120px -30px rgba(0,0,0,.9); }}
.board::before {{ content:""; position:absolute; inset:0; border-radius:50%; background:repeating-radial-gradient(circle at 50% 50%, rgba(0,0,0,.09) 0 5px, transparent 5px 15px), repeating-conic-gradient(from 0deg, rgba(255,255,255,.025) 0 2deg, transparent 2deg 9deg); mix-blend-mode:overlay; }}
.board::after {{ content:""; position:absolute; inset:34%; border-radius:50%; border:1px dashed rgba(255,230,200,.18); }}
.board.snap {{ transition:transform .85s cubic-bezier(.2,.8,.2,1); }}
.pz {{ position:absolute; width:var(--pz); height:var(--pz); margin:calc(var(--pz) / -2) 0 0 calc(var(--pz) / -2); pointer-events:none; }}
.pz img {{ width:100%; height:100%; filter:drop-shadow(0 30px 34px rgba(0,0,0,.6)) saturate(1.08); }}
.stage .vignette {{ position:absolute; inset:0; pointer-events:none; background:linear-gradient(90deg, var(--bg) 0%, transparent 28%), linear-gradient(0deg, var(--bg) 0%, transparent 18%), linear-gradient(180deg, var(--bg) 0%, transparent 18%); }}
@media (max-width:900px) {{ .hero-grid {{ grid-template-columns:1fr; min-height:0; }} .hero-copy {{ padding:28px 0 8px; order:2; }} .stage {{ height:min(84vw,360px); order:1; }} .stage .vignette {{ background:linear-gradient(0deg, var(--bg) 0%, transparent 20%); }} .hero h1 {{ font-size:clamp(36px,10vw,52px); }} }}
/* Marquee */
.marquee {{ background:var(--tomato); color:#fff; overflow:hidden; white-space:nowrap; padding:12px 0; font-family:var(--mono); font-size:12px; letter-spacing:.18em; text-transform:uppercase; }}
.marquee-track {{ display:inline-block; animation:mq 40s linear infinite; }} .marquee span {{ margin:0 28px; }}
@keyframes mq {{ from {{ transform:translateX(0) }} to {{ transform:translateX(-50%) }} }}
@media (prefers-reduced-motion:reduce) {{ .marquee-track, .hint em::after {{ animation:none; }} }}
/* Secciones */
section.block {{ padding:100px 0; }}
.sec-head {{ display:grid; grid-template-columns:1.1fr .9fr; gap:40px; align-items:end; margin-bottom:44px; }}
.sec-head h2 {{ font-size:clamp(34px,4.6vw,62px); font-weight:800; margin-top:12px; }}
.sec-head p {{ color:var(--muted); font-size:16.5px; margin:0; max-width:46ch; }}
@media (max-width:800px) {{ .sec-head {{ grid-template-columns:1fr; gap:12px; }} }}
/* Masa */
.masa {{ background:var(--bg-2); border-top:1px solid var(--line); border-bottom:1px solid var(--line); }}
.masa .wrap {{ display:grid; grid-template-columns:1fr 1fr; gap:48px; align-items:center; }}
.masa h2 {{ font-size:clamp(34px,4.6vw,60px); font-weight:800; margin-top:12px; }}
.masa p {{ color:var(--muted); font-size:17px; max-width:48ch; }}
.stats {{ display:flex; gap:34px; margin-top:28px; flex-wrap:wrap; }} .stats b {{ font-family:var(--display); font-size:40px; font-weight:800; display:block; letter-spacing:-.03em; }} .stats span {{ font-family:var(--mono); font-size:10.5px; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); }}
.ember {{ position:relative; aspect-ratio:1; max-width:460px; margin:0 auto; border-radius:50%; background:radial-gradient(circle at 50% 50%, #ffb27a 0%, #ff6a3d 18%, #c23b1f 42%, rgba(80,20,10,.6) 62%, transparent 72%); filter:blur(.5px); display:grid; place-items:center; }}
.ember::after {{ content:""; position:absolute; inset:18%; border-radius:50%; background:url("img/pz-menorquina.webp") center/88% no-repeat; opacity:.95; -webkit-mask-image:radial-gradient(circle,#000 55%,transparent 72%); mask-image:radial-gradient(circle,#000 55%,transparent 72%); }}
.ember span {{ position:relative; z-index:1; font-family:var(--mono); font-size:11px; letter-spacing:.2em; text-transform:uppercase; background:rgba(18,14,11,.7); padding:8px 12px; border-radius:999px; }}
@media (max-width:900px) {{ .masa .wrap {{ grid-template-columns:1fr; }} .ember {{ max-width:300px; }} }}
/* Carta */
.tabs {{ position:sticky; top:calc(72px + env(safe-area-inset-top,0px)); z-index:40; background:rgba(18,14,11,.9); backdrop-filter:blur(10px); border-bottom:1px solid var(--line); margin:0 -22px; padding:0 22px; }}
.tabs .inner {{ display:flex; gap:6px; overflow-x:auto; padding:12px 0; scrollbar-width:none; }} .tabs .inner::-webkit-scrollbar {{ display:none; }}
.tabs a {{ flex:0 0 auto; padding:8px 13px; border-radius:999px; font-family:var(--mono); font-size:11px; letter-spacing:.12em; text-transform:uppercase; border:1px solid var(--line); color:var(--muted); }}
.tabs a:hover {{ color:var(--ink); }} .tabs a.on {{ background:var(--ink); color:var(--bg); border-color:var(--ink); }}
@media (max-width:900px) {{ .tabs {{ top:calc(64px + env(safe-area-inset-top,0px)); }} }}
.menu-group {{ padding:52px 0 8px; border-bottom:1px solid var(--line); }}
.menu-head {{ display:grid; grid-template-columns:1fr 1fr; gap:24px; align-items:end; margin-bottom:22px; }}
.menu-head h3 {{ font-size:clamp(28px,3.4vw,44px); font-weight:800; }}
.menu-intro {{ margin:0; color:var(--muted); font-size:14.5px; max-width:56ch; }}
@media (max-width:800px) {{ .menu-head {{ grid-template-columns:1fr; gap:8px; }} }}
.menu-list {{ list-style:none; margin:0; padding:0; display:grid; grid-template-columns:1fr 1fr; gap:4px 56px; }}
@media (max-width:800px) {{ .menu-list {{ grid-template-columns:1fr; }} }}
.menu-sub {{ grid-column:1/-1; font-family:var(--mono); font-size:11px; letter-spacing:.18em; text-transform:uppercase; color:var(--tomato); margin:20px 0 4px; font-weight:500; }}
.menu-item {{ display:flex; gap:14px; padding:13px 0; border-bottom:1px solid var(--line); min-width:0; }}
.menu-thumb {{ width:64px; height:64px; border-radius:12px; object-fit:cover; flex:0 0 64px; }}
.menu-body {{ flex:1; min-width:0; }}
.menu-row {{ display:flex; align-items:baseline; gap:10px; }}
.menu-name {{ font-weight:600; font-size:16px; }} .gl {{ color:var(--tomato); font-size:11px; margin-left:4px; vertical-align:top; }}
.menu-row .dots {{ flex:1; border-bottom:1px dotted rgba(255,236,214,.22); transform:translateY(-5px); min-width:16px; display:block; }}
.menu-price {{ font-family:var(--display); font-weight:700; font-variant-numeric:tabular-nums; white-space:nowrap; }}
.add {{ width:30px; height:30px; border-radius:50%; border:1px solid var(--line); background:transparent; cursor:pointer; font-size:17px; line-height:1; color:var(--ink); flex:0 0 30px; align-self:center; }}
.add:hover {{ background:var(--tomato); border-color:var(--tomato); }}
.menu-desc {{ margin:4px 0 0; color:var(--muted); font-size:13.5px; }}
.menu-note {{ font-size:13px; color:var(--dim); padding:28px 0 0; }}
/* Reservas */
.reserva {{ background:var(--bg-2); border-top:1px solid var(--line); }}
.reserva .wrap {{ display:grid; grid-template-columns:1fr 1fr; gap:48px; align-items:center; }}
.reserva h2 {{ font-size:clamp(34px,4.6vw,60px); font-weight:800; margin-top:12px; }}
.reserva p {{ color:var(--muted); font-size:16.5px; }}
.form {{ background:var(--panel); border:1px solid var(--line); border-radius:22px; padding:26px; display:grid; grid-template-columns:1fr 1fr; gap:14px; }}
.form label {{ display:flex; flex-direction:column; gap:6px; font-family:var(--mono); font-size:10.5px; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); }}
.form input, .form select {{ background:#15100c; border:1px solid var(--line); color:var(--ink); border-radius:10px; padding:11px 12px; font:500 14px var(--body); }}
.form input:focus, .form select:focus {{ outline:2px solid rgba(227,69,47,.5); border-color:var(--tomato); }}
.form .full {{ grid-column:1/-1; }}
.form .ok {{ grid-column:1/-1; font-size:14px; color:#9fd58a; display:none; }}
@media (max-width:900px) {{ .reserva .wrap {{ grid-template-columns:1fr; }} }}
.big-phone {{ font-family:var(--display); font-weight:800; font-size:clamp(28px,4vw,44px); letter-spacing:-.02em; }}
/* Galería / Mercadal */
.gal {{ display:grid; grid-template-columns:repeat(4,1fr); grid-auto-rows:210px; gap:10px; }}
.gal img {{ width:100%; height:100%; object-fit:cover; border-radius:14px; }}
.gal img:nth-child(1) {{ grid-column:span 2; grid-row:span 2; }} .gal img:nth-child(4) {{ grid-row:span 2; }}
@media (max-width:800px) {{ .gal {{ grid-template-columns:1fr 1fr; grid-auto-rows:150px; }} }}
.mercadal .wrap {{ display:grid; grid-template-columns:1fr 1fr; gap:48px; align-items:center; }}
.mercadal img {{ border-radius:20px; aspect-ratio:4/3; object-fit:cover; width:100%; }}
.mercadal h2 {{ font-size:clamp(34px,4.4vw,56px); font-weight:800; margin-top:12px; }} .mercadal p {{ color:var(--muted); font-size:16.5px; }}
@media (max-width:900px) {{ .mercadal .wrap {{ grid-template-columns:1fr; }} }}
/* Drawers */
.drawer {{ position:fixed; top:0; right:0; bottom:0; width:min(100%,460px); background:var(--panel); border-left:1px solid var(--line); z-index:80; transform:translateX(104%); transition:transform .45s cubic-bezier(.2,.8,.2,1); display:flex; flex-direction:column; padding:calc(22px + env(safe-area-inset-top,0px)) max(22px, env(safe-area-inset-right,0px)) max(22px, env(safe-area-inset-bottom,0px)) 22px; overflow-y:auto; }}
.drawer.open {{ transform:none; }}
.scrim {{ position:fixed; inset:0; background:rgba(0,0,0,.55); z-index:75; opacity:0; pointer-events:none; transition:opacity .3s; }} .scrim.on {{ opacity:1; pointer-events:auto; }}
.drawer .close {{ position:absolute; top:calc(16px + env(safe-area-inset-top,0px)); right:16px; width:36px; height:36px; border-radius:50%; border:1px solid var(--line); background:transparent; cursor:pointer; }}
.drawer h3 {{ font-size:30px; font-weight:800; margin-top:30px; }}
.drawer .sec {{ margin-top:22px; }}
.qty {{ display:inline-flex; align-items:center; border:1px solid var(--line); border-radius:999px; }}
.qty button {{ width:34px; height:34px; background:transparent; border:0; cursor:pointer; font-size:16px; }} .qty b {{ min-width:26px; text-align:center; }}
.cart-list {{ list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:10px; }}
.cart-list li {{ display:flex; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--line); font-size:14.5px; }}
.cart-list .n {{ flex:1; min-width:0; }} .cart-list .n small {{ display:block; color:var(--muted); }}
.cart-total {{ display:flex; justify-content:space-between; font-family:var(--display); font-size:24px; font-weight:800; margin-top:16px; }}
.choice {{ display:grid; gap:10px; margin-top:18px; }}
.choice button, .choice a {{ text-align:left; border:1px solid var(--line); background:rgba(255,255,255,.03); border-radius:14px; padding:14px 16px; cursor:pointer; }}
.choice b {{ display:block; font-size:15px; }} .choice small {{ color:var(--muted); }}
.code {{ display:flex; gap:8px; margin-top:12px; }} .code input {{ flex:1; background:#15100c; border:1px solid var(--line); color:var(--ink); border-radius:10px; padding:12px; font:600 20px var(--mono); letter-spacing:.3em; text-align:center; }}
.sent {{ background:rgba(159,213,138,.1); border:1px solid rgba(159,213,138,.35); color:#cfe9c2; border-radius:14px; padding:14px 16px; font-size:14px; margin-top:14px; }}
/* Footer */
footer {{ border-top:1px solid var(--line); padding:56px 0 28px; font-size:14px; color:var(--muted); }}
.foot {{ display:grid; grid-template-columns:1.4fr 1fr 1fr 1fr; gap:28px; margin-bottom:36px; }}
.foot h4 {{ font-family:var(--mono); font-size:10.5px; letter-spacing:.18em; text-transform:uppercase; color:var(--ink); margin-bottom:12px; }}
.foot a {{ display:block; padding:3px 0; }} .foot a:hover {{ color:var(--ink); }}
.legal {{ display:flex; flex-wrap:wrap; gap:8px 20px; border-top:1px solid var(--line); padding-top:18px; font-size:12px; }}
@media (max-width:800px) {{ .foot {{ grid-template-columns:1fr 1fr; }} }}
.toast {{ position:fixed; left:50%; bottom:max(20px, env(safe-area-inset-bottom,0px)); transform:translateX(-50%) translateY(20px); background:var(--ink); color:var(--bg); padding:10px 16px; border-radius:999px; font-size:14px; font-weight:600; opacity:0; transition:all .3s; z-index:90; white-space:nowrap; }} .toast.on {{ opacity:1; transform:translateX(-50%); }}
</style>

<header class="nav"><div class="wrap">
  <a class="brand" href="#top"><img src="img/logo.png" alt="Es Tomàtic"><span><b>Es Tomàtic</b><small>PIZZERÍA · STREET FOOD · ES MERCADAL</small></span></a>
  <nav class="nav-links"><a href="#masa">Masa</a><a href="#carta">Carta</a><a href="#donde">Dónde</a><a href="#reservar">Reservas</a></nav>
  <div class="nav-cta"><button class="btn btn-ghost btn-sm" id="cart-btn">Pedido <b id="cart-n">0</b></button><a class="btn btn-tomato btn-sm" href="#reservar">Reservar</a></div>
</div></header>

<section class="hero" id="top"><div class="wrap hero-grid">
  <div class="hero-copy">
    <div class="idx"><span id="h-idx">01</span><i></i><span>0{len(wheel)}</span></div>
    <h1 id="h-name">{html.escape(wheel[0]['name'])}</h1>
    <p class="lead" id="h-desc">{html.escape(wheel[0]['desc'])}</p>
    <div class="chips" id="h-chips"></div>
    <div class="price-row"><div class="price"><span id="h-price">{wheel[0]['price'].replace(' €','')}</span><small>€</small></div><button class="btn btn-tomato" id="h-open">Ver y pedir</button></div>
    <div class="hero-foot"><div class="hint"><em></em> Gira la pizza con el dedo</div><div class="dots" id="h-dots"></div></div>
  </div>
  <div class="stage" id="stage"><div class="board" id="board">{slots}</div><div class="vignette"></div></div>
</div></section>

<div class="marquee" aria-hidden="true"><div class="marquee-track"><span>Pizzas artesanas</span><span>·</span><span>Smash burgers de ternera de Menorca</span><span>·</span><span>Kebabs</span><span>·</span><span>Focaccias</span><span>·</span><span>Crepes</span><span>·</span><span>Queso D.O. Mahón-Menorca</span><span>·</span><span>Para llevar y a domicilio</span><span>·</span><span>Pizzas artesanas</span><span>·</span><span>Smash burgers de ternera de Menorca</span><span>·</span><span>Kebabs</span><span>·</span><span>Focaccias</span><span>·</span><span>Crepes</span><span>·</span><span>Queso D.O. Mahón-Menorca</span><span>·</span><span>Para llevar y a domicilio</span><span>·</span></div></div>

<section class="block masa" id="masa"><div class="wrap">
  <div><div class="mono" style="color:var(--tomato)">La masa</div><h2>Estirada a mano. Cada día.</h2><p>Cada pizza se estira a mano buscando el equilibrio entre sabor, textura y calidad del producto. Tomate, mozzarella y orégano de base; encima, sobrasada Can Lao, queso D.O. Mahón-Menorca y lo que pide cada receta.</p>
  <div class="stats"><div><b>21</b><span>pizzas artesanas</span></div><div><b>14</b><span>burgers de ternera menorquina</span></div><div><b>6</b><span>idiomas en la carta</span></div></div></div>
  <div class="ember"><span>Horno · Es Mercadal</span></div>
</div></section>

<section class="block" id="carta"><div class="wrap">
  <div class="sec-head"><div><div class="mono" style="color:var(--tomato)">La carta entera</div><h2>Todo lo que sale de la cocina</h2></div><p>Precios actualizados de la carta digital del restaurante. Pulsa <b>+</b> para añadir a tu pedido: desde la mesa llega directo a cocina; para llevar, lo cerramos por teléfono.</p></div>
  <div class="tabs"><div class="inner">{tabs}</div></div>
  {menu_html}
  <p class="menu-note">✱ platos con gluten según la carta digital. Pregunta a nuestro equipo por alérgenos e intolerancias; hay opciones sin gluten. Precios en euros, IVA incluido.</p>
</div></section>

<section class="block reserva" id="reservar"><div class="wrap">
  <div><div class="mono" style="color:var(--tomato)">Reservas</div><h2>¿Mesa para esta noche?</h2><p>En temporada alta y fines de semana conviene reservar. En la mesa, pide desde el móvil con el QR; sin esperar al camarero.</p><div class="big-phone">971 375 445</div><p style="margin-top:6px">C/ Mestre Garí, 4 · 07740 Es Mercadal · Menorca</p></div>
  <form class="form" id="res-form">
    <label>Día<input type="date" id="r-dia" required></label>
    <label>Hora<select id="r-hora"><option>13:00</option><option>13:30</option><option>14:00</option><option>14:30</option><option>20:00</option><option>20:30</option><option>21:00</option><option>21:30</option><option>22:00</option></select></label>
    <label>Personas<select id="r-pers"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option><option>7</option><option>8</option></select></label>
    <label>Nombre<input type="text" id="r-nombre" placeholder="Tu nombre" required></label>
    <label class="full">Teléfono<input type="tel" id="r-tel" placeholder="6xx xxx xxx" required></label>
    <button class="btn btn-tomato full" type="submit">Reservar mesa</button>
    <div class="ok" id="r-ok"></div>
  </form>
</div></section>



<section class="block mercadal" id="donde"><div class="wrap">
  <img src="img/es-tomatic.jpg" alt="Fachada de Es Tomàtic en Es Mercadal">
  <div><div class="mono" style="color:var(--tomato)">Dónde</div><h2>¡Bienvenido a Es Mercadal!</h2><p>Un pequeño pueblo en el centro de la isla con una gran historia y tradición. Casitas blancas, vecinos amables y calles llenas de vida en verano. Quédate, tómate una caña fresquita y relájate: te estábamos esperando.</p><p style="margin-top:6px"><b style="color:var(--ink)">C/ Mestre Garí, 4</b> · 07740 Es Mercadal · GPS 39°59'13.5"N 4°05'36.9"E</p><a class="btn btn-ghost" style="margin-top:8px" href="https://www.google.es/maps/dir//Es+Tom%C3%A0tic,+C%2F+Mercadal+Gar%C3%AD,+4,+07740+Es+Mercadal,+Illes+Balears" target="_blank" rel="noopener">Cómo llegar</a></div>
</div></section>

<footer><div class="wrap">
  <div class="foot">
    <div><a class="brand" href="#top"><img src="img/logo.png" alt=""><span><b>Es Tomàtic</b><small>PIZZERÍA · STREET FOOD</small></span></a><p style="margin-top:14px;max-width:34ch">C/ Mestre Garí, 4 · 07740 Es Mercadal · Menorca<br>T. 971 375 445 · Para llevar y a domicilio</p></div>
    <div><h4>Restaurante</h4><a href="#carta">Carta</a><a href="#masa">La masa</a><a href="#donde">Es Mercadal</a><a href="#reservar">Reservas</a></div>
    <div><h4>Síguenos</h4><a href="https://www.instagram.com/estomatic/" target="_blank" rel="noopener">Instagram</a><a href="https://www.facebook.com/es.tomatic/" target="_blank" rel="noopener">Facebook</a><a href="https://www.tiktok.com/@estomatic" target="_blank" rel="noopener">TikTok</a></div>
    <div><h4>Grupo Gastronord</h4><a href="http://canamarga.com/" target="_blank" rel="noopener">Ca na Marga</a><a href="https://safondafornells.com" target="_blank" rel="noopener">Sa Fonda · Fornells</a></div>
  </div>
  <div class="legal"><span>© Es Tomàtic · Pons Villalonga SL</span><a href="#">Aviso legal</a><a href="#">Privacidad</a><a href="#">Cookies</a><span style="margin-left:auto">ES · CA · EN</span></div>
</div></footer>

<div class="scrim" id="scrim"></div>
<aside class="drawer" id="detail" aria-label="Detalle del plato">
  <button class="close" id="d-close" aria-label="Cerrar">✕</button>
  <div class="mono" id="d-idx"></div>
  <h3 id="d-name"></h3>
  <p style="color:var(--muted)" id="d-desc"></p>
  <div class="sec"><div class="mono">Ingredientes</div><div class="chips" id="d-ings" style="margin-top:10px"></div></div>
  <div class="sec"><div class="mono">Alérgenos</div><div class="chips" id="d-al" style="margin-top:10px"></div></div>
  <div class="sec"><div class="mono">Cantidad</div><div class="qty" style="margin-top:10px"><button id="d-minus">−</button><b id="d-qty">1</b><button id="d-plus">+</button></div></div>
  <button class="btn btn-tomato" id="d-add" style="margin-top:28px;justify-content:space-between"><span>Añadir al pedido</span><span id="d-total"></span></button>
</aside>
<aside class="drawer" id="cart" aria-label="Tu pedido">
  <button class="close" id="c-close" aria-label="Cerrar">✕</button>
  <div class="mono">Tu pedido</div>
  <h3>Lo que vas a pedir</h3>
  <ul class="cart-list" id="c-list" style="margin-top:18px"></ul>
  <div class="cart-total"><span>Total</span><span id="c-total">0,00 €</span></div>
  <div class="choice" id="c-choice">
    <button id="c-mesa"><b>Estoy en el restaurante</b><small>Introduce el código de tu mesa y el pedido entra directo en cocina.</small></button>
    <a href="#reservar"><b>Para llevar o a domicilio</b><small>Llámanos al 971 375 445 y te lo preparamos a tu hora.</small></a>
  </div>
  <div id="c-codebox" hidden><div class="mono" style="margin-top:18px">Código de mesa (lo tienes en la mesa o te lo da el camarero)</div><div class="code"><input id="c-code" inputmode="numeric" maxlength="4" placeholder="····"><button class="btn btn-tomato" id="c-send">Enviar</button></div></div>
  <div id="c-sent" hidden class="sent"></div>
</aside>
<div class="toast" id="toast"></div>

<script>
(function(){{
  var P={wheel_json}, CAT={catalog_json};
  var n=P.length, SLOTS=6, cur=0, slot=0, theta=0, drag=null, moved=0, snapTimer;
  var stage=document.getElementById('stage'), board=document.getElementById('board'), pzs=board.querySelectorAll('.pz');
  var G={{}};
  function layout(){{
    var S=stage.clientWidth, H=stage.clientHeight, mobile=window.innerWidth<=900;
    var pz=mobile?Math.min(S*0.72,300):Math.min(S*0.56,460), Rp=mobile?S*0.66:S*0.62, Rb=Rp+pz*0.5+pz*0.22;
    var cx=mobile?S/2:S*1.1, cy=mobile?pz*0.56+Rp:H/2, active=mobile?-90:180;
    G={{pz:pz,Rp:Rp,Rb:Rb,cx:cx,cy:cy,active:active}};
    board.style.width=board.style.height=(2*Rb)+'px'; board.style.left=(cx-Rb)+'px'; board.style.top=(cy-Rb)+'px'; board.style.setProperty('--pz',pz+'px');
    pzs.forEach(function(el,k){{ var a=k*360/SLOTS*Math.PI/180; el.style.left=(Rb+Rp*Math.cos(a))+'px'; el.style.top=(Rb+Rp*Math.sin(a))+'px'; }});
    theta=targetFor(slot); apply(false);
  }}
  function slotAngle(k){{ return k*360/SLOTS; }}
  function targetFor(slot){{ return G.active-slotAngle(slot); }}
  function apply(snap){{ board.classList.toggle('snap',!!snap); board.style.transform='rotate('+theta+'deg)'; }}
  function nearestSlot(){{ var best=0,bd=1e9; for(var k=0;k<SLOTS;k++){{ var t=targetFor(k); var d=((theta-t)%360+540)%360-180; if(Math.abs(d)<bd){{bd=Math.abs(d);best=k;}} }} return best; }}
  function snapTo(k){{ slot=k; var t=targetFor(k); var d=((t-theta)%360+540)%360-180; theta+=d; apply(true); setCur(k%n); }}
  function setCur(i){{ if(i===cur) return; cur=i; renderCopy(); }}
  function renderCopy(){{
    var p=P[cur], h=document.getElementById('h-name'); h.style.opacity=0; h.style.transform='translateY(6px)';
    setTimeout(function(){{ h.textContent=p.name; h.style.opacity=1; h.style.transform='none'; }},180);
    document.getElementById('h-idx').textContent='0'+(cur+1); document.getElementById('h-desc').textContent=p.desc; document.getElementById('h-price').textContent=p.price.replace(' €','');
    var c=document.getElementById('h-chips'); c.innerHTML=''; p.ings.forEach(function(t){{ var s=document.createElement('span'); s.textContent=t; c.appendChild(s); }});
    document.querySelectorAll('#h-dots i').forEach(function(d,k){{ d.classList.toggle('on',k===cur); }});
  }}
  var dots=document.getElementById('h-dots'); for(var i=0;i<n;i++){{ var d=document.createElement('i'); if(i===0)d.className='on'; dots.appendChild(d); }}
  function ang(e){{ var r=stage.getBoundingClientRect(); return Math.atan2(e.clientY-(r.top+G.cy), e.clientX-(r.left+G.cx))*180/Math.PI; }}
  stage.addEventListener('pointerdown',function(e){{ drag={{a:ang(e),x:e.clientX,y:e.clientY}}; moved=0; stage.setPointerCapture(e.pointerId); board.classList.remove('snap'); }});
  stage.addEventListener('pointermove',function(e){{ if(!drag) return; var a=ang(e), d=a-drag.a; if(d>180)d-=360; if(d<-180)d+=360; theta+=d; drag.a=a; moved+=Math.abs(d); apply(false); setCur(nearestSlot()%n); }});
  function up(){{ if(!drag) return; drag=null; snapTo(nearestSlot()); }}
  stage.addEventListener('pointerup',up); stage.addEventListener('pointercancel',up);
  stage.addEventListener('wheel',function(e){{ e.preventDefault(); board.classList.remove('snap'); theta+=e.deltaY*0.12; apply(false); setCur(nearestSlot()%n); clearTimeout(snapTimer); snapTimer=setTimeout(function(){{ snapTo(nearestSlot()); }},140); }},{{passive:false}});
  window.addEventListener('resize',layout); layout(); renderCopy();

  // ── Detalle y pedido ──
  var cart={{}}, detail=document.getElementById('detail'), cartEl=document.getElementById('cart'), scrim=document.getElementById('scrim'), dQty=1, dItem=null;
  function money(x){{ return x.toFixed(2).replace('.',',')+' €'; }}
  function toast(t){{ var el=document.getElementById('toast'); el.textContent=t; el.classList.add('on'); clearTimeout(el._t); el._t=setTimeout(function(){{ el.classList.remove('on'); }},1800); }}
  function openD(el){{ el.classList.add('open'); scrim.classList.add('on'); }}
  function closeAll(){{ detail.classList.remove('open'); cartEl.classList.remove('open'); scrim.classList.remove('on'); }}
  scrim.onclick=closeAll; document.getElementById('d-close').onclick=closeAll; document.getElementById('c-close').onclick=closeAll;
  function showDetail(p){{
    dItem=p; dQty=1; document.getElementById('d-qty').textContent='1';
    document.getElementById('d-idx').textContent='Pizza artesana · 0'+(cur+1)+' / 0'+n; document.getElementById('d-name').textContent=p.name; document.getElementById('d-desc').textContent='Base de tomate, mozzarella y orégano. '+p.desc;
    var i=document.getElementById('d-ings'); i.innerHTML=''; ['Tomate','Mozzarella','Orégano'].concat(p.ings).forEach(function(t){{ var s=document.createElement('span'); s.textContent=t; i.appendChild(s); }});
    var a=document.getElementById('d-al'); a.innerHTML=''; (p.gluten?['Gluten','Lácteos']:['Lácteos']).forEach(function(t){{ var s=document.createElement('span'); s.className='al'; s.textContent=t; a.appendChild(s); }}); var s2=document.createElement('span'); s2.textContent='Pregunta por otros alérgenos'; a.appendChild(s2);
    document.getElementById('d-total').textContent=money(p.p*dQty); openD(detail);
  }}
  document.getElementById('h-open').onclick=function(){{ showDetail(P[cur]); }};
  document.getElementById('d-plus').onclick=function(){{ dQty++; document.getElementById('d-qty').textContent=dQty; document.getElementById('d-total').textContent=money(dItem.p*dQty); }};
  document.getElementById('d-minus').onclick=function(){{ if(dQty>1){{ dQty--; document.getElementById('d-qty').textContent=dQty; document.getElementById('d-total').textContent=money(dItem.p*dQty); }} }};
  function addToCart(id,name,p,q){{ var c=cart[id]||{{n:name,p:p,q:0}}; c.q+=q; cart[id]=c; renderCart(); toast(name+' añadida al pedido'); }}
  document.getElementById('d-add').onclick=function(){{ addToCart(dItem.id,dItem.name,dItem.p,dQty); closeAll(); }};
  document.querySelectorAll('.add').forEach(function(b){{ b.addEventListener('click',function(){{ var it=CAT[b.dataset.id]; if(it) addToCart(b.dataset.id,it.n,it.p,1); }}); }});
  function renderCart(){{
    var list=document.getElementById('c-list'), total=0, count=0; list.innerHTML='';
    Object.keys(cart).forEach(function(id){{ var c=cart[id]; total+=c.p*c.q; count+=c.q;
      var li=document.createElement('li'); li.innerHTML='<div class="n">'+c.n+'<small>'+money(c.p)+' / ud</small></div><div class="qty"><button data-d="-1">−</button><b>'+c.q+'</b><button data-d="1">+</button></div><b style="min-width:64px;text-align:right">'+money(c.p*c.q)+'</b>';
      li.querySelectorAll('button').forEach(function(bt){{ bt.onclick=function(){{ c.q+=Number(bt.dataset.d); if(c.q<=0) delete cart[id]; renderCart(); }}; }}); list.appendChild(li); }});
    document.getElementById('c-total').textContent=money(total); document.getElementById('cart-n').textContent=count;
    if(!count) list.innerHTML='<li style="color:var(--muted)">Todavía no has añadido nada. Gira la pizza o pulsa + en la carta.</li>';
  }}
  document.getElementById('cart-btn').onclick=function(){{ renderCart(); openD(cartEl); }};
  document.getElementById('c-mesa').onclick=function(){{ document.getElementById('c-codebox').hidden=false; document.getElementById('c-code').focus(); }};
  document.getElementById('c-send').onclick=function(){{ var code=document.getElementById('c-code').value.trim(); if(code.length!==4) {{ toast('El código tiene 4 dígitos'); return; }} var box=document.getElementById('c-sent'); box.hidden=false; box.innerHTML='<b>Pedido enviado a la mesa '+code+'.</b><br>En cocina ya lo tienen; te avisamos cuando salga. (Vista previa: en la web real este paso conecta con el sistema de sala y cocina de Es Tomàtic.)'; document.getElementById('c-codebox').hidden=true; cart={{}}; renderCart(); }};
  renderCart();
  // ── Pestañas de la carta ──
  var tabs=document.querySelectorAll('.tabs a[data-g]'), groups=document.querySelectorAll('.menu-group');
  function show(g){{ groups.forEach(function(s){{ s.hidden = g!=='all' && s.id!==g; }}); tabs.forEach(function(t){{ t.classList.toggle('on', t.dataset.g===g); }}); }}
  tabs.forEach(function(t){{ t.addEventListener('click', function(e){{ e.preventDefault(); show(t.dataset.g); document.getElementById('carta').scrollIntoView({{behavior:'smooth'}}); }}); }});
  // ── Reserva (vista previa: sin servidor) ──
  document.getElementById('res-form').addEventListener('submit',function(e){{ e.preventDefault(); var ok=document.getElementById('r-ok'); ok.style.display='block'; ok.textContent='Solicitud anotada para '+document.getElementById('r-pers').value+' personas el '+document.getElementById('r-dia').value+' a las '+document.getElementById('r-hora').value+'. Te confirmamos por teléfono. (Vista previa: en la web real llega al sistema de sala.)'; }});
}})();
</script>
'''
open('index.html','w',encoding='utf8').write(page)
print('bytes',len(page.encode()),'catalog',len(catalog))
