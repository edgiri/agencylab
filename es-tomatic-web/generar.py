import json,re,html
carta=json.load(open('datos/carta.json',encoding='utf8'))
imgs={str(pid) for pid,_ in json.load(open('datos/product-images.json'))}

SMALL={'de','y','con','a','la','el','en','del','al','i'}
FIX={'Hamb.':'Hamburguesa','Gr':'g','200gr':'200 g','200 Gr':'200 g','D.o.':'D.O.','Mahón-menorca':'Mahón-Menorca','Mahon':'Mahón','Chédar':'cheddar','Cesar':'César','Tiramisu':'Tiramisú','Azucar':'Azúcar','Limon':'Limón','Salmon':'Salmón','Jamon':'Jamón','Roicher':'Rocher','Mallorquin':'Mallorquín','Cocacola':'Coca-Cola','Coca-cola':'Coca-Cola','Tonica':'Tónica','Cafe':'Café','Es Tomàtic':'Es Tomàtic','Es Tomatic':'Es Tomàtic','Estrella Damm':'Estrella Damm','G.':'Granizado de','Cune':'Cune','Cza':'Crianza','Xandi':'Xandi','Stracciatella':'Stracciatella','Honey Comb':'Honeycomb','Aupa':'Aupa','Trufo':'Trufo','Nutella':'Nutella','Lotus':'Lotus','Cacaolat':'Cacaolat','Bombon':'Bombón','Pistacho':'Pistacho','Roquefort':'Roquefort','Kebab':'Kebab','Focaccia':'Focaccia','Diva':'Diva','Verona':'Verona','Vermella':'Vermella','Ranchero':'Ranchero','Carolina':'Carolina','Porky':'Porky','Papas':'Papas','Bravas':'Bravas','Misuri':'Misuri','Texana':'Texana','Manchega':'Manchega','Campera':'Campera','Granjera':'Granjera','Piamonte':'Piamonte','Urbana':'Urbana','Ligera':'Ligera','Romana':'Romana','Caprichosa':'Caprichosa','Hawaiana':'Hawaiana','Mexicana':'Mexicana','Francesa':'Francesa','Italiana':'Italiana','Vegetariana':'Vegetariana','Sibarita':'Sibarita','Deluxe':'Deluxe','Gourmet':'Gourmet','Florida':'Florida','Americana':'Americana','Especial':'Especial','Pollo':'Pollo'}
def nice(name):
    name=re.sub(r'\s+',' ',name.strip())
    words=name.lower().split(' ')
    out=[]
    for i,w in enumerate(words):
        if w in SMALL and i>0: out.append(w); continue
        if '/' in w or w.isdigit(): out.append(w); continue
        out.append(w[:1].upper()+w[1:])
    s=' '.join(out)
    for a,b in FIX.items(): s=s.replace(a,b)
    s=s.replace('Hamburguesa Especial Queso','Hamburguesa Especial con Queso').replace('Hamburguesa Vegetariana','Hamburguesa Vegetariana')
    s=re.sub(r'\b(\d+) ?Gr\b',r'\1 g',s)
    return s
def desc(d):
    d=d.strip()
    if not d: return ''
    d=d[0].upper()+d[1:]
    d=d.replace('undiades','unidades').replace('PIzza','Pizza')
    if not d.endswith(('.', '!',')')): d+='.'
    return d
def price(p):
    if p is None: return ''
    s=f"{p:.2f}".replace('.',',')
    return s+' €'

HIDE={'DOMICILIO','57','VASO LECHE','COPA JARRA','MENU HAMBURGUESA','1 SALSA EXTRA','FOCACCIA VERMELLA','CROQUETAS SERRANAS','AGUA FIESTA','CAÑA FIESTA','POMADA FIESTA','POMADA PETITA','1 L POMADA','LATA REFRESCO','HELADO 1 BOLA','HELADO 2 BOLAS','1/5 CERVEZA'}
def keep(it):
    n=it['name'].upper()
    if n in HIDE: return False
    if 'LLEVAR' in n: return False
    return True

