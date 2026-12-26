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


def _project_colors_from_view(verts, filled_rgb, yaw_deg, pitch_deg, flip_x=False):
    """Projette une image RGB sur les sommets depuis la caméra exacte (yaw_deg, pitch_deg)."""
    import numpy as np

    ch, cw, _ = filled_rgb.shape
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

    px = np.clip((u * (cw - 1)).astype(int), 0, cw - 1)
    py = np.clip((v * (ch - 1)).astype(int), 0, ch - 1)
    return filled_rgb[py, px].astype(np.float32)


def paint_mesh_from_image(mesh, img_rgba, back_rgba=None):
    """
    Peinture 360° ultra-rapide (<200 Mo RAM, ~3s) avec calibrage caméra exact (yaw + pitch) :
    - Recherche gros-à-fin sur 360° (yaw) et inclinaison (pitch) pour caler le visage au pixel près,
      même sur les photos prises en 3/4 ou en plongée !
    - Remplit les pixels transparents proches du bord par plus proche voisin (zéro liseré blanc).
    - Projette la photo peinte sur la face avant (+Z) et (si fournie) la photo dos sur -Z.
    """
    import numpy as np
    import trimesh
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
        # Exclure aussi les petits trous de fond blanc pur (ex: entre les jambes / sous les bras)
        # et éroder de 3 px le contour pour supprimer 100% des liserés blancs !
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

    # Passe grossière (tous les 12° en yaw, 5 inclinaisons en pitch)
    c_yaw, c_pitch, _ = _find_best_camera_pose(
        verts_raw, front_mask, range(0, 360, 12), (-10, 0, 10, 20, 30)
    )
    # Passe fine (±10° en yaw par pas de 2°, ±8° en pitch par pas de 2°)
    best_yaw, best_pitch, best_iou = _find_best_camera_pose(
        verts_raw,
        front_mask,
        [c_yaw + d for d in range(-10, 11, 2)],
        [c_pitch + d for d in range(-8, 9, 2)],
    )

    # Orienter définitivement le mesh pour que sa face avant regarde vers +Z
    rot = trimesh.transformations.rotation_matrix(np.deg2rad(best_yaw), [0, 1, 0])
    mesh.apply_transform(rot)

    # Subdiviser si besoin pour des détails faciaux ultra-fins
    if len(mesh.vertices) < 55000:
        mesh = mesh.subdivide()

    verts = np.asarray(mesh.vertices, dtype=np.float64)
    normals = np.asarray(mesh.vertex_normals, dtype=np.float64)

    # Projeter l'avant avec le pitch exact détecté (yaw=0 car déjà tourné vers +Z)
    colors = _project_colors_from_view(verts, filled_front, 0.0, best_pitch, flip_x=False)

    if back_rgba is not None:
        filled_back, back_mask = prep_image(back_rgba)
        # Calibrer aussi l'angle exact de la photo de dos autour de 180°
        b_yaw, b_pitch, _ = _find_best_camera_pose(
            verts, back_mask, [180 + d for d in range(-24, 25, 4)], (-10, 0, 10, 20)
        )
        bcolors = _project_colors_from_view(verts, filled_back, b_yaw, b_pitch, flip_x=False)
        back_w = np.clip((-normals[:, 2] + 0.15) / 0.30, 0.0, 1.0)[:, None]
        colors = colors * (1.0 - back_w) + bcolors * back_w
    else:
        back_shade = np.where(normals[:, 2] < 0, 0.90 + 0.10 * np.clip(normals[:, 1], 0.0, 1.0), 1.0)[:, None]
        colors = colors * back_shade

    rgba = np.zeros((len(verts), 4), dtype=np.uint8)
    rgba[:, :3] = np.clip(colors, 0, 255).astype(np.uint8)
    rgba[:, 3] = 255

    mesh.visual = trimesh.visual.ColorVisuals(mesh=mesh, vertex_colors=rgba)
    return mesh, round(best_yaw, 1), best_iou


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
