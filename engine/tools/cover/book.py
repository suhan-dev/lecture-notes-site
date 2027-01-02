# A cloth-bound book, rendered:  python book.py <folder with the plates> <out folder> <name:colour:foil …>  [--w 620 --spp 40]
# Called by cover.mjs. Needs Python 3.11 with  pip install bpy==4.5.18 pillow  (Blender as a module, about 350 MB).
import bpy, sys, math, os, numpy as np
from PIL import Image, ImageFilter
from mathutils import Vector, Matrix
A=sys.argv[1:]; opt=lambda k,d: type(d)(A[A.index(k)+1]) if k in A else d
MASK,OUT=A[0],A[1]; JOBS=[a.split(':') for a in A[2:] if ':' in a]; PXW=opt('--w',700); SPP=opt('--spp',96); os.makedirs(OUT,exist_ok=True)
W,H,T,t=1.50,2.04,.27,.026              # board width, height, thickness, thickness of the board (1 = 10 cm)
TURN=math.radians(opt('--turn',27.)); PX=1180   # resolution of the cloth: points to one unit
CLOTH=dict(blue='#1b3f8f',copper='#a8481f',green='#14553a',violet='#4b3186',teal='#0f5866',rose='#8e2350',ochre='#b07a17',navy='#1a2750',olive='#525c22',red='#8f1d1b',slate='#3b4754')
FOIL=dict(gold=((1.,.70,.28),.28,1.),silver=((.93,.94,.95),.30,1.),pearl=((.90,.85,.72),.42,.12))
lin=lambda c: tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in (int(c[i:i+2],16)/255 for i in (1,3,5)))

# ── section of the book, seen from above. x along the board, y through the book, the front is -y
def spline(P,n=10):
    P=[Vector(p) for p in P]; out=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for k in range(n):
            u=k/n; out.append(.5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
    return out+[P[-1]]
h=T/2
half=[(W,-h),(W*.75,-h),(W*.5,-h),(W*.25,-h),(.215,-h),(.178,-h+.003),(.140,-h+.030),(.100,-h+.010),(.068,-h-.010),(.022,-h+.012),(-.030,-h+.058),(-.064,-h*.40),(-.076,0)]
outer=spline(half+[(x,-y) for x,y in reversed(half[:-1])],12)
def offset(P,d):
    R=[]
    for i,p in enumerate(P):
        v=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); R.append(p+Vector((v.y,-v.x))*-d)
    return R
