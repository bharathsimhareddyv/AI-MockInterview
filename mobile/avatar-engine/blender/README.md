# Avatar face builder (Blender, headless)

Turns a Tripo export (Mixamo rig, no face shapes) into a TalkingHead-ready GLB:
human scale, Mixamo bone axes, `LeftEye`/`RightEye` bones, a mouth opening with
teeth, and the 52 ARKit + 15 Oculus viseme shape keys used for lip-sync.

Run from this folder (Blender 5.x):

    "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --python build_face.py -- bharath.json
    "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --python build_face.py -- bhargavi.json

Then copy the outputs to `frontend/public/avatar/` as well.

Config values are in the source model's units (before scaling): mouth centre
(x, z), mouth half-width, chin height, eyes `[x, z, half-width, half-height]`
and eyebrow height, measured from a front orthographic render of the face.
A new model needs new measurements.
