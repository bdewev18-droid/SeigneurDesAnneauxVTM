#!/usr/bin/env python3
"""
Générateur 3D Hunyuan3D-2mini + Peinture 360° en 3 sous-processus isolés
(garantit 100% de libération RAM entre chaque passe sur Google Colab T4 gratuit).
"""
import os
import sys
import subprocess

INPUT_DIR = '/content/drive/MyDrive/VTM_3D/input'
OUTPUT_DIR = '/content/drive/MyDrive/VTM_3D/output'
TMP_DIR = '/content/drive/MyDrive/VTM_3D/tmp'
os.makedirs(OUTPUT_DIR, exist_ok=True)
os.makedirs(TMP_DIR, exist_ok=True)


def get_todo():
    imgs = sorted(
        f for f in os.listdir(INPUT_DIR)
        if f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp'))
    )
    todo = []
    for fname in imgs:
        stem = os.path.splitext(fname)[0].lower().replace(' ', '_')
        if stem.endswith(('_back', '_left', '_right')):
            continue
        if not os.path.exists(os.path.join(OUTPUT_DIR, f'{stem}.glb')):
            todo.append((fname, stem))
    return todo


def remove_bg_lightweight(img_rgb):
    """Détourage ultra-léger (<30 Mo RAM) : flood-fill propre sur fond uni, sinon u2netp."""
    import numpy as np
    from PIL import Image
    from collections import deque

    arr = np.array(img_rgb, dtype=np.uint8)
    h, w, _ = arr.shape
    # Vérifier si les 4 coins sont sur un fond clair/uni (ex: fond blanc studio)
    corners = np.array([arr[2, 2], arr[2, w - 3], arr[h - 3, 2], arr[h - 3, w - 3]], dtype=np.float32)
    bg_color = corners.mean(axis=0)
    corner_spread = np.linalg.norm(corners - bg_color, axis=1).max()

    if corner_spread < 35 and bg_color.mean() > 200:
        # Flood-fill depuis les bords pour ne pas toucher le blanc à l'intérieur de la figurine
        diff = np.linalg.norm(arr.astype(np.float32) - bg_color, axis=2)
        bg_mask = np.zeros((h, w), dtype=bool)
        q = deque()
        for x in range(w):
            for y in (0, h - 1):
                if diff[y, x] < 42 and not bg_mask[y, x]:
                    bg_mask[y, x] = True
                    q.append((y, x))
        for y in range(h):
            for x in (0, w - 1):
                if diff[y, x] < 42 and not bg_mask[y, x]:
                    bg_mask[y, x] = True
                    q.append((y, x))
        while q:
            cy, cx = q.popleft()
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and diff[ny, nx] < 42:
                    bg_mask[ny, nx] = True
                    q.append((ny, nx))
        alpha = np.where(bg_mask, 0, 255).astype(np.uint8)
        rgba = np.dstack([arr, alpha])
        return Image.fromarray(rgba, mode='RGBA')

    # Fallback léger u2netp (~4 Mo) si fond photo complexe
    from rembg import remove, new_session
    session = new_session('u2netp')
    return remove(img_rgb.convert('RGBA'), session=session)


def run_pass0():
    from PIL import Image

    todo = get_todo()
    need = [(f, s) for f, s in todo if not os.path.exists(os.path.join(TMP_DIR, f'{s}_clean.png'))]
    if not need:
        print('✂️ Passe 0 : tous les détourages sont déjà prêts.')
        return
    print(f'✂️ Passe 0/3 : Détourage ultra-léger de {len(need)} image(s)...', flush=True)
    for fname, stem in need:
        img = Image.open(os.path.join(INPUT_DIR, fname)).convert('RGB')
        img.thumbnail((1024, 1024))
        out = remove_bg_lightweight(img)
        out.save(os.path.join(TMP_DIR, f'{stem}_clean.png'))
        print(f'   ✅ Détouré : {stem}_clean.png', flush=True)


