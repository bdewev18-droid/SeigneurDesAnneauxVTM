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


def paint_mesh_from_image(mesh, img_rgba, back_rgba=None):
    """
    Peinture 360° ultra-rapide (<200 Mo RAM, ~2s) avec alignement automatique par silhouette (IoU) :
    - Trouve automatiquement la face avant du mesh (0°, 90°, 180°, 270°) et l'oriente vers +Z.
    - Remplit les pixels transparents proches du bord par plus proche voisin (zéro liseré blanc).
    - Projette la photo peinte sur la face avant (+Z) et (si fournie) la photo dos sur -Z, sinon projection symétrique propre.
    """
    import numpy as np
    from scipy.ndimage import distance_transform_edt

    arr = np.array(img_rgba, dtype=np.uint8)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 25)
    if len(xs) == 0:
        raise ValueError("Image détourée vide !")
    y0, y1 = ys.min(), ys.max() + 1
    x0, x1 = xs.min(), xs.max() + 1
    crop = arr[y0:y1, x0:x1]
    ch, cw, _ = crop.shape

    # Remplissage plus-proche-voisin des pixels transparents pour éviter tout halo sur les bords 3D
    opaque = crop[:, :, 3] > 25
    _, nearest_idx = distance_transform_edt(~opaque, return_indices=True)
    filled_front = crop[:, :, :3][nearest_idx[0], nearest_idx[1]]

    # Masque 96x96 pour détecter l'orientation avant par IoU
    grid_n = 96
    yy = np.linspace(0, ch - 1, grid_n).astype(int)
    xx = np.linspace(0, cw - 1, grid_n).astype(int)
    img_mask = opaque[np.ix_(yy, xx)]

    verts = np.asarray(mesh.vertices, dtype=np.float64)
    best_angle = 0
    best_iou = -1.0

    for deg in (0, 90, 180, 270):
        rad = np.deg2rad(deg)
        c, s = np.cos(rad), np.sin(rad)
        rx = verts[:, 0] * c + verts[:, 2] * s
        ry = verts[:, 1]
        mnx, mxx = rx.min(), rx.max()
        mny, mxy = ry.min(), ry.max()
        if mxx - mnx < 1e-6 or mxy - mny < 1e-6:
            continue
        gx = np.clip(((rx - mnx) / (mxx - mnx) * (grid_n - 1)).astype(int), 0, grid_n - 1)
        gy = np.clip(((mxy - ry) / (mxy - mny) * (grid_n - 1)).astype(int), 0, grid_n - 1)
        m_mask = np.zeros((grid_n, grid_n), dtype=bool)
        m_mask[gy, gx] = True
        inter = np.logical_and(m_mask, img_mask).sum()
        union = np.logical_or(m_mask, img_mask).sum()
        iou = inter / max(1, union)
        if iou > best_iou:
            best_iou = iou
            best_angle = deg

    # Appliquer la rotation optimale pour que la face avant regarde vers +Z
    if best_angle != 0:
        import trimesh
        rot = trimesh.transformations.rotation_matrix(np.deg2rad(best_angle), [0, 1, 0])
        mesh.apply_transform(rot)

    # Préparer l'image dos si disponible
    filled_back = None
    if back_rgba is not None:
        barr = np.array(back_rgba, dtype=np.uint8)
        bys, bxs = np.where(barr[:, :, 3] > 25)
        if len(bxs) > 0:
            bcrop = barr[bys.min():bys.max() + 1, bxs.min():bxs.max() + 1]
            bop = bcrop[:, :, 3] > 25
            _, bidx = distance_transform_edt(~bop, return_indices=True)
            filled_back = bcrop[:, :, :3][bidx[0], bidx[1]]

    # Subdiviser légèrement si le mesh a moins de 35k sommets pour des couleurs ultra-nettes
    if len(mesh.vertices) < 35000:
        mesh = mesh.subdivide()

    verts = np.asarray(mesh.vertices, dtype=np.float64)
    normals = np.asarray(mesh.vertex_normals, dtype=np.float64)
    mnx, mxx = verts[:, 0].min(), verts[:, 0].max()
    mny, mxy = verts[:, 1].min(), verts[:, 1].max()

    u = np.clip((verts[:, 0] - mnx) / max(1e-6, mxx - mnx), 0.0, 1.0)
    v = np.clip((mxy - verts[:, 1]) / max(1e-6, mxy - mny), 0.0, 1.0)

    px = np.clip((u * (cw - 1)).astype(int), 0, cw - 1)
    py = np.clip((v * (ch - 1)).astype(int), 0, ch - 1)
    colors = filled_front[py, px].astype(np.float32)

    if filled_back is not None:
        bh, bw, _ = filled_back.shape
        # Miroir horizontal pour aligner gauche/droite sur la face arrière (-Z)
        bpx = np.clip(((1.0 - u) * (bw - 1)).astype(int), 0, bw - 1)
        bpy = np.clip((v * (bh - 1)).astype(int), 0, bh - 1)
        bcolors = filled_back[bpy, bpx].astype(np.float32)
        # Transition douce autour de nz = 0
        back_w = np.clip((-normals[:, 2] + 0.15) / 0.30, 0.0, 1.0)[:, None]
        colors = colors * (1.0 - back_w) + bcolors * back_w
    else:
        # Légère ombre douce à l'arrière si pas de photo dos pour accentuer le volume 3D
        back_shade = np.where(normals[:, 2] < 0, 0.90 + 0.10 * np.clip(normals[:, 1], 0.0, 1.0), 1.0)[:, None]
        colors = colors * back_shade

    rgba = np.zeros((len(verts), 4), dtype=np.uint8)
    rgba[:, :3] = np.clip(colors, 0, 255).astype(np.uint8)
    rgba[:, 3] = 255

    import trimesh
    mesh.visual = trimesh.visual.ColorVisuals(mesh=mesh, vertex_colors=rgba)
    return mesh, best_angle, best_iou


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
