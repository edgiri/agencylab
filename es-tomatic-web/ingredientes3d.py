# Ingredientes sueltos (albahaca, tomates cherry, dados de queso, sobrasada) como SVG → PNG con alfa
import random
def leaf(seed):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9ff07a"/><stop offset=".55" stop-color="#3fa534"/><stop offset="1" stop-color="#1f6b22"/></linearGradient><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="4" dy="8" stdDeviation="6" flood-color="#000" flood-opacity=".55"/></filter></defs>
<g filter="url(#s)" transform="translate(100 100) rotate({seed*37%360})"><path d="M0,-82 C40,-70 62,-30 48,20 C36,62 -10,80 -34,52 C-60,20 -52,-50 0,-82Z" fill="url(#g)"/><path d="M0,-74 L2,66" stroke="#dcf7c6" stroke-width="3" opacity=".75"/><path d="M1,-30 L26,-10 M1,-6 L-24,12 M1,18 L22,34 M1,-50 L-18,-36" stroke="#dcf7c6" stroke-width="2" opacity=".55" fill="none"/><path d="M-20,-60 C-5,-70 10,-72 26,-62" stroke="#fff" stroke-width="5" opacity=".35" fill="none"/></g></svg>'''
def tomato():
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 200" width="260" height="200"><defs><radialGradient id="t" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#ff8f6b"/><stop offset=".45" stop-color="#e53a1f"/><stop offset="1" stop-color="#8f1d0c"/></radialGradient><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="4" dy="9" stdDeviation="7" flood-color="#000" flood-opacity=".55"/></filter></defs>
<g filter="url(#s)"><path d="M130,40 C150,70 170,80 200,96 M130,40 C110,70 90,86 70,110 M130,40 C135,75 140,100 150,130" stroke="#3f7a2a" stroke-width="7" fill="none" stroke-linecap="round"/>
<circle cx="200" cy="112" r="42" fill="url(#t)"/><circle cx="70" cy="124" r="40" fill="url(#t)"/><circle cx="150" cy="146" r="44" fill="url(#t)"/><circle cx="118" cy="92" r="36" fill="url(#t)"/>
<ellipse cx="186" cy="96" rx="12" ry="7" fill="#fff" opacity=".55"/><ellipse cx="58" cy="110" rx="11" ry="6" fill="#fff" opacity=".55"/><ellipse cx="136" cy="130" rx="13" ry="7" fill="#fff" opacity=".55"/><ellipse cx="106" cy="78" rx="10" ry="6" fill="#fff" opacity=".5"/>
<circle cx="130" cy="40" r="7" fill="#4c8a2f"/></g></svg>'''
def cheese():
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 180" width="220" height="180"><defs><linearGradient id="top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff5c4"/><stop offset="1" stop-color="#f3d46a"/></linearGradient><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="5" dy="9" stdDeviation="6" flood-color="#000" flood-opacity=".55"/></filter></defs>
<g filter="url(#s)"><g transform="translate(40 40)"><polygon points="0,0 70,0 92,20 22,20" fill="#e8bf4f"/><polygon points="70,0 92,20 92,90 70,70" fill="#d6a53a"/><rect width="70" height="70" rx="8" fill="url(#top)"/><ellipse cx="22" cy="20" rx="16" ry="8" fill="#fff" opacity=".5"/></g>
<g transform="translate(120 85) rotate(14)"><polygon points="0,0 60,0 78,16 18,16" fill="#e8bf4f"/><polygon points="60,0 78,16 78,76 60,60" fill="#d6a53a"/><rect width="60" height="60" rx="7" fill="url(#top)"/><ellipse cx="18" cy="16" rx="14" ry="7" fill="#fff" opacity=".5"/></g></g></svg>'''
def sobra():
    random.seed(3)
    dots=''.join(f'<circle cx="{random.uniform(40,160):.0f}" cy="{random.uniform(40,160):.0f}" r="{random.uniform(3,6):.1f}" fill="#7a1a0b" opacity=".6"/>' for _ in range(16))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><defs><radialGradient id="r" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ff8a55"/><stop offset=".6" stop-color="#e24a1f"/><stop offset="1" stop-color="#9e2810"/></radialGradient><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="4" dy="9" stdDeviation="7" flood-color="#000" flood-opacity=".55"/></filter></defs>
<g filter="url(#s)"><ellipse cx="100" cy="106" rx="68" ry="62" fill="#b8311a"/><ellipse cx="100" cy="98" rx="68" ry="62" fill="url(#r)"/>{dots}<ellipse cx="74" cy="72" rx="26" ry="12" fill="#fff" opacity=".32" transform="rotate(-25 74 72)"/></g></svg>'''
open('pz/deco-leaf.svg','w').write(leaf(1)); open('pz/deco-leaf2.svg','w').write(leaf(5))
open('pz/deco-tomato.svg','w').write(tomato()); open('pz/deco-cheese.svg','w').write(cheese()); open('pz/deco-sobra.svg','w').write(sobra())
print('ok')
