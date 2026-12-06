import json,re,html,os
carta=json.load(open('datos/carta.json',encoding='utf8'))
SMALL={'de','y','con','a','la','el','en','del','al','i'}
FIX={'Hamb.':'Hamburguesa','200gr':'200 g','D.o.':'D.O.','Mahón-menorca':'Mahón-Menorca','Mahon':'Mahón','Chédar':'cheddar','Cesar':'César','Tiramisu':'Tiramisú','Azucar':'Azúcar','Limon':'Limón','Salmon':'Salmón','Jamon':'Jamón','Roicher':'Rocher','Mallorquin':'Mallorquín','Cocacola':'Coca-Cola','Coca-cola':'Coca-Cola','Tonica':'Tónica','Cafe':'Café','Es Tomatic':'Es Tomàtic','G.':'Granizado de','Cza':'Crianza','Honey Comb':'Honeycomb','Bombon':'Bombón','Pizza ':''}
def nice(name,keep_pizza=False):
    words=re.sub(r'\s+',' ',name.strip()).lower().split(' ')
    out=[]
    for i,w in enumerate(words):
        if (w in SMALL and i>0) or '/' in w or w.isdigit(): out.append(w); continue
        out.append(w[:1].upper()+w[1:])
    s=' '.join(out)
    for a,b in FIX.items():
        if a=='Pizza ' and keep_pizza: continue
        s=s.replace(a,b)
    s=re.sub(r'\b(\d+) ?Gr\b',r'\1 g',s)
    return s.replace('Hamburguesa Especial Queso','Hamburguesa Especial con Queso')
def desc(d):
    d=d.strip()
    if not d: return ''
    d=d[0].upper()+d[1:]
    d=d.replace('undiades','unidades').replace('Mahón- Menorca','Mahón-Menorca').replace('Mahón Menorca','Mahón-Menorca').replace('can Lao','Can Lao').replace('PIzza','Pizza')
    if d.lower().startswith('copia de '): d=d[9:]
    return d.rstrip('.')
def price(p): return '' if p is None else f"{p:.2f}".replace('.',',')+' €'
HIDE={'DOMICILIO','57','VASO LECHE','COPA JARRA','MENU HAMBURGUESA','1 SALSA EXTRA','FOCACCIA VERMELLA','CROQUETAS SERRANAS','AGUA FIESTA','CAÑA FIESTA','POMADA FIESTA','POMADA PETITA','1 L POMADA','LATA REFRESCO','HELADO 1 BOLA','HELADO 2 BOLAS','1/5 CERVEZA'}
def keep(it): n=it['name'].upper(); return n not in HIDE and 'LLEVAR' not in n
byname={c['name'].upper():c for c in carta}
catalog={}
def items_of(cats):
    out=[]
    for cn in cats:
        c=byname.get(cn)
        if not c: continue
        for it in c['items']:
            if keep(it): out.append(it)
    return out
# Pizzas de la rueda (fotos Higgsfield, recortadas). La de la casa va primero.
WHEEL=[85,79,78,76]; WHEEL_IMG={85:'estomatic',79:'menorquina',78:'tresquesos',76:'romana'}
SLOTS=8
pizza_items={it['id']:it for c in carta for it in c['items']}
wheel=[]
for pid in WHEEL:
    it=pizza_items[pid]
    ings=[x.strip().rstrip('.') for x in re.split(r',| y ',desc(it['desc']))]
    ings=[i[0].upper()+i[1:] for i in ings if i]
    ings=[re.sub(r'^Pizza artesana de ','',i) for i in ings]; ings=[i[0].upper()+i[1:] for i in ings]
    wheel.append({'id':pid,'name':nice(it['name']),'price':price(it['price']),'p':it['price'],'ings':ings,'desc':desc(it['desc'])+'.','img':WHEEL_IMG[pid],'al':it.get('allergens') or []})
# Ingredientes sueltos alrededor de cada pizza: (imagen, dx, dy, escala, giro, encima)
# dx/dy en fracciones del diámetro, en pantalla cuando la pizza está activa (cada .pz se contrarrota).
DECO={'estomatic':[('tomates',-0.6,-0.16,0.36,-10,0),('leaf-4',0.46,-0.44,0.3,30,1),('leaf-1',-0.36,0.5,0.24,-120,1),('seco-a',0.52,0.36,0.18,-30,0),('parm-a',0.12,0.6,0.16,10,0)],
      'menorquina':[('leaf-1',0.44,-0.46,0.3,20,1),('tomates',-0.62,-0.1,0.36,0,0),('ajo-a',0.5,0.42,0.12,20,0),('leaf-3',-0.4,0.48,0.24,70,1)],
      'tresquesos':[('parm-c',0.52,-0.36,0.22,-10,0),('leaf-2',-0.5,-0.36,0.26,-30,1),('parm-a',-0.5,0.4,0.16,40,0),('leaf-6',0.44,0.48,0.26,-40,1)],
      'romana':[('tomates',-0.62,-0.12,0.38,10,0),('leaf-3',0.48,-0.44,0.28,15,1),('ajo-a',0.52,0.38,0.12,-40,0),('leaf-5',-0.34,0.52,0.22,-80,1)]}
def slot(k):
    w=wheel[k%len(wheel)]
    def dc(d,dx,dy,ds,dr,top): return f'<img class="dc{" top" if top else ""}" src="img/{d}.webp" alt="" style="--dx:{dx};--dy:{dy};--ds:{ds};--dr:{dr}deg">'
    under=''.join(dc(*d) for d in DECO[w['img']] if not d[5]); over=''.join(dc(*d) for d in DECO[w['img']] if d[5])
    return f'<div class="pz" data-k="{k}">{under}<img class="pie" src="img/pz-{w["img"]}.webp" alt="{html.escape(w["name"])}" draggable="false">{over}</div>'