# Agrupación visual de la carta
GROUPS=[
 ('para-compartir','Para compartir',['PARA COMPARTIR','PATATAS FRITAS']),
 ('ensaladas','Ensaladas',['ENSALADAS']),
 ('pizzas','Pizzas artesanas',['PIZZAS']),
 ('pizzas-gourmet','Pizzas gourmet',['PIZZAS ARTESANAS GOURMET']),
 ('hamburguesas','Hamburguesas de ternera de Menorca',['HAMBURGUESAS']),
 ('smash','Smash burgers',['SMASHED BURGERS']),
 ('a-bocados','Kebabs, focaccias y crepes salados',['A BOCADOS']),
 ('postres','Postres artesanos',['POSTRES ARTESANOS']),
 ('crepes','Crepes dulces',['CREPES DULCES']),
 ('helados','Helados La Menorquina',['HELADOS LA MENORQUINA']),
 ('bebidas','Bebidas',['PRINCIPAL','LATAS']),
 ('vinos','Vinos y cava',['VINO TINTO','VINO ROSADO','VINO BLANCO','CAVA']),
]
byname={c['name'].upper():c for c in carta}
GLUTEN_NOTE='Marcamos con ✱ los platos con gluten según la carta digital. Pregunta a nuestro equipo por alérgenos e intolerancias; tenemos opciones sin gluten.'

def render_group(gid,title,cats):
    parts=[]
    intro=''
    for cn in cats:
        c=byname.get(cn)
        if not c: continue
        if c['desc'] and not intro: intro=c['desc']
    items=[]
    for cn in cats:
        c=byname.get(cn)
        if not c: continue
        sub=None
        if len(cats)>1 and cn in ('VINO TINTO','VINO ROSADO','VINO BLANCO','CAVA','LATAS'):
            sub={'VINO TINTO':'Tintos','VINO ROSADO':'Rosados','VINO BLANCO':'Blancos','CAVA':'Cava','LATAS':'Latas'}[cn]
        if sub: items.append(f'<h4 class="menu-sub">{sub}</h4>')
        for it in c['items']:
            if not keep(it): continue
            has_img=str(it['id']) in imgs
            gl='<span class="gl" title="Contiene gluten">✱</span>' if 'Gluten' in (it['allergens'] or []) else ''
            img=f'<img class="menu-thumb" src="img/p{it["id"]}.jpg" alt="{html.escape(nice(it["name"]))}" loading="lazy">' if has_img else ''
            d=desc(it['desc'])
            items.append(f'''<li class="menu-item{' has-img' if has_img else ''}">{img}<div class="menu-body"><div class="menu-row"><span class="menu-name">{html.escape(nice(it['name']))}{gl}</span><span class="dots"></span><span class="menu-price">{price(it['price'])}</span></div>{f'<p class="menu-desc">{html.escape(d)}</p>' if d else ''}</div></li>''')
    intro_html=f'<p class="menu-intro">{html.escape(intro)}</p>' if intro else ''
    return f'''<section class="menu-group" id="{gid}"{'' if gid=='pizzas' else ' hidden'}><div class="menu-head"><h3>{title}</h3>{intro_html}</div><ul class="menu-list">{''.join(items)}</ul></section>'''

menu_html=''.join(render_group(*g) for g in GROUPS)
tabs='<a href="#carta" data-g="all">Toda la carta</a>'+''.join(f'<a href="#carta" data-g="{gid}"{" class=on" if gid=="pizzas" else ""}>{"Hamburguesas" if gid=="hamburguesas" else title.split(" de ")[0]}</a>' for gid,title,_ in GROUPS)

