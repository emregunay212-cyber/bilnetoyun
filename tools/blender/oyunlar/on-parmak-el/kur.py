"""MPFB (MakeHuman, CC0 çıktı) ile çocuk eli: iki kol (dirsekten uca) + iskelet → el.blend"""
import bpy, addon_utils, sys, os, math
from mathutils import Vector
A = sys.argv; CIK = os.path.join(A[A.index('--cikis') + 1], 'insan.blend'); YAS = float(A[A.index('--yas') + 1])
addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
d = TargetService.get_default_macro_info_dict()
print('VARSAYILAN', d)
d.update(gender=0.5, age=YAS, muscle=0.45, weight=0.52, proportions=0.6, height=0.5)
b = HumanService.create_human(mask_helpers=False, detailed_helpers=False, extra_vertex_groups=True, feet_on_ground=False, macro_detail_dict=d)
r = HumanService.add_builtin_rig(b, 'default')
print('GRUP', [g.name for g in b.vertex_groups if not g.name.startswith('joint')][:400])
print('MODS', [(m.name, m.type) for m in b.modifiers], 'KEYS', len(b.data.shape_keys.key_blocks) if b.data.shape_keys else 0)
bpy.context.view_layer.update()
print('BOY', b.dimensions[:], len(b.data.vertices))
for n in ['lowerarm01.L', 'lowerarm02.L', 'wrist.L'] + ['metacarpal%d.L' % i for i in range(1, 5)] + ['finger%d-%d.L' % (i, j) for i in range(1, 6) for j in range(1, 4)]:
    bb = r.data.bones[n]; print(n, [round(x, 4) for x in bb.head_local], [round(x, 4) for x in bb.tail_local], bb.parent.name, bb.use_deform)
bpy.ops.wm.save_as_mainfile(filepath=CIK)