slots=''.join(slot(k) for k in range(SLOTS))
wheel_json=json.dumps(wheel,ensure_ascii=False)
# Carta en desplegables: (id, título, categorías del TPV, foto, miniaturas por plato, abierta)
GROUPS=[('pizzas','Pizzas clásicas',['PIZZAS'],'th/79.webp',True,True),
        ('gourmet','Pizzas gourmet',['PIZZAS ARTESANAS GOURMET'],'th/85.webp',True,False),
        ('burgers','Burgers',['HAMBURGUESAS','SMASHED BURGERS'],'cat/burgers.webp',False,False),
        ('picar','Para picar',['PARA COMPARTIR','PATATAS FRITAS','A BOCADOS'],'cat/picar.webp',False,False),
        ('ensaladas','Ensaladas',['ENSALADAS'],'cat/ensaladas.webp',False,False),
        ('postres','Postres y crepes',['POSTRES ARTESANOS','CREPES DULCES'],'cat/postres.webp',False,False),
        ('helados','Helados',['HELADOS LA MENORQUINA'],'cat/helados.webp',False,False),
        ('bebidas','Bebidas',['PRINCIPAL','LATAS'],'cat/bebidas.webp',False,False),
        ('vinos','Vinos y cava',['VINO TINTO','VINO ROSADO','VINO BLANCO','CAVA'],'cat/vinos.webp',False,False)]
def group(gid,title,cats,photo,thumbs,opened):
    its=items_of(cats); lo=min((i['price'] for i in its if i['price']),default=None)
    lis=[]
    for it in its:
        catalog[it['id']]={'n':nice(it['name'],True),'p':it['price'] or 0}
        d=desc(it['desc'])
        th=f'<img class="th" src="img/th/{it["id"]}.webp" alt="" loading="lazy">' if thumbs and os.path.exists(f'img/th/{it["id"]}.webp') else ''
        lis.append(f'<li>{th}<div class="ci"><b>{html.escape(nice(it["name"]))}</b>{f"<span>{html.escape(d)}</span>" if d else ""}</div><em>{price(it["price"])}</em><button class="add" data-id="{it["id"]}" aria-label="Añadir {html.escape(nice(it["name"]))} al pedido">+</button></li>')
    meta=f'{len(its)} platos'+(f' · desde {price(lo)}'.replace(' €','\u00a0€') if lo else '')
    return f'<details class="cat" id="c-{gid}"{" open" if opened else ""}><summary><img src="img/{photo}" alt="" loading="lazy"><span class="ct"><b>{title}</b><small>{meta}</small></span><i aria-hidden="true"></i></summary><ul class="items{" with-th" if thumbs else ""}">{"".join(lis)}</ul></details>'
cats_html=''.join(group(*g) for g in GROUPS)
chips_html=''.join(f'<a href="#c-{g[0]}" data-cat="c-{g[0]}"><img src="img/{g[3]}" alt="">{g[1]}</a>' for g in GROUPS)
catalog_json=json.dumps(catalog,ensure_ascii=False)
ring_text='ES TOMÀTIC · ES MERCADAL · PIZZA ARTESANA · STREET FOOD · MENORCA · '*3

