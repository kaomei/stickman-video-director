"""Quietly lived-in interiors and layered exterior, in the established palette."""
import math
from drawing import color,ease,clamp


def plant(p,x,y,size,day):
    green=color('#253932','#688975',day)
    p.line([(x,y),(x-1,y-size*.94)],color('#354c3d','#6c8663',day),1.1)
    for dx,dy,side in [(-.3,-.65,-1),(.27,-.84,1),(-.28,-.37,-1),(.3,-.46,1)]:
        xx=x+dx*size;yy=y+dy*size
        p.path([('M',x-1,yy+size*.13),('Q',xx-side*size*.1,yy-size*.22,xx,yy),
                ('Q',xx+side*size*.15,yy+size*.14,x-1,yy+size*.13)],
               fill=green,stroke=color('#17271f','#354b3a',day),width=.5)
    p.ellipse((x-size*.22,y-2,x+size*.22,y+3),color('#554139','#a17659',day),'#171c23',.7)
    p.poly([(x-size*.22,y),(x+size*.22,y),(x+size*.16,y+size*.35),(x-size*.16,y+size*.35)],
           color('#4c3a32','#8c664f',day),'#141a21',.7)
    p.line([(x-size*.14,y+2),(x-size*.11,y+size*.27)],'#c4a086',.6,a=.35)


def outside_back(p,t,day):
    # A low moon balances the sun without crossing the caption area.
    if day<1:
        p.glow(116,101,51,'#b9c6df',.12*(1-day))
        p.ellipse((108,92,126,110),'#c6d0d6',a=.64*(1-day))
        p.ellipse((115,90,129,104),'#0c101d',a=.90*(1-day))
    far=color('#141c2d','#7a8c94',day)
    for x,y,w in [(-24,365,81),(907,369,77)]:
        p.poly([(x,y+19),(x+w*.45,y-8),(x+w,y+18),(x+w,y+97),(x,y+97)],far)
        p.rect((x+w*.2,y+28,x+w*.32,y+42),color('#4a473d','#a4afa4',day))
    # Bare branches and soft distant foliage give the house a neighborhood.
    for x,side in [(15,1),(947,-1)]:
        c=color('#0c1420','#56675d',day)
        p.path([('M',x,491),('Q',x+side*9,401,x+side*5,326)],stroke=c,width=3)
        for dx,yy in [(24,379),(30,348),(17,334)]:
            p.line([(x+side*6,yy+27),(x+side*dx,yy)],c,1.4)
            p.line([(x+side*dx,yy),(x+side*(dx+13),yy-6)],c,.8)
    for yy in (201,215):
        half=(yy-169)/59*448
        for xx in range(round(480-half+13),round(480+half-8),37):
            p.line([(xx,yy-7),(xx+3,yy)],'#31303b',.7,a=.7)


def outside_front(p,day):
    c=color('#0a1320','#435c4c',day)
    for x in [-8,14,31,929,950,970]:
        p.path([('M',x-16,528),('C',x-26,514,x-16,503,x-7,507),
                ('C',x-7,491,x+13,490,x+14,507),('C',x+29,501,x+32,519,x+18,528)],
               fill=c,stroke=color('#080e16','#2b4036',day),width=.8)
    for x in [6,38,918,944,968]:
        p.line([(x,537),(x-3,530),(x+1,533),(x+4,526)],color('#1b2930','#73816a',day),.9)
    for x in range(69,900,53):
        p.line([(x,529),(x+15,529)],color('#181d24','#53594e',day),.6,a=.45)


