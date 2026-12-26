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
        if stem.endswith('_back'):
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


def paint_mesh_from_image(mesh, img_rgba, back_rgba=None):
    """
    Peinture 360° HD par VRAIE texture UV 2048x1024 (<200 Mo RAM, ~3s) :
    - Calibrage caméra exact (yaw + pitch) à 2° près.
    - Érosion 3 px + suppression des trous blancs purs (zéro tache blanche).
    - Texture UV HD (visages, yeux, traits ultra-nets au pixel près, pas de flou de sommets !).
    - Séparation propre face avant / dos à nz < -0.22 : le dos ne bave JAMAIS sur les joues ou le chapeau !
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

    # UV avant (yaw=0 car déjà orienté +Z, pitch exact)
    u_front, v_front = _project_uv_from_view(verts, 0.0, best_pitch, flip_x=False)

    # Préparer la texture atlas 2048x1024 (gauche = avant 1024x1024, droite = dos 1024x1024)
    tex_size = 1024
    front_pil = Image.fromarray(filled_front).resize((tex_size, tex_size), Image.LANCZOS)
    if back_rgba is not None:
        filled_back, back_mask = prep_image(back_rgba)
        b_yaw, b_pitch, _ = _find_best_camera_pose(
            verts, back_mask, [180 + d for d in range(-24, 25, 4)], (-10, 0, 10, 20)
        )
        u_back, v_back = _project_uv_from_view(verts, b_yaw, b_pitch, flip_x=False)
        back_pil = Image.fromarray(filled_back).resize((tex_size, tex_size), Image.LANCZOS)
    else:
        u_back, v_back = u_front, v_front
        back_arr = np.clip(filled_front.astype(np.float32) * 0.92, 0, 255).astype(np.uint8)
        back_pil = Image.fromarray(back_arr).resize((tex_size, tex_size), Image.LANCZOS)

    atlas = Image.new('RGB', (tex_size * 2, tex_size))
    atlas.paste(front_pil, (0, 0))
    atlas.paste(back_pil, (tex_size, 0))

    # Construire le mesh UV propre par triangle :
    # nz >= -0.22 -> face AVANT (inclut 100% du visage, joues 3/4, dessus du chapeau !)
    # nz < -0.22  -> face ARRIÈRE (dos pur)
    is_back_face = fnormals[:, 2] < -0.22

    flat_verts = verts[faces].reshape(-1, 3)
    flat_normals = vnormals[faces].reshape(-1, 3)
    flat_faces = np.arange(len(flat_verts), dtype=np.int64).reshape(-1, 3)

    is_back_vert = np.repeat(is_back_face, 3)
    f_u = u_front[faces].reshape(-1)
    f_v = v_front[faces].reshape(-1)
    b_u = u_back[faces].reshape(-1)
    b_v = v_back[faces].reshape(-1)

    uv = np.zeros((len(flat_verts), 2), dtype=np.float32)
    uv[:, 0] = np.where(is_back_vert, 0.502 + b_u * 0.496, 0.002 + f_u * 0.496)
    # Convention OpenGL UV pour trimesh : V=0 en bas, V=1 en haut
    uv[:, 1] = np.where(is_back_vert, 1.0 - b_v, 1.0 - f_v)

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
    print('🎨 Passe 2/3 : Peinture 360° HD ultra-légère (zéro saturation RAM !)...', flush=True)
    for idx, (fname, stem) in enumerate(todo, 1):
        t0 = time.time()
        print(f'[{idx}/{len(todo)}] 🎨 Peinture 360° de {stem}...', flush=True)
        mesh = trimesh.load(os.path.join(TMP_DIR, f'{stem}_raw.glb'), force='mesh')
        img = Image.open(os.path.join(TMP_DIR, f'{stem}_clean.png')).convert('RGBA')

        # Si une image dos existe dans VTM_3D/input (ex: gandalf_back.jpg), on l'utilise automatiquement !
        back_img = None
        for ext in ('.png', '.jpg', '.jpeg', '.webp'):
            bp = os.path.join(INPUT_DIR, f'{stem}_back{ext}')
            if os.path.exists(bp):
                b = Image.open(bp).convert('RGB')
                b.thumbnail((1024, 1024))
                back_img = remove_bg_lightweight(b)
                print(f'   📸 Image dos détectée : {stem}_back{ext}', flush=True)
                break

        textured, angle, iou = paint_mesh_from_image(mesh, img, back_img)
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