page=f'''<!DOCTYPE html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Es Tomàtic</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Pizzería y street food en Es Mercadal, Menorca. Gira la pizza, mira qué lleva y pídela a tu mesa.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;800&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
<style>
/* Réplica del diseño de referencia: fondo carbón, tabla de madera giratoria, monoespaciada para UI, grotesca negra para nombres. Tema único oscuro por elección. */
:root {{ --bg:#17120f; --bg2:#1d1714; --panel:#1b1512; --line:rgba(255,235,215,.13); --ink:#f3ebe2; --muted:#b5a79a; --dim:#7b6f65; --red:#e8482f; --red2:#c93a24; --wood:#6b4323;
  --mono:'JetBrains Mono',ui-monospace,monospace; --sans:'Figtree',system-ui,sans-serif; color-scheme:dark; }}
* {{ box-sizing:border-box; }}
html {{ scroll-behavior:smooth; scroll-padding-top:96px; overflow-x:hidden; }}
body {{ margin:0; background:var(--bg); color:var(--ink); font-family:var(--sans); font-size:16px; line-height:1.5; -webkit-font-smoothing:antialiased; overflow-x:hidden; }}
body::before {{ content:""; position:fixed; inset:0 0 auto; height:env(safe-area-inset-top,0px); z-index:70; background:var(--bg); }}
img {{ max-width:100%; display:block; }} a {{ color:inherit; text-decoration:none; }} button {{ font:inherit; color:inherit; }}
h1,h2,h3 {{ font-family:var(--sans); font-weight:800; letter-spacing:-.035em; line-height:.98; margin:0; text-wrap:balance; }}
.wrap {{ width:100%; max-width:1280px; margin:0 auto; padding-left:max(28px, env(safe-area-inset-left,0px)); padding-right:max(28px, env(safe-area-inset-right,0px)); }}
.mono {{ font-family:var(--mono); font-size:11px; letter-spacing:.18em; text-transform:uppercase; }}
.lbl {{ font-family:var(--mono); font-size:11px; letter-spacing:.2em; text-transform:uppercase; color:var(--red); font-weight:500; margin:0; }}
.btn {{ display:inline-flex; align-items:center; justify-content:center; gap:.6rem; padding:.95rem 1.5rem; border-radius:999px; font-family:var(--mono); font-size:12.5px; letter-spacing:.08em; border:1px solid transparent; cursor:pointer; transition:transform .15s, background .15s, border-color .15s; white-space:nowrap; }}
.btn:hover {{ transform:translateY(-1px); }}
.btn-red {{ background:var(--red); color:#fff; }} .btn-red:hover {{ background:var(--red2); }}
.btn-dark {{ background:rgba(255,255,255,.04); border-color:var(--line); color:var(--ink); }} .btn-dark:hover {{ border-color:rgba(255,235,215,.35); }}
/* Nav */
.nav {{ position:sticky; top:env(safe-area-inset-top,0px); z-index:60; background:linear-gradient(180deg, rgba(23,18,15,.96), rgba(23,18,15,.7)); backdrop-filter:blur(10px); }}
.nav .wrap {{ display:flex; align-items:center; height:84px; gap:34px; }}
.brand {{ display:flex; align-items:center; gap:12px; }}
.brand .mark {{ width:38px; height:38px; border-radius:50%; background:var(--red); display:grid; place-items:center; }}
.brand .mark img {{ width:30px; height:30px; }}
.brand b {{ font-family:var(--mono); font-weight:700; font-size:17px; letter-spacing:.22em; display:block; line-height:1; }}
.brand small {{ display:block; font-family:var(--mono); font-size:9.5px; letter-spacing:.22em; color:var(--muted); margin-top:6px; text-transform:uppercase; }}
.links {{ margin-left:auto; display:flex; gap:30px; }} .links a {{ font-family:var(--mono); font-size:12px; letter-spacing:.14em; text-transform:uppercase; color:var(--ink); opacity:.85; }} .links a:hover {{ opacity:1; }}
.cta {{ display:flex; gap:12px; margin-left:8px; }}
#cart-btn b {{ background:var(--red); color:#fff; border-radius:999px; min-width:20px; height:20px; display:inline-grid; place-items:center; font-size:11px; padding:0 6px; font-weight:700; }}
@media (max-width:900px) {{ .links {{ display:none; }} .nav .wrap {{ height:66px; gap:12px; }} .brand small {{ display:none; }} .cta {{ margin-left:auto; }} .btn {{ padding:.75rem 1rem; font-size:11.5px; }} }}
@media (max-width:520px) {{ .nav .wrap {{ gap:8px; padding-left:16px; padding-right:16px; }} .brand {{ gap:9px; }} .brand .mark {{ width:32px; height:32px; }} .brand .mark img {{ width:25px; height:25px; }} .brand b {{ font-size:13px; letter-spacing:.14em; white-space:nowrap; }} .cta {{ gap:6px; margin-left:auto; }} .cta .btn {{ padding:.62rem .78rem; font-size:10.5px; letter-spacing:.06em; }} #cart-btn b {{ min-width:18px; height:18px; font-size:10px; }} }}
/* Hero */
.hero {{ position:relative; height:min(92vh,880px); overflow:hidden; background:var(--bg); }}
.stage {{ position:absolute; inset:0; touch-action:pan-y; cursor:grab; user-select:none; }}
.stage:active {{ cursor:grabbing; }}
.board {{ position:absolute; border-radius:50%; will-change:transform; background:url("img/board.webp") center/cover no-repeat; box-shadow:0 60px 160px -30px rgba(0,0,0,.95); }}
.board::after {{ content:""; position:absolute; inset:0; border-radius:50%; box-shadow:inset 0 0 160px rgba(0,0,0,.45); }}
.board.snap {{ transition:transform .9s cubic-bezier(.22,.8,.2,1); }}
.ring {{ position:absolute; inset:1.2%; }}
.ring text {{ font-family:var(--mono); font-size:30px; letter-spacing:.42em; fill:rgba(255,235,215,.36); text-transform:uppercase; }}
.pz {{ position:absolute; width:var(--pz); height:var(--pz); margin:calc(var(--pz) / -2) 0 0 calc(var(--pz) / -2); pointer-events:none; }}
.pz .pie {{ position:absolute; inset:0; width:100%; height:100%; filter:drop-shadow(0 34px 36px rgba(0,0,0,.65)); }}
.pz .dc {{ filter:drop-shadow(0 14px 14px rgba(0,0,0,.5)); }} .pz .dc.top {{ filter:drop-shadow(0 10px 10px rgba(0,0,0,.45)); }}
.pz .dc {{ position:absolute; left:50%; top:50%; width:calc(var(--pz) * var(--ds)); transform:translate(calc(-50% + var(--dx) * var(--pz) * 1.0), calc(-50% + var(--dy) * var(--pz) * 1.0)) rotate(var(--dr)); }}
.shade {{ position:absolute; inset:0; pointer-events:none; background:linear-gradient(90deg, rgba(23,18,15,.98) 0%, rgba(23,18,15,.92) 26%, rgba(23,18,15,.45) 42%, rgba(23,18,15,0) 58%), linear-gradient(180deg, rgba(23,18,15,.9) 0%, rgba(23,18,15,0) 30%), linear-gradient(0deg, rgba(23,18,15,.85) 0%, rgba(23,18,15,0) 22%); }}
.copy {{ position:absolute; left:0; right:0; top:50%; transform:translateY(-50%); pointer-events:none; }}
.copy .wrap > * {{ pointer-events:auto; }}
.copy .inner {{ max-width:470px; transition:opacity .35s, transform .35s; }}
.copy.fade .inner {{ opacity:0; transform:translateY(10px); }}
.idx {{ font-family:var(--mono); font-size:12px; letter-spacing:.2em; color:var(--red); display:flex; align-items:center; gap:14px; }}
.idx i {{ display:inline-block; width:44px; height:1px; background:var(--red); opacity:.8; }}
h1.name {{ font-size:clamp(46px,6.2vw,86px); margin-top:22px; max-width:9ch; }}
.lead {{ color:#d9cfc4; font-size:17px; max-width:36ch; margin:22px 0 22px; min-height:4.5em; }}
.chips {{ display:flex; flex-wrap:wrap; gap:8px; }}
.chips span {{ font-family:var(--mono); font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; padding:9px 14px; border-radius:999px; background:rgba(255,235,215,.06); border:1px solid var(--line); color:var(--ink); }}
.chips span.al {{ border-color:rgba(232,72,47,.55); color:#ffb3a5; }}
.pr {{ display:flex; align-items:center; gap:22px; margin-top:30px; }}
.price {{ font-size:40px; font-weight:800; letter-spacing:-.04em; }} .price small {{ font-size:18px; color:var(--muted); font-weight:500; margin-left:4px; }}
.vdots {{ position:absolute; right:max(28px, env(safe-area-inset-right,0px)); top:50%; transform:translateY(-50%); display:flex; flex-direction:column; gap:12px; z-index:5; }}
.vdots i {{ width:8px; height:8px; border-radius:50%; border:1.5px solid rgba(255,235,215,.45); transition:all .3s; }} .vdots i.on {{ background:var(--red); border-color:var(--red); }}
.hint {{ position:absolute; left:50%; bottom:max(18px, env(safe-area-inset-bottom,0px)); transform:translateX(-50%); font-family:var(--mono); font-size:10.5px; letter-spacing:.2em; text-transform:uppercase; color:var(--dim); z-index:5; display:flex; align-items:center; gap:10px; }}
.hint em {{ font-style:normal; width:30px; height:16px; border:1px solid var(--dim); border-radius:999px; position:relative; display:inline-block; }} .hint em::after {{ content:""; position:absolute; left:3px; top:3px; width:8px; height:8px; border-radius:50%; background:var(--red); animation:slide 1.6s ease-in-out infinite; }}
@keyframes slide {{ 0%,100% {{ transform:translateX(0) }} 50% {{ transform:translateX(14px) }} }}
@media (max-width:900px) {{
  .hero {{ height:auto; min-height:0; }} .stage {{ position:relative; height:min(108vw,470px); overflow:hidden; }} .shade {{ background:linear-gradient(0deg, var(--bg) 0%, rgba(23,18,15,0) 30%); }}
  .copy {{ position:relative; top:auto; transform:none; padding:8px 0 56px; }} .copy .inner {{ max-width:none; }} .lead {{ min-height:0; }} .vdots {{ display:none; }} .hint {{ bottom:18px; }}
}}
@media (prefers-reduced-motion:reduce) {{ .hint em::after {{ animation:none; }} .board.snap {{ transition:none; }} }}
/* Secciones */
section.sec {{ padding:84px 0; }} @media (max-width:900px) {{ section.sec {{ padding:56px 0; }} }}
.head h2, h2.hd {{ font-size:clamp(40px,5.4vw,76px); margin-top:14px; }}
/* Horno */
.horno {{ background:var(--bg2); border-top:1px solid var(--line); border-bottom:1px solid var(--line); }}
.horno .wrap {{ display:grid; grid-template-columns:1.05fr .95fr; gap:60px; align-items:center; }}
.horno p {{ color:var(--muted); font-size:17px; max-width:46ch; margin:22px 0 0; }}
.stats {{ display:flex; gap:56px; margin-top:42px; padding-top:28px; border-top:1px solid var(--line); flex-wrap:wrap; }} .stats b {{ font-size:44px; font-weight:800; letter-spacing:-.04em; display:block; line-height:1; }} .stats span {{ font-family:var(--mono); font-size:10.5px; letter-spacing:.2em; text-transform:uppercase; color:var(--muted); display:block; margin-top:8px; }}
.ember {{ position:relative; aspect-ratio:1; width:min(100%,340px); margin:0 auto; border-radius:50%; background:radial-gradient(circle at 50% 50%, #ffd29a 0%, #ff8a3d 14%, #e24a1e 36%, #7a1e0c 58%, rgba(60,14,6,.35) 72%, transparent 80%); filter:blur(.3px); display:grid; place-items:center; }}
.ember::before {{ content:""; position:absolute; inset:0; border-radius:50%; background:radial-gradient(circle at 50% 50%, rgba(255,160,80,.35), transparent 60%); animation:glow 3s ease-in-out infinite; }}
@keyframes glow {{ 0%,100% {{ opacity:.6 }} 50% {{ opacity:1 }} }}
.ember span {{ position:relative; font-family:var(--mono); font-size:11px; letter-spacing:.28em; text-transform:uppercase; color:#fff; text-shadow:0 2px 12px rgba(0,0,0,.6); }}
@media (max-width:900px) {{ .horno .wrap {{ grid-template-columns:1fr; }} .ember {{ display:none; }} }}
/* Carta */
.chipbar {{ display:flex; gap:10px; overflow-x:auto; margin:34px 0 0; padding:4px 0 10px; scrollbar-width:none; }} .chipbar::-webkit-scrollbar {{ display:none; }}
.chipbar a {{ flex:none; display:flex; align-items:center; gap:10px; padding:6px 16px 6px 6px; border:1px solid var(--line); border-radius:999px; font-weight:600; font-size:15px; background:rgba(255,235,215,.03); transition:border-color .2s, background .2s; }}
.chipbar a:hover, .chipbar a.on {{ border-color:var(--red); background:rgba(232,72,47,.1); }}
.chipbar img {{ width:34px; height:34px; border-radius:50%; object-fit:cover; }}
.cats {{ margin-top:22px; border-top:1px solid var(--line); }}
.cat {{ border-bottom:1px solid var(--line); }}
.cat summary {{ list-style:none; display:flex; align-items:center; gap:20px; padding:18px 4px; cursor:pointer; }} .cat summary::-webkit-details-marker {{ display:none; }}
.cat summary:hover b {{ color:#fff; }} .cat summary:focus-visible {{ outline:2px solid var(--red); outline-offset:2px; border-radius:12px; }}
.cat summary img {{ width:72px; height:72px; border-radius:50%; object-fit:cover; flex:none; box-shadow:0 10px 24px rgba(0,0,0,.5); }}
.cat .ct {{ flex:1; min-width:0; }} .cat .ct b {{ display:block; font-size:clamp(22px,2.4vw,30px); font-weight:800; letter-spacing:-.03em; line-height:1.1; }}
.cat .ct small {{ display:block; font-family:var(--mono); font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); margin-top:6px; }}
.cat summary i {{ width:44px; height:44px; flex:none; border-radius:50%; border:1px solid var(--line); position:relative; transition:transform .3s, background .2s; }}
.cat summary i::before, .cat summary i::after {{ content:""; position:absolute; left:50%; top:50%; width:14px; height:1.5px; background:var(--ink); transform:translate(-50%,-50%); }}
.cat summary i::after {{ transform:translate(-50%,-50%) rotate(90deg); transition:transform .3s; }}
.cat[open] summary i {{ background:var(--red); border-color:var(--red); }} .cat[open] summary i::after {{ transform:translate(-50%,-50%) rotate(0deg); }}
.items {{ list-style:none; margin:0; padding:0 0 24px; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:48px; }}
.items li {{ display:flex; align-items:center; gap:14px; padding:14px 0; border-top:1px solid var(--line); min-width:0; }}
.items .th {{ width:54px; height:54px; border-radius:50%; object-fit:cover; flex:0 0 54px; }}
.items .ci {{ flex:1; min-width:0; }} .items .ci b {{ display:block; font-size:17px; font-weight:700; letter-spacing:-.01em; line-height:1.2; }}
.items .ci span {{ display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; color:var(--muted); font-size:14px; margin-top:3px; line-height:1.4; }}
.items em {{ font-style:normal; font-weight:800; font-size:16px; white-space:nowrap; }}
.add {{ width:44px; height:44px; border-radius:50%; border:1px solid var(--line); background:transparent; cursor:pointer; font-size:20px; line-height:1; color:var(--ink); flex:0 0 44px; }} .add:hover {{ background:var(--red); border-color:var(--red); }}
@media (max-width:800px) {{ .cat .ct small {{ letter-spacing:.06em; font-size:10.5px; }} .items {{ grid-template-columns:minmax(0,1fr); }} .cat summary {{ gap:14px; padding:14px 0; }} .cat summary img {{ width:56px; height:56px; }} }}
.note {{ font-family:var(--mono); font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--dim); margin-top:36px; }}
/* Reservas */
.res {{ background:var(--bg2); border-top:1px solid var(--line); }}
.res .wrap {{ display:grid; grid-template-columns:1fr 1fr; gap:64px; align-items:center; }}
.res .big {{ font-size:22px; color:#d9cfc4; margin:26px 0 0; line-height:1.5; }}
.res .addr {{ font-family:var(--mono); font-size:11.5px; letter-spacing:.18em; text-transform:uppercase; color:var(--muted); margin-top:22px; }}
.res .qr {{ color:#d9cfc4; margin-top:26px; max-width:40ch; }}
.form {{ background:#1a1411; border:1px solid var(--line); border-radius:26px; padding:34px; display:grid; grid-template-columns:1fr 1fr; gap:22px; box-shadow:0 40px 100px -40px rgba(0,0,0,.8); }}
.form label {{ display:flex; flex-direction:column; gap:10px; font-family:var(--mono); font-size:11px; letter-spacing:.2em; text-transform:uppercase; color:var(--ink); }}
.form input, .form select {{ background:#241c18; border:1px solid var(--line); color:var(--ink); border-radius:12px; padding:16px 16px; font:500 17px var(--sans); width:100%; min-width:0; }}
.form input:focus, .form select:focus {{ outline:2px solid rgba(232,72,47,.5); border-color:var(--red); }}
.form .full {{ grid-column:1/-1; }} .form .btn {{ width:100%; padding:1.1rem; }}
.form .demo {{ grid-column:1/-1; font-family:var(--mono); font-size:10px; letter-spacing:.18em; text-transform:uppercase; color:var(--dim); }}
.form .ok {{ grid-column:1/-1; color:#b7e3a0; font-size:14px; display:none; }}
@media (max-width:900px) {{ .res .wrap {{ grid-template-columns:1fr; gap:36px; }} .form {{ padding:22px; gap:16px; }} }}
/* Drawers */
.drawer {{ position:fixed; top:0; right:0; bottom:0; width:min(100%,520px); background:#1c1613; z-index:80; transform:translateX(104%); transition:transform .5s cubic-bezier(.22,.8,.2,1); display:flex; flex-direction:column; padding:calc(28px + env(safe-area-inset-top,0px)) max(34px, env(safe-area-inset-right,0px)) max(28px, env(safe-area-inset-bottom,0px)) 34px; overflow-y:auto; box-shadow:-40px 0 120px rgba(0,0,0,.6); }}
.drawer.open {{ transform:none; }}
.scrim {{ position:fixed; inset:0; background:rgba(10,6,4,.55); z-index:75; opacity:0; pointer-events:none; transition:opacity .35s; }} .scrim.on {{ opacity:1; pointer-events:auto; }}
.drawer .close {{ position:absolute; top:calc(24px + env(safe-area-inset-top,0px)); right:24px; width:44px; height:44px; border-radius:50%; border:1px solid var(--line); background:transparent; cursor:pointer; font-size:16px; }}
.drawer h3 {{ font-size:46px; margin-top:16px; }}
.drawer .d {{ color:#d9cfc4; margin:16px 0 0; font-size:16.5px; }}
.drawer .lbl {{ margin-top:30px; }} .drawer .chips {{ margin-top:12px; }}
.fine {{ font-family:var(--mono); font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:var(--dim); margin:12px 0 0; line-height:1.6; }}
.sizes {{ display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:12px; }}
.sizes button {{ text-align:left; background:#241c18; border:1px solid var(--line); border-radius:14px; padding:16px 18px; cursor:pointer; font-size:16.5px; font-weight:500; display:flex; justify-content:space-between; gap:8px; }}
@media (max-width:480px) {{ .sizes {{ grid-template-columns:1fr; }} .drawer h3 {{ font-size:38px; }} }}
.sizes button.on {{ border-color:var(--red); box-shadow:inset 0 0 0 1px var(--red); }} .sizes button small {{ color:var(--muted); }}
.drawer .btn-red {{ margin-top:34px; width:100%; padding:1.15rem; justify-content:center; }}
.cart-list {{ list-style:none; margin:24px 0 0; padding:0; }}
.cart-list li {{ display:flex; align-items:center; gap:12px; padding:14px 0; border-bottom:1px solid var(--line); }}
.cart-list .n {{ flex:1; min-width:0; font-weight:600; }} .cart-list .n small {{ display:block; color:var(--muted); font-weight:400; font-family:var(--mono); font-size:10.5px; letter-spacing:.12em; margin-top:3px; }}
.qty {{ display:inline-flex; align-items:center; border:1px solid var(--line); border-radius:999px; }} .qty button {{ width:34px; height:34px; background:transparent; border:0; cursor:pointer; font-size:16px; }} .qty b {{ min-width:26px; text-align:center; }}
.total {{ display:flex; justify-content:space-between; font-size:28px; font-weight:800; letter-spacing:-.03em; margin-top:22px; }}
.choice {{ display:grid; gap:10px; margin-top:22px; }}
.choice button, .choice a {{ text-align:left; border:1px solid var(--line); background:#241c18; border-radius:16px; padding:16px 18px; cursor:pointer; }}
.choice b {{ display:block; font-size:16px; }} .choice small {{ color:var(--muted); display:block; margin-top:3px; }}
.code {{ display:flex; gap:10px; margin-top:12px; }} .code input {{ flex:1; min-width:0; background:#241c18; border:1px solid var(--line); color:var(--ink); border-radius:12px; padding:14px; font:700 22px var(--mono); letter-spacing:.35em; text-align:center; }}
.sent {{ background:rgba(159,213,138,.1); border:1px solid rgba(159,213,138,.35); color:#cfe9c2; border-radius:16px; padding:16px 18px; font-size:14.5px; margin-top:16px; }}
.toast {{ position:fixed; left:50%; bottom:max(26px, env(safe-area-inset-bottom,0px)); transform:translateX(-50%) translateY(16px); background:#2a211c; border:1px solid var(--line); color:var(--ink); padding:12px 18px; border-radius:999px; font-family:var(--mono); font-size:11.5px; letter-spacing:.1em; opacity:0; transition:all .3s; z-index:90; white-space:nowrap; max-width:92vw; overflow:hidden; text-overflow:ellipsis; }} .toast.on {{ opacity:1; transform:translateX(-50%); }}
/* QR */
.qr {{ border-top:1px solid var(--line); }}
.qr-grid {{ display:grid; grid-template-columns:repeat(3,1fr); gap:40px; margin-top:48px; }}
.qr-grid b {{ font-family:var(--mono); font-size:12px; letter-spacing:.2em; color:var(--red); display:block; }}
.qr-grid p {{ color:var(--muted); font-size:17px; margin:12px 0 0; max-width:30ch; }}
@media (max-width:900px) {{ .qr-grid {{ grid-template-columns:1fr; gap:24px; }} }}
/* Footer */
footer {{ border-top:1px solid var(--line); padding:48px 0 30px; }}
.foot {{ display:flex; flex-wrap:wrap; gap:20px 40px; align-items:center; justify-content:space-between; font-family:var(--mono); font-size:10.5px; letter-spacing:.18em; text-transform:uppercase; color:var(--muted); }}
.foot a:hover {{ color:var(--ink); }}
</style>

<header class="nav"><div class="wrap">
  <a class="brand" href="#top"><span class="mark"><img src="img/logo.png" alt=""></span><span><b>ES TOMÀTIC</b><small>Pizzería · street food</small></span></a>
  <nav class="links"><a href="#horno">Horno</a><a href="#carta">Carta</a><a href="#donde">Dónde</a></nav>
  <div class="cta"><button class="btn btn-dark" id="cart-btn">PEDIDO <b id="cart-n">0</b></button><a class="btn btn-red" href="#donde">RESERVAR</a></div>
</div></header>

<section class="hero" id="top">
  <div class="stage" id="stage">
    <div class="board" id="board">
      <svg class="ring" viewBox="0 0 1000 1000" aria-hidden="true"><defs><path id="rp" d="M500,500 m-470,0 a470,470 0 1,1 940,0 a470,470 0 1,1 -940,0"/></defs><text><textPath href="#rp">{ring_text}</textPath></text></svg>
      {slots}
    </div>
    <div class="shade"></div>
  </div>
  <div class="copy" id="copy"><div class="wrap"><div class="inner">
    <div class="idx"><span id="h-idx">01</span><i></i><span>0{len(wheel)}</span></div>
    <h1 class="name" id="h-name">{html.escape(wheel[0]['name'])}</h1>
    <p class="lead" id="h-desc">{html.escape(wheel[0]['desc'])}</p>
    <div class="chips" id="h-chips"></div>
    <div class="pr"><div class="price"><span id="h-price">{wheel[0]['price'].replace(' €','')}</span><small>€</small></div><button class="btn btn-red" id="h-open">Ver y pedir</button></div>
  </div></div></div>
  <div class="vdots" id="h-dots"></div>
  <div class="hint"><em></em> Gira la pizza</div>
</section>

<section class="sec horno" id="horno"><div class="wrap">
  <div><h4 class="lbl">La masa</h4><h2 class="hd">Estirada a mano.<br>Cada día.</h2><p>Cada pizza se estira a mano buscando el equilibrio entre sabor, textura y calidad del producto. Base de tomate, mozzarella y orégano; encima, sobrasada Can Lao, queso D.O. Mahón-Menorca y lo que pide cada receta.</p>
  <div class="stats"><div><b>21</b><span>pizzas artesanas</span></div><div><b>14</b><span>burgers de ternera</span></div><div><b>6</b><span>idiomas en carta</span></div></div></div>
  <div class="ember"><span>Horno · Es Mercadal</span></div>
</div></section>

<section class="sec" id="carta"><div class="wrap">
  <div class="head"><h4 class="lbl">La carta</h4><h2>Todo lo que sale del horno</h2></div>
  <nav class="chipbar" aria-label="Categorías">{chips_html}</nav>
  <div class="cats">{cats_html}</div>
  <p class="note">Precios de la carta digital del restaurante · IVA incluido · Pregunta por alérgenos; hay opciones sin gluten</p>
</div></section>

<section class="sec res" id="donde"><div class="wrap">
  <div><h4 class="lbl">Reservas</h4><h2 class="hd">¿Mesa para esta noche?</h2><p class="big">Abrimos en temporada.<br>Reservas y pedidos: <b>971 375 445</b></p><p class="addr">C/ Mestre Garí, 4 · Es Mercadal · Menorca</p><p class="qr">En la mesa, pide desde el móvil con el QR. Sin esperar al camarero.</p></div>
  <form class="form" id="res-form">
    <label>Día<input type="date" id="r-dia" required></label>
    <label>Hora<select id="r-hora"><option>13:00</option><option>13:30</option><option>14:00</option><option>14:30</option><option>20:00</option><option>20:30</option><option selected>21:00</option><option>21:30</option><option>22:00</option></select></label>
    <label class="full">Personas<select id="r-pers"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option><option>7</option><option>8</option></select></label>
    <label class="full">Nombre<input type="text" id="r-nombre" required></label>
    <div class="full"><button class="btn btn-red" type="submit">Reservar mesa</button></div>
    <div class="demo">Vista previa: la reserva se confirma por teléfono.</div>
    <div class="ok" id="r-ok"></div>
  </form>
</div></section>

<section class="sec qr"><div class="wrap">
  <div class="head"><h4 class="lbl">En la mesa</h4><h2>Con un QR, sin descargar nada.</h2></div>
  <div class="qr-grid">
    <div><b>01</b><p>Escaneas el código de tu mesa y se abre esta misma carta.</p></div>
    <div><b>02</b><p>Eliges, añades al pedido y lo envías. Entra directo en cocina.</p></div>
    <div><b>03</b><p>Pagas en caja o al camarero, como siempre.</p></div>
  </div>
</div></section>

<footer><div class="wrap foot"><span>Es Tomàtic · Pons Villalonga SL</span><span>C/ Mestre Garí, 4 · 07740 Es Mercadal</span><span><a href="https://www.instagram.com/estomatic/" target="_blank" rel="noopener">Instagram</a> · <a href="https://www.facebook.com/es.tomatic/" target="_blank" rel="noopener">Facebook</a> · <a href="https://www.tiktok.com/@estomatic" target="_blank" rel="noopener">TikTok</a></span><span>Grupo Gastronord · <a href="http://canamarga.com/" target="_blank" rel="noopener">Ca na Marga</a> · <a href="https://safondafornells.com" target="_blank" rel="noopener">Sa Fonda</a></span></div></footer>

<div class="scrim" id="scrim"></div>
<aside class="drawer" id="detail" aria-label="Detalle">
  <button class="close" id="d-close" aria-label="Cerrar">✕</button>
  <div class="mono" id="d-idx" style="color:var(--red)"></div>
  <h3 id="d-name"></h3>
  <p class="d" id="d-desc"></p>
  <h4 class="lbl">Ingredientes</h4><div class="chips" id="d-ings"></div>
  <h4 class="lbl">Alérgenos</h4><div class="chips" id="d-al"></div><p class="fine">Declarados en la carta digital del restaurante. Pregunta en sala por el resto.</p>
  <h4 class="lbl">Notas para cocina</h4><div class="sizes" id="d-notes"><button data-n="Masa integral">Masa integral</button><button data-n="Poco hecha">Poco hecha</button><button data-n="Cortada">Cortada en porciones</button><button data-n="Para llevar">Para llevar</button></div>
  <button class="btn btn-red" id="d-add"><span>Añadir al pedido</span><span>·</span><span id="d-total"></span></button>
</aside>
<aside class="drawer" id="cart" aria-label="Tu pedido">
  <button class="close" id="c-close" aria-label="Cerrar">✕</button>
  <div class="mono" style="color:var(--red)">Tu pedido</div>
  <h3>Lo que vas a pedir</h3>
  <ul class="cart-list" id="c-list"></ul>
  <div class="total"><span>Total</span><span id="c-total">0,00 €</span></div>
  <div class="choice" id="c-choice">
    <button id="c-mesa"><b>Estoy en el restaurante</b><small>Introduce el código de tu mesa y el pedido entra directo en cocina.</small></button>
    <a href="#donde"><b>Para llevar o a domicilio</b><small>Llámanos al 971 375 445 y te lo preparamos a tu hora.</small></a>
  </div>
  <div id="c-codebox" hidden><h4 class="lbl" style="margin-top:22px">Código de mesa</h4><div class="code"><input id="c-code" inputmode="numeric" maxlength="4" placeholder="····"><button class="btn btn-red" id="c-send">Enviar</button></div></div>
  <div id="c-sent" hidden class="sent"></div>
</aside>
<div class="toast" id="toast"></div>

<script>
(function(){{
  var P={wheel_json}, CAT={catalog_json};
  var n=P.length, SLOTS={SLOTS}, cur=0, slot=0, theta=0, drag=null, snapTimer, G={{}};
  var stage=document.getElementById('stage'), board=document.getElementById('board'), pzs=board.querySelectorAll('.pz'), copy=document.getElementById('copy');
  function layout(){{
    var S=stage.clientWidth, H=stage.clientHeight, mobile=window.innerWidth<=900;
    var pz, Rp, cx, cy, active;
    if(mobile){{ pz=Math.min(S*0.72,320); Rp=Math.max(S*0.98,pz*1.45); cx=S/2; cy=pz*0.74+Rp; active=-90; }}
    else {{ pz=Math.min(H*0.6,520); Rp=Math.max(H*1.02,pz*1.6); cx=S*0.74+H*0.06; cy=H*0.59+Rp*0.974; active=-103; }}
    var Rb=Rp+pz*0.5+pz*(mobile?0.26:0.34);
    G={{pz:pz,Rp:Rp,Rb:Rb,cx:cx,cy:cy,active:active}};
    board.style.width=board.style.height=(2*Rb)+'px'; board.style.left=(cx-Rb)+'px'; board.style.top=(cy-Rb)+'px'; board.style.setProperty('--pz',pz+'px');
    pzs.forEach(function(el,k){{ var a=k*360/SLOTS*Math.PI/180; el.style.left=(Rb+Rp*Math.cos(a))+'px'; el.style.top=(Rb+Rp*Math.sin(a))+'px'; el.style.transform='rotate('+(k*360/SLOTS-active)+'deg)'; }});
    theta=targetFor(slot); apply(false);
  }}
  function slotAngle(k){{ return k*360/SLOTS; }}
  function targetFor(k){{ return G.active-slotAngle(k); }}
  function apply(snap){{ board.classList.toggle('snap',!!snap); board.style.transform='rotate('+theta+'deg)'; }}
  function nearestSlot(){{ var best=0,bd=1e9; for(var k=0;k<SLOTS;k++){{ var d=((theta-targetFor(k))%360+540)%360-180; if(Math.abs(d)<bd){{bd=Math.abs(d);best=k;}} }} return best; }}
  function snapTo(k){{ slot=k; var t=targetFor(k); var d=((t-theta)%360+540)%360-180; theta+=d; apply(true); setCur(k%n); }}
  function setCur(i){{ if(i===cur) return; cur=i; copy.classList.add('fade'); setTimeout(function(){{ renderCopy(); copy.classList.remove('fade'); }},260); }}
  function renderCopy(){{
    var p=P[cur];
    document.getElementById('h-name').textContent=p.name; document.getElementById('h-idx').textContent='0'+(cur+1); document.getElementById('h-desc').textContent=p.desc; document.getElementById('h-price').textContent=p.price.replace(' €','');
    var c=document.getElementById('h-chips'); c.innerHTML=''; ['Tomate','Mozzarella'].concat(p.ings,['Orégano']).forEach(function(t){{ var s=document.createElement('span'); s.textContent=t; c.appendChild(s); }});
    document.querySelectorAll('#h-dots i').forEach(function(d,k){{ d.classList.toggle('on',k===cur); }});
  }}
  var dots=document.getElementById('h-dots'); for(var i=0;i<n;i++){{ var d=document.createElement('i'); if(i===0)d.className='on'; dots.appendChild(d); }}
  function ang(e){{ var r=stage.getBoundingClientRect(); return Math.atan2(e.clientY-(r.top+G.cy), e.clientX-(r.left+G.cx))*180/Math.PI; }}
  stage.addEventListener('pointerdown',function(e){{ if(e.target.closest('.copy, .vdots')) return; drag={{a:ang(e)}}; board.classList.remove('snap'); stage.setPointerCapture(e.pointerId); }});
  stage.addEventListener('pointermove',function(e){{ if(!drag) return; var a=ang(e), d=a-drag.a; if(d>180)d-=360; if(d<-180)d+=360; theta+=d; drag.a=a; apply(false); setCur(nearestSlot()%n); }});
  function up(){{ if(!drag) return; drag=null; snapTo(nearestSlot()); }}
  stage.addEventListener('pointerup',up); stage.addEventListener('pointercancel',up);
  stage.addEventListener('wheel',function(e){{ if(Math.abs(e.deltaY)<2) return; e.preventDefault(); board.classList.remove('snap'); theta+=e.deltaY*0.1; apply(false); setCur(nearestSlot()%n); clearTimeout(snapTimer); snapTimer=setTimeout(function(){{ snapTo(nearestSlot()); }},160); }},{{passive:false}});
  window.addEventListener('resize',layout); layout(); renderCopy();

  var cart={{}}, detail=document.getElementById('detail'), cartEl=document.getElementById('cart'), scrim=document.getElementById('scrim'), dItem=null, dNotes=[];
  function money(x){{ return x.toFixed(2).replace('.',',')+' €'; }}
  function toast(t){{ var el=document.getElementById('toast'); el.textContent=t; el.classList.add('on'); clearTimeout(el._t); el._t=setTimeout(function(){{ el.classList.remove('on'); }},2200); }}
  function openD(el){{ el.classList.add('open'); scrim.classList.add('on'); }}
  function closeAll(){{ detail.classList.remove('open'); cartEl.classList.remove('open'); scrim.classList.remove('on'); }}
  scrim.onclick=closeAll; document.getElementById('d-close').onclick=closeAll; document.getElementById('c-close').onclick=closeAll;
  function dTotal(){{ document.getElementById('d-total').textContent=money(dItem.p); }}
  function showDetail(p){{
    dItem=p; dNotes=[]; document.querySelectorAll('#d-notes button').forEach(function(b){{ b.classList.remove('on'); }});
    document.getElementById('d-idx').textContent='0'+(cur+1)+' / 0'+n; document.getElementById('d-name').textContent=p.name; document.getElementById('d-desc').textContent='Base de tomate, mozzarella y orégano. '+p.desc;
    var i=document.getElementById('d-ings'); i.innerHTML=''; ['Tomate','Mozzarella'].concat(p.ings,['Orégano']).forEach(function(t){{ var s=document.createElement('span'); s.textContent=t; i.appendChild(s); }});
    var a=document.getElementById('d-al'); a.innerHTML=''; (p.al.length?p.al:['Sin alérgenos declarados']).forEach(function(t){{ var s=document.createElement('span'); s.className=p.al.length?'al':''; s.textContent=t; a.appendChild(s); }});
    dTotal(); openD(detail);
  }}
  document.querySelectorAll('#d-notes button').forEach(function(b){{ b.onclick=function(){{ var i=dNotes.indexOf(b.dataset.n); if(i<0) dNotes.push(b.dataset.n); else dNotes.splice(i,1); b.classList.toggle('on',i<0); }}; }});
  document.getElementById('h-open').onclick=function(){{ showDetail(P[cur]); }};
  function addToCart(id,name,p,q,label){{ var key=id+(label||''); var c=cart[key]||{{n:name,p:p,q:0,l:label||''}}; c.q+=q; cart[key]=c; renderCart(); toast((name+(label?' '+label:'')+' añadida al pedido').toUpperCase()); }}
  document.getElementById('d-add').onclick=function(){{ addToCart(dItem.id,dItem.name,dItem.p,1,dNotes.join(', ').toLowerCase()); closeAll(); }};
  document.querySelectorAll('.add').forEach(function(b){{ b.addEventListener('click',function(){{ var it=CAT[b.dataset.id]; if(it) addToCart(b.dataset.id,it.n,it.p,1); }}); }});
  function renderCart(){{
    var list=document.getElementById('c-list'), total=0, count=0; list.innerHTML='';
    Object.keys(cart).forEach(function(key){{ var c=cart[key]; total+=c.p*c.q; count+=c.q;
      var li=document.createElement('li'); li.innerHTML='<div class="n">'+c.n+(c.l?' · '+c.l:'')+'<small>'+money(c.p)+' / ud</small></div><div class="qty"><button data-d="-1">−</button><b>'+c.q+'</b><button data-d="1">+</button></div><b style="min-width:70px;text-align:right">'+money(c.p*c.q)+'</b>';
      li.querySelectorAll('button').forEach(function(bt){{ bt.onclick=function(){{ c.q+=Number(bt.dataset.d); if(c.q<=0) delete cart[key]; renderCart(); }}; }}); list.appendChild(li); }});
    document.getElementById('c-total').textContent=money(total); document.getElementById('cart-n').textContent=count;
    if(!count) list.innerHTML='<li style="color:var(--muted)">Todavía no has añadido nada. Gira la pizza o pulsa + en la carta.</li>';
  }}
  document.getElementById('cart-btn').onclick=function(){{ renderCart(); openD(cartEl); }};
  document.getElementById('c-mesa').onclick=function(){{ document.getElementById('c-codebox').hidden=false; document.getElementById('c-code').focus(); }};
  document.getElementById('c-send').onclick=function(){{ var code=document.getElementById('c-code').value.trim(); if(code.length!==4){{ toast('EL CÓDIGO TIENE 4 DÍGITOS'); return; }} var box=document.getElementById('c-sent'); box.hidden=false; box.innerHTML='<b>Pedido enviado a la mesa '+code+'.</b><br>En cocina ya lo tienen. (Vista previa: en la web real conecta con el sistema de sala y cocina.)'; document.getElementById('c-codebox').hidden=true; cart={{}}; renderCart(); }};
  renderCart();
  if(window.innerWidth<=800) document.querySelectorAll('.cat[open]').forEach(function(d){{ d.open=false; }});
  document.querySelectorAll('.chipbar a').forEach(function(a){{ a.addEventListener('click',function(e){{ var d=document.getElementById(a.dataset.cat); if(!d) return; e.preventDefault(); d.open=true; d.scrollIntoView({{behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'}}); }}); }});
  document.getElementById('res-form').addEventListener('submit',function(e){{ e.preventDefault(); var ok=document.getElementById('r-ok'); ok.style.display='block'; ok.textContent='Solicitud anotada: '+document.getElementById('r-pers').value+' personas, '+document.getElementById('r-dia').value+' a las '+document.getElementById('r-hora').value+'. Te confirmamos por teléfono.'; }});
}})();
</script>
'''
open('index.html','w',encoding='utf8').write(page)
print('bytes',len(page.encode()),'catalog',len(catalog))
