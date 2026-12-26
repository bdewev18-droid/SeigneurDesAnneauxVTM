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


def run_pass2():
    import gc, time, torch, trimesh
    from PIL import Image
    from hy3dgen.texgen import Hunyuan3DPaintPipeline

    todo = get_todo()
    if not todo:
        print('🎨 Passe 2 : tous les .glb finaux sont déjà prêts.')
        return
    print('⏳ Passe 2/3 : Chargement du modèle de peinture 360°...', flush=True)
    tex_pipe = Hunyuan3DPaintPipeline.from_pretrained('tencent/Hunyuan3D-2')
    for idx, (fname, stem) in enumerate(todo, 1):
        t0 = time.time()
        print(f'[{idx}/{len(todo)}] 🎨 Peinture 360° de {stem}...', flush=True)
        mesh = trimesh.load(os.path.join(TMP_DIR, f'{stem}_raw.glb'), force='mesh')
        img = Image.open(os.path.join(TMP_DIR, f'{stem}_clean.png')).convert('RGBA')
        with torch.inference_mode():
            textured = tex_pipe(mesh, image=img)
        out_glb = os.path.join(OUTPUT_DIR, f'{stem}.glb')
        textured.export(out_glb)
        mb = os.path.getsize(out_glb) / (1024 * 1024)
        print(f'   ✅ Sauvegardé {stem}.glb ({mb:.1f} Mo) en {time.time() - t0:.0f}s !', flush=True)
        del mesh, textured
        gc.collect()
        torch.cuda.empty_cache()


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