def light_and_wall(p,t,day):
    # Low-contrast paneling and broad light pools sit behind every solid prop.
    for left,right in [(61,466),(482,899)]:
        p.rect((left,441,right,491),color('#151c26','#2e383f',day))
        p.line([(left,441),(right,441)],color('#202a35','#4a5355',day),1)
        p.line([(left,445),(right,445)],'#0b131d',.7,a=.45)
        for xx in range(left+20,right,43):
            p.line([(xx,448),(xx,488)],color('#0c1520','#202d35',day),.7,a=.5)
    warm=(1-day)*.35
    p.glow(426,299,119,'#d6aa70',warm)
    p.glow(595,300,128,'#d6aa70',warm*.8)
    p.poly([(407,278),(445,278),(488,490),(349,490)],'#d3b27e',a=.032*(1-day))
    p.poly([(573,278),(617,278),(683,491),(521,491)],'#d3b27e',a=.025*(1-day))
    if day:
        for x,w in [(81,104),(696,136)]:
            p.glow(x+w*.5,388,125,'#b9d6df',.10*day)
            p.poly([(x+5,417 if x<200 else 380),(x+w-3,417 if x<200 else 380),
                    (x+w+40,492),(x+40,492)],'#c8d7ca',a=.075*day)


def picture(p,x,y,w,h,day,kind=0):
    frame=color('#655e51','#b0a18b',day)
    p.rect((x+2,y+2,x+w+2,y+h+2),'#070d15',a=.38)
    p.rect((x,y,x+w,y+h),frame,'#0c131c',.8)
    p.rect((x+3,y+3,x+w-3,y+h-3),color('#263240','#a6b6b3',day))
    if kind:
        p.ellipse((x+w*.56,y+h*.18,x+w*.78,y+h*.40),color('#5b5c4c','#d2b676',day))
        p.poly([(x+4,y+h-4),(x+w*.43,y+h*.42),(x+w-3,y+h-4)],color('#294038','#658575',day))
    else:
        p.poly([(x+4,y+h-4),(x+w*.38,y+h*.32),(x+w*.60,y+h*.72),
                (x+w*.75,y+h*.50),(x+w-4,y+h-4)],color('#333c49','#738799',day))