def run_pass1():
    import gc, time, torch
    from PIL import Image
    from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline

    todo = get_todo()
    need = [(f, s) for f, s in todo if not os.path.exists(os.path.join(TMP_DIR, f'{s}_raw.glb'))]
    if not need:
        print('🗿 Passe 1 : toutes les formes 3D sont déjà prêtes.')
        return
    print('⏳ Passe 1/3 : Chargement Hunyuan3D-2mini...', flush=True)
    shape_pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(
        'tencent/Hunyuan3D-2mini',
        subfolder='hunyuan3d-dit-v2-mini',
        variant='fp16',
        use_safetensors=True,
    )
    for idx, (fname, stem) in enumerate(need, 1):
        t0 = time.time()
        print(f'[{idx}/{len(need)}] 🗿 Forme 3D de {stem}...', flush=True)
        img = Image.open(os.path.join(TMP_DIR, f'{stem}_clean.png')).convert('RGBA')
        with torch.inference_mode():
            mesh = shape_pipe(
                image=img,
                num_inference_steps=25,
                octree_resolution=192,
                num_chunks=4000,
                generator=torch.manual_seed(42),
            )[0]
        mesh.export(os.path.join(TMP_DIR, f'{stem}_raw.glb'))
        del mesh
        gc.collect()
        torch.cuda.empty_cache()
        print(f'   ✅ Forme sauvegardée sur Drive en {time.time() - t0:.0f}s', flush=True)