inner=offset(outer,-t) if offset(outer,-t)[len(outer)//2].x>outer[len(outer)//2].x else offset(outer,t)
S=[0.]
for a,b in zip(outer,outer[1:]): S.append(S[-1]+(b-a).length)
L=S[-1]

def mesh(name,V,F,uv=None,mats=()):
    m=bpy.data.meshes.new(name); m.from_pydata(V,[],F); m.update()
    if uv:
        l=m.uv_layers.new(name='UV').data
        for p in m.polygons:
            for li in p.loop_indices: l[li].uv=uv(p,m.loops[li].vertex_index)
    o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    for x in mats: m.materials.append(x)
    return o
def extrude(name,P,z0,z1,uvs,mats,bevel,seg=3,cuts=1):
    n=len(P); V=[(p.x,p.y,z0+(z1-z0)*k/cuts) for k in range(cuts+1) for p in P]; F=[]
    for k in range(cuts):
        for i in range(n): j=(i+1)%n; F.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
    F+= [tuple(reversed(range(n))),tuple(cuts*n+i for i in range(n))]
    o=mesh(name,V,F,lambda p,v:(uvs[v%n],(V[v][2]-z0)/(z1-z0)),mats)
    import bmesh; b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(o.data); b.free()
    if bevel:
        q=o.modifiers.new('b','BEVEL'); q.width=bevel; q.segments=seg; q.limit_method='ANGLE'; q.angle_limit=math.radians(50); q.harden_normals=True
    for p in o.data.polygons: p.use_smooth=True
    return o

bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
# ── cloth: height of warp and weft, every thread a little different in colour
GW,GH=int(L*PX),int(H*PX); rng=np.random.default_rng(7)
def smooth(a,k,ax):
    for _ in range(2): a=sum(np.roll(a,i,ax) for i in range(-k,k+1))/(2*k+1)
    return a
def weave():
    p=8.4; y,x=np.mgrid[0:GH,0:GW].astype(np.float32)
    wob=lambda n,ax: smooth(rng.normal(0,1,(GH//8+2,GW//8+2)).astype(np.float32),n,ax)
    up=lambda a: np.kron(a,np.ones((8,8),np.float32))[:GH,:GW]
    y2=y+2.2*smooth(up(wob(5,1)),6,1)*2; x2=x+2.2*smooth(up(wob(5,0)),6,0)*2
    i,j=np.floor(x2/p),np.floor(y2/p); fx,fy=x2/p-i,y2/p-j
    nx,ny=int(GW/p)+8,int(GH/p)+8; tx,ty=rng.normal(0,1,nx),rng.normal(0,1,ny); i_,j_=np.clip(i,0,nx-1).astype(int),np.clip(j,0,ny-1).astype(int)
    over=((i+j)%2==0)                                        # which thread lies on top
    warp=np.sin(np.pi*fx)**.7*(.55+.45*np.sin(np.pi*fy)); weft=np.sin(np.pi*fy)**.7*(.55+.45*np.sin(np.pi*fx))
    z=np.where(over,warp,weft); fib=rng.normal(0,1,(GH,GW)).astype(np.float32); fib=np.where(over,smooth(fib,4,0),smooth(fib,4,1))
    thread=np.where(over,tx[i_],ty[j_]); return z.astype(np.float32), (thread*.5+fib*1.3).astype(np.float32)
Z,C=weave()
def load(f):
    im=bpy.data.images.load(os.path.abspath(f)); a=np.empty(im.size[0]*im.size[1]*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(im.size[1],im.size[0],4)[:,:,0]; bpy.data.images.remove(im); return a   # from the bottom up
def resize(a,w,hh):
    ys=np.linspace(0,a.shape[0]-1,hh); xs=np.linspace(0,a.shape[1]-1,w); y0=np.floor(ys).astype(int); x0=np.floor(xs).astype(int); y1=np.minimum(y0+1,a.shape[0]-1); x1=np.minimum(x0+1,a.shape[1]-1); fy=(ys-y0)[:,None]; fx=(xs-x0)[None]
    return (a[y0][:,x0]*(1-fy)*(1-fx)+a[y1][:,x0]*fy*(1-fx)+a[y0][:,x1]*(1-fy)*fx+a[y1][:,x1]*fy*fx).astype(np.float32)
def image(name,a,space):
    hh,w=a.shape[:2]; im=bpy.data.images.new(name,w,hh,float_buffer=True,alpha=False); im.colorspace_settings.name=space; q=np.ones((hh,w,4),np.float32); q[...,:3]=a if a.ndim==3 else a[...,None]; im.pixels.foreach_set(q.ravel()); im.update(); return im
def plate(name):        # foil: drawing and name on the front, two lines on the spine
    M=np.zeros((GH,GW),np.float32)
    X=lambda x:int(GW-(W-x)*PX)      # x on the front → column of the picture
    if name!='blank':
        a=load(f'{MASK}/{name}.png'); hh=a.shape[0]; a=a[hh//2:]                       # the drawing is in the upper half
        ys,xs=np.where(a>.1); a=a[max(ys.min()-6,0):ys.max()+7,max(xs.min()-6,0):xs.max()+7]; k=min((W-.17)*.79/a.shape[1],H*.37/a.shape[0])   # cut to what is drawn and fitted into its place
        w=int(a.shape[1]*k*PX); q=resize(a,w,int(a.shape[0]*k*PX)); x0=X((.17+W)/2)-w//2; y0=int(H*.475*PX)-q.shape[0]//2; M[y0:y0+q.shape[0],x0:x0+w]=q
    if os.path.exists(f'{MASK}/t-{name}.png'):
        a=load(f'{MASK}/t-{name}.png'); w=int((W-.17)*.90*PX); q=resize(a,w,int(w*a.shape[0]/a.shape[1])); x0=X((.17+W)/2)-w//2; y0=int(H*.815*PX)-q.shape[0]//2; M[y0:y0+q.shape[0],x0:x0+w]=np.maximum(M[y0:y0+q.shape[0],x0:x0+w],q)
    s0,s1=int(GW-(S[len(outer)//2]+.118)*PX),int(GW-(S[len(outer)//2]-.118)*PX)
    for z,k in ((.20,.011),(.235,.0045),(H-.20,.011),(H-.235,.0045)): M[int((z-k/2)*PX):int((z+k/2)*PX)+1,s0:s1]=1
    return M
def blind():            # the border pressed into the cloth
    B=np.zeros((GH,GW),np.float32); X=lambda x:int(GW-(W-x)*PX); m=.075; a,b,c,d=X(.17+m),X(W-m),int(m*PX),int((H-m)*PX); k=5
    for q in (slice(c-k,c+k),slice(d-k,d+k)): B[q,a-k:b+k]=1
    for q in (slice(a-k,a+k),slice(b-k,b+k)): B[c-k:d+k,q]=1
    return B
BL=smooth(smooth(blind(),2,0),2,1)

# ── materials
def node(nt,kind,**kw):
    n=nt.nodes.new(kind)
    for k,v in kw.items():
        if k in n.inputs: n.inputs[k].default_value=v
        else: setattr(n,k,v)
    return n
def cloth_mat():
    m=bpy.data.materials.new('cloth'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); li=nt.links.new
    o=node(nt,'ShaderNodeOutputMaterial'); mix=node(nt,'ShaderNodeMixShader'); li(mix.outputs[0],o.inputs[0])
    col,hei,msk=(node(nt,'ShaderNodeTexImage',name=x,interpolation='Cubic',extension='EXTEND') for x in ('col','hei','msk'))
    c=node(nt,'ShaderNodeBsdfPrincipled',**{'Roughness':.82,'Specular IOR Level':.25,'Sheen Weight':.35,'Sheen Roughness':.5}); f=node(nt,'ShaderNodeBsdfPrincipled',name='foil',**{'Metallic':1.})
    b=node(nt,'ShaderNodeBump',**{'Strength':1.,'Distance':.011}); li(hei.outputs[0],b.inputs['Height']); li(col.outputs[0],c.inputs['Base Color'])
    for x in (c,f): li(b.outputs[0],x.inputs['Normal'])
    li(msk.outputs[0],mix.inputs[0]); li(c.outputs[0],mix.inputs[1]); li(f.outputs[0],mix.inputs[2]); return m
def paper_mat():
    m=bpy.data.materials.new('paper'); m.use_nodes=True; nt=m.node_tree; li=nt.links.new; p=nt.nodes['Principled BSDF']; p.inputs['Roughness'].default_value=.9; p.inputs['Specular IOR Level'].default_value=.1
    tc=node(nt,'ShaderNodeTexCoord'); mp=node(nt,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.7,330,.7); n=node(nt,'ShaderNodeTexNoise',**{'Scale':1.,'Detail':3.,'Roughness':.7})
    r=node(nt,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.34; r.color_ramp.elements[0].color=(.50,.45,.37,1); r.color_ramp.elements[1].position=.60; r.color_ramp.elements[1].color=(.86,.82,.73,1)
    b=node(nt,'ShaderNodeBump',**{'Strength':.5,'Distance':.006}); li(tc.outputs['Object'],mp.inputs[0]); li(mp.outputs[0],n.inputs['Vector']); li(n.outputs[0],r.inputs[0]); li(r.outputs[0],p.inputs['Base Color']); li(n.outputs[0],b.inputs['Height']); li(b.outputs[0],p.inputs['Normal']); return m
def plain(name,c,r=.6):
    m=bpy.data.materials.new(name); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=r; return m
def band_mat(a,b):      # head band
    m=bpy.data.materials.new('band'); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; w=node(nt,'ShaderNodeTexWave',**{'Scale':16.,'bands_direction':'Y'}); tc=node(nt,'ShaderNodeTexCoord'); r=node(nt,'ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; r.color_ramp.elements[0].color=(*a,1); r.color_ramp.elements[1].position=.5; r.color_ramp.elements[1].color=(*b,1)
    nt.links.new(tc.outputs['Object'],w.inputs[0]); nt.links.new(w.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],p.inputs['Base Color']); return m

root=bpy.data.objects.new('book',None); sc.collection.objects.link(root)
cm,pm=cloth_mat(),paper_mat()
n=len(outer); ring=outer+list(reversed(inner)); uvs=[1-s/L for s in S]; uvs=uvs+list(reversed(uvs))
case=extrude('case',ring,0,H,uvs,[cm],.0095)
# the pages: 3 mm smaller than the board on each side, the fore edge a little hollow
g=.03; k=h-t-.002; back=spline([(.03,-k+.05),(.0,-k*.5),(-.016,0),(.0,k*.5),(.03,k-.05)],8); fore=spline([(W-g,k),(W-g-.016,k*.5),(W-g-.022,0),(W-g-.016,-k*.5),(W-g,-k)],8)
P=[Vector((.06,-k+.04)),Vector((.145,-k+.042)),Vector((.19,-k+.012)),Vector((.225,-k))]; P=back+[Vector((p.x,-p.y)) for p in P]+fore+list(reversed(P)); block=extrude('block',P,g,H-g,[0]*len(P),[pm],.002,2)
hb=extrude('band',[Vector((.012+.018*math.cos(a)+.0,0)) for a in [0]] and spline([(.03,-k*.86),(.0,-k*.45),(-.008,0),(.0,k*.45),(.03,k*.86),(.05,k*.8),(.03,0),(.05,-k*.8)],4),H-g-.012,H-g+.014,[0]*29,[band_mat((.8,.76,.66),lin('#7a1f22'))],.005,3)
for o in (case,block,hb): o.parent=root
root.rotation_euler=(0,0,TURN)
# ── floor (its shadow only), light, camera
fl=mesh('floor',[(-30,-30,0),(30,-30,0),(30,30,0),(-30,30,0)],[(0,1,2,3)],None,[plain('floor',(.8,.8,.8),1.)]); fl.is_shadow_catcher=True
def area(name,loc,to,size,power,color=(1,1,1),sy=None):
    d=bpy.data.lights.new(name,'AREA'); d.energy=power; d.color=color; d.shape='RECTANGLE'; d.size=size; d.size_y=sy or size; o=bpy.data.objects.new(name,d); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
mid=Vector((.62,.28,H*.5))
area('key',(-6.2,-3.6,6.6),mid,1.7,900,(1,.955,.89)); area('sheen',(7.4,-5.6,5.4),mid,1.5,420,(1,.985,.96),3.6); area('back',(.5,5.,5.),mid,3.,130,(.9,.95,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.80,.86,.95,1); w.node_tree.nodes['Background'].inputs[1].default_value=.27
cam=bpy.data.cameras.new('cam'); co=bpy.data.objects.new('cam',cam); sc.collection.objects.link(co); sc.camera=co
FW,FH=opt('--fw',1.98),opt('--fh',2.52); D=13.; el=math.radians(opt('--el',15.)); aim=Vector((.655,.30,H*.5-.06)); co.location=aim+Vector((0,-D*math.cos(el),D*math.sin(el))); co.rotation_euler=(aim-co.location).to_track_quat('-Z','Y').to_euler()
cam.sensor_width=36; cam.sensor_fit='HORIZONTAL'; cam.lens=36*D/FW; r=sc.render; r.resolution_x=PXW; r.resolution_y=int(PXW*FH/FW); r.resolution_percentage=100
r.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.015; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=6; r.film_transparent=True; cy.film_transparent_glass=False
r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.image_settings.color_depth='8'; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=opt('--exp',0.)
# where the four corners of the front come to lie in the picture: BOARD in home.mjs is made from them
from bpy_extras.object_utils import world_to_camera_view as wc
bpy.context.view_layer.update(); print('corners',[tuple(round(v,4) for v in (q.x,1-q.y)) for q in (wc(sc,co,root.matrix_world@Vector(c)) for c in ((.17,-h,H),(W,-h,H),(W,-h,0),(.17,-h,0)))])
N=cm.node_tree.nodes
def finish(f):          # the shadow lies close to the book and fades away from it, so that no edge of the picture cuts it off
    a=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32); hh,w=a.shape[:2]; solid=a[...,3]>=250
    near=np.asarray(Image.fromarray((solid*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w*.07))).astype(np.float32)/255
    ease=lambda k: np.clip(k,0,1)**2*(3-2*np.clip(k,0,1)); y,x=np.mgrid[0:hh,0:w]
    k=ease(near/.34)*ease((y/hh-.60)/.24)*ease(np.minimum(np.minimum(x,w-1-x)/(w*.10),(hh-1-y)/(hh*.06)))
    dark=(a[...,:3].max(-1)<60)&~solid; a[...,3]=np.where(dark,a[...,3]*k,a[...,3]); Image.fromarray(a.clip(0,255).astype(np.uint8)).save(f)
for name,hue,foil in JOBS:
    M=plate(name); F=smooth(smooth(M,1,0),1,1); fc,fr,fm=FOIL[foil]; base=np.array(lin(CLOTH[hue]),np.float32)
    shade=np.clip(1+.085*C,.55,1.5)[...,None]*(.72+.42*Z[...,None]); col=base*shade*(1-.10*BL[...,None])
    hei=Z*(1-.80*np.clip(F,0,1))*.55 - .9*smooth(smooth(M,2,0),2,1) - 1.0*BL
    for k,a,s in (('col',col,'Linear Rec.709'),('hei',hei*.5+.9,'Non-Color'),('msk',np.clip(F,0,1)*.97,'Non-Color')):
        if N[k].image: bpy.data.images.remove(N[k].image)
        N[k].image=image(k,a,s)
    N['foil'].inputs['Base Color'].default_value=(*fc,1); N['foil'].inputs['Roughness'].default_value=fr; N['foil'].inputs['Metallic'].default_value=fm
    r.filepath=os.path.abspath(f'{OUT}/{name}.png'); bpy.ops.render.render(write_still=True); finish(r.filepath); Image.open(r.filepath).save(r.filepath[:-3]+'webp',quality=86,method=6)
