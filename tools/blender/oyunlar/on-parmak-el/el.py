"""Klavyede çocuk elleri. insan.blend (kur.py, MPFB/MakeHuman) → tuş başına kare.
--cikis K [--kare ev,KeyR,…] [--yan sol|sag] [--ornek 48] [--u 120] [--egim 32] [--gorunum 1]"""
import bpy, bmesh, sys, os, json, math
import numpy as np
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]
arg = lambda n, v=None: A[A.index('--' + n) + 1] if '--' + n in A else v
BU = os.path.dirname(os.path.abspath(__file__))
CIK = arg('cikis'); YAN = arg('yan', 'sol'); ORNEK = int(arg('ornek', 40)); UPX = int(arg('u', 110)); EGIM = math.radians(float(arg('egim', 32)))
MM = 0.001; T = 19.0        # tuş adımı (mm)
TUS = {t['code']: t for t in json.load(open(BU + '/tuslar.json', encoding='utf8'))}
bpy.ops.wm.open_mainfile(filepath=arg('insan', BU + '/insan.blend'))
# ------------------------------------------------ el örgüsü (el çerçevesinde, mm)
ins = next(o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) > 10000)
isk = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
PAR = ['finger%d-%d' % (f, k) for f in range(1, 6) for k in (1, 2, 3)]
KEM = ['lowerarm01', 'lowerarm02', 'wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4'] + PAR
dg = bpy.context.evaluated_depsgraph_get(); m = ins.evaluated_get(dg).to_mesh()
gi = {g.index: g.name for g in ins.vertex_groups}
n = len(m.vertices); V = np.empty(n * 3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3) @ np.array(ins.matrix_world.to_3x3()).T + np.array(ins.matrix_world.translation)
W = np.zeros((n, len(KEM))); govde = np.zeros(n, bool); tirnak = np.zeros(n)
for v in m.vertices:
    for g in v.groups:
        a = gi.get(g.group, '')
        if a == 'body': govde[v.index] = True
        elif a == 'fingernails': tirnak[v.index] = g.weight
        elif a[:-2] in KEM and a.endswith('.L'): W[v.index, KEM.index(a[:-2])] = g.weight
sec = govde & (W.sum(1) > 0.35)
yuz = [tuple(p.vertices) for p in m.polygons if all(sec[i] for i in p.vertices)]
kul = sorted({i for f in yuz for i in f}); yeni = {e: k for k, e in enumerate(kul)}
V = V[kul]; W = W[kul]; W /= W.sum(1, keepdims=True); tirnak = tirnak[kul]; yuz = [tuple(yeni[i] for i in f) for f in yuz]
# eklem yerleri: iskelet yetişkin ölçüsünde kaldığı için kemikten değil, derinin kendi eklem küplerinden (joint-*) okunur
KUP = json.load(open(BU + '/eklem.json'))
def kup(ad): i, j = KUP[ad]; return np.mean([tuple(m.vertices[k].co) for k in range(i, j + 1)], 0)
bas = lambda ad: kup('joint-l-hand') if ad == 'wrist' else kup('joint-l-finger-%s-%s' % (ad[6], ad[8])); son = lambda ad: kup('joint-l-finger-%s-4' % ad[6])
BOYUT = float(arg('boy', 51)) / (np.linalg.norm(bas('finger2-1') - bas('finger5-1')) * 1000)       # işaret-serçe boğum arası (mm): 9-10 yaş eli
birim = lambda v: v / np.linalg.norm(v)
o0 = bas('wrist'); y = birim((bas('finger3-1') + bas('finger4-1')) / 2 - o0); x = bas('finger2-1') - bas('finger5-1'); x = birim(x - y * (x @ y)); z = np.cross(x, y)
H = np.array([x, y, z]); cev = lambda p: (np.asarray(p) - o0) @ H.T * 1000 * BOYUT
V = cev(V); P = {f: np.array([cev(bas('finger%d-%d' % (f, k))) for k in (1, 2, 3)] + [cev(son('finger%d-3' % f))]) for f in range(1, 6)}
print('TAMAM el', len(V), 'nokta', 'ölçek', round(BOYUT, 2), 'kapsam', np.round(V.min(0)).tolist(), np.round(V.max(0)).tolist(), {f: np.round(P[f], 0).tolist() for f in P})

