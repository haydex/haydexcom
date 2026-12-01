#!/bin/bash
# Rebuilds the lion from the sculpt: grows the mane, meshes the head, bakes the data on its vertices
# and packs the three models the site uses.
#
# Needs gcc with OpenMP, Python 3 with numpy, scipy and scikit-image, and gltfpack 1.3 (npm install gltfpack),
# either on the PATH or named by the GLTFPACK variable. About five minutes on four cores; the grid takes
# roughly 6 GB of memory.
#
#   ./build.sh          everything
#   ./build.sh sculpt   keep the mane that is already grown (mane.npy), after a change to the face
#   ./build.sh bake     keep the meshes too: only bake and pack again, after a change to the colours
set -e
cd "$(dirname "$0")"
mkdir -p out
PACK="normals=1 vn=8 hairbits=5 aobits=6 low=1 vp=15"
if [ "$1" != "sculpt" ] && [ "$1" != "bake" ]; then python3 mane.py mane.npy; fi
if [ "$1" != "bake" ]; then
	python3 mesh.py sample h=0.004
	python3 mesh.py cull
	python3 mesh.py simplify targets=2000000,400000,150000
fi
python3 mesh.py bake targets=2000000,400000,150000 rays=64
python3 pack.py out/lion_2000000.npz ../../glass/haydex-sculpt.glb $PACK
python3 pack.py out/lion_400000.npz ../../models/haydex-head.glb $PACK
python3 pack.py out/lion_150000.npz ../../models/haydex-head-lite.glb $PACK