page=f'''<meta charset="utf-8">
<title>Es Tomàtic</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Pizzería y street food en Es Mercadal, Menorca. Pizzas artesanas, hamburguesas de ternera menorquina, kebabs, focaccias y crepes.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* Es Tomàtic · pizzería y street food. Fotografía a sangre, titulares grandes, rojo tomate y verde albahaca sobre blanco cálido. */
:root {{
  --paper:#fffdf9; --paper-2:#f6f0e6; --ink:#17150f; --muted:#6b655b; --line:#e8e0d3;
  --tomato:#d6362b; --tomato-deep:#b22a21; --basil:#3f7d2c; --basil-soft:#e7f0df;
  --display:'Bricolage Grotesque','Inter',system-ui,sans-serif; --body:'Inter',system-ui,sans-serif;
  color-scheme: light;
}}
@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{ --paper:#fffdf9; --paper-2:#f6f0e6; --ink:#17150f; --muted:#6b655b; --line:#e8e0d3; color-scheme: light; }} }}
:root[data-theme="dark"] {{ --paper:#fffdf9; --ink:#17150f; color-scheme: light; }}
* {{ box-sizing:border-box; }}
html {{ scroll-behavior:smooth; scroll-padding-top:120px; }}
body {{ margin:0; background:var(--paper); color:var(--ink); font-family:var(--body); font-size:16px; line-height:1.55; -webkit-font-smoothing:antialiased; }}
img {{ max-width:100%; display:block; }}
a {{ color:inherit; text-decoration:none; }}
h1,h2,h3,h4 {{ font-family:var(--display); letter-spacing:-0.02em; text-wrap:balance; margin:0; line-height:1.02; }}
.wrap {{ width:100%; max-width:1240px; margin:0 auto; padding-left:max(20px, env(safe-area-inset-left,0px)); padding-right:max(20px, env(safe-area-inset-right,0px)); }}
.btn {{ display:inline-flex; align-items:center; gap:.5rem; padding:.9rem 1.35rem; border-radius:999px; font-weight:600; font-size:15px; border:1.5px solid transparent; transition:transform .15s, background .15s, color .15s; }}
.btn:hover {{ transform:translateY(-1px); }}
.btn-tomato {{ background:var(--tomato); color:#fff; }} .btn-tomato:hover {{ background:var(--tomato-deep); }}
.btn-ink {{ background:var(--ink); color:#fff; }}
.btn-ghost {{ border-color:var(--line); background:rgba(255,255,255,.7); backdrop-filter:blur(8px); }}
.btn-white {{ background:#fff; color:var(--ink); }}
.kicker {{ font-size:12px; letter-spacing:.18em; text-transform:uppercase; font-weight:600; color:var(--tomato); }}
/* Nav */
.nav {{ position:sticky; top:env(safe-area-inset-top,0px); z-index:50; background:rgba(255,253,249,.85); backdrop-filter:blur(12px); border-bottom:1px solid var(--line); }}
body::before {{ content:""; position:fixed; inset:0 0 auto; height:env(safe-area-inset-top,0px); z-index:60; background:var(--paper); }}
.nav .wrap {{ display:flex; align-items:center; gap:28px; height:76px; }}
.brand {{ display:flex; align-items:center; gap:12px; font-family:var(--display); font-weight:800; font-size:20px; letter-spacing:-.02em; }}
.brand img {{ width:48px; height:48px; }}
.brand small {{ display:block; font:600 10px/1 var(--body); letter-spacing:.2em; color:var(--basil); text-transform:uppercase; margin-top:3px; }}
.nav-links {{ display:flex; gap:26px; font-weight:500; font-size:15px; margin-left:12px; }}
.nav-links a {{ color:var(--muted); }} .nav-links a:hover {{ color:var(--ink); }}
.nav-cta {{ margin-left:auto; display:flex; gap:10px; align-items:center; }}
.lang {{ font-size:12px; letter-spacing:.1em; color:var(--muted); display:flex; gap:10px; }} .lang b {{ color:var(--ink); }}
@media (max-width:900px) {{ .nav-links,.lang {{ display:none; }} .nav .wrap {{ height:66px; }} }}
/* Hero */
.hero {{ position:relative; min-height:min(88vh,820px); display:grid; align-items:end; color:#fff; overflow:hidden; }}
.hero img.bg {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }}
.hero::after {{ content:""; position:absolute; inset:0; background:linear-gradient(180deg, rgba(10,8,5,.15) 0%, rgba(10,8,5,.05) 35%, rgba(10,8,5,.78) 100%); }}
.hero .wrap {{ position:relative; z-index:1; padding-top:120px; padding-bottom:56px; }}
.hero h1 {{ font-size:clamp(44px, 8.2vw, 112px); font-weight:800; max-width:14ch; }}
.hero h1 em {{ font-style:normal; color:#ffd7cf; }}
.hero p {{ font-size:clamp(16px,1.6vw,20px); max-width:52ch; color:rgba(255,255,255,.88); margin:22px 0 30px; }}
.hero-cta {{ display:flex; gap:12px; flex-wrap:wrap; }}
.hero-meta {{ margin-top:38px; display:flex; flex-wrap:wrap; gap:0 34px; font-size:13px; color:rgba(255,255,255,.8); border-top:1px solid rgba(255,255,255,.25); padding-top:18px; }}
.hero-meta b {{ color:#fff; font-weight:600; }}
/* Marquee */
.marquee {{ background:var(--tomato); color:#fff; overflow:hidden; white-space:nowrap; padding:14px 0; font-family:var(--display); font-weight:700; font-size:18px; letter-spacing:.01em; }}
.marquee-track {{ display:inline-block; animation:mq 38s linear infinite; }}
.marquee span {{ margin:0 26px; }} .marquee i {{ font-style:normal; color:#ffd7cf; }}
@keyframes mq {{ from {{ transform:translateX(0) }} to {{ transform:translateX(-50%) }} }}
@media (prefers-reduced-motion:reduce) {{ .marquee-track {{ animation:none; }} }}
/* Secciones */
section.block {{ padding:96px 0; }}
.sec-head {{ display:grid; grid-template-columns:1.2fr 1fr; gap:40px; align-items:end; margin-bottom:44px; }}
.sec-head h2 {{ font-size:clamp(34px,4.6vw,60px); font-weight:800; }}
.sec-head p {{ color:var(--muted); font-size:17px; margin:0; max-width:48ch; }}
@media (max-width:800px) {{ .sec-head {{ grid-template-columns:1fr; gap:14px; }} }}
.feat {{ display:grid; grid-template-columns:repeat(3,1fr); gap:18px; }}
.feat a {{ position:relative; border-radius:22px; overflow:hidden; aspect-ratio:4/5; display:block; color:#fff; isolation:isolate; }}
.feat img {{ width:100%; height:100%; object-fit:cover; transition:transform .6s cubic-bezier(.2,.8,.2,1); }}
.feat a:hover img {{ transform:scale(1.04); }}
.feat .cap {{ position:absolute; inset:auto 0 0 0; padding:26px; background:linear-gradient(180deg,transparent,rgba(10,8,5,.75)); }}
.feat h3 {{ font-size:30px; font-weight:800; }} .feat .cap span {{ font-size:14px; opacity:.9; display:block; margin-top:6px; }}
@media (max-width:800px) {{ .feat {{ grid-template-columns:1fr; }} .feat a {{ aspect-ratio:16/11; }} }}
/* Carta */
.carta {{ background:var(--paper-2); }}
.tabs {{ position:sticky; top:calc(76px + env(safe-area-inset-top,0px)); z-index:40; background:rgba(246,240,230,.92); backdrop-filter:blur(10px); border-bottom:1px solid var(--line); margin:0 -20px; padding:0 20px; }}
.tabs .inner {{ display:flex; gap:6px; overflow-x:auto; padding:12px 0; scrollbar-width:none; }} .tabs .inner::-webkit-scrollbar {{ display:none; }}
.tabs a {{ flex:0 0 auto; padding:8px 14px; border-radius:999px; font-size:13.5px; font-weight:600; border:1px solid var(--line); background:#fff; color:var(--muted); }}
.tabs a:hover {{ color:var(--ink); border-color:#c9bfae; }} .tabs a.on {{ background:var(--ink); color:#fff; border-color:var(--ink); }}
@media (max-width:900px) {{ .tabs {{ top:calc(66px + env(safe-area-inset-top,0px)); }} }}
.menu-group {{ padding:56px 0 8px; border-bottom:1px solid var(--line); }}
.menu-head {{ display:grid; grid-template-columns:1fr 1fr; gap:24px; align-items:end; margin-bottom:26px; }}
.menu-head h3 {{ font-size:clamp(28px,3.4vw,44px); font-weight:800; }}
.menu-intro {{ margin:0; color:var(--muted); font-size:15px; max-width:56ch; }}
@media (max-width:800px) {{ .menu-head {{ grid-template-columns:1fr; gap:8px; }} }}
.menu-list {{ list-style:none; margin:0; padding:0; display:grid; grid-template-columns:1fr 1fr; gap:6px 48px; }}
@media (max-width:800px) {{ .menu-list {{ grid-template-columns:1fr; }} }}
.menu-sub {{ grid-column:1/-1; font-size:13px; letter-spacing:.16em; text-transform:uppercase; color:var(--basil); margin:18px 0 4px; font-family:var(--body); font-weight:600; }}
.menu-item {{ display:flex; gap:14px; padding:14px 0; border-bottom:1px dashed var(--line); min-width:0; }}
.menu-thumb {{ width:72px; height:72px; border-radius:14px; object-fit:cover; flex:0 0 72px; }}
.menu-body {{ flex:1; min-width:0; }}
.menu-row {{ display:flex; align-items:baseline; gap:10px; }}
.menu-name {{ font-weight:600; font-size:16.5px; }} .gl {{ color:var(--tomato); font-size:11px; margin-left:4px; vertical-align:top; }}
.dots {{ flex:1; border-bottom:1px dotted #c9bfae; transform:translateY(-5px); min-width:16px; }}
.menu-price {{ font-family:var(--display); font-weight:700; font-variant-numeric:tabular-nums; white-space:nowrap; }}
.menu-desc {{ margin:4px 0 0; color:var(--muted); font-size:14px; }}
.menu-note {{ font-size:13px; color:var(--muted); padding:28px 0 0; }}
/* Historia */
.story {{ display:grid; grid-template-columns:1fr 1fr; gap:56px; align-items:center; }}
.story .pics {{ display:grid; grid-template-columns:1fr 1fr; gap:14px; }}
.story .pics img {{ border-radius:18px; aspect-ratio:3/4; object-fit:cover; width:100%; }} .story .pics img:nth-child(2) {{ margin-top:48px; }}
.story h2 {{ font-size:clamp(34px,4.4vw,56px); font-weight:800; margin-bottom:18px; }}
.story p {{ color:var(--muted); font-size:17px; margin:0 0 14px; }}
.facts {{ display:grid; grid-template-columns:repeat(3,1fr); gap:14px; margin-top:28px; }}
.facts div {{ border-top:2px solid var(--ink); padding-top:10px; }} .facts b {{ font-family:var(--display); font-size:30px; display:block; font-weight:800; }} .facts span {{ font-size:13px; color:var(--muted); }}
@media (max-width:900px) {{ .story {{ grid-template-columns:1fr; }} }}
/* Galería */
.gal {{ display:grid; grid-template-columns:repeat(4,1fr); grid-auto-rows:220px; gap:12px; }}
.gal img {{ width:100%; height:100%; object-fit:cover; border-radius:16px; }}
.gal img:nth-child(1) {{ grid-column:span 2; grid-row:span 2; }} .gal img:nth-child(4) {{ grid-row:span 2; }}
@media (max-width:800px) {{ .gal {{ grid-template-columns:1fr 1fr; grid-auto-rows:160px; }} }}
/* Mercadal */
.mercadal {{ background:var(--ink); color:#fff; }}
.mercadal .wrap {{ display:grid; grid-template-columns:1fr 1fr; gap:48px; align-items:center; }}
.mercadal img {{ border-radius:22px; aspect-ratio:4/3; object-fit:cover; width:100%; }}
.mercadal h2 {{ font-size:clamp(34px,4.4vw,56px); font-weight:800; margin-bottom:16px; }} .mercadal p {{ color:rgba(255,255,255,.78); font-size:17px; }}
.mercadal .kicker {{ color:#9fd58a; }}
@media (max-width:900px) {{ .mercadal .wrap {{ grid-template-columns:1fr; }} }}
/* Visita */
.visit {{ display:grid; grid-template-columns:1.1fr .9fr; gap:40px; }}
.card {{ background:#fff; border:1px solid var(--line); border-radius:22px; padding:30px; }}
.card h3 {{ font-size:26px; font-weight:800; margin-bottom:14px; }}
.row {{ display:flex; gap:14px; padding:14px 0; border-bottom:1px solid var(--line); }} .row:last-child {{ border:0; }}
.row b {{ width:110px; flex:0 0 110px; font-size:12px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); padding-top:3px; }}
.row div {{ flex:1; }}
.phone {{ font-family:var(--display); font-size:34px; font-weight:800; letter-spacing:-.02em; }}
.map {{ border-radius:22px; overflow:hidden; position:relative; min-height:320px; background:var(--basil-soft); display:grid; place-items:center; text-align:center; padding:30px; }}
.map img {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.9; }}
.map .pin {{ position:relative; background:#fff; border-radius:18px; padding:18px 22px; box-shadow:0 20px 50px -20px rgba(0,0,0,.4); }}
@media (max-width:900px) {{ .visit {{ grid-template-columns:1fr; }} }}
/* FAQ */
details {{ border-bottom:1px solid var(--line); padding:16px 0; }} summary {{ cursor:pointer; font-weight:600; font-size:17px; list-style:none; display:flex; justify-content:space-between; gap:12px; }}
summary::after {{ content:"+"; font-family:var(--display); font-size:22px; color:var(--tomato); }} details[open] summary::after {{ content:"–"; }}
details p {{ color:var(--muted); margin:10px 0 0; max-width:70ch; }}
.faq {{ columns:2; column-gap:48px; }} .faq details {{ break-inside:avoid; }}
@media (max-width:800px) {{ .faq {{ columns:1; }} }}
/* Footer */
footer {{ background:var(--paper-2); border-top:1px solid var(--line); padding:56px 0 28px; font-size:14px; color:var(--muted); }}
.foot {{ display:grid; grid-template-columns:1.4fr 1fr 1fr 1fr; gap:28px; margin-bottom:36px; }}
.foot h4 {{ font:600 12px/1 var(--body); letter-spacing:.16em; text-transform:uppercase; color:var(--ink); margin-bottom:12px; }}
.foot a {{ display:block; padding:3px 0; }} .foot a:hover {{ color:var(--ink); }}
.legal {{ display:flex; flex-wrap:wrap; gap:8px 20px; border-top:1px solid var(--line); padding-top:18px; font-size:12px; }}
@media (max-width:800px) {{ .foot {{ grid-template-columns:1fr 1fr; }} }}
.sticky-order {{ position:fixed; right:max(16px, env(safe-area-inset-right,0px)); bottom:max(16px, env(safe-area-inset-bottom,0px)); z-index:45; }}
@media (min-width:900px) {{ .sticky-order {{ display:none; }} }}
</style>

<header class="nav"><div class="wrap">
  <a class="brand" href="#top"><img src="img/logo.png" alt="Es Tomàtic"><span>Es Tomàtic<small>Street food · Es Mercadal</small></span></a>
  <nav class="nav-links"><a href="#carta">Carta</a><a href="#nosotros">Restaurante</a><a href="#galeria">Galería</a><a href="#mercadal">Es Mercadal</a><a href="#visita">Contacto</a></nav>
  <div class="nav-cta"><span class="lang"><b>ES</b><span>CA</span><span>EN</span></span><a class="btn btn-ghost" href="#carta">Ver carta</a><a class="btn btn-tomato" href="#visita">Pedir · 971 375 445</a></div>
</div></header>

<section class="hero" id="top">
  <img class="bg" src="img/pizzas-artesanas.jpg" alt="Pizza artesana recién salida del horno en Es Tomàtic">
  <div class="wrap">
    <div class="kicker" style="color:#ffd7cf">Pizzería &amp; street food · Es Mercadal, Menorca</div>
    <h1 style="margin-top:16px">Pizzas artesanas <em>y street food</em> en el corazón de Menorca</h1>
    <p>Masa estirada a mano, hamburguesas de ternera menorquina, kebabs, focaccias y crepes. Un local informal y familiar en Es Mercadal, para comer aquí, llevar o pedir a domicilio.</p>
    <div class="hero-cta"><a class="btn btn-white" href="#carta">Ver la carta</a><a class="btn btn-tomato" href="#visita">Pedir para llevar</a></div>
    <div class="hero-meta"><span><b>C/ Mestre Garí, 4</b> · 07740 Es Mercadal</span><span><b>T. 971 375 445</b></span><span>Para llevar y a domicilio</span><span>Grupo Gastronord</span></div>
  </div>
</section>

<div class="marquee" aria-hidden="true"><div class="marquee-track"><span>Pizzas artesanas</span><i>✦</i><span>Smash burgers de ternera de Menorca</span><i>✦</i><span>Kebabs</span><i>✦</i><span>Focaccias</span><i>✦</i><span>Crepes</span><i>✦</i><span>Queso D.O. Mahón-Menorca</span><i>✦</i><span>Sobrasada Can Lao</span><i>✦</i><span>Pizzas artesanas</span><i>✦</i><span>Smash burgers de ternera de Menorca</span><i>✦</i><span>Kebabs</span><i>✦</i><span>Focaccias</span><i>✦</i><span>Crepes</span><i>✦</i><span>Queso D.O. Mahón-Menorca</span><i>✦</i><span>Sobrasada Can Lao</span><i>✦</i></div></div>

<section class="block"><div class="wrap">
  <div class="sec-head"><div><div class="kicker">Lo nuestro</div><h2 style="margin-top:12px">Una pizzería con una propuesta diferente</h2></div><p>Combinamos la esencia de las mejores pizzerías de Menorca con un concepto de street food internacional. Para todos los públicos, para compartir y sin formalidades.</p></div>
  <div class="feat">
    <a href="#pizzas"><img src="img/pizzas-en-menorca.jpg" alt="Pizzas artesanas"><div class="cap"><h3>Pizzas artesanas</h3><span>Estiradas a mano · 21 recetas, de la Menorquina a la Es Tomàtic</span></div></a>
    <a href="#hamburguesas"><img src="img/smash-burguer-menorca.jpg" alt="Smash burger de ternera menorquina"><div class="cap"><h3>Burgers menorquinas</h3><span>Ternera de Menorca y queso D.O. Mahón · smash o clásicas</span></div></a>
    <a href="#a-bocados"><img src="img/kebab-con-pan-de-pita.jpg" alt="Kebab con pan de pita"><div class="cap"><h3>Street food</h3><span>Kebabs, focaccias, nachos, croquetas y crepes</span></div></a>
  </div>
</div></section>

<section class="block carta" id="carta"><div class="wrap">
  <div class="sec-head"><div><div class="kicker">La carta</div><h2 style="margin-top:12px">Para picar, para compartir, para repetir</h2></div><p>Carta completa con precios actualizados. Todas las pizzas llevan tomate, mozzarella y orégano. Las hamburguesas se elaboran artesanalmente con cortes de ternera de Menorca.</p></div>
  <div class="tabs"><div class="inner">{tabs}</div></div>
  {menu_html}
  <p class="menu-note">{GLUTEN_NOTE} Precios en euros, IVA incluido.</p>
</div></section>
<script>
(function(){{
  var tabs=document.querySelectorAll('.tabs a[data-g]'), groups=document.querySelectorAll('.menu-group');
  function show(g){{ groups.forEach(function(s){{ s.hidden = g!=='all' && s.id!==g; }}); tabs.forEach(function(t){{ t.classList.toggle('on', t.dataset.g===g); }}); }}
  tabs.forEach(function(t){{ t.addEventListener('click', function(e){{ e.preventDefault(); show(t.dataset.g); document.getElementById('carta').scrollIntoView({{behavior:'smooth'}}); }}); }});
  document.querySelectorAll('.feat a').forEach(function(a){{ a.addEventListener('click', function(e){{ var g=a.getAttribute('href').slice(1); if(document.getElementById(g)){{ e.preventDefault(); show(g); document.getElementById('carta').scrollIntoView({{behavior:'smooth'}}); }} }}); }});
}})();
</script>

<section class="block" id="nosotros"><div class="wrap story">
  <div class="pics"><img src="img/comedor-.jpg" alt="Comedor de Es Tomàtic"><img src="img/restaurante-menorca.jpg" alt="Fachada del restaurante en Es Mercadal"></div>
  <div>
    <div class="kicker">El restaurante</div>
    <h2 style="margin-top:12px">Ambiente joven, cercano y sin complicaciones</h2>
    <p>En el corazón de Menorca, Es Tomàtic es el lugar donde disfrutar de pizzas, hamburguesas y comida internacional en un ambiente informal y divertido. Para una comida en familia, una cena en pareja o una tarde con amigos.</p>
    <p>Cada pizza se estira a mano buscando el equilibrio entre sabor, textura y calidad del producto. Y si prefieres comer en casa o en la playa, preparamos todo para llevar y a domicilio.</p>
    <div class="facts"><div><b>21</b><span>pizzas artesanas</span></div><div><b>14</b><span>hamburguesas de ternera menorquina</span></div><div><b>6</b><span>idiomas en la carta digital</span></div></div>
  </div>
</div></section>

<section class="block" id="galeria" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div><div class="kicker">Galería</div><h2 style="margin-top:12px">De la masa al plato</h2></div></div>
  <div class="gal"><img src="img/pizzeria-en-mercadal.jpg" alt="Pizza artesana"><img src="img/ensalada-burrata.jpg" alt="Ensalada de burrata"><img src="img/focaccia-menorca.jpg" alt="Focaccia"><img src="img/hamburguesa-en-menorca.jpg" alt="Hamburguesa"><img src="img/tiramisu-tradicional.jpg" alt="Tiramisú casero"><img src="img/croquetas-de-queso-roquefort.jpg" alt="Croquetas"><img src="img/postres-caseros.jpg" alt="Postres caseros"></div>
</div></section>

<section class="block mercadal" id="mercadal"><div class="wrap">
  <img src="img/082a0889.jpg" alt="Es Mercadal, Menorca">
  <div><div class="kicker">Es Mercadal</div><h2 style="margin-top:12px">¡Bienvenido a Es Mercadal!</h2><p>Un pequeño pueblo en el centro de la isla con una gran historia y tradición. Quizás te gustará por las casitas blancas, o te llamará la atención la amabilidad de sus vecinos. O puede que incluso te enamorarás de las calles llenas de vida en verano.</p><p>Sea como sea, quédate, tómate una caña fresquita y relájate: te estábamos esperando.</p><a class="btn btn-white" style="margin-top:10px" href="https://www.google.es/maps/dir//Es+Tom%C3%A0tic,+C%2F+Mercadal+Gar%C3%AD,+4,+07740+Es+Mercadal,+Illes+Balears" target="_blank" rel="noopener">Cómo llegar</a></div>
</div></section>

<section class="block" id="visita"><div class="wrap">
  <div class="sec-head"><div><div class="kicker">Reservas y pedidos</div><h2 style="margin-top:12px">Ven, llama o pide para llevar</h2></div><p>En temporada alta y fines de semana recomendamos reservar. Para llevar y a domicilio, llámanos y lo tendrás listo a tu hora.</p></div>
  <div class="visit">
    <div class="card">
      <h3>Es Tomàtic</h3>
      <div class="row"><b>Teléfono</b><div><span class="phone">971 375 445</span><br><span style="color:var(--muted)">Reservas, pedidos para llevar y a domicilio</span></div></div>
      <div class="row"><b>Dirección</b><div>C/ Mestre Garí, 4<br>07740 Es Mercadal · Menorca<br><span style="color:var(--muted)">GPS 39°59'13.5"N 4°05'36.9"E</span></div></div>
      <div class="row"><b>Horario</b><div>Abrimos por temporada. Gracias a todos los que habéis confiado en Es Tomàtic un año más. ¡Nos vemos la próxima temporada!<br><span style="color:var(--muted)">Horario de apertura a confirmar para la próxima temporada.</span></div></div>
      <div class="row"><b>Redes</b><div><a href="https://www.instagram.com/estomatic/" target="_blank" rel="noopener">Instagram</a> · <a href="https://www.facebook.com/es.tomatic/" target="_blank" rel="noopener">Facebook</a> · <a href="https://www.tiktok.com/@estomatic" target="_blank" rel="noopener">TikTok</a></div></div>
    </div>
    <div class="map"><img src="img/menjador.jpg" alt=""><div class="pin"><div class="kicker">Es Mercadal · Menorca</div><div style="font-family:var(--display);font-weight:800;font-size:22px;margin-top:6px">C/ Mestre Garí, 4</div><a class="btn btn-ink" style="margin-top:12px" href="https://www.google.es/maps/dir//Es+Tom%C3%A0tic,+C%2F+Mercadal+Gar%C3%AD,+4,+07740+Es+Mercadal,+Illes+Balears" target="_blank" rel="noopener">Abrir en Google Maps</a></div></div>
  </div>
</div></section>

<section class="block" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div><div class="kicker">Preguntas frecuentes</div><h2 style="margin-top:12px">Lo que nos preguntáis</h2></div></div>
  <div class="faq">
    <details><summary>¿Qué puedo comer además de pizzas?</summary><p>Hamburguesas (incluidas smash burgers con carne menorquina), kebabs, focaccias, crepes dulces y salados y otros platos de street food internacional. Ideal para grupos que quieren variedad.</p></details>
    <details><summary>¿Es un sitio para ir con niños?</summary><p>Sí. Es un restaurante informal y familiar, con pizzas, hamburguesas y crepes que gustan a todos, en un ambiente relajado.</p></details>
    <details><summary>¿Se puede pedir para llevar o a domicilio?</summary><p>Sí. Llámanos al 971 375 445 y te lo preparamos para recoger o para enviarlo a casa.</p></details>
    <details><summary>¿Hay que reservar?</summary><p>En temporada alta o fines de semana lo recomendamos: somos una pizzería bastante concurrida.</p></details>
    <details><summary>¿Tenéis opciones sin gluten?</summary><p>Sí, tenemos hamburguesa sin gluten y otras opciones. Pregunta al equipo por alérgenos e intolerancias.</p></details>
    <details><summary>¿Dónde estáis?</summary><p>En Es Mercadal, en el centro de Menorca. Muy cómodo tanto para residentes como para quien está de vacaciones en la isla.</p></details>
  </div>
</div></section>

<footer><div class="wrap">
  <div class="foot">
    <div><a class="brand" href="#top"><img src="img/logo.png" alt=""><span>Es Tomàtic<small>Pizzería &amp; street food</small></span></a><p style="margin-top:14px;max-width:34ch">C/ Mestre Garí, 4 · 07740 Es Mercadal · Menorca<br>T. 971 375 445</p></div>
    <div><h4>Restaurante</h4><a href="#carta">Carta</a><a href="#nosotros">Restaurante</a><a href="#galeria">Galería</a><a href="#mercadal">Es Mercadal</a><a href="#visita">Contacto</a></div>
    <div><h4>Síguenos</h4><a href="https://www.instagram.com/estomatic/" target="_blank" rel="noopener">Instagram</a><a href="https://www.facebook.com/es.tomatic/" target="_blank" rel="noopener">Facebook</a><a href="https://www.tiktok.com/@estomatic" target="_blank" rel="noopener">TikTok</a></div>
    <div><h4>Grupo Gastronord</h4><a href="http://canamarga.com/" target="_blank" rel="noopener">Ca na Marga</a><a href="https://safondafornells.com" target="_blank" rel="noopener">Sa Fonda · Fornells</a></div>
  </div>
  <div class="legal"><span>© Es Tomàtic · Pons Villalonga SL</span><a href="#">Aviso legal</a><a href="#">Política de privacidad</a><a href="#">Política de cookies</a><span style="margin-left:auto">ES · CA · EN</span></div>
</div></footer>
<a class="btn btn-tomato sticky-order" href="#visita">Pedir · 971 375 445</a>
'''
open('index.html','w',encoding='utf8').write(page)
print('bytes',len(page.encode()))
