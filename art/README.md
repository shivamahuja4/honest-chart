# Art for the 3D birth sky

Blender scripts behind the pictures in `web/public/sky/`. They run without the Blender app (Python 3.13):

```bash
pip install bpy pillow
python render_planets.py OUT_DIR [name ...]     # planets, Sun, Milky Way
python render_landscape.py OUT.png              # lake shore and mountains, 360 degrees
python pack_stars.py stars.6.json constellations.lines.json ../web/public/sky
```

The PNGs are saved as WebP (quality 78 to 86) before they go into `web/public/sky/`. Sources and licences of everything
not made here are in `web/public/sky/CREDITS.txt`.