def donme(e, a):
    e = e / np.linalg.norm(e); c, s = math.cos(a), math.sin(a); K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K

EKS, UC = {}, {}
for f in range(1, 6):
    p = P[f]; d = birim(p[3] - p[0]); nrm = np.cross(p[1] - p[0], p[3] - p[1]); h = birim(np.cross(d, [0, 0, 1.0]))
    if f > 1:
        nrm = birim(nrm) if np.linalg.norm(nrm) > 1e-6 else h
        if nrm @ h < 0: nrm = -nrm
        eg = birim(h * 0.6 + nrm * 0.4)
    else:
        eg = birim(nrm);
    EKS[f] = eg
    w3 = W[:, KEM.index('finger%d-3' % f)] > 0.85; dd = birim(p[3] - p[2]); avuc = np.cross(dd, eg) * -1      # avuç yanı
    avuc = avuc if (f == 1 or avuc[2] < 0) else -avuc
    k = np.argmax(V[w3] @ (dd * 0.62 + avuc * 0.78)); UC[f] = V[w3][k]
# değişkenler: el (x, y, z, sapma z, eğim x, yuvarlanma y) + parmak 2-5: (bük1, yan, bük2) + başparmak (kök z, kök eks, bük2, bük3)
AD = 6 + 4 * 3 + 4
#            x    y    z   sap  eğ   yu
T0 = np.array([0, 0, 0, 0, 0, 0] + [0.12, 0.0, 0.20, 0.16, 0.0, 0.26, 0.14, 0.0, 0.24, 0.10, 0.0, 0.14] + [0.0, 0.0, 0.0, 0.1], float)
SG = np.array([5, 5, 4, 0.06, 0.07, 0.07] + [0.30, 0.10, 0.30] * 4 + [0.25, 0.25, 0.25, 0.25], float)

def iskelet(q):
    """Her kemiğin (R, t) dönüşümü: p' = R p + t (el çerçevesi → klavye çerçevesi)."""
    R0 = donme(np.array([0, 0, 1.0]), q[3]) @ donme(np.array([1.0, 0, 0]), q[4]) @ donme(np.array([0, 1.0, 0]), q[5]); t0 = np.array(q[:3])
    D = {'kok': (R0, t0)}
    for f in range(1, 6):
        p = P[f]; e = EKS[f]
        if f == 1:
            k = q[18:22]; R1 = donme(np.array([0, 0, 1.0]), k[0]) @ donme(np.array([0, 1.0, 0]), k[1]); b2, b3 = k[2], k[3]
        else:
            k = q[6 + 3 * (f - 2):9 + 3 * (f - 2)]; R1 = donme(np.array([0, 0, 1.0]), k[1]) @ donme(e, -k[0]); b2, b3 = -k[2], -0.62 * k[2]
        Rt, tt = R0 @ R1, R0 @ (p[0] - R1 @ p[0]) + t0; D[f, 1] = (Rt, tt)
        for kk, b in ((2, b2), (3, b3)):
            Rb = donme(e, b); tt = Rt @ (p[kk - 1] - Rb @ p[kk - 1]) + tt; Rt = Rt @ Rb; D[f, kk] = (Rt, tt)
    return D

def uc(D, f): R, t = D[f, 3]; return R @ UC[f] + t

def coz(hedef, q0, agir):
    """hedef: {parmak: (x, y, z)} mm. Duruşa yakın kalarak uçları hedefe götürür."""
    def art(q):
        D = iskelet(q); r = [(q - q0) / SG]
        for f, h in hedef.items(): r.append((uc(D, f) - h) * agir.get(f, 1.0) / np.array([1.0, 1.0, 1.0]))
        for f in range(2, 6):                                   # eklem sınırı: ters bükülme yok
            k = q[6 + 3 * (f - 2):9 + 3 * (f - 2)]; r.append(np.array([min(0, k[2] + 0.05), min(0, k[0] + 0.35), max(0, k[2] - 1.5)]) * 12)
        return np.concatenate(r)
    q = q0.copy(); lam = 1e-2; r = art(q); c = r @ r
    for _ in range(80):
        J = np.empty((len(r), AD))
        for i in range(AD): h = 1e-4 if i > 2 else 1e-2; qq = q.copy(); qq[i] += h; J[:, i] = (art(qq) - r) / h
        g = J.T @ r; N = J.T @ J
        while lam < 1e8:
            d = np.linalg.solve(N + lam * np.diag(np.diag(N)), -g); rr = art(q + d); cc = rr @ rr
            if cc < c: q, r, lam = q + d, rr, lam * 0.4; break
            lam *= 4
        if c - cc < 1e-7: break
        c = cc
    return q, c