def interior_details(p,t,day):
    # Bedroom: rug, chest, framed snapshots, a bedside glass, and slippers.
    p.poly([(126,486),(396,486),(421,512),(111,512)],color('#282a31','#55534b',day),'#171d25',.8)
    for yy in [493,506]:
        p.line([(127,yy),(400,yy)],color('#41413e','#817a64',day),.7)
    picture(p,335,324,24,25,day)
    picture(p,338,358,22,19,day,1)
    p.ellipse((388,482,456,494),'#070d15',a=.35)
    p.rect((395,424,452,485),color('#3e3833','#6c6050',day),'#101720',1.1,2)
    p.rect((391,419,456,425),color('#625244','#9b8363',day),'#111820',.8,1)
    for yy in [428,447,466]:
        p.rect((400,yy,448,yy+16),color('#51473c','#827056',day),'#2a2b2c',.7,1)
        p.line([(420,yy+8),(428,yy+8)],color('#8f8268','#bfaf8a',day),1.2,caps=True)
    plant(p,435,415,28,day)
    p.rect((402,413,419,419),color('#394253','#7f8792',day),'#1a2028',.5,1)
    p.rect((404,409,420,413),color('#615747','#baa67c',day),'#1a2028',.5,1)
    # Flat-laying slippers are below the bed, well clear of the character.
    for x,yy in [(198,505),(223,510)]:
        p.path([('M',x-8,yy+3),('Q',x-9,yy-4,x-3,yy-5),('L',x+9,yy-3),
                ('Q',x+17,yy,x+11,yy+5),('L',x-5,yy+5),('Z',)],
               fill=color('#3c414c','#74808a',day),stroke='#151c25',width=.7)
        p.line([(x+2,yy-2),(x+1,yy+4)],'#a5aca5',.6,a=.45)
    # Glass on the bedside table uses highlights rather than a bright outline.
    p.poly([(140,416),(148,416),(147,429),(141,429)],color('#3c515c','#8aa3a8',day),'#1a2630',.7)
    p.line([(142,418),(142,426)],'#d4ded8',.7,a=.55)
    p.line([(141,423),(147,423)],'#b8d2d6',.7,a=.48)
    # Living room: open shelving, framed landscape and a small sideboard.
    for yy in [321,365,405]:
        p.rect((516,yy,605,yy+4),color('#4b4338','#927b60',day),'#101721',.7)
    for xx in [519,600]:p.line([(xx,322),(xx,405)],color('#3d3933','#766a55',day),2)
    for x,y,h,c in [(525,321,20,'#76828a'),(536,321,25,'#9e775f'),(547,321,23,'#77957f'),
                    (557,321,18,'#c1b17f'),(565,365,25,'#7e8496'),(576,365,22,'#aa8c73'),
                    (587,365,28,'#728d86'),(523,405,19,'#9d8c77'),(533,405,22,'#6b7c8e')]:
        p.rect((x,y-h,x+8,y),color('#333e49',c,.35+.65*day),'#19232c',.5)
        p.line([(x+2,y-h+4),(x+6,y-h+4)],'#c5c1a3',.5,a=.35)
    plant(p,588,316,20,day)
    picture(p,527,337,23,26,day,1)
    p.ellipse((565,388,586,402),color('#555655','#a1afa5',day),'#18232b',.8)
    p.rect((571,384,580,390),color('#626e68','#bac3af',day),radius=2)
    picture(p,631,322,35,42,day,1)
    p.ellipse((640,277,667,304),color('#65635a','#b5b39f',day),'#101721',1)
    p.ellipse((643,280,664,301),color('#202b35','#37414a',day))
    p.line([(654,290),(654,283)],'#d7d7c4',1)
    p.line([(654,290),(660,293)],'#d7d7c4',1)
    p.rect((514,437,584,487),color('#343c3e','#626b64',day),'#101922',1,2)
    p.rect((510,432,588,439),color('#625449','#a08b6b',day),'#131b23',.8,1)
    p.line([(549,443),(549,483)],'#263338',.7)
    for x in [543,556]:p.ellipse((x-1,461,x+1,463),'#a7a78e')
    plant(p,650,473,48,day)
    # A little blanket draped on the sofa and a second muted cushion.
    p.path([('M',691,413),('Q',699,410,710,415),('L',718,459),
            ('L',712,462),('L',707,459),('L',701,461),('L',696,457),('Z',)],
           fill=color('#374a4a','#7e9b8b',day),stroke='#23343b',width=.7)
    for x in [700,705,710]:p.line([(x-5,418),(x+3,455)],'#a8b9a0',.6,a=.23)
    p.poly([(735,415),(750,411),(757,429),(741,433)],color('#524d52','#95858c',day),'#26303a',.7)
    # Lamp pool is intentionally restrained, so the phone stays the bright focus.
    p.glow(875,366,78,'#ebc88e',.18*(1-day))
    p.poly([(858,355),(891,355),(905,487),(831,487)],'#e8c88c',a=.025*(1-day))


def front_details(p,t,day):
    # Books and coaster are on the existing table; no extra objects float.
    p.rect((715,447,745,451),color('#68614f','#b0a384',day),'#20252b',.6,1)
    p.poly([(718,443),(743,444),(745,448),(716,447)],color('#3c4c58','#7e969e',day),'#202933',.6)
    p.ellipse((790,447,804,450),color('#5a5547','#a09375',day),'#30312e',.5)
    steam=(1-ease((t-2)/5))*(1-day)
    if steam>.001:
        for dx,phase in [(0,0),(5,1.9)]:
            x=776+dx;wave=math.sin(t*1.5+phase)*2
            p.path([('M',x,432),('C',x-4,426,x+wave+3,423,x+wave,419)],
                   stroke='#bdc9c5',width=.7,a=.23*steam)
    for xx in [173,181,189]:
        p.line([(xx,522),(xx+13,522)],'#6b5a46',.6,a=.25)