def _find_best_camera_pose(verts, img_mask, yaw_candidates, pitch_candidates):
    """Trouve l'angle exact (yaw, pitch) de la photo par maximisation IoU de la silhouette."""
    import numpy as np

    grid_n = img_mask.shape[0]
    # Sous-échantillonner les sommets pour une recherche ultra-rapide (<0.3s)
    step = max(1, len(verts) // 12000)
    sv = verts[::step]
    best_iou = -1.0
    best_yaw = 0.0
    best_pitch = 0.0

    for yaw in yaw_candidates:
        ry_rad = np.deg2rad(yaw)
        cy, sy = np.cos(ry_rad), np.sin(ry_rad)
        x1 = sv[:, 0] * cy + sv[:, 2] * sy
        z1 = -sv[:, 0] * sy + sv[:, 2] * cy
        y1 = sv[:, 1]
        for pitch in pitch_candidates:
            rp_rad = np.deg2rad(pitch)
            cp, sp = np.cos(rp_rad), np.sin(rp_rad)
            y2 = y1 * cp - z1 * sp
            mnx, mxx = x1.min(), x1.max()
            mny, mxy = y2.min(), y2.max()
            if mxx - mnx < 1e-6 or mxy - mny < 1e-6:
                continue
            gx = np.clip(((x1 - mnx) / (mxx - mnx) * (grid_n - 1)).astype(int), 0, grid_n - 1)
            gy = np.clip(((mxy - y2) / (mxy - mny) * (grid_n - 1)).astype(int), 0, grid_n - 1)
            m_mask = np.zeros((grid_n, grid_n), dtype=bool)
            m_mask[gy, gx] = True
            inter = np.logical_and(m_mask, img_mask).sum()
            union = np.logical_or(m_mask, img_mask).sum()
            iou = inter / max(1, union)
            if iou > best_iou:
                best_iou = iou
                best_yaw = float(yaw)
                best_pitch = float(pitch)

    return best_yaw, best_pitch, best_iou


def _project_uv_from_view(verts, yaw_deg, pitch_deg, flip_x=False):
    """Calcule les coordonnées (u, v) normalisées [0, 1] depuis la caméra exacte (yaw_deg, pitch_deg)."""
    import numpy as np

    ry = np.deg2rad(yaw_deg)
    cy, sy = np.cos(ry), np.sin(ry)
    x1 = verts[:, 0] * cy + verts[:, 2] * sy
    z1 = -verts[:, 0] * sy + verts[:, 2] * cy
    y1 = verts[:, 1]

    rp = np.deg2rad(pitch_deg)
    cp, sp = np.cos(rp), np.sin(rp)
    y2 = y1 * cp - z1 * sp

    mnx, mxx = x1.min(), x1.max()
    mny, mxy = y2.min(), y2.max()
    u = np.clip((x1 - mnx) / max(1e-6, mxx - mnx), 0.0, 1.0)
    if flip_x:
        u = 1.0 - u
    v = np.clip((mxy - y2) / max(1e-6, mxy - mny), 0.0, 1.0)
    return u, v


def paint_mesh_from_image(mesh, img_rgba, back_rgba=None, left_rgba=None, right_rgba=None):
    """
    Peinture 360° HD par VRAIE texture UV 2048x2048 (jusqu'à 4 vues : Avant, Dos, Gauche, Droite) :
    - Calibrage caméra exact (yaw + pitch) à 2° près pour chaque vue fournie.
    - Érosion 3 px + suppression des trous blancs purs (zéro tache blanche).
    - Isolation automatique du socle rond (zéro traînée marron des bottes sur le socle !).
    - Chaque triangle choisit la caméra qui lui fait le plus face -> zéro étirement de profil dès que _left/_right sont fournis !
    """
    import numpy as np
    import trimesh
    from PIL import Image
    from scipy.ndimage import distance_transform_edt, binary_erosion

    def prep_image(pil_rgba):
        arr = np.array(pil_rgba, dtype=np.uint8)
        alpha = arr[:, :, 3]
        ys, xs = np.where(alpha > 25)
        if len(xs) == 0:
            raise ValueError("Image détourée vide !")
        crop = arr[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        rgb = crop[:, :, :3]
        opaque = crop[:, :, 3] > 25
        pure_white = (rgb.min(axis=2) > 236) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 14)
        clean_paint = binary_erosion(opaque & (~pure_white), iterations=3)
        if clean_paint.sum() < 100:
            clean_paint = opaque
        _, nearest_idx = distance_transform_edt(~clean_paint, return_indices=True)
        filled = rgb[nearest_idx[0], nearest_idx[1]]
        ch, cw = opaque.shape
        grid_n = 96
        yy = np.linspace(0, ch - 1, grid_n).astype(int)
        xx = np.linspace(0, cw - 1, grid_n).astype(int)
        mask = (opaque & (~pure_white))[np.ix_(yy, xx)]
        return filled, mask

    filled_front, front_mask = prep_image(img_rgba)
    verts_raw = np.asarray(mesh.vertices, dtype=np.float64)

    # Passe grossière puis fine pour verrouiller l'angle photo exact (yaw + pitch)
    c_yaw, c_pitch, _ = _find_best_camera_pose(
        verts_raw, front_mask, range(0, 360, 12), (-10, 0, 10, 20, 30)
    )
    best_yaw, best_pitch, best_iou = _find_best_camera_pose(
        verts_raw,
        front_mask,
        [c_yaw + d for d in range(-10, 11, 2)],
        [c_pitch + d for d in range(-8, 9, 2)],
    )

    # Orienter définitivement le mesh face vers +Z
    rot = trimesh.transformations.rotation_matrix(np.deg2rad(best_yaw), [0, 1, 0])
    mesh.apply_transform(rot)

    verts = np.asarray(mesh.vertices, dtype=np.float64)
    faces = np.asarray(mesh.faces, dtype=np.int64)
    vnormals = np.asarray(mesh.vertex_normals, dtype=np.float64)
    fnormals = np.asarray(mesh.face_normals, dtype=np.float64)
    fcenters = verts[faces].mean(axis=1)

    tex_size = 1024
    # Quadrants dans l'atlas 2048x2048 :
    # 0 (haut-gauche)  : Avant (+Z)
    # 1 (haut-droite)  : Dos (-Z)
    # 2 (bas-gauche)   : Gauche (-X, yaw ~270°)
    # 3 (bas-droite)   : Droite (+X, yaw ~90°)
    views = []

    def add_view(filled_arr, yaw_d, pitch_d, cam_dir, quad_idx, bonus=0.0):
        u_v, v_v = _project_uv_from_view(verts, yaw_d, pitch_d, flip_x=False)
        pil_img = Image.fromarray(filled_arr).resize((tex_size, tex_size), Image.LANCZOS)
        views.append({
            'u': u_v,
            'v': v_v,
            'pil': pil_img,
            'dir': np.asarray(cam_dir, dtype=np.float64),
            'quad': quad_idx,
            'bonus': bonus,
        })

    # Vue 0 : Avant (+Z) — léger bonus +0.16 pour garder les visages & chapeaux 100% nets
    add_view(filled_front, 0.0, best_pitch, [0.0, 0.15, 1.0], 0, bonus=0.16)

    # Vue 1 : Dos (-Z)
    if back_rgba is not None:
        filled_back, back_mask = prep_image(back_rgba)
        b_yaw, b_pitch, _ = _find_best_camera_pose(
            verts, back_mask, [180 + d for d in range(-28, 29, 4)], (-10, 0, 10, 20)
        )
        add_view(filled_back, b_yaw, b_pitch, [0.0, 0.10, -1.0], 1, bonus=0.0)
    else:
        back_arr = np.clip(filled_front.astype(np.float32) * 0.92, 0, 255).astype(np.uint8)
        add_view(back_arr, 0.0, best_pitch, [0.0, 0.10, -1.0], 1, bonus=-0.05)

    # Vue 2 : Gauche (-X) si fournie
    if left_rgba is not None:
        filled_left, left_mask = prep_image(left_rgba)
        l_yaw, l_pitch, _ = _find_best_camera_pose(
            verts, left_mask, [270 + d for d in range(-36, 37, 4)], (-10, 0, 10, 20)
        )
        add_view(filled_left, l_yaw, l_pitch, [-1.0, 0.08, 0.0], 2, bonus=0.04)

    # Vue 3 : Droite (+X) si fournie
    if right_rgba is not None:
        filled_right, right_mask = prep_image(right_rgba)
        r_yaw, r_pitch, _ = _find_best_camera_pose(
            verts, right_mask, [90 + d for d in range(-36, 37, 4)], (-10, 0, 10, 20)
        )
        add_view(filled_right, r_yaw, r_pitch, [1.0, 0.08, 0.0], 3, bonus=0.04)

    # Composer l'atlas 2048x2048 (+ petite pastille socle gris pierre propre en bas-droit)
    atlas = Image.new('RGB', (tex_size * 2, tex_size * 2), (72, 74, 78))
    quad_offsets = {
        0: (0, 0),                 # haut-gauche  (OpenGL V in [0.5, 1.0])
        1: (tex_size, 0),          # haut-droite  (OpenGL V in [0.5, 1.0])
        2: (0, tex_size),          # bas-gauche   (OpenGL V in [0.0, 0.5])
        3: (tex_size, tex_size),   # bas-droite   (OpenGL V in [0.0, 0.5])
    }
    for vw in views:
        atlas.paste(vw['pil'], quad_offsets[vw['quad']])

    # Échantillonner la couleur gris pierre propre du socle (bord inférieur de la photo avant)
    fh, fw, _ = filled_front.shape
    base_strip = filled_front[int(fh * 0.90):int(fh * 0.97), int(fw * 0.35):int(fw * 0.65)]
    base_rgb = tuple(int(c) for c in np.median(base_strip.reshape(-1, 3), axis=0))
    # Peindre un carré 16x16 de couleur socle propre au coin inférieur droit de l'atlas (u=0.996, v=0.004)
    from PIL import ImageDraw
    draw = ImageDraw.Draw(atlas)
    draw.rectangle([tex_size * 2 - 16, tex_size * 2 - 16, tex_size * 2, tex_size * 2], fill=base_rgb)

    # Choisir la meilleure caméra pour chaque triangle (dot product normale · direction caméra)
    scores = np.stack([
        (fnormals @ (vw['dir'] / np.linalg.norm(vw['dir']))) + vw['bonus']
        for vw in views
    ], axis=1)
    best_view_idx = np.argmax(scores, axis=1)

    # Isoler le plateau supérieur du socle rond (évite les traînées marron des bottes sur le socle !)
    y_min, y_max = verts[:, 1].min(), verts[:, 1].max()
    base_top_y = y_min + (y_max - y_min) * 0.082
    is_base_top_face = (fcenters[:, 1] < base_top_y) & (fnormals[:, 1] > 0.60)

    flat_verts = verts[faces].reshape(-1, 3)
    flat_normals = vnormals[faces].reshape(-1, 3)
    flat_faces = np.arange(len(flat_verts), dtype=np.int64).reshape(-1, 3)

    best_view_vert = np.repeat(best_view_idx, 3)
    is_base_vert = np.repeat(is_base_top_face, 3)

    uv = np.zeros((len(flat_verts), 2), dtype=np.float32)
    # Coordonnées OpenGL par quadrant (u_off, v_off)
    gl_quads = {
        0: (0.002, 0.502),
        1: (0.502, 0.502),
        2: (0.002, 0.002),
        3: (0.502, 0.002),
    }
    for vi, vw in enumerate(views):
        sel = (best_view_vert == vi) & (~is_base_vert)
        if not np.any(sel):
            continue
        uo, vo = gl_quads[vw['quad']]
        fu = vw['u'][faces].reshape(-1)[sel]
        fv = vw['v'][faces].reshape(-1)[sel]
        uv[sel, 0] = uo + fu * 0.494
        uv[sel, 1] = vo + (1.0 - fv) * 0.494

    # Appliquer la couleur socle propre sur les triangles du plateau du socle
    if np.any(is_base_vert):
        uv[is_base_vert, 0] = 0.996
        uv[is_base_vert, 1] = 0.004

    mat = trimesh.visual.material.PBRMaterial(
        baseColorTexture=atlas,
        roughnessFactor=0.72,
        metallicFactor=0.08,
    )
    textured_mesh = trimesh.Trimesh(
        vertices=flat_verts,
        faces=flat_faces,
        vertex_normals=flat_normals,
        visual=trimesh.visual.TextureVisuals(uv=uv, material=mat),
        process=False,
    )
    return textured_mesh, round(best_yaw, 1), best_iou


def run_pass2():
    import gc, time
    try:
        import trimesh
    except ImportError:
        subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-q', 'trimesh', 'scipy'])
        import trimesh
    from PIL import Image

    todo = get_todo()
    if not todo:
        print('🎨 Passe 2 : tous les .glb finaux sont déjà prêts.')
        return
    print('🎨 Passe 2/3 : Peinture 360° HD multi-vues (zéro saturation RAM !)...', flush=True)

    def load_extra_view(stem, suffix):
        for ext in ('.png', '.jpg', '.jpeg', '.webp'):
            p = os.path.join(INPUT_DIR, f'{stem}_{suffix}{ext}')
            if os.path.exists(p):
                im = Image.open(p).convert('RGB')
                im.thumbnail((1024, 1024))
                print(f'   📸 Vue {suffix} détectée : {stem}_{suffix}{ext}', flush=True)
                return remove_bg_lightweight(im)
        return None

    for idx, (fname, stem) in enumerate(todo, 1):
        t0 = time.time()
        print(f'[{idx}/{len(todo)}] 🎨 Peinture 360° de {stem}...', flush=True)
        mesh = trimesh.load(os.path.join(TMP_DIR, f'{stem}_raw.glb'), force='mesh')
        img = Image.open(os.path.join(TMP_DIR, f'{stem}_clean.png')).convert('RGBA')

        back_img = load_extra_view(stem, 'back')
        left_img = load_extra_view(stem, 'left')
        right_img = load_extra_view(stem, 'right')

        textured, angle, iou = paint_mesh_from_image(mesh, img, back_img, left_img, right_img)
        out_glb = os.path.join(OUTPUT_DIR, f'{stem}.glb')
        textured.export(out_glb)
        mb = os.path.getsize(out_glb) / (1024 * 1024)
        print(
            f'   ✅ Sauvegardé {stem}.glb ({mb:.1f} Mo, aligné {angle}° IoU={iou:.2f}) en {time.time() - t0:.1f}s !',
            flush=True,
        )
        del mesh, textured
        gc.collect()


if __name__ == '__main__':
    stage = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if stage == 'pass0':
        run_pass0()
    elif stage == 'pass1':
        run_pass1()
    elif stage == 'pass2':
        run_pass2()
    else:
        todo = get_todo()
        print(f'🎯 {len(todo)} figurine(s) à générer : {[s for _, s in todo]}', flush=True)
        if not todo:
            print('🎉 Tout est déjà dans VTM_3D/output/ !')
            sys.exit(0)
        script = os.path.abspath(__file__)
        for st in ('pass0', 'pass1', 'pass2'):
            res = subprocess.run([sys.executable, '-u', script, st])
            if res.returncode != 0:
                print(f'❌ Erreur à l\'étape {st} (code {res.returncode})', flush=True)
                sys.exit(res.returncode)
        print('\n🎉 Terminé ! Tous tes fichiers .glb sont dans Google Drive -> VTM_3D/output/', flush=True)