ayna = -1 if YAN == 'sag' else 1
MER = 6.75                                                    # iki elin ortası (tuş birimi)
def tus_mm(code, dy=0.0, dx=0.0):
    t = TUS[code]; return np.array([ayna * (t['x'] + dx - MER) * T, (2 - t['sira'] + dy) * T, 0.0])
EV = {'sol': {5: 'KeyA', 4: 'KeyS', 3: 'KeyD', 2: 'KeyF'}, 'sag': {2: 'KeyJ', 3: 'KeyK', 4: 'KeyL', 5: 'Semicolon'}}[YAN]
PADI = {'serce': 5, 'yuzuk': 4, 'orta': 3, 'isaret': 2, 'basparmak': 1}
UCDY = {5: -0.24, 4: 0.02, 3: 0.10, 2: -0.06, 1: 0}                 # uzun parmak tuşun üstüne, kısa parmak altına basar
evh = {f: tus_mm(c, UCDY[f]) + [0, 0, 0.6] for f, c in EV.items()}
evh[1] = np.array([-0.95 * T, (-2 + 0.30) * T, 1.5])           # başparmak Boşluğun üst kenarında
q0 = T0.copy(); ort = sum(evh[f] for f in range(2, 6)) / 4
q0[:3] = [ort[0], ort[1] - float(arg('geri', 0.93)) * P[3][3][1], float(arg('yuk', 34))]; q0[4] = 0.04; q0[3] = -0.12
SG0 = SG.copy(); SG[:3] = [25, 2, 3]; SG[3:6] = [0.2, 0.08, 0.10]
qe, c = coz(evh, q0, {}); SG[:] = SG0
print('TAMAM ev', round(c, 2), np.round(qe, 2).tolist(), {f: np.round(uc(iskelet(qe), f) - evh[f], 1).tolist() for f in evh})

def durus(code, bas=True):
    if code == 'ev': return qe
    t = TUS[code]; f = PADI[t['parmak'].split('-')[-1]]; hd = {}
    fark = (tus_mm(code, UCDY[f]) if f > 1 else np.array([-0.55 * T, (-2 + 0.12) * T, 0])) - evh[f]
    for g in range(1, 6): hd[g] = evh[g] + np.array([fark[0] * 0.30, fark[1] * 0.38, 0]) * (g != f) + [0, 0, 2.5 if g != f and abs(fark[1]) + abs(fark[0]) > 4 else 0]
    hd[f] = evh[f] + fark + [0, 0, -2.2 if bas else 5.0]
    q00 = qe.copy(); q00[:2] += fark[:2] * 0.34
    q, c = coz(hd, q00, {f: 6.0, **{g: 0.22 for g in range(1, 6) if g != f}})
    print('TAMAM', code, round(c, 1), np.round(uc(iskelet(q), f) - hd[f], 1).tolist()); return q

def ger(q):
    D = iskelet(q); R0, t0 = D['kok']; sonuc = np.zeros_like(V)
    # ön kol: bilekten dışa ve aşağı; bilek yumuşak geçer
    Rk = donme(np.array([0, 0, 1.0]), -0.10 - q[3] * 0.8); Rk = Rk @ donme(np.array([1.0, 0, 0]), 0.04 - q[4])
    for i, ad in enumerate(KEM):
        w = W[:, i:i + 1]
        if not w.any(): continue
        if ad.startswith('finger'): R, t = D[int(ad[6]), int(ad[8])]
        elif ad.startswith('lowerarm'): R, t = R0 @ Rk, t0
        else: R, t = R0, t0
        sonuc += w * (V @ R.T + t)
    sonuc[:, 0] *= ayna; return sonuc

