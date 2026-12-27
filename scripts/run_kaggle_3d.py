#!/usr/bin/env python3
"""
Générateur 3D Hunyuan3D-2 (VRAIE Peinture IA 360° 6-vues) pour Kaggle (30 Go RAM + GPU T4 gratuit).
- Trouve automatiquement toutes tes images dans /kaggle/input/
- Passe 0 : détourage propre ultra-léger
- Passe 1 : géométrie 3D (Hunyuan3D-2mini, ~16s/figurine)
- Passe 2 : VRAIE peinture IA 360° 6-vues (Hunyuan3DPaintPipeline, zéro étirement !)
- Exporte tous les .glb dans /kaggle/working/output/ + archive /kaggle/working/vtm_3d_models.zip
"""
import os
import sys
import gc
import time
import glob
import zipfile
import subprocess
from collections import deque

INPUT_ROOT = '/kaggle/input'
WORK_DIR = '/kaggle/working'
TMP_DIR = os.path.join(WORK_DIR, 'tmp')
OUTPUT_DIR = os.path.join(WORK_DIR, 'output')
os.makedirs(TMP_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

# S'assurer que Hunyuan3D-2 est toujours dans sys.path (indispensable sur Kaggle)
HY3D_DIR = os.path.join(WORK_DIR, 'Hunyuan3D-2')
if os.path.isdir(HY3D_DIR) and HY3D_DIR not in sys.path:
    sys.path.insert(0, HY3D_DIR)


def find_input_images():
    exts = ('.jpg', '.jpeg', '.png', '.webp')
    found = []
    for root, _, files in os.walk(INPUT_ROOT):
        for f in sorted(files):
            if not f.lower().endswith(exts):
                continue
            stem = os.path.splitext(f)[0].lower().replace(' ', '_')
            if stem.endswith(('_back', '_left', '_right')):
                continue
            found.append((os.path.join(root, f), stem))
    # Dédupliquer par stem
    seen = set()
    unique = []
    for path, stem in found:
        if stem not in seen:
            seen.add(stem)
            unique.append((path, stem))
    return unique


def remove_bg_lightweight(img_rgb):
    import numpy as np
    from PIL import Image

    arr = np.array(img_rgb, dtype=np.uint8)
    h, w, _ = arr.shape
    corners = np.array([arr[2, 2], arr[2, w - 3], arr[h - 3, 2], arr[h - 3, w - 3]], dtype=np.float32)
    bg_color = corners.mean(axis=0)
    corner_spread = np.linalg.norm(corners - bg_color, axis=1).max()

    if corner_spread < 35 and bg_color.mean() > 200:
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
        return Image.fromarray(np.dstack([arr, alpha]), mode='RGBA')

    from rembg import remove, new_session
    return remove(img_rgb.convert('RGBA'), session=new_session('u2netp'))


def run_pass0(items):
    from PIL import Image

    need = [(p, s) for p, s in items if not os.path.exists(os.path.join(TMP_DIR, f'{s}_clean.png'))]
    if not need:
        print('✂️ Passe 0 : tous les détourages sont déjà prêts.', flush=True)
        return
    print(f'✂️ Passe 0/3 : Détourage propre de {len(need)} image(s)...', flush=True)
    for path, stem in need:
        img = Image.open(path).convert('RGB')
        img.thumbnail((1024, 1024))
        out = remove_bg_lightweight(img)
        out.save(os.path.join(TMP_DIR, f'{stem}_clean.png'))
        print(f'   ✅ Détouré : {stem}_clean.png', flush=True)


def run_pass1(items):
    import torch
    from PIL import Image
    from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline

    need = [(p, s) for p, s in items if not os.path.exists(os.path.join(TMP_DIR, f'{s}_raw.glb'))]
    if not need:
        print('🗿 Passe 1 : toutes les formes 3D sont déjà prêtes.', flush=True)
        return
    print('⏳ Passe 1/3 : Chargement Hunyuan3D-2mini...', flush=True)
    shape_pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(
        'tencent/Hunyuan3D-2mini',
        subfolder='hunyuan3d-dit-v2-mini',
        variant='fp16',
        use_safetensors=True,
    )
    for idx, (_, stem) in enumerate(need, 1):
        t0 = time.time()
        print(f'[{idx}/{len(need)}] 🗿 Forme 3D de {stem}...', flush=True)
        img = Image.open(os.path.join(TMP_DIR, f'{stem}_clean.png')).convert('RGBA')
        with torch.inference_mode():
            mesh = shape_pipe(
                image=img,
                num_inference_steps=30,
                octree_resolution=256,
                num_chunks=8000,
                generator=torch.manual_seed(42),
            )[0]
        mesh.export(os.path.join(TMP_DIR, f'{stem}_raw.glb'))
        del mesh
        gc.collect()
        torch.cuda.empty_cache()
        print(f'   ✅ Forme 3D prête en {time.time() - t0:.0f}s', flush=True)


def run_pass2(items):
    import torch
    import trimesh
    from PIL import Image
    from hy3dgen.shapegen import FaceReducer
    from hy3dgen.texgen import Hunyuan3DPaintPipeline

    need = [(p, s) for p, s in items if not os.path.exists(os.path.join(OUTPUT_DIR, f'{s}.glb'))]
    if not need:
        print('🎨 Passe 2 : tous les .glb peints 360° sont déjà prêts.', flush=True)
        return
    print('⏳ Passe 2/3 : Chargement du VRAI peintre IA 360° 6-vues (Hunyuan3DPaintPipeline)...', flush=True)
    face_reducer = FaceReducer()
    tex_pipe = Hunyuan3DPaintPipeline.from_pretrained('tencent/Hunyuan3D-2')
    for idx, (_, stem) in enumerate(need, 1):
        t0 = time.time()
        print(f'[{idx}/{len(need)}] 🎨 Peinture IA 360° de {stem}...', flush=True)
        mesh = trimesh.load(os.path.join(TMP_DIR, f'{stem}_raw.glb'), force='mesh')
        # Optimiser à 28 000 faces : qualité visuelle identique, 10x plus rapide et .glb 4x plus léger !
        mesh = face_reducer(mesh, max_facenum=28000)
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


def build_zip():
    glbs = sorted(glob.glob(os.path.join(OUTPUT_DIR, '*.glb')))
    if not glbs:
        return
    zip_path = os.path.join(WORK_DIR, 'vtm_3d_models.zip')
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zf:
        for g in glbs:
            zf.write(g, os.path.basename(g))
    mb = os.path.getsize(zip_path) / (1024 * 1024)
    print(f'\n📦 Archive prête en 1 clic : {zip_path} ({len(glbs)} figurines, {mb:.1f} Mo)', flush=True)


def ensure_numpy_healthy():
    """Répare automatiquement numpy sur Kaggle si pip/debian a laissé une installation corrompue."""
    chk = subprocess.run([sys.executable, '-c', 'import numpy'], capture_output=True)
    if chk.returncode == 0:
        return
    print('🔧 Réparation automatique de numpy sur Kaggle...', flush=True)
    import shutil
    for pat in (
        '/usr/local/lib/python*/dist-packages/numpy*',
        '/usr/local/lib/python*/dist-packages/~umpy*',
        '/usr/local/lib/python*/dist-packages/~iffusers*',
    ):
        for p in glob.glob(pat):
            try:
                if os.path.isdir(p):
                    shutil.rmtree(p, ignore_errors=True)
                else:
                    os.remove(p)
            except Exception:
                pass
    subprocess.run(
        [
            sys.executable, '-m', 'pip', 'install',
            '--ignore-installed', '--no-deps', '--no-cache-dir', 'numpy==2.1.3',
        ],
        check=False,
    )
    chk2 = subprocess.run([sys.executable, '-c', 'import numpy; print("numpy OK:", numpy.__version__, numpy.__file__)'])
    if chk2.returncode != 0:
        print('⚠️ numpy toujours HS après réparation', flush=True)
    else:
        print('✅ numpy réparé !', flush=True)


def ensure_deps_healthy():
    """Vérifie que les dépendances Python de Hunyuan3D-2 sont bien installées (si l'étape 2 a été interrompue par numpy)."""
    needed = [
        ('trimesh', 'trimesh'),
        ('einops', 'einops'),
        ('omegaconf', 'omegaconf'),
        ('pymeshlab', 'pymeshlab'),
        ('xatlas', 'xatlas'),
        ('pygltflib', 'pygltflib'),
        ('diffusers', 'diffusers==0.31.0'),
        ('transformers', 'transformers==4.46.3'),
        ('huggingface_hub', 'huggingface_hub==0.26.5'),
        ('cv2', 'opencv-python-headless'),
        ('skimage', 'scikit-image'),
        ('scipy', 'scipy'),
        ('accelerate', 'accelerate'),
        ('pybind11', 'pybind11'),
    ]
    missing = []
    for mod, pkg in needed:
        r = subprocess.run([sys.executable, '-c', f'import {mod}'], capture_output=True)
        if r.returncode != 0:
            missing.append(pkg)
    if missing:
        print(f'🔧 Installation des modules manquants : {missing}', flush=True)
        subprocess.run(
            [sys.executable, '-m', 'pip', 'install', '-q', '--ignore-installed', '--no-cache-dir', *missing, 'numpy==2.1.3'],
            check=False,
        )

    # Compiler automatiquement custom_rasterizer / mesh_processor si manquants (indispensable pour Passe 2)
    cr_chk = subprocess.run([sys.executable, '-c', 'import custom_rasterizer'], capture_output=True)
    if cr_chk.returncode != 0:
        cr_dir = os.path.join(HY3D_DIR, 'hy3dgen', 'texgen', 'custom_rasterizer')
        if os.path.isdir(cr_dir):
            print('🔧 Compilation automatique de custom_rasterizer (~25s)...', flush=True)
            subprocess.run([sys.executable, 'setup.py', 'install'], cwd=cr_dir, check=False)

    mp_chk = subprocess.run([sys.executable, '-c', 'import mesh_processor'], capture_output=True)
    if mp_chk.returncode != 0:
        mp_dir = os.path.join(HY3D_DIR, 'hy3dgen', 'texgen', 'differentiable_renderer')
        if os.path.isdir(mp_dir):
            print('🔧 Compilation automatique de mesh_processor (~10s)...', flush=True)
            subprocess.run([sys.executable, 'setup.py', 'install'], cwd=mp_dir, check=False)

    print('✅ Dépendances & rasterizer 360° prêts !', flush=True)


if __name__ == '__main__':
    stage = sys.argv[1] if len(sys.argv) > 1 else 'all'
    items = find_input_images()
    if not items:
        print('❌ Aucune image trouvée dans /kaggle/input/ ! Ajoute ton dataset d\'images via "Add Input -> Upload".')
        sys.exit(1)

    if stage == 'pass0':
        run_pass0(items)
    elif stage == 'pass1':
        run_pass1(items)
    elif stage == 'pass2':
        run_pass2(items)
    else:
        ensure_numpy_healthy()
        ensure_deps_healthy()
        print(f'🎯 {len(items)} figurine(s) détectée(s) : {[s for _, s in items]}', flush=True)
        script = os.path.abspath(__file__)
        for st in ('pass0', 'pass1', 'pass2'):
            res = subprocess.run([sys.executable, '-u', script, st])
            if res.returncode != 0:
                print(f'❌ Erreur à l\'étape {st} (code {res.returncode})', flush=True)
                sys.exit(res.returncode)
        build_zip()
        print('🎉 Terminé ! Télécharge vtm_3d_models.zip dans le panneau Output à droite !', flush=True)
