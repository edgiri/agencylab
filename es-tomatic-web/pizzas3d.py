import math,random,sys
def pizza(kind,seed):
    rnd=random.Random(seed)
    S=1000; C=500; R=478; Rc=418  # radio total y radio de la salsa
    parts=[]
    # borde ligeramente irregular (masa artesana)
    def blob(r,wob,n=28,phase=0):
        pts=[]
        for i in range(n):
            a=2*math.pi*i/n+phase
            rr=r*(1+wob*(rnd.random()-0.5))
            pts.append((C+rr*math.cos(a),C+rr*math.sin(a)))
        d='M'+' '.join(f'{x:.1f},{y:.1f}' for x,y in pts)+'Z'
        # suavizado con curvas: usamos catmull-rom aproximado
        path='M%.1f,%.1f'%pts[0]
        for i in range(n):
            p0=pts[(i-1)%n];p1=pts[i];p2=pts[(i+1)%n];p3=pts[(i+2)%n]
            c1=(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6); c2=(p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6)
            path+=' C%.1f,%.1f %.1f,%.1f %.1f,%.1f'%(c1[0],c1[1],c2[0],c2[1],p2[0],p2[1])
        return path+'Z'
    crust=blob(R,0.035); sauce=blob(Rc,0.04); cheese=blob(Rc-8,0.07,36,0.3)
    defs=f'''<defs>
<radialGradient id="crustG" cx="50%" cy="50%" r="50%"><stop offset="78%" stop-color="#f6cd7a"/><stop offset="88%" stop-color="#e9a94c"/><stop offset="96%" stop-color="#c97a2a"/><stop offset="100%" stop-color="#9c5518"/></radialGradient>
<radialGradient id="crustLight" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#fff" stop-opacity=".35"/><stop offset="60%" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="sauceG" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ee4b2b"/><stop offset="100%" stop-color="#b52a18"/></radialGradient>
<radialGradient id="cheeseG" cx="42%" cy="38%" r="65%"><stop offset="0%" stop-color="#fff3b0"/><stop offset="55%" stop-color="#fbd45f"/><stop offset="100%" stop-color="#eba63a"/></radialGradient>
<radialGradient id="brown" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#b86a1e" stop-opacity=".85"/><stop offset="70%" stop-color="#d9962f" stop-opacity=".35"/><stop offset="100%" stop-color="#d9962f" stop-opacity="0"/></radialGradient>
<radialGradient id="gloss" cx="40%" cy="35%" r="60%"><stop offset="0%" stop-color="#fff" stop-opacity=".55"/><stop offset="40%" stop-color="#fff" stop-opacity=".12"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="sobraG" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#ff7a45"/><stop offset="60%" stop-color="#e2461f"/><stop offset="100%" stop-color="#a62a12"/></radialGradient>
<linearGradient id="hamG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffb3b0"/><stop offset="60%" stop-color="#f08a86"/><stop offset="100%" stop-color="#d7696a"/></linearGradient>
<linearGradient id="cubeTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff6c9"/><stop offset="100%" stop-color="#f5d873"/></linearGradient>
<linearGradient id="leafG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8fe06a"/><stop offset="100%" stop-color="#2f8a2b"/></linearGradient>
<filter id="bump" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="{seed}" result="n"/><feDiffuseLighting in="n" lighting-color="#fff" surfaceScale="4.2" diffuseConstant="1.15" result="l"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting><feComposite in="l" in2="SourceAlpha" operator="in" result="lit"/><feBlend in="lit" in2="SourceGraphic" mode="multiply"/></filter>
<filter id="cheeseBump" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="{seed+7}" result="n"/><feDiffuseLighting in="n" lighting-color="#fff" surfaceScale="1.8" diffuseConstant="1.2" result="l"><feDistantLight azimuth="235" elevation="60"/></feDiffuseLighting><feComposite in="l" in2="SourceAlpha" operator="in" result="lit"/><feBlend in="lit" in2="SourceGraphic" mode="multiply"/></filter>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="soft2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="tshadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="3" dy="5" stdDeviation="4" flood-color="#5a2a08" flood-opacity=".55"/></filter>
<clipPath id="cheeseClip"><path d="{cheese}"/></clipPath>
</defs>'''
    parts.append(defs)
    # masa
    parts.append(f'<path d="{crust}" fill="url(#crustG)" filter="url(#bump)"/>')
    # manchas de horneado en el borde
    for i in range(34):
        a=rnd.random()*2*math.pi; rr=R-rnd.uniform(14,52)
        parts.append(f'<ellipse cx="{C+rr*math.cos(a):.1f}" cy="{C+rr*math.sin(a):.1f}" rx="{rnd.uniform(8,22):.1f}" ry="{rnd.uniform(6,14):.1f}" fill="#8a4a14" opacity="{rnd.uniform(.18,.42):.2f}" transform="rotate({rnd.uniform(0,180):.0f} {C+rr*math.cos(a):.1f} {C+rr*math.sin(a):.1f})" filter="url(#soft2)"/>')
    parts.append(f'<path d="{crust}" fill="url(#crustLight)"/>')
    # salsa y queso (con sombra interior bajo el borde)
    parts.append(f'<path d="{sauce}" fill="url(#sauceG)"/>')
    parts.append(f'<path d="{sauce}" fill="none" stroke="#4a1a08" stroke-width="26" opacity=".55" filter="url(#soft)"/>')
    parts.append(f'<path d="{cheese}" fill="url(#cheeseG)" filter="url(#cheeseBump)"/>')
    # burbujas doradas del queso
    g=['<g clip-path="url(#cheeseClip)">']
    for i in range(70):
        a=rnd.random()*2*math.pi; rr=(Rc-30)*math.sqrt(rnd.random()); x=C+rr*math.cos(a); y=C+rr*math.sin(a); s=rnd.uniform(16,40)
        g.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{s:.1f}" fill="url(#brown)"/>')
    for i in range(45):
        a=rnd.random()*2*math.pi; rr=(Rc-40)*math.sqrt(rnd.random()); x=C+rr*math.cos(a); y=C+rr*math.sin(a); s=rnd.uniform(6,18)
        g.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{s:.1f}" ry="{s*0.6:.1f}" fill="#fff" opacity="{rnd.uniform(.25,.6):.2f}" filter="url(#soft2)" transform="rotate({rnd.uniform(-40,-10):.0f} {x:.1f} {y:.1f})"/>')
    g.append('</g>')
    parts+=g
    # toppings
    def cube(x,y,s,rot):
        return f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f})" filter="url(#tshadow)"><polygon points="{-s},{-s} {s},{-s} {s+s*0.35},{-s+s*0.35} {-s+s*0.35},{-s+s*0.35}" fill="#e9c054"/><polygon points="{s},{-s} {s+s*0.35},{-s+s*0.35} {s+s*0.35},{s+s*0.35} {s},{s}" fill="#d9a63a"/><rect x="{-s}" y="{-s}" width="{2*s}" height="{2*s}" rx="{s*0.18}" fill="url(#cubeTop)"/><ellipse cx="{-s*0.35}" cy="{-s*0.4}" rx="{s*0.45}" ry="{s*0.22}" fill="#fff" opacity=".45"/></g>'
    def sobrasada(x,y,r):
        o=[f'<g filter="url(#tshadow)"><circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="url(#sobraG)"/>']
        for k in range(10):
            aa=rnd.random()*2*math.pi; d=rnd.uniform(0,r*0.8)
            o.append(f'<circle cx="{x+d*math.cos(aa):.1f}" cy="{y+d*math.sin(aa):.1f}" r="{rnd.uniform(2,5):.1f}" fill="#7f1d0d" opacity=".55"/>')
        o.append(f'<ellipse cx="{x-r*0.3:.1f}" cy="{y-r*0.35:.1f}" rx="{r*0.45:.1f}" ry="{r*0.25:.1f}" fill="#fff" opacity=".35" transform="rotate(-25 {x-r*0.3:.1f} {y-r*0.35:.1f})"/></g>')
        return ''.join(o)
    def leaf(x,y,s,rot):
        return f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f}) scale({s:.2f})" filter="url(#tshadow)"><path d="M0,-40 C22,-30 30,-8 22,18 C14,38 -14,38 -22,18 C-30,-8 -22,-30 0,-40Z" fill="url(#leafG)"/><path d="M0,-34 L0,30" stroke="#dff5c8" stroke-width="2.5" opacity=".7"/><path d="M0,-10 L12,2 M0,4 L-11,14 M0,-22 L-10,-10" stroke="#dff5c8" stroke-width="1.5" opacity=".5"/></g>'
    def ham(x,y,s,rot):
        return f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f})" filter="url(#tshadow)"><rect x="{-s}" y="{-s*0.8}" width="{2*s}" height="{1.6*s}" rx="{s*0.2}" fill="url(#hamG)"/><path d="M{-s*0.9},{-s*0.5} Q{s*0.1},{-s*0.75} {s*0.9},{-s*0.45}" stroke="#fff" stroke-opacity=".55" stroke-width="{s*0.18}" fill="none"/><ellipse cx="{-s*0.3}" cy="{-s*0.2}" rx="{s*0.5}" ry="{s*0.22}" fill="#fff" opacity=".3"/></g>'
    def shaving(x,y,s,rot):
        return f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f})" filter="url(#tshadow)"><path d="M{-s},0 C{-s*0.6},{-s*0.5} {s*0.3},{-s*0.55} {s},{-s*0.1} C{s*0.6},{s*0.35} {-s*0.3},{s*0.5} {-s},0Z" fill="#fff5cf"/><path d="M{-s*0.8},{-s*0.05} C{-s*0.4},{-s*0.35} {s*0.2},{-s*0.4} {s*0.7},{-s*0.12}" stroke="#fff" stroke-width="{s*0.12}" opacity=".7" fill="none"/></g>'
    def crumb(x,y,s):
        return f'<g filter="url(#tshadow)"><circle cx="{x:.1f}" cy="{y:.1f}" r="{s:.1f}" fill="#eef1ea"/><circle cx="{x+s*0.2:.1f}" cy="{y+s*0.1:.1f}" r="{s*0.45:.1f}" fill="#8aa3b8" opacity=".75"/><circle cx="{x-s*0.3:.1f}" cy="{y-s*0.3:.1f}" r="{s*0.3:.1f}" fill="#fff" opacity=".6"/></g>'
    def spots(n,rmin,rmax,sep=80):
        pts=[]
        tries=0
        while len(pts)<n and tries<4000:
            tries+=1
            a=rnd.random()*2*math.pi; rr=rmin+(rmax-rmin)*math.sqrt(rnd.random()); x=C+rr*math.cos(a); y=C+rr*math.sin(a)
            if all(math.hypot(x-px,y-py)>sep for px,py in pts): pts.append((x,y))
        return pts
    tops=[]
    if kind=='menorquina':
        for x,y in spots(12,60,Rc-70,96): tops.append(sobrasada(x,y,rnd.uniform(40,50)))
        for x,y in spots(16,30,Rc-50,58): tops.append(cube(x,y,rnd.uniform(16,22),rnd.uniform(0,90)))
        for x,y in spots(4,110,Rc-110,150): tops.append(leaf(x,y,rnd.uniform(1.0,1.3),rnd.uniform(0,360)))
    elif kind=='tresquesos':
        for x,y in spots(18,30,Rc-50,70): tops.append(shaving(x,y,rnd.uniform(48,70),rnd.uniform(0,360)))
        for x,y in spots(22,30,Rc-50,52): tops.append(crumb(x,y,rnd.uniform(12,20)))
        for x,y in spots(12,30,Rc-50,60): tops.append(cube(x,y,rnd.uniform(15,20),rnd.uniform(0,90)))
        for x,y in spots(3,120,Rc-110,160): tops.append(leaf(x,y,rnd.uniform(.9,1.15),rnd.uniform(0,360)))
    else: # romana
        for x,y in spots(13,50,Rc-70,100): tops.append(ham(x,y,rnd.uniform(44,56),rnd.uniform(0,360)))
        for x,y in spots(4,110,Rc-110,150): tops.append(leaf(x,y,rnd.uniform(1.0,1.3),rnd.uniform(0,360)))
        for i in range(18):
            a=rnd.random()*2*math.pi; rr=rnd.uniform(0,Rc-50); tops.append(f'<circle cx="{C+rr*math.cos(a):.1f}" cy="{C+rr*math.sin(a):.1f}" r="{rnd.uniform(3,6):.1f}" fill="#2f7a27" opacity=".8"/>')
    parts+=tops
    # brillo global del queso (aceite) y orégano
    parts.append(f'<path d="{cheese}" fill="url(#gloss)"/>')
    for i in range(60):
        a=rnd.random()*2*math.pi; rr=rnd.uniform(0,Rc-30); parts.append(f'<rect x="{C+rr*math.cos(a):.1f}" y="{C+rr*math.sin(a):.1f}" width="4" height="2" fill="#3f5a1e" opacity=".75" transform="rotate({rnd.uniform(0,180):.0f} {C+rr*math.cos(a):.1f} {C+rr*math.sin(a):.1f})"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{S}" height="{S}">'+''.join(parts)+'</svg>'
for kind,seed in [('menorquina',11),('tresquesos',22),('romana',33)]:
    open(f'pz/{kind}.svg','w').write(pizza(kind,seed))
print('ok')