# ------------------------------------------------ sahne
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.unit_settings.scale_length = 1
S = 0.01                                                      # 1 birim = 100 mm
me = bpy.data.meshes.new('el'); fy = [f if ayna == 1 else f[::-1] for f in yuz]; me.from_pydata([tuple(p) for p in V * S], [], fy); el = bpy.data.objects.new('el', me); sc.collection.objects.link(el)
me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
def nit(ad, d): a = me.attributes.new(ad, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(d, np.float32))
nit('tirnak', tirnak)
# kızarıklık: parmak uçları ve boğumlar; dinlenme konumu dokuyu ele yapıştırır
kiz = np.zeros(len(V)); bog = np.zeros(len(V))
for f in range(1, 6):
    for k, (g, s) in enumerate([(9, 0.55), (6.5, 0.75), (5, 0.5), (8, 1.0)]):
        d = np.linalg.norm(V - P[f][k], axis=1); kiz = np.maximum(kiz, s * np.exp(-(d / (g * 1.15)) ** 2))
    for k in (1, 2):
        e = birim(P[f][k + 1] - P[f][k - 1]); al = (V - P[f][k]) @ e; w = W[:, KEM.index('finger%d-%d' % (f, k))] + W[:, KEM.index('finger%d-%d' % (f, k + 1))]
        bog = np.maximum(bog, np.exp(-(al / 4.2) ** 2) * (w > 0.5))
nit('kiz', kiz); nit('bogum', bog)
a = me.attributes.new('dinlenme', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', (V / 10).astype(np.float32).ravel())
ss = el.modifiers.new('ss', 'SUBSURF'); ss.levels = 0; ss.render_levels = 3

def ten():
    m = bpy.data.materials.new('ten'); nt = m.node_tree; N, L = nt.nodes, nt.links; b = next(x for x in N if x.type == 'BSDF_PRINCIPLED')
    def at(ad, cik='Fac'): k = N.new('ShaderNodeAttribute'); k.attribute_name = ad; return k.outputs[cik]
    def kar(f, a, b_, tur='MIX'):
        k = N.new('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = tur
        (L.new(f, k.inputs[0]) if not isinstance(f, float) else setattr(k.inputs[0], 'default_value', f))
        for i, v in ((6, a), (7, b_)): L.new(v, k.inputs[i]) if hasattr(v, 'links') else setattr(k.inputs[i], 'default_value', v)
        return k.outputs[2]
    def mat(op, a, b_, c=None):
        k = N.new('ShaderNodeMath'); k.operation = op
        for i, v in enumerate((a, b_, c)):
            if v is None: continue
            L.new(v, k.inputs[i]) if hasattr(v, 'links') else setattr(k.inputs[i], 'default_value', v)
        return k.outputs[0]
    def rk(h, a=1): h = h.lstrip('#'); return tuple(((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)) + (a,)
    din = at('dinlenme', 'Vector')
    def gur(sc_, det=4): k = N.new('ShaderNodeTexNoise'); k.inputs['Scale'].default_value = sc_; k.inputs['Detail'].default_value = det; L.new(din, k.inputs['Vector']); return k.outputs['Fac'] if 'Fac' in k.outputs else k.outputs[0]
    renk = kar(mat('MULTIPLY', gur(0.55), 0.5), rk('#f0bd9a'), rk('#e6a582'))
    renk = kar(mat('MULTIPLY', at('kiz'), 0.62), renk, rk('#e58a74'))
    tr = N.new('ShaderNodeMapRange'); L.new(at('tirnak'), tr.inputs[0]); tr.inputs[1].default_value = 0.35; tr.inputs[2].default_value = 0.65; tf = tr.outputs[0]
    renk = kar(tf, renk, rk('#f6c3b4')); L.new(renk, b.inputs['Base Color'])
    b.inputs['Subsurface Weight'].default_value = 0.35; b.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.18); b.inputs['Subsurface Scale'].default_value = 0.035
    L.new(kar(tf, (0.5,) * 3 + (1,), (0.2,) * 3 + (1,)), b.inputs['Roughness']); b.inputs['Specular IOR Level'].default_value = 0.42
    # boğum çizgileri + ince ten dokusu
    vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 7; vo.feature = 'DISTANCE_TO_EDGE'; L.new(din, vo.inputs['Vector'])
    y1 = mat('MULTIPLY', gur(3.2, 5), at('bogum')); y2 = mat('MULTIPLY', vo.outputs['Distance'], 0.35); yk = mat('ADD', y1, y2); yk = mat('MULTIPLY', yk, mat('SUBTRACT', 1.0, tf))
    bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.35; bu.inputs['Distance'].default_value = 0.012; L.new(yk, bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    return m
me.materials.append(ten())

def isik(ad, yer, hedef, guc, boy, renk):
    l = bpy.data.lights.new(ad, 'AREA'); l.energy = guc; l.size = boy; l.color = renk; o = bpy.data.objects.new(ad, l); sc.collection.objects.link(o); o.location = yer; o.rotation_euler = (Vector(hedef) - Vector(yer)).to_track_quat('-Z', 'Y').to_euler()
ox = ayna * -0.75
isik('ana', (ox - 2.6, 3.0, 4.2), (ox, -0.3, 0), 150, 2.2, (1, 0.95, 0.88)); isik('dolgu', (ox + 3.2, -1.0, 3.2), (ox, -0.3, 0), 42, 3.0, (0.86, 0.92, 1)); isik('arka', (ox, 4.2, 1.6), (ox, 0, 0.2), 40, 2.0, (1, 0.97, 0.92))
w = bpy.data.worlds.new('w'); sc.world = w; bg = w.node_tree.nodes.get('Background') if w.node_tree else None
if bg: bg.inputs[0].default_value = (0.9, 0.93, 1, 1); bg.inputs[1].default_value = 0.35
pl = bpy.data.meshes.new('yer'); pl.from_pydata([(-6, -6, -0.004), (6, -6, -0.004), (6, 6, -0.004), (-6, 6, -0.004)], [], [(0, 1, 2, 3)]); yer = bpy.data.objects.new('yer', pl); sc.collection.objects.link(yer); yer.is_shadow_catcher = True
# kamera: tuş düzlemine eğik bakış (sıra yüksekliği = cos(eğim) × tuş adımı); pencere tuş biriminde
x0, x1, ust, alt = (-0.4, 8.4, -0.55, 8.0) if YAN == 'sol' else (5.1, 13.9, -0.55, 8.0)       # x: tuş birimi; ust/alt: sıra (0 = sayı sırasının üstü) × cos
u = T * S; g_, h_ = x1 - x0, (alt - ust) * math.cos(EGIM); cam = bpy.data.cameras.new('k'); cam.type = 'ORTHO'; cam.ortho_scale = max(g_, h_) * u; ko = bpy.data.objects.new('k', cam); sc.collection.objects.link(ko); sc.camera = ko
mx = ((x0 + x1) / 2 - MER) * u; my = (2.5 - (ust + alt) / 2) * u
ko.rotation_euler = (EGIM, 0, 0); ko.location = Vector((mx, my, 0)) + ko.rotation_euler.to_matrix() @ Vector((0, 0, 8))
r = sc.render; r.resolution_x = round(g_ * UPX); r.resolution_y = round(h_ * UPX); r.resolution_percentage = 100; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = ORNEK; sc.cycles.use_denoising = True; r.threads_mode = 'FIXED'; r.threads = int(arg('is', 4)); sc.view_settings.view_transform = 'Standard' if arg('std') else 'AgX'; sc.view_settings.look = 'None'
if not arg('std'): sc.view_settings.look = 'AgX - Medium High Contrast'
json.dump(dict(x0=x0, x1=x1, ust=ust, alt=alt, cos=math.cos(EGIM), u=UPX), open(os.path.join(CIK, YAN + '.json'), 'w'))
for kare in arg('kare', 'ev').split(','):
    c = ger(durus(kare)); me.vertices.foreach_set('co', (c * S).astype(np.float32).ravel()); me.update()
    r.filepath = os.path.join(CIK, YAN + '_' + kare + '.png'); bpy.ops.render.render(write_still=True); print('TAMAM çizim', kare)
